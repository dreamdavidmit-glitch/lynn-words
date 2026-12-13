// Only load Three.js and the private client on intentional entry.
let opening=false;
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-universe]');
  if(!btn||opening)return;
  opening=true;btn.setAttribute('aria-busy','true');
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    const {openUniverse}=await import('./universe.js');
    const deep=location.hash.match(/^#u=([a-z0-9-]{1,48})$/)?.[1];
    await openUniverse(btn.dataset.universe==='room',deep);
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
