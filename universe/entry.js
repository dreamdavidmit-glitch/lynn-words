// Only load Three.js and the private client on intentional entry.
// One accessible control for the whole panorama. Shortcuts are sibling buttons.
class WorldPortals extends HTMLElement{
  connectedCallback(){
    if(this.childElementCount)return;
    const source=this.getAttribute('destination')==='care'?'care':'home';
    const care=source==='care';
    const arrow='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6"/></svg>';
    const room=document.createElement(care?'a':'button');
    room.className='room-poster';
    if(care){
      room.href='david-room.html';
      room.classList.add('care-room-link');
    }else{
      room.type='button';
      room.dataset.space='room';
    }
    const owner=care?'David':'Lynn';
    room.setAttribute('aria-label',`进入 ${owner} 的 3D 房间`);
    room.innerHTML=`<span class="portal-title"><small lang="en">${owner}’s Room</small><strong>3D 房间</strong></span>
      <span class="portal-go">进入房间 ${arrow}</span>`;
    this.innerHTML=`<div class="sky-poster">
      <button type="button" class="sky-portal" data-universe="${source}" aria-label="进入小小宇宙">
        <span class="portal-title"><small lang="en">Our Little Universe</small><strong>小小宇宙</strong></span>
        <span class="portal-go">进入宇宙 ${arrow}</span>
      </button>
      <div class="quick-trips">
        <button type="button" data-universe="${source}" data-trip="memories" aria-label="看看回忆"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14"/></svg>看回忆</button>
        <button type="button" data-universe="${source}" data-trip="write" aria-label="写回忆"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4"/></svg>写回忆</button>
      </div>
    </div>`;
    this.prepend(room);
  }
}
customElements.define('world-portals',WorldPortals);
let opening=false;
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-universe]');
  if(!btn||opening)return;
  opening=true;btn.setAttribute('aria-busy','true');
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    const {openUniverse}=await import('./universe.js?v=hands7');
    const deep=btn.dataset.star||location.hash.match(/^#u=([a-z0-9-]{1,48})$/)?.[1];
    const opened=await openUniverse(btn.dataset.universe==='room',deep,btn.dataset.trip);
    if(deep&&!btn.dataset.star&&opened!==false)history.replaceState(null,'',location.pathname+location.search);
  }catch(err){
    console.error('Could not open universe',err);
    window.alert('暂时无法打开小小宇宙，请检查网络后重试。');
  }finally{btn.removeAttribute('aria-busy');opening=false;}
});
document.addEventListener('fullscreenchange',()=>{
  const stage=document.fullscreenElement;
  if(!stage?.classList.contains('room-3d-stage')||stage.querySelector('[data-universe]'))return;
  const button=document.createElement('button');
  button.type='button';button.dataset.universe='room';button.textContent='✧ 小小宇宙';
  button.className='universe-room';
  stage.append(button);
});

// A fragment is resolved only after authentication, and is never sent with the page request.
function checkLink(){
  if(!/^#u=[a-z0-9-]{1,48}$/.test(location.hash))return;
  let attempts=0;
  const task=setInterval(()=>{
    const button=document.querySelector('[data-universe]');
    if(++attempts>90||!location.hash.startsWith('#u=')){clearInterval(task);return;}
    const care=/(care|david-room)\.html$/.test(location.pathname);
    if(button&&(care?sessionStorage.getItem('lynn:careAdminToken'):window.LynnSync?.connected?.())){
      clearInterval(task);button.click();
    }
  },500);
}
checkLink();window.addEventListener('hashchange',checkLink);
