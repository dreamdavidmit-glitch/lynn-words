(() => {
  window.Duo.request=(path,body)=>{
    if(!window.parent.Duo?.request)throw Error('请从小词窝首页进入听力。');
    return window.parent.Duo.request(path,body);
  };
})();
