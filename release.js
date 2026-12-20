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
    id:'2026.12.20-folio',
    version:'2026.12.20 · 小窝换新装',
    date:'2026年12月20日',
    title:'Lynn，小紫怪把书桌收拾好啦',
    message:'今天要学的词放在最前面。想歇一会儿，往下就能回房间，或去小小宇宙看看。',
    items:[
      {icon:'📖',title:'一眼找到今天的练习',text:'首页的学习卡上能看到今天的目标和进度。点主按钮开始或继续，旁边就是听力练习。'},
      {icon:'🎧',title:'纠错搬到小旗子那里了',text:'四级词卡右上角有一面小旗。读音、释义或例句不对时，点「纠错」告诉 David。听力词卡也能反馈。'},
      {icon:'💜',title:'Care 里，两圈进度分开看',text:'David 打开概览，就能看到粉色的听力环和紫色的四级环。往下是他的词序、数学和你们的小房间。'}
    ],
    signOff:'书桌收拾好了，今天学几页，由你决定。',
    easterEgg:{title:'书页里夹着一张小纸条',text:'翻到这里啦。今天最喜欢的那个词，要不要留给我？—— David'}
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
