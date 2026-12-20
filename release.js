(function (root) {
  'use strict';

  // 每次发布新版本时更新这里，并使用一个从未用过的 id。
  // Lynn 第一次打开新版本会看到更新说明，看过后同一版本不再弹出。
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
    id:'2026.12.20-little-days',
    version:'2026.12.20 · 写给未来的你',
    date:'2026年12月20日',
    title:'Lynn，昨天变成了一颗星球',
    message:'在小小宇宙里，昨天的回忆可以再看一遍，今天的话也可以留到未来再读。',
    items:[
      {icon:'🪐',title:'每日星球',text:'打开小小宇宙里的「每日星球」，选一天看看当时留下的星星。新词数默认只给自己看，想分享时再打开。'},
      {icon:'💌',title:'时间胶囊',text:'写一封信，放一张照片，约好一个北京时间。到那时，对方才可以打开。'},
      {icon:'🎧',title:'读音不对，点一下纠错',text:'在四级或听力词卡上，点读音旁的「纠错」，选出问题就能发给 David。'}
    ],
    signOff:'慢慢学，慢慢收集我们的小日子。',
    easterEgg:{title:'给 Lynn 留了一只暖碗',text:'不用背够多少词，也不用做出满分的菜。今天再忙，也记得给自己留一口热乎的。—— David'}
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
