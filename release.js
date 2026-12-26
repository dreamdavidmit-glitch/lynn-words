(function (root) {
  'use strict';

  // 每次发布新版本时更新这里，并使用一个从未用过的 id。
  // 首页「更新说明」保留未读标记；主动打开，不在登录时抢焦点。
  const previewRelease = {
    id: '2026.11.18-3d-furniture-wishes',
    version: '2026.11.18 · 房间与留言',
    date: '2026年11月18日',
    title: 'Lynn，来看看新房间吧',
    message: '小紫怪的房间现在只用 3D 打开。沙发和灯已经摆好，挑个位置坐一会儿吧。',
    items: [
      {icon:'🛋️', title:'想添家具，就写个愿望', text:'房间下方有「想添件家具？」。可以写下想要的家具、颜色或位置，管理者会决定用多少星光。确认后的星光扣除会显示在愿望记录里，家具由管理者安排布置。'},
      {icon:'🪟', title:'有夕阳，也有节日窗景', text:'坐在沙发上可以环顾。每盏灯能单独开关，节日当天会换上 3D 布置。相框等你放进自己的照片。'},
      {icon:'💌', title:'留言可以放心慢慢写', text:'正在写的回复会留在当前标签页。刷新或发送失败后可以接着写。'},
      {icon:'🌱', title:'慢网也能接着学', text:'上一轮同步没完成时，新的进度会排队补传。3D 房间滚到附近才加载，练习时会提前准备接下来几个词的读音。'}
    ],
    signOff: '想把这里布置成什么样，可以慢慢告诉我。'
  };
  const release = {
    id:'2026.12.26-keepsake',
    version:'2026.12.26 · 书桌旁的小纸条',
    date:'2026年12月26日',
    title:'Lynn，书签留好了',
    message:'上次背到哪里，回来就从哪里继续。想重看今天的问候或这封信，点学习卡下面的小按钮就好。',
    items:[
      {icon:'📖',title:'想起一个词，随手查查',text:'在「我的词本」搜英文或中文，能看到它是哪本书里的词。练习时按 R 重听，按 Shift + R 慢放。'},
      {icon:'🎧',title:'听清了，再去练',text:'在听力的「词表」里查词，能直接试听。点单元和组号就能找到那一组。查词本身不算做题。'},
      {icon:'💌',title:'那句话还找得到',text:'打开留言，点「查找」就能翻看匹配的句子。没找到时，可以再往前翻。'},
      {icon:'🪟',title:'把窗外的风景留给你',text:'在房间的窗景或灯光面板里点「纯净赏景」。拖动画面环顾，轻点一下就能回来。'}
    ],
    signOff:'书签在这里，慢慢来就好。',
    easterEgg:{title:'翻到最后，还有一句话',text:'今天也给自己留一分钟，什么都不背，只看看窗外吧。—— David'}
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
