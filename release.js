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
    id: '2026.11.30-mood-calendar-recap',
    version: '2026.11.29 · 两个人的心情日历',
    date: '2026年11月29日',
    title: 'Lynn，有些日子，我们可以一起记下来',
    message: '有话就留一句，没话就让那一天空着。不是打卡，也不用每天写。',
    items: [
      {icon:'🟣',title:'看一眼 David 在不在',text:'首页有一张独立的 David 在线状态卡，最近出现时间按北京时间显示。'},
      {icon:'💌',title:'随手写一句，分享以后才看得见',text:'David 在关心面板选好并分享的心情，会出现在你的小词窝。你们都可以选「超级累」「有点累」「心情低落」「还可以」「状态很好」或「超开心」，不写字也可以。'},
      {icon:'🗓️',title:'你们看到的是同一份日历',text:'从首页打开，或到「学习周报」找心情日历。可以翻以前的月份，点有颜色的小点那天，看你和 David 各自留下的话。'},
      {icon:'🪻',title:'上次更新：每天一张图，也能给自己留提醒',text:'点「今日打卡」收下当天的图片；也可以按北京时间设置每天的小提醒。'},
      {icon:'🖼️',title:'新照片会在信箱里打个招呼',text:'挂上新的记忆照片，对方会收到提醒，可以直接点开看。上次的开放倒计时已收起，背词和看房间照常。'},
    ],
    signOff:'想写的日子就写，空白的日子也一样算数。'
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
