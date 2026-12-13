// A slow original pad, shaped noise and short bell envelopes. No remote tracks.
export function soundscape(s) {
  let ctx,master,music,air,fx,timer,base=196,step=0,filter;
  function note(hz,at,duration,vol,bus,finish=hz){
    const osc=ctx.createOscillator(),env=ctx.createGain();
    osc.frequency.setValueAtTime(hz,at);osc.frequency.exponentialRampToValueAtTime(finish,at+duration);
    env.gain.setValueAtTime(.0001,at);
    env.gain.exponentialRampToValueAtTime(vol,at+Math.min(duration*.22,.86));
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    osc.connect(env).connect(bus);osc.start(at);osc.stop(at+duration+.1);
  }
  function chord(){
    if(!s.sound||!ctx||document.hidden)return;
    const root=base*[1,.75,.84,.667][(step++)%4];
    [1,1.498,2.245,2.5198].forEach((f,i)=>note(root*f,ctx.currentTime+i*.48,9.7,.054,music,root*f*1.001));
    note(root*.5,ctx.currentTime,11,.072,music);
  }
  function mix(){
    if(!ctx)return;
    for(const [node,v] of [[master,s.sound?s.volume:0],[music,s.music],[air,s.air],[fx,s.fx]])node.gain.setTargetAtTime(v,ctx.currentTime,.09);
  }
  function enable(){
    if(!ctx){
      ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);
      music=ctx.createGain();air=ctx.createGain();fx=ctx.createGain();
      for(const bus of [air,fx,music])bus.connect(master);
      const b=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),samples=b.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=(Math.random()-.5)*.18;
      const noise=ctx.createBufferSource();noise.buffer=b;noise.loop=true;
      filter=ctx.createBiquadFilter();filter.frequency.value=480;
      noise.connect(filter).connect(air);noise.start();
      chord();timer=setInterval(chord,7800);
    }
    ctx.resume();mix();
  }
  function cue(k){
    if(!s.sound||!ctx)return;
    const notes={star:[392,587,784,988],signal:[523,659,880],comet:[392,494,294],line:[493,739],
      land:[330,247,165],tap:[528],mood:[330,392],knowledge:[392,440],memory:[294,370],home:[392,587]};
    (notes[k]||notes.tap).forEach((f,i)=>note(f,ctx.currentTime+i*.13,k==='tap'?.24:1.8,k==='tap'?.048:.103,fx,k==='land'?f*.76:f));
    if(['home','knowledge','mood','memory'].includes(k)){
      base={home:196,mood:164.81,memory:146.83,knowledge:220}[k];
      filter.frequency.setTargetAtTime(k==='knowledge'?1900:400,ctx.currentTime,1.5);
    }
  }
  return {mix,enable,cue,close(){clearInterval(timer);ctx?.close();}};
}
