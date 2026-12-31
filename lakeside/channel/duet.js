import {splitWishes} from '../../midnight/verses.js';

// Only the two open windows hold a conversation. There is no durable queue:
// the author keeps the whole draft, this room holds at most one agreed line.
const midnight=Date.parse('2027-01-01T00:00:00+08:00');
const valid=id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id);
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
const seat=({session,tab,side})=>({session,tab,side});
const same=(a,b)=>!!a && !!b && a.session===b.session && a.tab===b.tab && a.side===b.side;
const other=(a,b)=>a.side!==b.side && a.session!==b.session && !!a.session && !!b.session;
const audience=(d,c)=>d.reader?same(d.reader,c):other(d.author,c);
const face=(seat,people)=>{
  const c=seat && people.get(seat.tab);
  return same(seat,c) && c.verses && c.watch ? c : null;
};

export class Duet {
  active=null;
  last=null;
  receipts=new Map();

  // A new turn invalidates a previously granted permission, including requests
  // which were still in flight when either person put down their phone.
  wait(d,now,paused) {
    d.turn=nonce();
    d.cue=null;
    d.permit=null;
    d.read=false;
    d.shown=false;
    d.paused=paused;
    d.deadline=now+5*60*1000;
  }
  finish(d,now,reason) {
    this.last={key:d.key,author:d.author,reader:d.reader,reason,until:now+30000};
    this.active=null;
  }
  leave(c) {
    const d=this.active;
    // Before a reader is bound there may still be a confirm in flight.
    // Revoke the challenge itself: serial watermarks alone expire too soon.
    if(c?.watch && c.verses && d && !d.reader && other(d.author,c))d.turn=nonce();
  }
  sync(now,people) {
    for(const [id,until] of this.receipts)if(until<=now)this.receipts.delete(id);
    if(this.last?.until<=now)this.last=null;
    const d=this.active;
    if(!d)return false;
    const present=face(d.author,people);
    const viewing=face(d.reader,people);
    if(!present && !d.absent)d.absent=now;
    if(present)d.absent=0;
    if(d.absent && now-d.absent>=45000){
      this.finish(d,now,'left');return true;
    }
    if((!present && !d.paused) || (d.reader && !viewing) || now>=d.deadline) {
      if(now>=d.deadline && !d.permit) {
        this.finish(d,now,'expired');return true;
      }
      if(!viewing)d.reader=null;
      this.wait(d,now,true);
      return true;
    }
    return false;
  }
  snapshot(c,people) {
    if(!c.verses)return {};
    const d=this.active, last=this.last;
    const ended=last && (same(last.author,c)||same(last.reader,c))
      ? {key:last.key,reason:last.reason} : null;
    if(!d)return {ended};
    const author=same(d.author,c);
    if(!author && !audience(d,c))return {ended};
    const present=author
      ? [...people.values()].some(p=>p.watch && p.verses && audience(d,p))
      : !!face(d.author,people);
    const verse={key:d.key,turn:d.turn,index:d.index,total:d.total,author,present,paused:d.paused,
      stage:d.cue?'show':d.permit?'ready':'wait'};
    if(c.watch && present) {
      if(d.cue)verse.cue=d.cue;
      else if(author && d.permit)verse.permit=d.permit;
    }
    return {verse,ended};
  }

  accept(a,c,people,now) {
    if(!c.verses || !c.watch || !c.session || !valid(a.id) || !valid(a.key))return 'invalid';
    const receipt=c.tab+':'+a.id;
    if(this.receipts.has(receipt))return 'ok';
    const status=this.change(a,c,people,now);
    if(status==='ok')this.receipts.set(receipt,now+30000);
    return status;
  }
  change(a,c,people,now) {
    const d=this.active;
    if(a.kind==='offer') {
      if(!Number.isSafeInteger(a.total) || a.total<1 || 'text' in a)return 'invalid';
      if(d)return same(d.author,c)&&d.key===a.key ? 'ok':'busy';
      if(this.last?.key===a.key)return 'stale';
      if(![...people.values()].some(p=>p.watch && p.verses && other(c,p)))return 'alone';
      this.active={key:a.key,author:seat(c),reader:null,index:0,total:a.total,absent:0};
      this.wait(this.active,now,false);
      return 'ok';
    }
    if(!d || a.key!==d.key)return 'stale';
    const author=same(d.author,c), reader=audience(d,c);
    if(!author && !reader)return 'invalid';
    if(a.kind==='cancel') {
      if(!author && !d.reader)d.reader=seat(c);
      this.finish(d,now,author?'recalled':'declined');return 'ok';
    }
    if(a.index!==d.index || a.turn!==d.turn)return 'stale';
    if(a.kind==='pause'){
      this.wait(d,now,true);return 'ok';
    }
    if(a.kind==='confirm') {
      if(!reader)return 'invalid';
      if(d.permit || !face(d.author,people))return 'stale';
      d.reader=seat(c);
      d.permit=nonce();
      d.paused=false;
      d.deadline=now+12000;
      return 'ok';
    }
    if(a.kind==='line'){
      if(!author || !d.permit || a.permit!==d.permit || d.cue)return 'invalid';
      const guest=face(d.reader,people);
      if(!guest)return 'alone';
      if(typeof a.text!=='string' || !a.text.trim())return 'invalid';
      const parts=splitWishes(a.text);
      if(parts.length!==1 || parts[0]!==a.text)return 'invalid';
      let start=now+(c.socket && guest.socket ? 850:1650);
      // Reserve the final ten seconds and the first burst for the countdown.
      if(start+6800>midnight-10500 && start<midnight+1800)start=midnight+1800;
      d.cue={id:a.id,start,until:start+6800,text:a.text,seed:crypto.getRandomValues(new Uint32Array(1))[0]>>>1||1};
      d.deadline=d.cue.until+8000;
      return 'ok';
    }
    if(a.kind==='seen') {
      if((!author && !same(d.reader,c)) || !d.cue || a.cue!==d.cue.id)return 'invalid';
      if(now<d.cue.until-180)return 'early';
      if(author)d.shown=true;
      else d.read=true;
      // Advance only when the same cue really played at BOTH ends.
      if(!d.shown || !d.read)return 'ok';
      if(++d.index===d.total)this.finish(d,now,'done');
      else this.wait(d,now,false);
      return 'ok';
    }
    return 'invalid';
  }
}
