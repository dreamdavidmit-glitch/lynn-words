(function(){
  'use strict';
  const INDEX_URL='audio/index.json?v=emma-1';
  let player=null,seq=0,index=null,loading=null,retryAfter=0;
  const warm=new Map();
  // 双击打开（file://）时由 LynnData 改读 audio/index.js 副本；mp3 本身用 <audio> 播放，双击打开也能放。
  const fileMode=!!(window.LynnData&&window.LynnData.fileMode);
  function loadIndex(){
    if(index||Date.now()<retryAfter)return Promise.resolve(index);
    if(!loading)loading=(window.LynnData?window.LynnData.json(INDEX_URL):fetch(INDEX_URL).then(r=>{
      if(!r.ok)throw Error('读音索引暂时不可用');
      return r.json();
    })).then(j=>{index=j;return j;}).catch(()=>{retryAfter=Date.now()+10000;return null;}).finally(()=>{loading=null;});
    return loading;
  }
  const spokenWord=word=>window.VocabUsage?.display(word)||word;
  const fileFor=word=>{if(!index)return null;const hit=index[String(spokenWord(word)).toLowerCase()];const path=typeof hit==='string'?hit:hit?.file||null;return path==='em84eeb8492554774f02.mp3'?path+'?v=occasion-us1':path;};
  function warmAudio(word){
    const path=fileFor(word);if(!path)return null;
    if(warm.has(path)){
      const cached=warm.get(path);
      warm.delete(path);warm.set(path,cached);
      return cached;
    }
    const audio=new Audio('audio/'+path);audio.setAttribute('playsinline','');audio.preload='auto';
    try{audio.load();}catch(_){}
    warm.set(path,audio);
    if(warm.size>48){
      const oldest=[...warm].find(([,cached])=>cached!==player);
      if(oldest)warm.delete(oldest[0]);
    }
    return audio;
  }
  const api={
    stop(){seq++;if(player){try{player.pause();}catch(_){}player=null;}try{window.speechSynthesis?.cancel();}catch(_){}},
    voices(){try{return window.speechSynthesis?.getVoices().filter(v=>/^en/i.test(v.lang))||[];}catch(_){return [];}},
    async prefetch(words){if(fileMode||!words?.length||navigator.connection?.saveData||/2g$/.test(navigator.connection?.effectiveType||''))return;try{if(!index)await loadIndex();words.slice(0,2).forEach(warmAudio);}catch(_){}},
    cacheInfo(){return {indexReady:!!index,warmed:warm.size};},
    async speak(word,options={}){
      api.stop();const token=seq;
      try{
        if(!index&&options.accent!=='en-GB')await loadIndex();
        const path=fileFor(word);
        if(token!==seq)return;
        if(path&&options.accent!=='en-GB'){
          player=warmAudio(word)||new Audio('audio/'+path);player.setAttribute('playsinline','');player.preload='auto';player.playbackRate=options.rate||1;
          try{player.currentTime=0;}catch(_){}
          await player.play();window.WordReport?.heard(word,'本地录音 · '+path.split('/').pop());return;
        }
      }catch(e){if(token!==seq)return;}
      if(token!==seq)return;
      if(!window.speechSynthesis||typeof SpeechSynthesisUtterance!=='function')throw Error('这个浏览器不支持朗读这个词，换 Safari、Chrome 或 Edge 试试～');
      const u=new SpeechSynthesisUtterance(spokenWord(word));u.lang=options.accent||'en-US';u.rate=options.rate||1;
      const voices=api.voices();
      u.voice=window.VocabUsage?.voice(voices,u.lang,options.voiceURI)||voices.find(v=>v.voiceURI===options.voiceURI)||voices.find(v=>v.lang===u.lang)||null;
      u.onstart=()=>window.WordReport?.heard(word,'系统语音 · '+u.lang);window.speechSynthesis.speak(u);
    }
  };
  window.Pronunciation=api;
})();
