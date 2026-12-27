// Small, deterministic cut-paper illustrations. No photos, fonts or requests.
// The two panes share a skyline. In the letter, the firework, flight or lantern
// lives in the open space between the lit windows.
const range = (n, draw) => Array.from({length:n}, (_,i) => draw(i)).join('');
const at = (x,y,scale=1) => `translate(${x} ${y}) scale(${scale})`;
const warm = turn => turn === 'spring' || turn === 'feast';
const svg = (box,body) => `<svg viewBox="${box}" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const twinkle = '<path d="M0 -9Q1 0 6 0Q0 1 0 9Q-1 0-6 0Q0-1 0-9Z" fill="currentColor"/>';
const plane = `<g stroke="#ad5970" stroke-width=".9" stroke-linejoin="round">
  <path d="M-29-14 34-10-16 4Z" fill="#fff8eb"/><path d="M-16 4 34-10-9 16Z" fill="#db817e"/>
  <path d="M-11 5-9 16-4 8Z" fill="#904569"/><path d="M-11 5 34-10 7 21Z" fill="#ffe6aa"/>
  <path d="M-8 6 26-6 7 19Z" fill="#fffdf0" stroke="none"/></g>`;

function lantern(prefix){
  return `<defs><radialGradient id="${prefix}-silk" cx=".4" cy=".47" r=".62">
    <stop stop-color="#ffc65d"/><stop offset=".38" stop-color="#ff7746"/>
    <stop offset=".75" stop-color="#e53637"/><stop offset="1" stop-color="#951937"/></radialGradient></defs>
    <g id="${prefix}-lantern">
     <path d="M0 0v18m-11 7q11-16 22 0" stroke="#ffda82" stroke-width="1.5" fill="none"/>
     <circle r="3.3" fill="#ffda94"/><circle cy="10" r="2" fill="#fff5c1"/>
     <ellipse cy="39" rx="29" ry="23" fill="url(#${prefix}-silk)" stroke="#ffd288" stroke-width="1.5"/>
     <path d="M-10 18C-28 25-28 52-10 60M10 18C28 25 28 52 10 60M-5 18Q-14 39-5 61M5 18Q14 39 5 61" stroke="#ffce7d" stroke-width=".95" opacity=".83" fill="none"/>
     <path d="M-14 18h28M-14 60h28" stroke="#9d2530" stroke-width="7"/>
     <path d="M-14 15h28M-14 21h28M-14 57h28M-14 63h28" stroke="#ffdc89" stroke-width="1.9"/>
     <path d="M0 64v13" stroke="#ffd787" stroke-width="2"/><path d="m-4 76-2 21h12L4 76Z" fill="#eb423a"/>
     <path d="M-1 75-2 95M2 75l1 23" stroke="#ff8960" stroke-width="1.5"/><circle cy="73" r="3.8" fill="#ffe297"/>
     <g transform="translate(0 39)" color="#fffcd9">${twinkle}</g>
    </g>`;
}

function burst(x,y,r,colour,slot) {
  const trail = (count,length,offset) => range(count,i => {
    const a=(i/count+offset)*2*Math.PI, d=length*(.74+(i*17%19)*.014);
    const X=Math.round(Math.cos(a)*d), Y=Math.round(Math.sin(a)*d);
    return `M${Math.round(X*.21)} ${Math.round(Y*.21)}Q${Math.round(X*.73)} ${Math.round(Y*.68)} ${X} ${Y+10}`;
  });
  const lines=trail(31,91,0);
  return `<g transform="${at(x,y,r/100)}" style="--delay:${slot*0.32}s"><g class="year-burst" fill="none" stroke-linecap="round">
    <path d="${lines}" stroke="${colour}" stroke-width="1.9" opacity=".92"/>
    <path d="${lines}" stroke="#fff8dd" stroke-width="2.4" stroke-dasharray="1 5 2 14 1 30" opacity=".88"/>
    <path d="${trail(17,62,.01)}" stroke="#ffda86" stroke-width="2.5" stroke-dasharray="9 6 2 8"/>
    <g color="#fff6e3" transform="scale(2)">${twinkle}</g>
  </g></g>`;
}

const petals = `<path d="M0 1C-28-19-3-33 1-9C8-35 31-9 6-3C32-9 23 19 4 5C20 29-13 27-2 6C-21 22-27-5 0 1" fill="#ffb790"/>
  <circle r="5" fill="#b83944"/><circle r="2.6" fill="#ffe69f"/>`;
const blossom = `<path d="M0 101Q61 54 131 50l33-18M50 72Q71 57 71 24l16-19M112 53l46 19 36-6" fill="none" stroke="#742749" stroke-width="4"/>
   ${[[30,82,.82],[55,49,.82],[79,15,.56],[93,58,1],[132,45,.58],[167,72,.78],[172,20,.42]].map(([x,y,k])=>`<g transform="${at(x,y,k)}">${petals}</g>`).join('')}`;

export function ornament(turn, owner, springDay) {
  let far, near;
  if(warm(turn)) {
    far=`<g transform="translate(-261 -73) rotate(-10)">${blossom}</g>`;
    near=`<defs>${lantern('yl-orb')}</defs><g class="year-lanterns">
      <use href="#yl-orb-lantern" transform="translate(55 52) scale(.66)"/>
      <path d="M55 52Q87 71 135 20Q177 41 206-8Q230 17 262-35" stroke="#ffe292" stroke-width="2.5" fill="none"/>
      <path d="M55 52Q87 71 135 20Q177 41 206-8Q230 17 262-35" stroke="#fff3b7" stroke-width="5.4" stroke-linecap="round" stroke-dasharray=".1 18" fill="none"/>
      <use href="#yl-orb-lantern" transform="${at(135,20,1.28)}"/><use href="#yl-orb-lantern" transform="${at(206,-8,.85)}"/></g>
      <g transform="${at(-113,98,.84)}">${petals}</g><g transform="${at(-82,121,.46)}">${petals}</g>`;
  } else if(turn==='dawn') {
    far=`<g fill="#924270" stroke="none"><path d="M-260-125q16-8 28 0 9-16 30-16-21 4-27 23-17-12-31-7M-193-177q13-5 25 3 5-13 23-15-16 6-20 22-12-10-28-10M142-163q15 0 21 9 8-8 27-8-22 6-26 15-9-10-22-16"/></g>`;
    near=`<path d="M-170 108Q-43 143 83 73C210-3 65-34 82 36Q89 74 149 38" stroke="#ffda89" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 8" fill="none"/><g transform="translate(159 29) rotate(-13) scale(1.68)">${plane}</g>`;
  } else {
    far=burst(-126,-153,99,'#ffbf65',0)+burst(129,-116,84,'#ffbfec',1);
    near=`<path d="M-102 113 Q-12 96 121 30" fill="none" stroke="#ffe0a3" stroke-dasharray=".1 16" stroke-linecap="round" stroke-width="4"/>
      <g color="#fff0bb" transform="${at(131,24,2.2)}">${twinkle}</g>`;
  }
  if (turn==='spring' && springDay===1) near+=`<g transform="translate(-21 98) rotate(22) scale(.75)">${packet}</g>`;
  if (springDay===2) near+=`<path d="M-141 147Q-2 122 92 72" stroke="#ffcf87" stroke-width="5" stroke-dasharray="5 12" stroke-linecap="round"/>`;
  if (springDay===3) near=`<g transform="translate(83 81) rotate(-12) scale(1.15)">${sleepyCat}</g>`;
  if (turn==='night') {
    far=`<path d="M-210 4Q-24-240 159-157" stroke="#fee1b391" stroke-width="1.7" fill="none" stroke-dasharray="4 9"/>`;
    near+=`<g color="#ffcf69" transform="translate(42 99) scale(2.6)">${twinkle}</g>`;
  }
  if (owner && turn==='dawn') near='<g transform="translate(80 -30) scale(-1 1) rotate(34)">'+near+'</g>';
  return [svg('-180 -180 360 360',far),svg('-180 -180 360 360',near)];
}

// Each house has its own roof and window colour, facing its neighbour.
function cottage(id,side,spring) {
  const blue=side==='west', p=blue?'#454584':'#813c69', q=blue?'#574c98':'#a84d63';
  const eave = spring ? 'M-61 5Q-46 9-24-20L-6-15 39-4Q55 4 63-5Q63 10 38 11L-50 14Z' :
    'M-58 11-25-22 30-18 58 10Z';
  const glass=`<rect width="15" height="24" rx="1" fill="url(#${id}-pane)" stroke="#43234c" stroke-width="2"/><path d="M7 0v24M0 11h15" stroke="#99434a" stroke-width="1.6"/><path d="M-2 24h19" stroke="#ffd6a2" stroke-width="3"/>`;
  return `<g id="${id}-${side}">
    <g class="year-smoke" fill="url(#${id}-mist)">
      <path d="M20-29C10-50 32-50 19-64S7-82 16-97C13-69 58-70 32-47Q21-38 24-29Z"/>
      <path d="M24-33C22-41 45-51 40-63C48-54 31-43 24-33Z"/></g>
    <path d="M14-33h12V2H14Z" fill="#724361"/><path d="M12-33h16" stroke="#fff0d2" stroke-width="5"/>
    <path d="M-47 7H47V51H-47Z" fill="${p}"/><path d="M-42 9H44V47H-42Z" fill="${q}"/>
    <path d="M0 14H44M0 20H44M0 26H44M0 32H44M0 38H44" stroke="${p}" stroke-width="1.35"/>
    <path d="${eave}" fill="#372557" stroke="#ffd8ae" stroke-linejoin="round" stroke-width="2.5"/>
    <path d="M-25-21 29-17 47 3-18 4Z" fill="${spring?'#cf4347':'#d6c3f4'}"/>
    <path d="M-6-16 7 0 43 0M4-16 15-5H40M-20-19 25-16L37-4" fill="none" stroke="#fff4df" stroke-width="1.8" opacity=".54"/>
    <path d="M-46 12-23-13 1 10V49H-46Z" fill="${p}"/>
    <path d="M-54 13-23-18 9 13" fill="none" stroke="#38263d" stroke-width="8" stroke-linejoin="round"/>
    <path d="M-54 9-23-22 11 10" fill="none" stroke="#fff1dd" stroke-width="5.5" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="-23" cy="1" r="4.8" fill="#ffd776" stroke="#d57c61" stroke-width="3"/>
    <g transform="translate(-36 16) scale(1.64 1.06)">${glass}</g>
    <path d="M-39 16v25m31-25v25" stroke="#a46770" stroke-width="3"/>
    <g transform="translate(16 15) scale(1.37 1.1)">${glass}</g>
    <path d="M9 11V46M40 11V46M1 42H52M-51 48H51M-57 53H58" stroke="#39224a" stroke-width="4"/>
    <path d="M-50 46H49M1 40H53M3 31H50M3 32V45M49 32V45" fill="none" stroke="#ffdfb2" stroke-width="2.2"/>
    <path d="M-33 49h19m-22 4h25" stroke="#a77783" stroke-width="3.1"/>
    <circle cx="-23" cy="25" r="44" fill="url(#${id}-fire)" opacity=".56"/>
    <circle cx="25" cy="31" r="33" fill="url(#${id}-fire)" opacity=".39"/>
    ${spring?`<use href="#${id}-lantern" transform="translate(51 8) scale(.5)"/>`:`<path d="M10 9q17 10 41 0" fill="none" stroke="#ffcd6e" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="0 7"/>`}
  </g>`;
}

const dinner = `<g class="year-supper" transform="translate(0 183)">
  <ellipse rx="105" ry="25" fill="#633059"/><ellipse cy="-4" rx="105" ry="23" fill="#bd6959" stroke="#ffce8e" stroke-width="2.5"/>
  <path d="M-92 2Q0 32 92 2" fill="none" stroke="#f2b678" stroke-width="2" stroke-dasharray="1 6" stroke-linecap="round"/>
  <ellipse cy="4" rx="18" ry="7" fill="#ffe1ab"/>
  <path d="M-12 3q4-8 12 1Q7-5 12 4Q8 9-12 3" fill="#58955b"/>
  <circle cy="3" r="3" fill="#d64637"/>
  ${[-1,1].map(dir=>`<g transform="translate(${dir*39} -9) scale(${dir} 1)">
    <ellipse cy="11" rx="27" ry="4" fill="#773245"/>
    <path d="M-26-12Q-21 12-8 11H8Q21 12 26-12" fill="${dir>0?'#d6beff':'#c2e0ff'}"/>
    <path d="M-23-4q23 7 46 0M-19 2q19 5 38 0" stroke="${dir>0?'#9755a9':'#4466ae'}" stroke-width="2" fill="none"/>
    <ellipse cy="-12" rx="26" ry="6.5" fill="#d76e38" stroke="#fff4d2" stroke-width="3"/>
    <path d="M-15-14q4-9 9 0t8 0 8-1 9 1" fill="none" stroke="#ffdf7f" stroke-width="2.8"/>
    <circle cx="-11" cy="-16" r="7" fill="#fffde9"/><circle cx="-10" cy="-16" r="4" fill="#ffa433"/>
    <path d="m11-13 20-27m-13 27 19-21" stroke="#5a2a48" stroke-width="3" stroke-linecap="round"/>
    <path class="year-steam" d="M-6-29c-10-13 12-14 5-29M6-25c-4-6 9-10 6-17" stroke="#ffefd5" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </g>`).join('')}</g>`;


// A different chapter after supper. Keep the cabin silhouettes continuous
// while the foreground changes from a red envelope to the walk home, then rest.
const coin=`<circle r="17" fill="#e99442" stroke="#ffe3a1" stroke-width="2"/><circle r="12" stroke="#ffda78" fill="none" stroke-width="2"/>
 <path d="M-4-4H4V4H-4Z" fill="#a83736" stroke="#ffda78" stroke-width="1.7"/>`;
const packet=`<g transform="rotate(-9)" stroke-linecap="round" stroke-width="1.6">
 <path d="M-46-35 0-68 46-35V41Q46 48 40 48H-40Q-46 48-46 41Z" fill="#a72b39" stroke="#ffcb7c"/>
 <g class="ink-invitation">
  <path d="M-33-41V-61H33V-41" fill="#ffefbf" stroke="#e3a95a"/>
  <path d="M-20-51H-5M5-51H20" stroke="#c56045" fill="none"/>
  <g transform="translate(0 -52) scale(.62)" color="#bb463d">${twinkle}</g>
 </g>
 <path d="M-37-41H37V35H-37Z" fill="#ffdf9e"/>
 <path d="M-37-41H37V35H-37Z" stroke="#ffefd0" stroke-dasharray="3 4" fill="none"/>
 <g transform="translate(0 -20)" color="#b33735">${twinkle}</g>
 <path d="M-46-35 0-4 46-35V41Q46 48 40 48H-40Q-46 48-46 41Z" fill="#f24939" stroke="#ffce7f"/>
 <path d="M-39-18v9h8m70-9v9h-8M-39 28v11h11m67-11v11H28" fill="none" stroke="#ffdd92" stroke-width="2"/>
 <path d="M-45 43-1-5 44 43" fill="#e83132" stroke="#ff9571"/>
 ${coin}</g>`;
const sleepyCat=`<path d="M-21 0C-33-6-29-32-18-37Q-6-42 7-35L19-48 24-29Q34-26 32-15Q49 14 17 19L-13 18Z" fill="#f2ac67" stroke="#ffedbf" stroke-width="2"/>
 <path d="M-25-30-26-48-8-38M8-35 17-43 19-29" fill="#ffcf95"/>
 <path d="M-17-30q3 4 7 0m8-1q3 4 7 0" fill="none" stroke="#743f58" stroke-width="2.2" stroke-linecap="round"/>
 <path d="M-31-23Q-18-5 4-12T32-27L40 0Q48 23-7 25Q-51 26-31-23Z" fill="#bd4764" stroke="#fbb78b" stroke-width="2"/>
 <path d="M-38-15Q-3 6 35-12M-39-8Q5 14 37-4" stroke="#ffd6a1" stroke-width="3" fill="none" stroke-dasharray="6 5"/>
 <g transform="translate(37 -40) rotate(-8)" fill="#fff9c8" font-size="18" font-family="Georgia,serif">z<tspan dy="-12" font-size="21">z</tspan></g>`;
const homeLantern=(id,x,y,s)=>`<g transform="${at(x,y,s)}">
  <path d="M-21 103V-1H15" stroke="#582543" stroke-width="5" stroke-linecap="round" fill="none"/>
  <circle cy="39" r="55" fill="url(#${id}-fire)"/><use href="#${id}-lantern"/></g>`;
function chapter(id,turn,w,letter,air,day) {
  const c=w/2, lift=Math.floor(air*.33);
  const k=letter?1:Math.max(.42,Math.min(.62,w/840));
  const skyY=letter?81-lift:159;
  const frame=(x,y,s,content)=>`<g transform="${at(x,y,s)}">${content}</g>`;
  if(turn==='spring'){
    if(day===2) {
      const posts=[-1,1].map((side,i)=>homeLantern(id,c+side*(letter?95:58),letter?75-i*30:142-i*7,letter ? .74+i*.27:.4+i*.11)).join('');
      const path=`<path d="M-18 210C-48 196 60 190 6 171Q-43 146 47 137Q2 149 45 162C113 186 22 198 65 210" fill="#ffe5b5" opacity=".72"/>
        <path d="M-18 210C-48 196 60 190 6 171Q-43 146 47 137" fill="none" stroke="#fff9db" stroke-width="2"/>`;
      const prints=range(11,i=>{
        const t=i/10;
        return `<g transform="${at([13,17,30,40,41,33,21,11,10,20,38][i]+(i%2?4:-4),204-65*t,1.04-t*.53)} rotate(${i*9-47})">
          <g class="ink-print" style="--i:${i}" fill="#9e4c48"><ellipse ry="3.3" rx="2.4"/><circle cy="4.7" r="1.75"/></g></g>`;
      });
      const lane=letter?frame(c,0,1,path+prints):frame(c,94,.57,path+prints);
      return lane+`<g class="year-candle">${posts}</g>`;
    }
    if(day===3){
      const reading=`<ellipse cx="-6" cy="36" rx="100" ry="7" fill="#a86472" opacity=".16"/>
        <ellipse cx="-6" cy="26" rx="118" ry="15" fill="#883355"/>
        <ellipse cx="-6" cy="22" rx="118" ry="15" fill="#cb5562" stroke="#ffce8c" stroke-width="2"/>
        <ellipse cx="-6" cy="22" rx="109" ry="11" stroke="#ffd698" stroke-dasharray="4 5" stroke-width="1.8" fill="none"/>
        <path d="M-100 21q18 5 35 0m22 1q38 7 82 0m5 6h48" stroke="#8f364b" fill="none" stroke-width="4" stroke-linecap="round" opacity=".65"/>
        <g transform="translate(-80 21)">
          <path d="M-16-5V-30H10V-5Q8 0-2 0T-16-5ZM10-24Q30-24 10-10" fill="#9371aa" stroke="#ffedca" stroke-width="2"/>
          <g color="#fff8cb" transform="translate(-3 -16) scale(.7)">${twinkle}</g>
          <path d="M-6-37Q0-44-8-51T-6-66" stroke="#fff6cd" stroke-width="3" class="year-steam" fill="none"/>
        </g>
        <path d="M43 19H94V27H43ZM49 11H98V19H49Z" fill="#ffdbb7" stroke="#633763" stroke-width="2.3"/>
        <path d="M58 11V23L62 20 65 23V11Z" fill="#cd3e49"/>
        <g class="ink-cat">${sleepyCat}</g>`;
      return frame(c,letter?140:175,letter?1.27:k*1.45,reading)+
        (letter?frame(c-76,56-lift,.92,petals)+frame(c+94,93,.58,petals):'');
    }
    return frame(c,letter?114:173,k,`<circle r="88" fill="url(#${id}-fire)"/><g class="year-rising">${packet}</g>`)+
     (letter?range(4,i=>frame(c+(i%2?1:-1)*(78+i*8),55+i*22,.84,`<g class="year-candle">${coin}</g>`)):'');
  }
  if(turn==='night'){
    return frame(letter?c:c+5,skyY,letter?1.3:k,`<g class="year-rising">
      <path d="M-9-3Q-56-13-104-76M-15 3Q-55 0-92-27" stroke="#ffe7ba" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-dasharray="5 6"/>
      <circle r="49" fill="url(#${id}-fire)"/>
      <path fill="#ffd672" stroke="#fff2c2" stroke-width="2.5" d="M0-25 7-8 26-6 13 7 16 26 0 16-16 26-13 7-26-6-7-8Z"/>
      <g color="#fff5be">${twinkle}${frame(32,-29,.72,twinkle)}${frame(-42,10,.55,twinkle)}</g></g>`);
  }
  if(turn==='feast'&&!letter)return frame(c,175-183*k,k,dinner);
  if(turn==='dawn'&&!letter)return frame(c+8,164,k,`<path d="M-150-5Q-72 63-11 7" stroke="#712454" fill="none" stroke-width="2" stroke-dasharray="4 6"/>${plane}`);
  if(turn==='eve'&&!letter)return burst(Math.min(w*.125,130),66,Math.min(w*.106,50),'#ffcf80',0)+burst(w-Math.min(w*.115,120),42,Math.min(w*.087,43),'#ffb4da',1);
  return '';
}

function reveal(id,turn,w,owner,air) {
  const c=w/2, lift=Math.round(air*.55);
  if (warm(turn)) return `<g transform="translate(${c} 0)">
    <g transform="translate(0 -${lift})"><g class="year-rising">
      ${air ? `<path fill="none" stroke="#ffd386" stroke-width="1.6" d="M-88 0V-${air}M0 0V-${air+4}M76 0V-${air}"/>` : ''}
      <circle class="year-candle" cy="61" r="104" fill="url(#${id}-fire)"/>
      <use href="#${id}-lantern" transform="translate(0 -2) scale(1.35)"/>
      <use href="#${id}-lantern" transform="translate(-88 0) scale(.59)"/>
      <use href="#${id}-lantern" transform="translate(76 0) scale(.8)"/>
    </g></g>${dinner}</g>`;
  if (turn==='dawn') return `<g transform="translate(${c} 0) scale(${(owner?-1:1)*Math.min(1,w/400)} 1)">
    <path class="year-postmark" d="M-179 146Q-144 105-60 97C79 78 -6 ${-8-lift} -31 ${52-lift}S40 ${107-lift} 104 ${44-lift}" fill="none" stroke="#fffdee" stroke-width="2.2" stroke-dasharray="4 5"/>
    <g class="year-flying" style="--yl-path:${44-lift}px" transform="translate(107 ${44-lift}) rotate(-15)">${plane}</g></g>`;
  return burst(c*.5,91-lift*.74,55,'#f8abdb',1)+burst(c*1.54,76-lift*.82,79,'#d2b6ff',2)+burst(c-10,61-lift,72,'#ffca73',0);
}

// The far lights stay in place across the turn of the year. The near bank
// changes: reflections, a paper boat, then two little birds at sunrise.
function banks(turn,w,scale,letter) {
  const c=w/2;
  if(turn==='night'){
    const hull=`<path d="M-56-4 0 4 56-4 36 17H-36Z" fill="#fff3cf" stroke="#eca466" stroke-width="1.5"/>
      <path d="M-38-1 0-28V5Z" fill="#ffd38e"/><path d="M0 4V-28L34-1Z" fill="#ffa65f"/>
      <path d="M-36 17-5 5 41-2 0 17Z" fill="#f6a361"/>
      <path d="M-48 20H32m-48 4h56m-42 5h18" stroke="#f8d088" fill="none" stroke-width="2" stroke-linecap="round"/>`;
    return `<g transform="${at(c,letter?164:187,letter?.94:.48)}"><g class="ink-boat">${hull}
       <g transform="translate(0 -8)" color="#fff5ba" class="ink-glint">${twinkle}</g></g></g>`;
  }
  if(turn==='eve')return `<g opacity=".77" stroke-linecap="round">${range(3,j=>
    `<g transform="${at(c+(j-1)*w*.19,150+j*7,scale)}"><g class="ink-mirror" style="--i:${j}">
      <path stroke="${['#ffbfe7','#ffe098','#c7c1ff'][j]}" stroke-width="3" d="M-29 0H22M-10 7H15M-21 13H13M3 21H17"/>
      <path stroke="#fffcd4" stroke-width="2.2" d="M-7-5H28M-9 16H7"/></g></g>`)}</g>`;
  if(turn==='dawn')return `<g transform="${at(letter?c-102:w*.82,letter?63:71,scale)}" fill="#884956">
    <path d="M-46-11Q-24-8-18 1Q-10-5 1-2Q-13-1-19 9Q-24-2-46-11ZM-10-24Q5-25 14-14Q18-21 40-19Q25-17 14-7Q3-21-10-24Z"/>
  </g>`;
  if(turn==='feast'||turn==='spring')return `<g transform="scale(${w/1000} 1)" stroke="#f59763" fill="none">
    <path d="M-3 202Q51 187 86 196t79-4q68-21 107 5T390 199M1002 200Q944 182 904 198T730 191Q691 181 643 200" opacity=".39" stroke-width="2"/>
  </g>`;
  return '';
}

// Draw to the available aspect ratio: never stretch a cabin, crop a window,
// or scale the snow line into the text when the type size changes.
export function landscape(aspect,turn,letter,owner,springDay) {
  const id=letter?'yl-post':'yl-view', spring=warm(turn), sun=turn==='dawn';
  const w=Math.min(4600,Math.max(letter?342:275,Math.round(220*aspect))), c=w/2;
  // Short screens open the letter sideways: extend sky above both roofs,
  // never elongate the buildings or clip the lantern's glow.
  const air=letter?Math.max(0,Math.round(w/aspect)-220):0;
  const shrink=Math.min(1,w/(letter?620:690)), scale=Math.max(.47,shrink);
  const x=Math.min(Math.floor(w*.197),Math.max(46,c-(letter?83:141)));
  const line = (name,values)=>`<linearGradient id="${id}-${name}" x2="0" y2="1">${values.map((clr,i)=>`<stop offset="${i/(values.length-1)}" stop-color="${clr}"/>`).join('')}</linearGradient>`;
  const silhouettes = (right,alt) => range(Math.ceil(w/32), i => {
    const z=noise(i+125*alt+(right?91:0)), u=Math.round(w*(alt ? .35 : .44)*z);
    const size=Math.round((56+(i*37)%90)*(1-.8*z)*(alt ? .94 : .42));
    return `<use href="#${id}-pine" transform="translate(${right?w-u:u} ${alt?157:131}) scale(${size*scale/100})"/>`;
  });
  const roofs = `<use href="#${id}-west" transform="${at(x,158-53*scale,scale)}"/>
    <use href="#${id}-east" transform="translate(${w-x} ${158-53*scale}) scale(-${scale} ${scale})"/>`;
  // Stable scatter instead of a repeating star tile. No DOM work while idle.
  const noise=n=>{const s=Math.sin(n*437.7+19)*17319.87;return s-Math.floor(s);};
  const dust = range(Math.round(w/12+air/5),i=>{
    const px=Math.round(noise(i)*w), py=Math.round(noise(i+1203)*(132+air))-air;
    if (!letter && Math.abs(px-c)<116) return '';
    return `<circle cx="${px}" cy="${py}" r="${i%4?'.86':'1.46'}" opacity=".${4+i%6}"/>`;
  });
  const farLights = range(Math.round(w/24),i=>{
    const spot=.11+noise(i+103)*.74, px=Math.round(spot*c);
    return `<circle cx="${i%2?w-px:px}" cy="${Math.round(122+noise(i+301)*8)}" r="${i%4?'.92':'1.74'}"/>`;
  });
  const garland=`<g fill="none" stroke-linecap="round">
    <path d="M0 110Q${x/2} 144 ${x} 116M${w-x} 111Q${w-x/2} 145 ${w} 86" stroke="#321e43" stroke-width="1.1"/>
    <path d="M0 110Q${x/2} 144 ${x} 116M${w-x} 111Q${w-x/2} 145 ${w} 86" stroke="#ffbf59" stroke-width="5" stroke-dasharray="0 13" opacity=".44"/>
    <path d="M0 110Q${x/2} 144 ${x} 116M${w-x} 111Q${w-x/2} 145 ${w} 86" stroke="#fff4bf" stroke-width="2.9" stroke-dasharray="0 13"/>
  </g>`;
  const branches=`<g transform="translate(-6 5) scale(${scale*.63})">
    <g transform="translate(0 98) rotate(-29) scale(1.25)">${blossom}</g>
    <g transform="translate(-54 -2) rotate(29) scale(.75)">${blossom}</g>
  </g>`;
  const farPeaks=`<g transform="scale(${w/1000} 1)">
    <path fill="var(--yl-mist)" d="M0 57 31 47 53 51 79 38 98 56 111 54 138 67 171 58 217 87 245 76 284 93 305 90 351 115 380 112 436 129 514 124 621 104 635 108 684 86 702 95 766 64 795 71 824 62 841 66 911 31 943 41 959 38 1000 50V165H0Z"/>
    <g fill="#ffe0b7" opacity=".46">
      <path d="M13 52 31 47 53 51 79 38 98 56 111 54 138 67 114 60 103 65 79 47 72 54 69 51 45 60 49 54 31 49ZM100 79 171 58 194 73 171 65 165 67 153 66Z"/>
      <path d="M845 64 911 31 943 41 959 38 1000 50 960 42 938 46 912 36 908 49 898 45 881 57 883 50Z M751 72 766 64 795 71 824 62 841 66 803 68 801 75 777 69Z"/>
    </g>
    <path fill="var(--yl-mountain)" d="M0 94Q82 46 156 81T285 97L323 102Q434 144 578 117C675 101 736 63 819 81Q940 99 1000 64V171H0Z"/>
    <path d="M0 101Q53 61 120 92T256 107Q297 104 370 122Q451 133 576 127Q684 106 720 107T836 96Q893 64 936 72T1000 55V169H0Z" fill="var(--yl-pine)"/>
  </g>`;
  const foreground=`<g transform="scale(${w/1000} 1)">
    <path d="M0 154Q143 159 241 157L430 158C488 164 347 169 452 179C563 193 673 197 506 208H750Q633 201 638 189Q639 180 573 175Q487 165 664 159L1000 153V220H0Z" fill="url(#${id}-bank)"/>
    <path d="M0 154Q143 159 241 157L430 158C488 164 347 169 452 179C563 193 673 197 506 208 M1000 153 664 159Q487 165 573 175Q639 180 638 189" fill="none" stroke="#fff5d7" stroke-opacity=".91" vector-effect="non-scaling-stroke"/>
    <path d="M0 170C83 174 163 165 248 170S388 191 454 194C325 192 261 177 127 184L0 192ZM1000 168C909 178 779 159 686 179L785 175Q937 183 1000 177Z" fill="var(--yl-paper)" opacity=".46"/>
  </g>`;
  const reflections=`<g fill="#ffbc65" opacity=".34">
    <path d="M-35 1h67l-23 11-3 17h-16l-6-17Z" />
    <ellipse cy="6" rx="44" ry="5" fill="#ffdf9c"/><ellipse cy="13" rx="23" ry="2.5" fill="#ffe7ba"/>
  </g>`;
  const ripples = range(28,i=>{
    const l=2+(11*i)%26, y=i*2, a=(i*13)%39-19;
    return `M${a-0.53*l} ${y}h${l}`;
  });
  return svg(`0 ${-air} ${w} ${220+air}`,`<defs>
     ${line('pane',['#ffb329','#fff1a3','#ffbc5e'])}
     ${line('bank',['var(--yl-ground)','var(--yl-snow)','var(--yl-paper)'])}
     ${line('water',['var(--yl-water)','var(--yl-snow)','var(--yl-paper)'])}
     <radialGradient id="${id}-fire"><stop stop-color="#fff6c3"/><stop offset=".22" stop-color="#ffc363" stop-opacity=".87"/><stop offset="1" stop-color="#ff9753" stop-opacity="0"/></radialGradient>
     ${line("mist",['#fff5de00','#fff5de66'])}
     <g id="${id}-pine">
       <path d="M0-100Q-5-78-13-70L-7-71-17-58-11-59-23-46-14-49Q-23-35-31-31L-19-33-25-27-14-29Q-24-15-35-10L-21-12-36-3Q0 3 30-5L19-10 35-12 20-24 28-21 17-32 27-30Q18-36 11-49L24-45 15-55 19-54 8-66 14-64 7-76 10-73Z"/>
       <path d="M0-85-4-73 3-75-6-59 5-62-9-43 9-49-10-23Q0-30 18-28Q9-31 6-41L14-37 5-53 10-51 3-66 7-65Z" fill="#c69eb9" opacity=".2"/>
       <path d="M0-85-6-71-2-74M-7-54-14-48-3-52M-11-34-21-28-9-32M-13-20-26-12-11-17M9-60 14-54 10-55M10-40 16-34 5-39" fill="#fce3ce" opacity=".55"/>
     </g>
     ${spring?lantern(id):''}
     ${cottage(id,'west',spring)}${cottage(id,'east',spring)}
   </defs>
   <g fill="var(--yl-spark)">${dust}</g>
   <g transform="translate(${c} 129)">
     <ellipse rx="${Math.round(w*.47)}" ry="77" fill="url(#${id}-fire)" opacity=".54"/>
     ${sun?`<circle r="31" cy="5" fill="#fffce0"/><circle r="42" cy="5" fill="none" stroke="#ffefc9"/>`:''}
   </g>
   ${farPeaks}
   <g fill="var(--yl-pine)">${silhouettes(0,0)}${silhouettes(1,0)}</g>
   <g fill="#ffe292">${farLights}</g>
   <path d="M0 130H${w}V220H0Z" fill="url(#${id}-water)"/>
   <path transform="translate(${c} 132)" d="${ripples}" stroke="#fff4bc" fill="none" opacity=".82" stroke-width="1.3" stroke-linecap="round"/>
   <g fill="var(--yl-woods)">${silhouettes(0,1)}${silhouettes(1,1)}</g>
   <path d="M0 139Q${c*.36} 164 ${c*.65} 145Q${c*.92} 149 ${c*.74} 159L${c*.52} 174H0Z
     M${w} 150Q${c*1.6} 152 ${c*1.42} 145Q${c*1.14} 141 ${c*1.34} 155L${c*1.1} 166H${w}Z" fill="var(--yl-woods)"/>
   ${garland}${roofs}${foreground}
   <g transform="${at(x,157,scale)}">${reflections}</g><g transform="${at(w-x,157,scale)}">${reflections}</g>
   ${banks(turn,w,scale,letter)}
   ${spring&&!letter?branches+`<g transform="translate(${w} -12) scale(-.81 .81)">${branches}</g>`:''}
   <g color="var(--yl-spark)">${range(7,i=>`<g transform="${at((i*.153+.048)*w,176+(i*31)%25,.42+i%4*.21)}">${twinkle}</g>`)}</g>
   ${letter && !['spring','night'].includes(turn)?reveal(id,turn,w,owner,air):chapter(id,turn,w,letter,air,springDay)}`);
}
