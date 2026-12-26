// Only load Three.js and the private client on intentional entry.
// The whole planet is the universe entry. Room / memory shortcuts are separate controls.
class WorldPortals extends HTMLElement{
  connectedCallback(){
    if(!this.querySelector('.orbit-sky'))this.build();
    const scene=this.closest('.daily-scenes,.care-content');
    if(!scene||!window.ResizeObserver)return;
    // Rejoin the live study meter and the planet after a font, layout or view change.
    this.frame=new ResizeObserver(()=>this.trace(scene));
    for(const node of [document.documentElement,scene,this.querySelector('nest-orbit'),
      this.querySelector('.orbit-sky'),scene.querySelector('progress'),scene.querySelector('.dual-study-rings')]){
      if(node)this.frame.observe(node);
    }
  }
  disconnectedCallback(){
    this.frame?.disconnect();
  }
  trace(scene){
    const thread=this.querySelector('.orbit-course');
    const {x,y,width,height,bottom}=thread.getBoundingClientRect();
    if(!width||!height)return;
    const orb=this.querySelector('nest-orbit').getBoundingClientRect();
    const rail=scene.querySelector('.focus-progress progress');
    const meters=scene.querySelectorAll('.port-ring .track-meter');
    const d=orb.width, cx=orb.left-x+d/2, cy=orb.top-y+d/2;
    const ex=cx-.51*d, ey=cy+.302*d;
    let curve='';
    if(rail){
      const r=rail.getBoundingClientRect();
      const sx=r.right-x, sy=r.top-y+r.height/2;
      const bend=Math.max(12,(ex-sx)*.42);
      curve=`M${sx} ${sy} C${sx+bend} ${sy} ${ex-bend} ${ey+24} ${ex} ${ey}`;
    }else if(meters.length===2){
      const [a,b]=Array.from(meters,n=>n.getBoundingClientRect());
      const ax=a.left-x+a.width/2,bx=b.left-x+b.width/2;
      // The captions can be taller than the rings on narrow screens.
      const [leftTrack,rightTrack]=Array.from(meters,m=>m.parentElement.getBoundingClientRect());
      const base=Math.max(leftTrack.bottom,rightTrack.bottom)-y+7;
      const start=-x-8;
      curve=`M${start} ${base-26} Q${ax-a.width*.6} ${base-2} ${ax} ${base}
        Q${(ax+bx)/2} ${base+12} ${bx} ${base}`;
      if(b.top>=bottom){
        // Follow the outer margin when the two meters stack below the planet.
        const turn=width+8;
        curve+=` C${bx+48} ${base} ${turn} ${base+7} ${turn} ${base-16}
          C${turn} ${base-85} ${turn} ${cy+d*.24} ${cx+d*.44} ${cy+d*.05}`;
      }else{
        const edge=rightTrack.right-x;
        curve+=` Q${edge} ${base+2} ${edge+8} ${base-12}
          C${edge+25} ${base-38} ${ex-24} ${ey+20} ${ex} ${ey}`;
      }
    }
    // Keep the last curve aligned as the viewport scales between observer deliveries.
    const box=`0 0 ${width} ${height}`;
    if(thread.getAttribute('viewBox')!==box)thread.setAttribute('viewBox',box);
    if(thread.firstElementChild.getAttribute('d')!==curve){
      for(const path of thread.children)path.setAttribute('d',curve);
    }
  }
  build(){
    const passenger=this.querySelector('.valley-art,.presence-friend');
    const source=this.getAttribute('destination')==='care'?'care':'home';
    const care=source==='care';
    const arrow='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 16 16 4M5 4h11v11"/></svg>';
    const room=document.createElement(care?'a':'button');
    room.className='orbit-room';
    if(care){
      room.href='david-room.html';
      room.classList.add('care-room-link');
    }else{
      room.type='button';
      room.dataset.space='room';
    }
    const owner=care?'David':'Lynn';
    room.setAttribute('aria-label',`进入 ${owner} 的 3D 房间`);
    room.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 8 9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10"/></svg>3D 房间`;
    this.innerHTML=`<button type="button" class="orbit-sky" data-universe="${source}" aria-label="进入小小宇宙">
        <svg class="orbit-course" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path/><path/></svg>
        <nest-orbit tone="${care?'indigo':'plum'}"></nest-orbit>
        <span class="orbit-caption">小小宇宙 ${arrow}</span>
      </button>
      <div class="orbit-stops" role="group" aria-label="房间和回忆">
        <button type="button" data-universe="${source}" data-trip="memories" aria-label="看看回忆"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h6l3 2 3-2h6v14h-6l-3 2-3-2H3zM12 7v14"/></svg>看回忆</button>
        <button type="button" data-universe="${source}" data-trip="write" aria-label="写回忆"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4"/></svg>写回忆</button>
      </div>`;
    this.querySelector('.orbit-stops').prepend(room);
    if(passenger)this.querySelector('nest-orbit').append(passenger);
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
    const {openUniverse}=await import('./universe.js?v=orbit1');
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
  if(!stage?.classList.contains('room-3d-stage')||stage.querySelector('.universe-room'))return;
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
