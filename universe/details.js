import {linkedMood} from './mood-star.js?v=hands7';
import {escape as E,kinds,stamp,names,day} from './world.js?v=sky5';
import {row,button as b,note} from './components.js?v=quiet1';
import {detailExtras} from './journeys.js?v=polish67';
import {list} from './panels.js?v=sky5';
const explanations={
  home:'云层下有一间紫色屋顶的小屋。靠近观测台，沿着山脊降落。',
  mood:'选择月面日期，回看双方已分享的心情。',
  memory:'把旅行、一张照片，或一次没有计划的散步留在这里。',
  knowledge:'一本背完的词书、一次考试，或终于想明白的问题，都值得有一颗星。',
  dawn:'小词窝的第一道光。这里的每颗纪念恒星，都由你们亲手点亮。',
  lynn:'Lynn 的星球。只会展示她主动开放的介绍和装饰。',
  david:'David 的星球。只会展示他主动开放的介绍和装饰。'
};
function story(c,doc,host){
  const el=document.createElement('article');el.className='story';
  const d=doc.detail,mail=['signal','comet'].includes(doc.kind),own=doc.author===c.me;
  const controls=own&&!c.timeline;
  const visible=doc.audience==='private'?'仅自己可见':doc.audience==='shared'?'双方共享':'指定给 '+names[doc.audience];
  el.innerHTML=`<small>${names[doc.author]} · ${stamp(doc.updated)} · ${visible}</small>
    ${doc.kind==='entry'?'<strong>'+E(doc.name)+'</strong>':''}
    ${doc.style.gift?`<div class="gift">✧ ${E(doc.style.gift)}</div>`:''}
    <p>${E(d.text)}</p>
    ${d.url?`<a href="${E(d.url)}" target="_blank" rel="noreferrer noopener">查看相关链接 ↗</a>`:''}
    <div class="attachments"></div>
    ${doc.style.link&&c.find(doc.style.link)?b('open','前往 '+c.find(doc.style.link).name,'star',doc.style.link):''}
    ${controls?row(mail?'':linkedMood(doc)?note('自动同步 · 在小词窝的心情日历编辑这一天。'):b('edit','编辑','edit',doc.id),
      mail||doc.audience==='private'?'':b('revoke','撤回分享','',doc.id),
      b('delete',mail?(doc.delivery>c.now()||!doc.agreed?'取消寄送':'撤回寄件'):'删除','',doc.id,'danger')):''}`;
  host.append(el);
  for(const file of d.files.filter(v=>v!==doc.style.model&&v!==doc.style.texture))c.media(el.querySelector('.attachments'),c.api.file(doc.id,file));
}
export async function inspect(c,obj){
  const key=obj.key||obj.id,real=!obj.base||obj.key,owned=obj.author===c.me;
  const isMail=['signal','comet'].includes(obj.kind),isStar=obj.kind==='star'&&!obj.base;
  const updatable=!c.timeline;
  const head=obj.base?({home:'Main Planet',mood:'Mood Moon',knowledge:'Knowledge Planet',memory:'Memory Planet',dawn:'First Light',haven:'Orbital Station'}[obj.id]||'Personal Planet'):kinds[obj.kind];
  const root=c.show(obj.name,head,
    `<div class="stack"><div id="intro"></div><div id="buttons"></div><div id="stories"></div><div id="related"></div></div>`,'detail');
  c.viewing=key;
  const intro=root.querySelector('#intro'),buttons=root.querySelector('#buttons'),stories=root.querySelector('#stories');
  if(obj.base)intro.innerHTML=note(explanations[obj.id]);
  if(obj.id==='home')buttons.innerHTML=c.simple?b('land','进入小词窝房间','home'):row(b('land','回到 3D 小屋','home'),b('closer','近看','eye'));
  if(obj.id==='mood')buttons.innerHTML=b('mood','选择月面日期','time','','primary');
  if(obj.id==='knowledge')buttons.innerHTML=b('knowledge','查看学习足迹','atlas','','primary');
  if(obj.id==='memory')buttons.innerHTML=row(b('memories','查找回忆','atlas'),updatable?b('new','点亮一颗星','star','star','primary'):'');
  if(obj.kind==='personal'&&owned&&updatable)buttons.innerHTML=b('personal','装扮我的星球','edit');
  const related=c.items().filter(o=>o.kind==='star'&&o.style.region===obj.id);
  if(obj.base&&related.length)root.querySelector('#related').innerHTML='<h3>这个星域</h3>'+list(related);
  if(!c.simple||(!isStar&&!isMail&&obj.kind!=='personal'))detailExtras(c,obj,root);
  if(c.simple&&isStar){
    stories.after(buttons);
    if(c.scene)buttons.innerHTML=b('seeStar','去看看这颗星星','star',key);
  }
  if(!real)return;
  const entries=c.items().filter(x=>x.kind==='entry'&&x.parent===key).sort((a,b)=>a.created-b.created);
  const [doc,...views]=await Promise.all([key,...entries.map(x=>x.id)].map(i=>c.api.item(i)));
  if(!root.isConnected)return;
  if(doc.version!==obj.version){c.closePanel();await c.refresh(true);return;}
  intro.innerHTML=`<div class="meta">${E(doc.event)} · ${E(doc.style.category)} · ${names[doc.author]}</div>
    <div class="tags">${(doc.style.tags||[]).map(t=>'<span>#'+E(t)+'</span>').join('')}</div>`+
    (isMail&&doc.delivery?note('北京时间 '+stamp(doc.delivery)+(doc.agreed?' 送达':' · 等待确认日期')):'');
  if(updatable)buttons.insertAdjacentHTML('beforeend',row(b('pin',doc.pinned?'取消收藏':'收藏','pin',key),
    isStar?b('perspective','添加我的视角','add',key):''));
  if(doc.kind==='wish'&&!doc.style.link&&owned&&updatable)buttons.insertAdjacentHTML('beforeend',b('realize','愿望实现了 · 化为恒星','star',key,'primary'));
  if(doc.kind==='constellation'){
    const ids=[...new Set(doc.style.edges.flat())];
    const members=ids.map(id=>c.find(id)).filter(Boolean);
    root.querySelector('#related').innerHTML='<h3>星座成员</h3>'+list(members);
    if(members.length)buttons.insertAdjacentHTML('beforeend',b('walk','沿星座导览','play',key));
  }
  if(isMail){
    if(!c.settings.reduce)root.animate([{opacity:.25,transform:'translateY(16px)'},{opacity:1,transform:'none'}],{duration:500});
    if(doc.author!==c.me&&!doc.opened&&updatable){
      await c.api.mark(key,'open',true);
      obj.opened=true;c.callout();
    }
  }
  if(!root.isConnected)return;
  const all=[doc,...views];
  const approved=all.filter(x=>x.style.join&&x.audience!=='private');
  const joint=new Set(approved.map(x=>x.author)).size===2;
  if(joint){
    const common=document.createElement('section');common.className='shared';
    common.innerHTML='<h3>共同回忆 · 双方已同意</h3>';stories.append(common);
    approved.forEach(x=>story(c,x,common));
  }
  for(const x of all)if(!joint||!approved.includes(x))story(c,x,stories);
  if(doc.kind==='wish'&&doc.style.link&&!c.find(doc.style.link))stories.append('心愿已实现。');
}
