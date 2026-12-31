// One short score for both shores. Relative positions, absolute UTC times.
// Nothing from here is written to the ticket store or sent to the word app.
const midnight = Date.parse('2027-01-01T00:00:00+08:00');
const end = midnight + 40000;
const before = midnight - 10000;
const validId = /^[a-f0-9]{24}$/;
const clamp = (n, low, high) => Math.min(high,Math.max(low,n));
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 || 1;

export class Score {
  constructor() {
    this.actions = [];
    this.play = null;
    this.cooldown = new Map();
    this.receipts = new Map();
    this.nextWish = new Map();
  }
  prune(now) {
    this.actions = this.actions.filter(a => now < a.until);
    if (this.play && this.play.until <= now) this.play = null;
    for (const [k,expires] of this.receipts) if (expires <= now) this.receipts.delete(k);
    for (const [k,expires] of this.cooldown) if (expires <= now) this.cooldown.delete(k);
  }
  accept({id,kind,mode,text,u,v}, side, now) {
    this.prune(now);
    if (typeof id !== 'string' || !validId.test(id)) return 'invalid';
    if (this.receipts.has(id)) return 'ok';
    const key = side+':'+kind;
    if(this.cooldown.has(key)) return 'busy';
    if (kind === 'play') {
      if (now >= before-1200 && now < end) return 'midnight';
      if (!['preview','replay','stop'].includes(mode)) return 'invalid';
      if (mode !== 'stop' && (mode==='preview') !== (now < midnight)) return 'clock';
      // Two near-simultaneous "start" taps start one show, never toggle it off.
      if (this.play?.mode !== mode) {
        const start = now + (mode==='stop' ? 0 : 1120);
        this.actions=this.actions.filter(a=>a.kind!=='tap');
        this.play = {id,mode,start,until:mode==='stop'?now+6000:
          mode==='preview'?Math.min(before,start+14000):start+40000};
      }
      this.cooldown.set(key,now+350);
    } else if (kind === 'tap') {
      if (![u,v].every(Number.isFinite)) return 'invalid';
      if (now>=before-560 && now<midnight) return 'midnight';
      // Late joiners should paint the same last eight taps as both canvases.
      const taps=this.actions.filter(a=>a.kind==='tap');
      if(taps.length>=8)this.actions.splice(this.actions.indexOf(taps[0]),1);
      const start=now+480;
      this.actions.push({kind,id,seed:seed(),u:clamp(u,.1,.9),v:clamp(v,.23,.73),start,until:start+4740});
      this.cooldown.set(key,now+235);
    } else if (kind === 'wish') {
      if (typeof text!=='string' || !text.trim() || Array.from(text).length > 16 ||
          /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(text) ||
          !text.replace(/[\s\u200b-\u200f\ufe0f\ufeff]/gu,'')) return 'invalid';
      const wishes=this.actions.filter(a=>a.kind==='wish');
      // One message can be on screen and each person can reserve the next turn.
      if(wishes.length>=3 || this.nextWish.get(side)>now) return 'busy';
      let start=Math.max(now+800,(wishes.at(-1)?.until||0)+180);
      // Keep the last ten seconds legible, even for two simultaneous wishes.
      if(start+6800>before && start<midnight+1800) start=midnight+1800;
      this.actions.push({kind,id,seed:seed(),text:text.trim(),start,until:start+6800});
      this.nextWish.set(side,start);
      this.cooldown.set(key,now+3400);
    } else return 'invalid';
    this.receipts.set(id,now+40000);
    return 'ok';
  }
}
