// A letter is still an ordinary surprise. Only the gift selects its paper.
// Keep the sender's draft in LynnLetters; never persist the reader's text here.
(function(root) {
  'use strict';
  const stamps = [
    {gift:'🌸', word:'bloom', meaning:'绽放', scene:'dawn', prompt:'想起她最近做到的一件小事，告诉她你看见了什么。'},
    {gift:'🌙', word:'dream', meaning:'好梦', scene:'dusk', prompt:'今晚睡前，你最想和她分享哪一幕？'},
    {gift:'🏡', word:'home', meaning:'家', scene:'room', prompt:'和她在一起，哪个平常的瞬间让你觉得很安心？'},
    {gift:'🕯', word:'glow', meaning:'微光', scene:'letter', prompt:'有哪一刻，是她照亮了你的一天？'}
  ];
  const oldGifts = ['💜','🎁','🍎','🌷','⭐','🧋'];
  // Custom headings travel as two plain lines on the existing letter. Older
  // readers can still show the whole message, with no special rendering needed.
  const customGift='✍️';
  function address(fields) {
    const {body,gift,unlockDate,postWord,postSense}=fields;
    if (gift!==customGift) return {body,gift,unlockDate};
    const title=[postWord.trim(),postSense.trim()].filter(Boolean).join('\n');
    return {body:title+'\n\n'+body.trim(),gift,unlockDate};
  }
  function unfold(letter) {
    const paper=stamp(letter.gift);
    if (letter.gift!==customGift) return {letter,paper};
    const text=letter.body.replace(/\r\n?/g,'\n'), split=text.indexOf('\n\n');
    const title=text.slice(0,split).split('\n');
    if(split<1 || !title[0].trim() || title.length>2 || !text.slice(split).trim()) return {letter,paper};
    return {
      letter:{...letter,body:text.slice(split+2)},
      paper:{...paper,word:title[0],meaning:title[1]||'属于我们的词',custom:true}
    };
  }
  const classic = {word:'', meaning:'惊喜信', scene:'letter', prompt:'想说的话，慢慢写在这里。'};
  const stamp = gift => stamps.find(s => s.gift === gift) || classic;
  const prettyDate = day => String(day).replace(/-/g,' · ');
  const label = s => s.word ? s.word+' · '+s.meaning : s.meaning;
  const formFields = () => `
    <div class="post-choose">
      <i class="post-stamp" aria-hidden="true"></i>
      <label>选一枚邮票
        <select name="gift">
          <optgroup label="一词一信">${stamps.map(s=>`<option value="${s.gift}">${label(s)}</option>`).join('')}</optgroup>
          <option value="${customGift}">自己写一个词</option>
          <optgroup label="经典小礼物">${oldGifts.map(g=>`<option>${g}</option>`).join('')}</optgroup>
        </select>
      </label>
    </div>
    <div class="post-personal" hidden>
      <label>你们的词<input data-letter-heading type="text" name="postWord" placeholder="例如 afterglow" autocomplete="off" dir="auto" disabled required></label>
      <label>你们的解释（可选）<input data-letter-heading type="text" name="postSense" placeholder="这个词，让你想起什么？" autocomplete="off" dir="auto" disabled></label>
    </div>
    <label>写给 Lynn<textarea name="body" rows="4" required></textarea></label>
    <p class="post-caption">从这天起，Lynn 完成当天的新词目标，就能拆信。</p>`;

  function mount(form) {
    const picker = form.elements.gift;
    if (!picker.value) picker.selectedIndex = 0;
    const personal=form.querySelector('.post-personal');
    const change = () => {
      const paper = stamp(picker.value);
      form.dataset.scene = paper.scene;
      personal.hidden=picker.value!==customGift;
      for(const input of personal.querySelectorAll('input')) input.disabled=personal.hidden;
      form.elements.body.placeholder = personal.hidden ? paper.prompt : '那天发生了什么？用你自己的话讲给她听。';
      form.querySelector('.post-stamp').textContent = paper.word ? '' : picker.value;
    };
    picker.addEventListener('change',change);
    form.addEventListener('reset',()=>queueMicrotask(change));
    form.elements.body.addEventListener('input',()=>form.elements.body.setCustomValidity(''));
    form.elements.postWord.addEventListener('input',e=>e.target.setCustomValidity(''));
    const preview=form.querySelector('[data-preview-letter]');
    preview.onclick = () => {
      if (validate(form)) read(address(Object.fromEntries(new FormData(form))),{
        preview:true, onReturn:()=>preview.focus({preventScroll:true})
      });
    };
    change();
  }

  function validate(form) {
    const field = form.elements.body, word=form.elements.postWord;
    word.setCustomValidity(!word.disabled && !word.value.trim() ? '填上想送给她的那个词吧。' : '');
    field.setCustomValidity(field.value.trim() ? '' : '先给 Lynn 写一句话吧。');
    return form.reportValidity();
  }

  // Wrap by grapheme, not UTF-16 units. Export long letters as separate sheets;
  // a single very tall canvas can go blank on small devices.
  function pages(ctx,text) {
    const result=[[]], segmenter=typeof Intl.Segmenter==='function' ?
      new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
    const push=line=>{
      if(result.at(-1).length===13) result.push([]);
      result.at(-1).push(line);
    };
    for(const paragraph of text.split(/\r\n?|\n/)){
      const wide=ctx.measureText(paragraph).width;
      if(wide<=900){push(paragraph);continue;} // Includes empty lines.
      const chars=Array.from(segmenter?.segment(paragraph) || paragraph, item=>item.segment || item);
      const target=Math.min(900,Math.ceil(wide/Math.ceil(wide/900))+32);
      // Probe whole runs, not every prefix. Keep measuring shaped text so
      // kerning and combined glyphs still count, even in a very long word.
      const guess=Math.max(2,Math.ceil(chars.length*target/wide));
      let start=0;
      const fits=end=>ctx.measureText(chars.slice(start,end).join('')).width<=target;
      while(start<chars.length){
        let end=start+1, high=Math.min(chars.length,start+guess);
        while(end<high && fits(high)){
          end=high;
          high=Math.min(chars.length,start+2*(end-start));
        }
        while(high-end>1){
          const mid=Math.floor((end+high)/2);
          if(fits(mid))end=mid;
          else high=mid;
        }
        if(end<chars.length){
          const stop=end;
          while(end>start+1 && (/[，。！？；：、）》」】’”…!?;:,.]/u.test(chars[end]) ||
            /[（《「【‘“]/u.test(chars[end-1]) ||
            /[a-z0-9]/i.test(chars[end-1]) && /[a-z0-9]/i.test(chars[end])))end--;
          if(end===start+1 && stop>start+2)end=stop;
        }
        push(chars.slice(start,end).join(''));start=end;
      }
    }
    return result;
  }

  // Draw on demand. The headline artwork is an existing same-origin illustration,
  // with an ink gradient as a fallback. No remote conversion or upload.
  async function printer(letter,paper) {
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx) throw Error('canvas');
    const ink='50px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.font=ink;
    // A long custom heading belongs on the ruled page, not squeezed into the sky.
    const title=paper.word||'Lynn', sub=paper.word?paper.meaning:letter.gift+'  惊喜信';
    ctx.font='italic 52px Georgia,serif';
    const titleFits=ctx.measureText(title).width<=890;
    ctx.font='32px "Microsoft YaHei",sans-serif';
    const moveTitle=paper.custom && (!titleFits || ctx.measureText(sub).width>890);
    ctx.font=ink;
    const all=pages(ctx,(moveTitle?title+'\n'+sub+'\n\n':'')+letter.body.trim());
    const art=new Image();
    art.src='assets/valley-'+paper.scene+'.webp';
    await art.decode().catch(()=>{});
    return {
      count:all.length,
      draw(index){
        const rows=all[index],w=1080,h=stdHeight(rows.length);
        canvas.width=w; canvas.height=h;
        ctx.fillStyle='#fffbf4';ctx.fillRect(0,0,w,h);
        if(art.naturalWidth && art.naturalHeight){
          const ratio=Math.max(w/art.naturalWidth,380/art.naturalHeight);
          ctx.drawImage(art,(w-art.naturalWidth*ratio)/2,(380-art.naturalHeight*ratio)/2,art.naturalWidth*ratio,art.naturalHeight*ratio);
          ctx.fillStyle='#fffbf4';ctx.fillRect(0,380,w,h-380);
        }else{ctx.fillStyle='#86699e';ctx.fillRect(0,0,w,380);}
        const wash=ctx.createLinearGradient(0,0,w,0);
        wash.addColorStop(0,'#241234f0');wash.addColorStop(.58,'#30184160');wash.addColorStop(1,'#32184414');
        ctx.fillStyle=wash;ctx.fillRect(0,0,w,380);
        ctx.fillStyle='#fff4d8';ctx.font='bold 28px Georgia,serif';ctx.fillText('✦   A WORD FOR LYNN',86,101);
        ctx.fillStyle='white';ctx.font='italic 124px Georgia,serif';ctx.fillText(moveTitle?'Lynn':title,80,247,900);
        ctx.font='38px "Microsoft YaHei",sans-serif';ctx.fillText(moveTitle?'属于我们的词':sub,90,323,900);
        ctx.fillStyle='#987056';ctx.font='32px Georgia,serif';ctx.fillText(prettyDate(letter.unlockDate),90,474);
        ctx.textAlign='right';ctx.fillText(all.length>1?`${index+1} / ${all.length}`:'✧',w-90,474);ctx.textAlign='left';
        ctx.font=ink;ctx.fillStyle='#35253f';ctx.strokeStyle='#ece1de';ctx.lineWidth=2;
        rows.forEach((line,i)=>{
          const y=592+i*90;
          ctx.fillText(line,90,y,900);
          ctx.beginPath();ctx.moveTo(90,y+25);ctx.lineTo(w-90,y+25);ctx.stroke();
        });
        ctx.strokeStyle='#cfbcb3';ctx.strokeRect(34,34,w-68,h-68);
        ctx.fillStyle='#765587';ctx.font='bold 26px Georgia,serif';ctx.fillText('L Y N N ’ S   L I T T L E   W O R L D',90,h-94);
        ctx.font='italic 58px Georgia,serif';ctx.textAlign='right';ctx.fillText('David',w-90,h-94);
        return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('empty')),'image/png'));
      }
    };
  }
  function stdHeight(lines){return Math.max(1200,730+90*lines);}

  function read(source,{preview=false,onReturn}={}) {
    if(document.querySelector('dialog.paper-letter'))return;
    const {letter,paper}=unfold(source), dialog=document.createElement('dialog');
    if (paper.custom) dialog.classList.add('post-custom');
    dialog.classList.add('paper-letter');dialog.dataset.scene=paper.scene;
    dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','post-title');
    dialog.innerHTML=`<div class="post-head"><h2 id="post-title">${preview?'预览 · 还没寄出':'给 Lynn 的信'}</h2><button type="button" aria-label="关闭信笺" data-close autofocus>×</button></div>
      <article class="post-paper" tabindex="0">
        <div class="post-sky"><span>✦ &nbsp; A WORD FOR LYNN</span><strong></strong><b></b><i aria-hidden="true">L</i></div>
        <div class="post-inner"><time></time><p dir="auto"></p><em>David</em></div>
      </article>
      <div class="post-export" hidden>
        <img alt="这页信笺的图片，可长按保存">
        <nav aria-label="信纸翻页"><button type="button" data-prev>上一页</button><span aria-live="polite" tabindex="-1"></span><button type="button" data-next>下一页</button></nav>
      </div>
      <div class="post-actions">${preview?'<button type="button" data-close>继续写信</button>':'<button type="button" data-picture>保存为图片</button><button type="button" data-reply>给 David 回信 →</button>'}</div>
      <div class="post-actions" hidden><button type="button" data-back>返回信笺</button><a download>下载这页</a></div>
      <small role="status"></small>`;
    const find=selector=>dialog.querySelector(selector);
    find('.post-sky strong').textContent=paper.word || 'Lynn';
    find('.post-sky b').textContent=paper.word?paper.meaning:letter.gift+'  惊喜信';
    find('time').textContent=prettyDate(letter.unlockDate);
    find('.post-inner p').textContent=letter.body.trim();
    let url='',index=0,print,reply=false,turn=0;
    const status=find('small'), text=find('article'), view=find('.post-export'), get=find('a');
    const actions=dialog.querySelectorAll('.post-actions');
    const revoke=()=>{if(url)URL.revokeObjectURL(url);url='';};
    function flip(toPicture){
      text.hidden=actions[0].hidden=toPicture;
      view.hidden=actions[1].hidden=!toPicture;
      status.textContent=toPicture?'可以长按图片保存。长信请逐页保存。':preview?'仅你可见。预览不会发送。':'本次打开小词窝期间可以再读。想留久一点，记得保存图片。';
    }
    const prev=find('[data-prev]'),next=find('[data-next]'),button=find('[data-picture]');
    function busy(pending){
      button.disabled=pending;
      prev.disabled=pending || index===0;
      next.disabled=pending || !print || index+1>=print.count;
      view.setAttribute('aria-busy',String(pending));
      get.setAttribute('aria-disabled',String(pending));
      if(pending || !url)get.removeAttribute('href');
      else get.href=url;
    }
    async function picture(to){
      if(button.disabled)return;
      const ticket=++turn, focus=document.activeElement, opening=view.hidden;
      const current=()=>dialog.open && ticket===turn;
      busy(true);
      status.textContent=opening?'在铺好信纸…':`正在准备第 ${to+1} 页…`;
      try{
        print ||= await printer(letter,paper);
        if(!current())return;
        const blob=await print.draw(to);
        if(!current())return;
        const fresh=URL.createObjectURL(blob);
        revoke();url=fresh;
        index=to;
        find('img').src=url;
        get.download='Lynn-'+letter.unlockDate+'-'+(paper.custom?'personal':paper.word||'letter')+'-'+(index+1)+'.png';
        find('nav').hidden=print.count===1;
        find('nav span').textContent=`${index+1} / ${print.count}`;
        flip(true);
        if(print.count===1)status.textContent='手机上也可以长按图片保存。';
        view.scrollTop=0;
      }catch{
        if(current())status.textContent=opening?'图片暂时没做好，信还在。可以重试，或长按正文复制。':'翻页没成功，仍是第 '+(index+1)+' 页。请重试。';
      }finally{
        if(current()){
          busy(false);
          // Keep Enter on the page control, never redirect it to Download.
          if(opening)(view.hidden?button:get).focus({preventScroll:true});
          else if((focus===prev || focus===next) && (document.activeElement===dialog || !dialog.contains(document.activeElement))){
            (focus.disabled?find('nav span'):focus).focus({preventScroll:true});
          }
        }
      }
    }
    if(!preview){
      button.onclick=()=>picture(0);
      prev.onclick=()=>picture(index-1);
      next.onclick=()=>picture(index+1);
      find('[data-back]').onclick=()=>{
        // A late canvas callback must not reopen the picture or win a retry.
        turn++;flip(false);revoke();find('img').removeAttribute('src');
        busy(false);button.focus({preventScroll:true});
      };
      find('[data-reply]').onclick=()=>{reply=true;dialog.close();};
    }
    for(const close of dialog.querySelectorAll('[data-close]'))close.onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>{
      turn++;revoke();dialog.remove();
      if(reply){
        document.querySelector('.message-pill')?.click();
        document.querySelector('.message-compose textarea')?.focus();
      }else onReturn?.();
    },{once:true});
    flip(false);
    document.body.append(dialog);dialog.showModal();
  }

  root.LynnPost={mount,formFields,validate,read,stamp,address,unfold};
})(window);
