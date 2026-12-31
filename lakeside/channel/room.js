import {DurableObject} from 'cloudflare:workers';
import paper from './paper.private.html';
import {Score} from './score.js';
import {Duet} from './duet.js';

const fail=(status,headers={})=>new Response(null,{status,headers});
const encoder=new TextEncoder();
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const keyOf=async id=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(id))));
const life=18*60*60*1000;
const send=(socket,packet)=>{
  try {socket.send(JSON.stringify(packet));} catch { /* Closed during broadcast. */ }
};

// Private binding only. The only durable records are expiring, anonymous
// ticket digests and a short count of failed attempts. No message history.
export class LanternRoom extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS tickets (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS guard (slot INTEGER PRIMARY KEY, failures INTEGER, reset INTEGER)');
    this.score = new Score();
    this.duet = new Duet();
    this.revision = 0;
    this.departures = new Map();
    this.people = new Map();
    const now=Date.now();
    for(const socket of ctx.getWebSockets()){
      const meta=socket.deserializeAttachment();
      if(!meta?.tab || !meta.session)continue;
      const {play,...client}=meta;
      if(play?.until>now)this.score.play=play;
      this.people.set(client.tab,{...client,socket});
    }
    this.trim(now);
  }

  expire(now) {
    this.sql.exec('DELETE FROM tickets WHERE expires<=?',now);
    this.sql.exec('DELETE FROM guard WHERE reset<=?',now);
    const next = this.sql.exec('SELECT min(t) AS n FROM (SELECT min(expires) AS t FROM tickets UNION ALL SELECT min(reset) AS t FROM guard)').one().n;
    if(next)this.ctx.storage.setAlarm(next+100);
  }
  alarm(){this.expire(Date.now());}
  async login(request){
    const raw=await request.text();
    if(raw.length>128)return fail(413);
    let code;
    try {code=JSON.parse(raw)?.code;} catch {return fail(400);}
    const correct=this.env.LAKE_CODE;
    if(typeof correct!=='string'|| !/^\d{8}$/.test(correct))return fail(503);
    const now=Date.now();
    const limit=this.sql.exec('SELECT failures, reset FROM guard WHERE slot=0 AND reset>?',now).toArray()[0];
    if(limit?.failures>=12)return fail(429,{'Retry-After':String(Math.ceil((limit.reset-now)/1000))});
    if(typeof code!=='string'||!/^\d{8}$/.test(code)||
       !crypto.subtle.timingSafeEqual(encoder.encode(code),encoder.encode(correct))){
      this.sql.exec('INSERT OR REPLACE INTO guard VALUES (0,?,?)',(limit?.failures||0)+1,limit?.reset||now+60000);
      this.expire(now);
      return fail(401);
    }
    const ticket=hex(crypto.getRandomValues(new Uint8Array(32)));
    this.sql.exec('INSERT INTO tickets VALUES (?,?)',await keyOf(ticket),now+life);
    this.expire(now);
    return Response.json({ok:true},{headers:{'X-Admission':ticket}});
  }
  async fetch(req){
    const path=new URL(req.url).pathname;
    if(path==='/api/enter' && req.method==='POST')return this.login(req);
    const ticket=req.headers.get('X-Ticket');
    if(!ticket||!/^[a-f0-9]{64}$/.test(ticket))return fail(401);
    const row=this.sql.exec('SELECT digest,expires FROM tickets WHERE digest=? AND expires>?',await keyOf(ticket),Date.now()).toArray()[0];
    if(!row)return fail(401);
    if(path==='/paper')return new Response(paper,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    if(path==='/api/window' && req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      if(this.ctx.getWebSockets().length>=48)return fail(429);
      const [client,socket]=Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(socket);
      socket.serializeAttachment({expires:row.expires,session:row.digest});
      return new Response(null,{status:101,webSocket:client});
    }
    if(path==='/api/pulse' && req.method==='POST'){
      const packet=this.read(await req.text());
      return packet?Response.json(this.receive(packet,null,row.expires,row.digest)):fail(400);
    }
    return fail(404);
  }

  read(raw) {
    if(typeof raw!=='string' || raw.length>1024)return null;
    let p;
    try{p=JSON.parse(raw);}catch{return null;}
    if(!p || typeof p.tab!=='string' || !/^[0-9a-f]{24}$/.test(p.tab) ||
       (p.side!=='e' && p.side!=='w') || !Number.isFinite(p.t))return null;
    return p;
  }
  depart(tab,serial,now){
    this.duet.leave(this.people.get(tab));
    this.people.delete(tab);
    if(!serial)return;
    // An in-flight confirm can arrive AFTER a leave over HTTP. Keep only a
    // bounded sequence watermark, never the text or the session cookie.
    this.departures.delete(tab);
    if(this.departures.size>=128)this.departures.delete(this.departures.keys().next().value);
    this.departures.set(tab,{serial,until:now+60000});
  }
  trim(now) {
    for(const [id,mark] of this.departures)if(mark.until<=now)this.departures.delete(id);
    let changed=false;
    this.score.prune(now);
    for(const [tab,p] of this.people) {
      if(p.expires<=now || now-p.seen>(p.socket?20500:9000)){
        this.depart(tab,p.serial,now);
        try{p.socket?.close(p.expires<=now?4001:4002,'timeout');}catch{}
        changed=true;
      }
    }
    return this.duet.sync(now,this.people) || changed;
  }
  save(client){
    const {socket,...meta}=client;
    socket?.serializeAttachment({...meta,play:this.score.play});
  }
  snapshot(client,now) {
    const {side,session}=client;
    let online=false,watching=false,canInvite=false;
    for(const other of this.people.values()){
      if(other.side===side || other.session===session)continue;
      online=true;
      if(other.watch)watching=true;
      if(other.watch && other.verses)canInvite=true;
    }
    return {now,rev:this.revision,online,watching,canInvite,play:this.score.play,events:this.score.actions,
      ...this.duet.snapshot(client,this.people)};
  }
  announce(now,except) {
    this.revision++;
    for(const client of this.people.values()) {
      if(!client.socket || client.socket===except)continue;
      this.save(client);
      send(client.socket,this.snapshot(client,now));
    }
  }
  receive(p,socket,expires,session){
    const now=Date.now();
    let changed=this.trim(now);
    const old=this.people.get(p.tab);
    if(old && (old.session!==session || old.side!==p.side))return {now,t:p.t,error:'busy'};
    const serial=Number.isSafeInteger(p.serial)&&p.serial>0?p.serial:0;
    const high=Math.max(old?.serial||0,this.departures.get(p.tab)?.serial||0);
    const coldAction=p.verses===1 && p.action && (!old || old.socket!==socket);
    if((high && serial<=high)||coldAction){
      if(changed)this.announce(now,socket);
      const ack=typeof p.action?.id==='string'?{id:p.action.id.slice(0,24),status:'stale'}:undefined;
      // A fresh window must establish presence before requesting a turn.
      const view=old&&old.socket===socket?this.snapshot(old,now):{away:true,now};
      return {...view,t:p.t,ack};
    }
    if(p.away===true){
      if(!old || old.socket===socket)this.depart(p.tab,serial,now);
      this.duet.sync(now,this.people);
      if(changed||old)this.announce(now,socket);
      return {away:true,now,t:p.t};
    }
    if(!old && this.people.size>=48)return {now,t:p.t,error:'busy'};
    const client={tab:p.tab,side:p.side,socket,seen:now,expires,session,serial,
      watch:p.watch===true,verses:p.verses===1};
    if(old?.socket && old.socket!==socket){
      try{old.socket.close(4002,'rejoined');}catch{}
    }
    if(old?.watch && (!client.watch || !client.verses || old.socket!==socket))this.duet.leave(old);
    if(old && old.socket!==socket){
      this.people.delete(p.tab);
      this.duet.sync(now,this.people);
      changed=true;
    }
    this.people.set(p.tab,client);
    if(!old || old.watch!==client.watch || old.verses!==client.verses)changed=true;
    if(this.duet.sync(now,this.people))changed=true;
    let ack;
    if(p.action && typeof p.action==='object'){
      const {kind}=p.action;
      const status=!client.watch?'invalid':kind==='play'||kind==='tap'
        ? this.score.accept(p.action,p.side,now)
        : this.duet.accept(p.action,client,this.people,now);
      ack={id:typeof p.action.id==='string'?p.action.id.slice(0,24):'',status};
      if(status==='ok')changed=true;
    }
    this.save(client);
    if(changed)this.announce(now,socket);
    return {...this.snapshot(client,now),t:p.t,ack};
  }
  webSocketMessage(socket,raw){
    const meta=socket.deserializeAttachment(), packet=this.read(raw);
    if(!meta || meta.expires<=Date.now())return socket.close(4001,'reopen');
    if(!meta.session)return socket.close(4002,'rejoin');
    if(!packet || (meta.tab && (meta.tab!==packet.tab || meta.side!==packet.side)))return socket.close(1008,'envelope');
    send(socket,this.receive(packet,socket,meta.expires,meta.session));
  }
  leave(socket) {
    const now=Date.now(), tab=socket.deserializeAttachment()?.tab;
    const member=this.people.get(tab);
    const removed=member?.socket===socket;
    if(removed)this.depart(tab,member.serial,now);
    if(this.trim(now)||removed)this.announce(now,socket);
  }
  webSocketClose(socket){this.leave(socket);}
  webSocketError(socket){this.leave(socket);}
}

export default {fetch:()=>fail(404)};
