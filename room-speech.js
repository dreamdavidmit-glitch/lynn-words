const liveMs=6000;
export function mountRoomSpeech({stage,hud,tools,send,retry}){
  const own=document.createElement('p'),peer=document.createElement('p');
  own.className='room-speech-bubble room-speech-self';
  peer.className='room-speech-bubble room-speech-peer';
  own.hidden=peer.hidden=true;
  own.setAttribute('aria-live','polite');
  peer.setAttribute('aria-live','polite');
  hud.append(own,peer);
  const button=document.createElement('button');button.className='room-light-trigger room-speech-trigger';button.type='button';button.textContent='说句话';
  tools.append(button);
  const dialog=document.createElement('dialog');dialog.className='room-speech-dialog';dialog.setAttribute('aria-label','发一条房间气泡');
  dialog.innerHTML='<form><header><strong>说句话</strong><button data-speech-close type="button" aria-label="关闭">×</button></header><p>只给同一房间里的人看，几秒后就散了。</p><label>房间气泡<textarea name="speech" rows="2" maxlength="180" placeholder="想说什么？"></textarea></label><div class="room-speech-actions"><button type="submit">发送</button><button type="button" data-speech-retry hidden>重试</button></div><p role="status"></p></form>';
  stage.append(dialog);
  const form=dialog.querySelector('form'),input=form.elements.speech,status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]'),retryButton=form.querySelector('[data-speech-retry]');
  let mine=null,theirs=null,pending=false;
  const close=()=>{if(dialog.open)dialog.close();};
  dialog.querySelector('[data-speech-close]').onclick=close;
  dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
  button.onclick=()=>{if(!dialog.open){dialog.showModal();input.focus({preventScroll:true});}};
  form.onsubmit=e=>{
    e.preventDefault();if(pending)return;
    const text=input.value.replace(/\s+/g,' ').trim();
    if(!text||[...text].length>90){status.textContent='写 1–90 字就好。';return;}
    send(text);
  };
  retryButton.onclick=retry;
  const val=message=>({id:message.id,text:message.text,until:performance.now()+Math.min(liveMs,Math.max(0,message.ttl))});
  const set=(node,m,prefix)=>{const s=prefix+m.text;if(node.textContent!==s)node.textContent=s;};
  return {
    own(message){
      pending=false;input.value='';status.textContent='';
      if(message.ttl>0&&message.text){mine=val(message);set(own,mine,'你：');close();}
      else status.textContent='这条气泡已过期，可以重新写一句。';
    },
    receive(message){if(!message){theirs=null;return;}if(theirs?.id!==message.id){theirs=val(message);set(peer,theirs,'');}},
    state(s){
      pending=s.pending;input.readOnly=s.pending;submit.disabled=s.pending;retryButton.hidden=!s.pending||!s.failed;
      if(s.pending)status.textContent=s.failed?'还没收到回执，文字已保留。可重试。':'正在发送…';
    },
    position(point){
      const now=performance.now(),left=mine?.until-now,right=theirs?.until-now;
      own.hidden=!(left>0);peer.hidden=!(right>0&&point);
      if(left>0)own.style.opacity=String(Math.min(1,left/720));
      if(right>0&&point){
        peer.style.left=Math.max(14,Math.min(86,point.x))+'%';
        peer.style.top=Math.max(18,Math.min(88,point.y))+'%';
        peer.style.opacity=String(Math.min(1,right/720));
      }
    },
    destroy(){dialog.remove();button.remove();own.remove();peer.remove();}
  };
}
