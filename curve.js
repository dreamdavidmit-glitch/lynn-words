// Optional local preference. No extra fields in a saved learning record.
(function(root){
  'use strict';
  const key=document.currentScript?.dataset.profile==='david'?'cx:curve-v1':'lynn:curve-v1';
  let enabled=false;
  const sync=()=>{try{enabled=localStorage.getItem(key)==='on';}catch{enabled=false;}};
  sync();root.addEventListener('storage',e=>{if(e.key===key||!e.key)sync();});
  function risk(w,reason,slow){
    const misses=(w.wrong||0)+2*(w.lapses||0);
    const history=misses/(misses+(w.correct||0)+5);
    const confused=Object.values(w.confusions||{}).some(v=>v>=2);
    return Math.min(1,history*.72+(confused ? .18:0)+(slow||reason==='slow'||w.slowStreak>0 ? .24:0)+
      (reason==='spell' ? .23:reason==='meaning' ? .15:0)+Math.min(.24,(w.errorStreak||0)*.12));
  }
  function interval(w,days,reason,slow){
    if(!enabled||days<3)return days;
    // Tighten a risky interval by at most 40%; stable words keep their original schedule.
    return Math.max(2,Math.round(days*(1-.40*risk(w,reason,slow))));
  }
  function priority(w,reason){return enabled?Math.round(110*risk(w,reason,false)):0;}
  root.DuoCurve={risk,interval,priority,get enabled(){return enabled;}};
  if(!root.Duo)return;
  root.Duo.curve=()=>{
    const {modal,node,button,status}=root.Duo;
    const body=modal('智能遗忘曲线'),hint=status();
    const toggle=button('',()=>{
      const next=!enabled;
      try{localStorage.setItem(key,next?'on':'off');sync();if(enabled!==next)throw Error();}
      catch{hint.textContent='本机设置未保存，请检查浏览器存储权限。';return;}
      paint();hint.textContent=enabled?'从下一次独立复习开始。':'已恢复原节奏，原有日期不动。';
      root.Duo.onCurve?.();
    },true);
    function paint(){
      toggle.textContent=enabled?'已开启 · 切回原节奏':'开启智能复习';
      toggle.setAttribute('aria-pressed',String(enabled));
    }
    paint();
    body.append(node('p','反复混淆、拼写出错或回想偏慢的词，下一次会靠前一点。稳定的词按原节奏复习。'),toggle,hint);
    const source=root.Duo.forecast?.();
    if(source){
      const rows=Object.values(source.words).filter(w=>w.due);
      const counts=Array.from({length:7},(_,i)=>rows.filter(w=>i?w.due===source.days[i]:w.due<=source.days[0]).length);
      const card=node('article');card.append(node('strong',source.title+' · 七天到期预告'));
      const max=Math.max(...counts,1);
      counts.forEach((n,i)=>{
        const row=node('div',null,'duo-row'),meter=node('meter');meter.max=max;meter.value=n;
        const date=i===0?'今天':source.days[i].slice(5);
        meter.setAttribute('aria-label',date+'到期');meter.style.cssText='flex:1;min-width:32px';
        row.append(node('small',date),meter,node('small',n+' 词'));card.append(row);
      });
      const reasons={拼写:0,词义混淆:0,反应偏慢:0,反复遗忘:0};
      for(const [id,w] of Object.entries(source.words)){
        if(!w.due||w.due>source.days[6])continue;
        const mark=source.hard?.[id]?.r;
        if(mark==='spell')reasons.拼写++;
        else if(mark==='meaning'||Object.values(w.confusions||{}).some(n=>n>=2))reasons.词义混淆++;
        else if(mark==='slow'||w.slowStreak)reasons.反应偏慢++;
        else if(w.lapses>=2||w.errorStreak>=2)reasons.反复遗忘++;
      }
      const signals=Object.entries(reasons).filter(([,n])=>n).map(([label,n])=>label+' '+n);
      if(signals.length)card.append(node('p','值得回看 · '+signals.join(' / ')));
      else card.append(node('small','目前没有明显的反复难点。'));
      if(counts[0]>10)card.append(node('small','不用一次清空，先做一组 10 词就好。'));
      body.append(card,node('small','今天含此前到期项，不含临时回想。日期预告来自已有进度，不是记忆率。'));
    }
    body.append(node('small','只在此浏览器生效。开启或关闭都不重排旧日期；答错修正和刚看过答案的练习不拉长间隔。'));
  };
})(window);
