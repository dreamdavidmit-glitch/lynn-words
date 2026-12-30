(function (root) {
  'use strict';

  // 正常入口使用下方的 timeline，旧房间预览保留独立内容。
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
  const paperlight = {
    id:'2026.12.26-paperlight',
    version:'2026.12.26 · 一词一信',
    date:'2026年12月26日',
    title:'Lynn，今天的书页里有什么？',
    message:'这次，学完一组就能看到自己第一遍记住了几个词。偶尔，书页里还会夹着一封信。',
    items:[
      {icon:'✉️',title:'一词一信',text:'如果学习卡下方出现小信封，完成当天的新词目标后就能拆开。可以回信，也可以存成图片。离开或刷新后不再保留已拆的信，喜欢的话记得先保存。'},
      {icon:'📖',title:'想起一个词，随手查查',text:'在「我的词本」搜英文或中文，能看到它是哪本书里的词。练习时按 R 重听，按 Shift + R 慢放。'},
      {icon:'🎧',title:'听清了，再去练',text:'在听力的「词表」里查词，能直接试听。点单元和组号就能找到那一组。查词本身不算做题。'},
      {icon:'💌',title:'那句话还找得到',text:'打开留言，点「查找」就能翻看匹配的句子。没找到时，可以再往前翻。'},
      {icon:'🪟',title:'把窗外的风景留给你',text:'在房间的窗景或灯光面板里点「纯净赏景」。拖动画面环顾，轻点一下就能回来。'}
    ],
    signOff:'书签在这里，慢慢来就好。',
    easterEgg:{title:'翻到最后，还有一句话',text:'今天也给自己留一分钟，什么都不背，只看看窗外吧。—— David'}
  };
  // Published milestones, newest first. Group same-day changes into one entry.
  // Keep date keys as Beijing calendar dates, without converting via the device timezone.
  const timeline = [
    {
      day:'2026-12-30', title:'这封信，可以再写一次',
      message:'看见「可以改信了」，点开提醒，再选「改写我的信」。你和 David 都只能看到自己的原信。',
      items:[
        {title:'不急着写完',text:'这次改写不限时。点「稍后」，还会再提醒你。改写页不存草稿，中途退出只保留原信。'},
        {title:'写好了，再亲手封上',text:'点「重新封存我的信」并确认，你的提醒就会停止，信也不能再改了。等两封信都重新封好，到了约定时间，再一起拆开。'},
        {title:'翻照片，记心情',text:'相册里的长配文不会挤歪照片了。快速切换日期时，心情日历会停在你最后选的那一天。'}
      ]
    },
    {
      day:'2026-12-29', title:'下一题，不用往上找',
      message:'听写换题时，播放键会回到眼前。正在输入时，页面不会为了对齐题目打断你。',
      items:[
        {title:'看题默写',text:'在 Care 的「背数学」里，题目直接写成算式。看左边的题，在等号右边写答案。'}
      ]
    },
    {
      day:'2026-12-28', title:'新手教程，只走一遍',
      message:'练完六节或点「跳过教程」，下次就能直达星空。想再练，点小小宇宙首页的「新手教程」。',
      items:[
        {title:'小窝的更新时间线',text:'点日期，翻看以前的变化。打开这页，本次更新的小红点就会消失。'},
        {title:'给留言添个表情',text:'在留言框旁点「表情」，挑一个放进句子里。选好还能接着写，点「回复」才会寄出去。'}
      ]
    },
    {
      day:'2026-12-27', title:'从雪桥走到书桌',
      message:'圣诞的列车开过桥洞，积雪一直铺到书页上。不同节日也有自己的风景，点画面里的信封，就能拆开当天的信。'
    },
    {
      day:'2026-12-26', title:'一词一信',
      message:paperlight.message, items:paperlight.items, signOff:paperlight.signOff
    },
    {
      day:'2026-12-25', title:'可以往前翻的信箱',
      message:'留言里可以往前翻，找到更早的对话。以前已经删掉的消息不会重新出现。'
    },
    {
      day:'2026-12-20', title:'把今天寄给未来',
      items:[
        {title:'每日星球',text:'在小小宇宙里选一天，看看那天留下的回忆。'},
        {title:'时间胶囊',text:'写一封信，放一张照片，约好未来打开它的时间。'},
        {title:'帮词卡纠错',text:'遇到不对的读音、释义或例句，点词卡上的小旗子就能告诉 David。'}
      ]
    },
    {
      day:'2026-12-18', title:'从阳台望向星空',
      message:'阳台的望远镜通往小小宇宙。想翻翻以前的心情，也可以点窗外的月亮。'
    },
    {
      day:'2026-12-14', title:'第一次装扮星球',
      message:'可以在新手教程里试着给星球加上光环，或练习写一封彗星信。练习中的信不会真的寄出去。'
    },
    {
      day:'2026-12-12', title:'日历和床边的灯',
      message:'点心情日历上的日期，能补写那天的心情。房间里也多了一盏床头灯，点一下灯罩，想亮就亮。'
    },
    {
      day:'2026-12-07', title:'小厨房的两副碗筷',
      message:'沿着走廊走进小厨房，试着做一盘番茄炒蛋。想给对方留一份，就在餐桌边点「留给对方」。'
    },
    {
      day:'2026-12-05', title:'听力练习开张了',
      message:'听力和四级单词分开记录。可以一边听，一边写下听到的词，再回头练不熟的那些。'
    },
    {
      day:'2026-11-29', title:'两个人的心情日历',
      message:'点开日历里有颜色的那天，就能读到彼此分享的心情。有话就留一句，没话就让那一天空着。'
    },
    {
      day:'2026-11-26', title:'每天一张小图',
      message:'打卡和背词是两件事。今天不管学了多少，都可以点「今日打卡」收下一张图，还可以给自己设个提醒。'
    },
    {
      day:'2026-11-25', title:'走廊那头是你的房间',
      message:'穿过走廊可以按门铃、在白板上画画，或是一起坐在长椅上看日落。'
    },
    {
      day:'2026-11-16', title:'照片住进了相框',
      message:'相册等照片加载好再显示。没加载出来时，可以点重试，不用重新上传。'
    },
    {
      day:'2026-11-11', title:'小紫怪有了自己的房间',
      message:'从相册里挑一张照片，在房间里留个纪念。心情、惊喜信和私人纪念册也在这一天来到小窝。'
    },
    {
      day:'2026-11-10', title:'能给彼此留言了',
      message:'从这一天起，你和 David 可以在小词窝里互相留言，离线写下的话也可以等联网后再发出去。'
    },
    {
      day:'2026-11-04', title:'给难记的词多一次机会',
      message:'错词有了专门的练习，学习日历和周报也会帮你看见自己慢慢积累的进步。'
    },
    {
      day:'2026-11-03', title:'第一封更新信',
      message:'那时的小窝还很小。第一封信里写着：单词的读音响得更快了，答对以后能自动进入下一题了。'
    }
  ];
  const [latest, ...history] = timeline;
  const dateCode = latest.day.replaceAll('-', '.');
  const release = {
    ...latest, history,
    id:dateCode+'-journal', version:dateCode+' · '+latest.title,
    date:latest.day.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1年$2月$3日'),
    easterEgg:paperlight.easterEgg
  };
  Object.defineProperty(root,'LYNN_RELEASE',{configurable:true,get(){
    if(root.location?.pathname?.endsWith('/room-preview.html'))return previewRelease;
    return release;
  }});
})(typeof window !== 'undefined' ? window : globalThis);
