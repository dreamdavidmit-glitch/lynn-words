// Only load Three.js and the private client on intentional entry.
// The whole planet is the universe entry. Room / memory shortcuts are separate controls.
class WorldPortals extends HTMLElement{
  connectedCallback(){
    if(!this.querySelector('.orbit-sky'))this.build();
    const scene=this.closest('.daily-scenes,.care-content');
    if(!scene)return;
    const rail=scene.querySelector('.focus-progress progress');
    if(rail){
      // The lightweight planet may upgrade after this host on a cold load.
      customElements.whenDefined('nest-orbit').then(()=>{
        if(this.isConnected&&scene.contains(rail))this.travel(rail);
      });
      this.earned=new MutationObserver(()=>this.travel(rail));
      this.earned.observe(rail,{attributes:true,attributeFilter:['max','value']});
    }
    if(!window.ResizeObserver)return;
    // Rejoin the live study meter and the planet after a font, layout or view change.
    // Window width affects the edge curve; the document's full height does not.
    // Avoid re-measuring the orbit whenever the mailbox or report grows.
    this.queueTrace = () => {
      if (this.traceFrame) return;
      this.traceFrame=requestAnimationFrame(()=>{
        this.traceFrame=0;
        if(this.isConnected)this.trace(scene);
      });
    };
    window.addEventListener('resize',this.queueTrace);
    this.frame=new ResizeObserver(this.queueTrace);
    for(const node of [scene.querySelector('.presence-card,.learning-focus'),this.querySelector('nest-orbit'),
      this.querySelector('.orbit-sky'),this.querySelector('.orbit-stops'),rail,scene.querySelector('.dual-study-rings'),
      ...this.querySelectorAll('.atlas-token')]){
      if(node)this.frame.observe(node);
    }
  }
  disconnectedCallback(){
    this.frame?.disconnect();
    if(this.queueTrace)window.removeEventListener('resize',this.queueTrace);
    cancelAnimationFrame(this.traceFrame);
    this.traceFrame=0;
    this.earned?.disconnect();
  }
  // The illustrated stops use the same map as the planet. Track the unanimated
  // anchors, never the hovered artwork, so pointer motion cannot move a target.
  route(orb,meters) {
    const map=this.querySelector('.atlas-route');
    const {left,top,width:w,height:h}=map.getBoundingClientRect();
    if(!w||!h)return;
    const ports=Array.from(this.querySelectorAll('.atlas-token'),el=>{
      const r=el.getBoundingClientRect();
      return [r.left-left+r.width/2,r.top-top+r.height/2].map(Math.round);
    });
    if(ports.length<3)return;
    const [[ax,ay],[bx,by],[cx,cy],[dx,dy]=[]]=ports;
    const point=(x,y)=>Math.round(x)+' '+Math.round(y);
    let path;
    if(top>=orb.bottom){
      // On a phone the journey unfolds below the lesson. Follow the free
      // outside margin until clear of both the action row and the meters.
      const edge=Math.min(document.documentElement.clientWidth-left-3,w+10);
      const start=meters.length===2
        ?point(edge-7,Math.max(...Array.from(meters,m=>m.parentElement.getBoundingClientRect().bottom))-top+3)
        :point(orb.right-left-orb.width*.05,orb.top-top+orb.height*.42);
      const [ex,ey]=ports.at(-1);
      path='M'+start+' C'+point(edge,meters.length===2?-12:orb.bottom-top)+' '+point(edge,ey-15)+' '+point(ex,ey);
      for(let i=ports.length-1;i>0;i--){
        const [x,y]=ports[i], [u,v]=ports[i-1], gap=(x-u)*.43;
        path+=' C'+point(x-gap,y)+' '+point(u+gap,v)+' '+point(u,v);
      }
      path+=' Q'+point(ax/2,ay)+' '+point(-16,ay+18);
    }else{
      // A loose elliptical path through all four stops, behind the planet.
      const ex=dx??w*.86, ey=dy??h*.25;
      path='M'+point(ax,ay)+
        ' C'+point(ax+w*.18,-h*.04)+' '+point(ex-w*.21,-h*.05)+' '+point(ex,ey)+
        ' C'+point(w*1.04,ey+h*.13)+' '+point(w*1.02,cy-h*.13)+' '+point(cx,cy)+
        ' C'+point(cx-w*.14,h*1.01)+' '+point(bx+w*.25,h)+' '+point(bx,by)+
        ' C'+point(bx-w*.2,by-h*.09)+' '+point(ax-w*.14,ay+h*.16)+' '+point(ax,ay);
    }
    if(map.firstElementChild.getAttribute('d')!==path){
      for(const stroke of map.children)stroke.setAttribute('d',path);
    }
  }
  // The existing progress element is the only source. Project its position
  // onto the near half of the 358×64.6 ring in nest-orbit's 360-unit drawing.
  travel(rail) {
    if(!rail||rail.position<0)return;
    const fraction=rail.position;
    const height=x=>64.6*Math.sqrt(1-(x/358)**2);
    const at=t=>-216+382*t;
    const x=at(fraction), y=height(x);
    const tilt=-17*Math.PI/180, c=Math.cos(tilt), s=Math.sin(tilt);
    const globe=this.querySelector('nest-orbit');
    globe.style.setProperty('--landing-x',(50+(x*c-y*s)/3.6).toFixed(2)+'%');
    globe.style.setProperty('--landing-y',(50+(x*s+y*c)/3.6).toFixed(2)+'%');
    globe.toggleAttribute('data-arrived',fraction===1);
    const band=globe.querySelector('.orbit-tilt');
    if(!band)return;
    let trail=band.querySelector('.atlas-trail');
    if(!trail){
      const dots=[.25,.5,.75].map(at).map(a=>`M${a} ${height(a)-6}l4 6-4 6-4-6Z`).join('');
      band.insertAdjacentHTML('beforeend',`<path class="atlas-trail"/><path class="atlas-lights" d="${dots}"/>`);
      trail=band.querySelector('.atlas-trail');
    }
    trail.setAttribute('d',fraction?`M${at(0)} ${height(at(0))}A358 64.6 0 0 0 ${x} ${y}`:'');
  }
  trace(scene){
    const thread=this.querySelector('.orbit-course');
    const {x,y,width,height,bottom}=thread.getBoundingClientRect();
    if(!width||!height)return;
    const orb=this.querySelector('nest-orbit').getBoundingClientRect();
    const rail=scene.querySelector('.focus-progress progress');
    const meters=scene.querySelectorAll('.port-ring .track-meter');
    this.route(orb,meters);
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
      room.href='david-room.html'+(window.LynnFestivals?.previewQuery?.()||'');
      room.classList.add('care-room-link');
    }else{
      room.type='button';
      room.dataset.space='room';
    }
    const owner=care?'David':'Lynn';
    room.setAttribute('aria-label',`进入 ${owner} 的 3D 房间`);
    const stop=label=>`<span class="atlas-token" aria-hidden="true"></span><span>${label}</span>`;
    room.innerHTML=stop('3D 房间');
    this.innerHTML=`<button type="button" class="orbit-sky" data-universe="${source}" aria-label="进入小小宇宙">
        <svg class="orbit-course" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path/><path/></svg>
        <nest-orbit tone="${care?'indigo':'plum'}"></nest-orbit>
        <span class="orbit-caption">小小宇宙 ${arrow}</span>
      </button>
      <div class="orbit-stops" role="group" aria-label="小宇宙里的去处">
        <svg class="atlas-route" aria-hidden="true" focusable="false"><path/><path/></svg>
        <button type="button" data-universe="${source}" data-trip="memories" aria-label="看看回忆">${stop('看回忆')}</button>
        <button type="button" data-universe="${source}" data-trip="write">${stop('写回忆')}</button>
      </div>`;
    const stops=this.querySelector('.orbit-stops');
    stops.prepend(room);
    // Reuse the authenticated paired-capsule dialog; no polling or preview
    // of a personal message is needed to draw the destination.
    if(window.Duo?.twins&&window.Duo?.request&&(care||window.LynnSync?.connected?.())){
      const pair=document.createElement('button');
      pair.type='button';
      pair.className='orbit-pair';
      pair.setAttribute('aria-haspopup','dialog');
      pair.setAttribute('aria-label','双人胶囊，写给未来的我们');
      pair.innerHTML=stop('双人胶囊');
      pair.addEventListener('click',()=>window.Duo.twins());
      stops.append(pair);
    }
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
    const {openUniverse}=await import('./universe.js?v=flow70');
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
