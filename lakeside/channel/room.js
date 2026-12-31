import {DurableObject} from 'cloudflare:workers';
import paper from './paper.private.html';
import {Score} from './score.js';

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
    this.people = new Map();
    const now=Date.now();
    for(const socket of ctx.getWebSockets()){
      const meta=socket.deserializeAttachment();
      if(!meta?.tab)continue;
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
    const row=this.sql.exec('SELECT expires FROM tickets WHERE digest=? AND expires>?',await keyOf(ticket),Date.now()).toArray()[0];
    if(!row)return fail(401);
    if(path==='/paper')return new Response(paper,{headers:{'Content-Type':'text/html; charset=utf-8'}});
    if(path==='/api/window' && req.headers.get('Upgrade')?.toLowerCase()==='websocket'){
      if(this.ctx.getWebSockets().length>=48)return fail(429);
      const [client,socket]=Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(socket);
      socket.serializeAttachment({expires:row.expires});
      return new Response(null,{status:101,webSocket:client});
    }
    if(path==='/api/pulse' && req.method==='POST'){
      const packet=this.read(await req.text());
      return packet?Response.json(this.receive(packet,null,row.expires)):fail(400);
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
  trim(now) {
    let changed=false;
    this.score.prune(now);
    for(const [tab,p] of this.people) {
      if(p.expires<=now || now-p.seen>(p.socket?20500:9000)){
        this.people.delete(tab);
        try{p.socket?.close(p.expires<=now?4001:4002,'timeout');}catch{}
        changed=true;
      }
    }
    return changed;
  }
  save(client){
    const {socket,...meta}=client;
    socket?.serializeAttachment({...meta,play:this.score.play});
  }
  snapshot(side,now) {
    let online=false,watching=false;
    for(const other of this.people.values()){
      if(other.side===side)continue;
      online=true;
      if(other.watch)watching=true;
    }
    return {now,online,watching,play:this.score.play,events:this.score.actions};
  }
  announce(now,except) {
    for(const client of this.people.values()) {
      if(!client.socket || client.socket===except)continue;
      this.save(client);
      send(client.socket,this.snapshot(client.side,now));
    }
  }
  receive(p,socket,expires){
    const now=Date.now();
    let changed=this.trim(now);
    const old=this.people.get(p.tab);
    if(p.away===true){
      if(old && old.socket===socket)this.people.delete(p.tab);
      if(changed||old)this.announce(now,socket);
      return {away:true,now,t:p.t};
    }
    if(!old && this.people.size>=48)return {now,t:p.t,error:'busy'};
    const client={tab:p.tab,side:p.side,socket,seen:now,expires,watch:p.watch===true};
    if(old?.socket && old.socket!==socket){
      try{old.socket.close(4002,'rejoined');}catch{}
    }
    this.people.set(p.tab,client);
    if(!old || old.watch!==client.watch || old.side!==client.side)changed=true;
    let ack;
    if(p.action && typeof p.action==='object'){
      const needPeer=p.action.kind==='wish'&&!this.snapshot(client.side,now).watching;
      const status=!client.watch?'invalid':needPeer?'alone':this.score.accept(p.action,p.side,now);
      ack={id:typeof p.action.id==='string'?p.action.id.slice(0,24):'',status};
      if(status==='ok')changed=true;
    }
    this.save(client);
    if(changed)this.announce(now,socket);
    return {...this.snapshot(client.side,now),t:p.t,ack};
  }
  webSocketMessage(socket,raw){
    const meta=socket.deserializeAttachment(), packet=this.read(raw);
    if(!meta || meta.expires<=Date.now())return socket.close(4001,'reopen');
    if(!packet || (meta.tab && (meta.tab!==packet.tab || meta.side!==packet.side)))return socket.close(1008,'envelope');
    send(socket,this.receive(packet,socket,meta.expires));
  }
  leave(socket) {
    const now=Date.now(), tab=socket.deserializeAttachment()?.tab;
    const removed=this.people.get(tab)?.socket===socket && this.people.delete(tab);
    if(this.trim(now)||removed)this.announce(now,socket);
  }
  webSocketClose(socket){this.leave(socket);}
  webSocketError(socket){this.leave(socket);}
}

export default {fetch:()=>fail(404)};
