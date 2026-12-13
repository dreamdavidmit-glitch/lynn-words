import {button as b} from './components.js?v=quiet1';

// One gesture per step. The target lives in the same component used outside practice.
const tap=(action,text,view,id)=>({selector:'[data-u="'+action+'"]'+(id?'[data-id="'+id+'"]':''),text,view});
const type=(key,text,example)=>({selector:'[name='+key+']',text,example});
const choose=(key,text,value)=>({selector:'[name='+key+']',text,value});
const save=(text)=>({selector:'[type=submit]',text,view:'save'});
const explore=tap('explore','点首页的「自由探索」，打开更多工具。','explore');
const more=tap('more','点右上角「更多」。','more');
const title=(text,example)=>type('name',text,example);
const body=(text,example)=>type('text',text,example);
export const lessons={
  personal:['装扮我的星球',[
    tap('personal','跟着金色边框，点「我的星球」。','personal'),
    {selector:'.swatches button',text:'选一个喜欢的主题，看看星球怎么变。'},
    tap('switchRings','点「星环」，试着给星球加上或取下光环。'),
    tap('switchMoons','点「卫星」，看看星球身边有什么变化。'),
    title('把星球换个名字。也可以直接用示例。','紫藤星'),
    choose('audience','在「可见范围」选「仅自己可见」。','private'),
    save('点「保存星球」。正式保存后，再点「我的星球」就能修改。')
  ]],
  planet:['建造一颗新行星',[
    explore,tap('build','在下方点「建造」。','build'),
    tap('new','在「添加天体或装饰」里点「行星」。','planet','planet'),
    tap('suggest','点「取名灵感」，让系统给它起个名字。'),
    choose('region','把「所属星域」选成「心情月球」，决定它出现在哪里。','mood'),
    choose('material','在「表面材质」里选「冰川」。','ice'),
    tap('rollRing','点星环按钮，给它生成一圈星环。'),
    save('点「确认创建」。位置可以交给系统安排。')
  ]],
  star:['写下回忆，再找到它',[
    tap('memories','点「看看回忆」。这里也能写新故事。','memories'),
    tap('new','点「写一段回忆」。','star','star'),
    title('给这件小事起个名字。','一起看晚霞'),
    body('在「想记住的事」里写一句话。','放学时，云朵被夕阳染成了淡紫色。'),
    tap('sample','点「添加照片」。练习会放入一张示例图，平时可以从相册选。'),
    choose('audience','试着选「双方共享」。正式共享后，对方也能读到故事。','shared'),
    save('点「创建星星」。纪念日期默认为今天，以后可以改。'),
    tap('memories','星星放好了。再点「看看回忆」找回刚写的故事。','memories'),
    {selector:'.memory-item',text:'点刚才起的名字，就能重新读到它。',view:'story'},
    {selector:'.panel-home',text:'看到了吗？点「主页」回到星空。',view:'home'}
  ]],
  comet:['定时寄信和取消寄送',[
    more,tap('new','点「写彗星信」。','comet','comet'),
    title('给信写一个标题。','给明天的你'),
    choose('mode','把「投递方式」从「现在送达」改为「指定日期」。','date'),
    type('deliver','选一个未来的北京时间，或用明天的示例时间。','tomorrow'),
    body('写下到那一天想让对方读到的话。','想把今天看到的晚霞分享给你。'),
    save('核对收件人，点「确认寄出」。这封练习信不会真的寄出。'),
    more,tap('mail','点「收到的星光与信件」，这里也能查寄件。','mail'),
    {selector:'#letters .result',text:'在「我的寄件」里点刚写的信，查看送达时间。',view:'letter'},
    tap('delete','还没送达的信可以取消。点「取消寄送」试试。','cancel')
  ]],
  signal:['送一束星光',[
    tap('new','想现在说一句话？点首页的「送束星光」。','signal','signal'),
    title('给这束光起一个标题。','一小束晚霞'),
    body('写下想送出的话。','今天也辛苦啦。'),
    save('点底部「送给」按钮。收到的星光也可以在信箱里打开。')
  ]],
  co:['一起看星空',[
    explore,tap('mode','点右上角的指南针，打开「探索模式」。','modes'),
    tap('invite','在「共同探索」点邀请。只有对方同意后才会共享镜头。','accepted'),
    tap('follow','假设对方已同意。点「跟随对方」，一起看同一片星空。','follow'),
    tap('leave','点「退出共同探索」，镜头共享就会停止。','home')
  ]],
  settings:['调整动画和提醒',[
    more,tap('settings','点「偏好与减少动态效果」。','settings'),
    choose('reduce','点「减少动态效果」，切换镜头动画。'),
    choose('quiet','点「关闭星光动画和提醒」，切换提醒。'),
    tap('savePref','点「保存设置」。练习不会改动你的偏好。','home')
  ]]
};
export function tutorials(c){
  return {
    menu(){
      c.show('新手教程','动手练习',`<div class="stack menus"><p>跟着金色边框试一遍。练习不会保存或发送。</p>
        ${b('lesson','从头练习','play','practice','primary')}
        ${Object.entries(lessons).map(([id,[name]])=>b('lesson',name,'',''+id)).join('')}</div>`,'tutorial');
    },
    start(kind){if(kind==='practice'||Object.hasOwn(lessons,kind))return c.replayIntro(kind);}
  };
}
