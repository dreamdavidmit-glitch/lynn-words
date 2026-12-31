// Both transports feed the same score. The clock is measured against the
// midpoint of a round trip, never against the other person's device clock.
const stamp = () => performance.now();
const nonce = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2,'0')).join('');

export function connectLake({side, isWatching, onState, onScore, onTime}) {
  const tab=nonce();
  let serial=0,revision=-1,canInvite=false;
  let socket, ready=false, left=false, expired=false, timer, attempt=0;
  let epoch=0, lastPacket=0, transit=Infinity, base=0, latest=-1, usingHTTP=false;
  let online=false, watching=false, wallBase=0;
  const waiting=new Map();
  const current=()=>base+stamp();
  const visible=()=>!left && !document.hidden && !expired && navigator.onLine!==false;
  const state=()=>({ready,online:ready&&online,watching:ready&&watching,canInvite:ready&&canInvite,expired});
  const ping=(action,away=false)=>({side,tab,serial:++serial,verses:1,t:stamp(),watch:isWatching(),action,away});
  function next(fn,ms) { clearTimeout(timer); timer=setTimeout(fn,ms); }
  function resolve(id,value) {
    const item=waiting.get(id);
    if(!item)return;
    clearTimeout(item.stop);
    waiting.delete(id);
    item.done(value);
  }
  function receive(data) {
    const t=stamp();
    if (!Number.isFinite(data?.now) || data.error) return;
    if (Number.isFinite(data.t)) {
      const rtt=t-data.t;
      // A transport restart need not invalidate a good clock. A delayed
      // first reply could otherwise rewind the countdown or skip midnight.
      // Re-sample on a long gap or when the two local clocks diverged.
      const wall=Date.now()-t;
      const drift=!ready ? Math.abs(wall-wallBase) : 0;
      if (rtt>=0 && (rtt<transit+2*drift || t-lastPacket>30000)) {
        wallBase=wall;
        transit=rtt;
        base=data.now+rtt/2-t;
        onTime(current());
      }
    }
    if (!base) return;
    if(data.ack)resolve(data.ack.id,data.ack.status);
    if(data.now<latest || (data.now===latest && data.rev<revision))return;
    revision=data.rev??0;
    lastPacket=t;latest=data.now;attempt=0;
    const change=!ready || online!==data.online || watching!==data.watching || canInvite!==data.canInvite;
    ready=true;online=data.online;watching=data.watching;canInvite=data.canInvite;
    if(change)onState(state());
    onScore(data,current());
  }
  async function post(body,leaving=false) {
    const g=epoch;
    const abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),leaving?2200:4500);
    try {
      const response=await fetch('/api/pulse',{method:'POST',cache:'no-store',credentials:'same-origin',
        headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive:leaving,signal:abort.signal});
      if(leaving || g!==epoch)return;
      if(response.status===401){expired=true;return drop();}
      if(!response.ok)throw Error();
      const data=await response.json();
      if(g===epoch && visible())receive(data);
    } catch {
      if(!leaving && g===epoch)disconnected();
    } finally {clearTimeout(timeout);}
  }
  function heartbeat(){
    if(!visible())return;
    if(usingHTTP){
      const g=epoch;
      post(ping()).then(()=>{
        if(g===epoch && visible())next(heartbeat,watching && isWatching()?950:2600);
      });
    }else if(socket?.readyState===WebSocket.OPEN) {
      if(stamp()-lastPacket>16300)return fallback();
      transmit();
      next(heartbeat,6200);
    }
  }
  function transmit(action){
    const body=ping(action);
    if(usingHTTP){void post(body);return;}
    if(socket?.readyState!==WebSocket.OPEN)return;
    try { socket.send(JSON.stringify(body)); } catch { fallback(); }
  }
  function drop(notify=false) {
    ++epoch;clearTimeout(timer);
    const ws=socket;socket=null;
    if(notify && ready && !expired) {
      if(usingHTTP)void post(ping(null,true),true);
      else if(ws?.readyState===WebSocket.OPEN)try{ws.send(JSON.stringify(ping(null,true)));}catch{}
    }
    try {ws?.close(1000);} catch {}
    for(const id of waiting.keys())resolve(id,'lost');
    ready=false;
    onState(state());
  }
  function disconnected(){
    drop();
    if(visible())next(start,Math.min(14000,950*Math.pow(1.65,attempt++))+Math.random()*260);
  }
  function fallback(){
    drop();
    if(!visible())return;
    usingHTTP=true;latest=-1;
    heartbeat();
  }
  function start(){
    if(!visible())return;
    clearTimeout(timer);
    const g=++epoch;
    usingHTTP=false;latest=-1;
    const url=new URL('/api/window',location.href);
    url.protocol=location.protocol==='https:'?'wss:':'ws:';
    let ws;
    try {ws=socket=new WebSocket(url);} catch {return fallback();}
    next(fallback,3800);
    ws.onopen=()=>{
      if(g!==epoch)return;
      transmit();
    };
    ws.onmessage=event=>{
      if(g!==epoch)return;
      let data;try{data=JSON.parse(event.data);}catch{return;}
      const first=!ready;
      receive(data);
      if(first&&ready)next(heartbeat,6200);
    };
    ws.onclose=event=>{
      if(g!==epoch)return;
      if(event.code===4001){expired=true;drop();}
      else if(!ready)fallback();
      else disconnected();
    };
  }
  function resume(){
    if(!visible())return drop(true);
    if(!socket&&!usingHTTP&&!ready)start();
    else if(!ready) { drop(); start(); }
    else transmit();
  }
  addEventListener('pagehide',()=>{left=true;drop(true);});
  addEventListener('pageshow',()=>{if(left){left=false;resume();}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)drop(true);
    else {usingHTTP=false;resume();}
  });
  addEventListener('offline',()=>drop(true));
  addEventListener('online',resume);
  start();
  return {
    state, current, nonce,
    visit(){if(ready&&visible())transmit();},
    send(action) {
      if(!ready||!visible())return Promise.resolve('lost');
      const id=nonce();
      return new Promise(done=>{
        const stop=setTimeout(()=>resolve(id,'lost'),5100);
        waiting.set(id,{stop,done});transmit({...action,id});
      });
    }
  };
}
