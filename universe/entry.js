// Only load Three.js and the private client on intentional entry.
// One accessible control for the whole panorama. Shortcuts are sibling buttons.
class UniverseGate extends HTMLElement{
  connectedCallback(){
    if(this.childElementCount)return;
    const source=this.getAttribute('destination')==='care'?'care':'home';
    this.innerHTML=`<button type="button" class="sky-portal" data-universe="${source}" aria-label="进入小小宇宙星图">
        <span class="portal-title"><small><i></i>小小宇宙</small><strong lang="en">Our Little <em>Universe</em></strong></span>
        <span class="portal-go">进入星图 <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 10h14m-6-6 6 6-6 6"/></svg></span>
      </button>
      <div class="quick-trips">
        <button type="button" data-universe="${source}" data-trip="launch" aria-label="直接驾驶飞船"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 10 16-6-6 16-3-7zM11 13l9-9"/></svg>开飞船</button>
        <button type="button" data-universe="${source}" data-trip="beach" aria-label="直接降落 Iris Bay 海岸"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 15h20M6 15a6 6 0 0 1 12 0M5 19h14M12 3v2M4 6l1.6 1.6M20 6l-1.6 1.6"/></svg>去海岸</button>
      </div>`;
  }
}
customElements.define('universe-gate',UniverseGate);
let opening=false;
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-universe]');
  if(!btn||opening)return;
  opening=true;btn.setAttribute('aria-busy','true');
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    const {openUniverse}=await import('./universe.js?v=orbit3');
    const deep=location.hash.match(/^#u=([a-z0-9-]{1,48})$/)?.[1];
    await openUniverse(btn.dataset.universe==='room',deep,btn.dataset.trip);
    if(deep)history.replaceState(null,'',location.pathname+location.search);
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
