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
    id:'2026.12.12-calendar',
    version:'2026.12.12 · 日历里的小补记',
    date:'2026年12月12日',
    title:'Lynn，昨天的小事也可以慢慢写',
    message:'在周报里翻到心情日历，点一下想写的那天，就能补记或修改自己的心情。',
    items:[
      {icon:'🔥',title:'接上昨天的火花',text:'昨天在别处背过单词？在学习趋势日历下方补上昨天的词数，就能接续火花。今天的学习目标和复习安排都不会变。'},
      {icon:'🛋️',title:'傍晚的小房间',text:'床头换上了柔软的条纹靠垫，床边添了木纹小圆柜。想看山谷的日落时，选「只留夕阳」就好。'},
      {icon:'🍳',title:'第一道菜，就做番茄炒蛋',text:'从两间房之间的走廊进小厨房。首次有五步指引，可以跳过，也可以随时重开；冰箱、锅和餐桌都能自己操作。'},
      {icon:'🥣',title:'做好的菜，可以主动留一份',text:'把菜放到厨房餐桌，打开「共用餐桌」，点「留给对方」。也可以随菜写一句。对方下次打开餐桌就能领取，不发站外提醒。'},
      {icon:'🌙',title:'中途离开，不用从头做',text:'同一标签页里，出去再回来或刷新，手里的食材还能接着用。横屏时指引留在画面下方，不挡摇杆和锅。'},
      {icon:'🟣',title:'小厨房还是暖暖的紫色',text:'冰箱把手、炉台和锅沿更好认了，盛出来的番茄和炒蛋也能一眼分清。'}
    ],
    signOff:'认真背词，也别忘了好好吃饭。',
    easterEgg:{title:'给 Lynn 留了一只暖碗',text:'不用背够多少词，也不用做出满分的菜。今天再忙，也记得给自己留一口热乎的。—— David'}
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
