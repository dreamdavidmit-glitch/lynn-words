// The valley almanac. Coordinates are in the space of the orbit (360) or
// the panorama (220 high). No images, network calls or idle animation loop.
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const round=n=>Math.round(n*10)/10;
const noise=n=>{const t=Math.sin(n*421.3+13)*16742;return t-Math.floor(t)};
const svg=(box,body)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none" stroke-linejoin="round" stroke-linecap="round" focusable="false" aria-hidden="true">${body}</svg>`;
const at=(x,y,s=1,r=0)=>`translate(${round(x)} ${round(y)}) rotate(${r}) scale(${s})`;
const group=(pos,body,cls='')=>`<g transform="${pos}"${cls?' class="'+cls+'"':''}>${body}</g>`;
const path=(d,c,a='')=>`<path d="${d}" fill="${c}" ${a}/>`;
const pen=(d,c,w=1,a='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" ${a}/>`;
const dot=(x,y,r,c,a='')=>`<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${c}" ${a}/>`;
const twinkle=path('M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12','#fff0b6');
const leaf=`<path d="M0 24C-7 10-29 12-28-6l9 1-3-19L-8-14 0-34 9-12 24-21 19-4 30-5Q30 8 4 18L2 31Z" fill="#ee8150" stroke="#ffd286" stroke-width="1.6"/>
 <path d="m0-22 1 44M-16-12 1 10 14-9M-15 1 1 12 16 1" stroke="#ffcf84" stroke-width="1.6"/>`;
const rose=`<path d="M0 18C-39 14-36-12-17-15Q-14-29 3-23Q18-25 19-12C39-6 21 18 0 18" fill="#ec647a" stroke="#ffdec0" stroke-width="2"/>
 <path d="M-24-10Q-5-17 11 13Q21-2 19-12M-15-15Q-16 4 7 3L-5-9Q0-15 12-8M-25-2Q-21 11 2 13" stroke="#ffa697" stroke-width="3"/>`;
const blossom=times(5,i=>group('rotate('+(i*72)+')',path('M0 3Q-16-18 0-17Q13-16 0 3','#ffe7cd')))+dot(0,0,4,'#ec9c50');
const twin=path('M1 18C-38-6-13-28 0-10C14-27 37-5 1 18','#ff9c9e','stroke="#fff4c3" stroke-width="2.2"');
const kite=`<path d="M0-32 26-8 0 34-23-8Z" fill="#e97254" stroke="#ffefc3" stroke-width="2"/>
 <path d="M0-32V34L-23-8Z" fill="#ffca70"/><path d="M-23-8H26M-8 18 17 5M-15 4 5 22" stroke="#fffce8" stroke-width="1.7"/>`;
const swallow=path('M-35-8Q-14-12-4-2Q6-9 18-3L40-13 29 1 42 9 15 4Q-5 26-30 21Q-8 9-6 2Z','#242a52')+
 path('M-6 1Q15 6 28 1Q9 11-6 1','#f6efe5')+dot(10,-2,1,'#ffdd86');
const snowflake=times(6,i=>group('rotate('+(i*60)+')',pen('M0 0V-23M-7-18 0-12 7-18','#fff6db',2.5)));
const pumpkin=`<path d="M1-13Q-9-24 5-30" stroke="#a5bb7e" stroke-width="6"/>
 <path d="M0-20C-47-27-40 27 0 22C45 28 41-29 0-20" stroke="#ffd897" stroke-width="1.8" fill="#fa892f"/>
 <ellipse cy="1" rx="19" ry="23" fill="#ffb243"/><path d="m-19-6 12 5-11 3zm38 0-12 5 11 3zM-15 7-6 9V6L3 10 9 7 15 6Q3 22-15 7" fill="#5b2748"/>
 <path d="M-29-4q0-7 6-10" stroke="#fff4bc" stroke-width="3"/>`;
const envelope=`<rect x="-30" y="-19" width="60" height="38" rx="4" fill="#fff3d5" stroke="#d08b82" stroke-width="2"/>
 <path d="m-27 17 26-18 28 18M-28-16 0 6 28-16" stroke="#d08b82" stroke-width="2"/>`+group(at(0,3,.4),twin);
const gift=`<path d="M-22-5H22V24H-22Z" fill="#db455e"/><path d="M-26-12H26V-2H-26Z" fill="#ff8b75"/>
 <path d="M-4-12H4V24H-4Z" fill="#ffdf92"/><path d="M1-12C-26-13-14-32-4-21L1-12C30-15 11-31 5-21Z" stroke="#ffdf92" stroke-width="3"/>`;
const herb=path('M-32 19Q-39-13-27-28L26-9Q38 2 15 20Z','#459376','stroke="#fff1ab" stroke-width="1.5"')+
 path('M-26-28 5 1 26-9Q32 7 15 20L-33 19Z','#78b774')+pen('M-26-23 17 17M18-10-24 20M-23-7 5-3-1-20M7-2 3 0 6 19','#ffe2a4',2.5);
const lamp=`<g stroke="#fbb95e" stroke-width="2">
 <path d="M-10-22H10L21-10V9L10 19H-10L-21 9V-10Z" fill="#e94944"/>
 <path d="M-6-22H6L12-10V9L6 19H-6L-12 9V-10Z" fill="#ffa042"/>
 <path d="M-13-23H13M-12 20H12M0 21V41M-4 24V37M4 24V37"/>
 </g><path d="M0-14Q2-2 9 0Q2 0 0 11Q-2 0-9 0Q-2-2 0-14" fill="#fff7c3"/>`;
const fruit=`<path d="M0-17Q3-29 13-27" stroke="#683449" stroke-width="3"/>
 <path d="M-1-17Q-16-16-18-28Q-4-30-1-17" fill="#82b874"/>
 <path d="M0-15C-42-31-24 28 0 20C26 28 37-30 0-15" fill="#d94759" stroke="#ffceb8" stroke-width="2"/>
 <path d="M-14-5q-1-5 5-5" stroke="#ffe2c6" stroke-width="4"/>`;
const redDates=dot(-9,3,13,'#b9324c','stroke="#ffb696" stroke-width="2"')+dot(9,-4,13,'#eb5755')+dot(5,-9,3,'#ffe4b9')+pen('M-10-10Q3-21 12-23L9-15','#73845b',3);
const silver=dot(0,0,21,'#fff9dc','stroke="#efab7b" stroke-width="2"')+path('M-12 9Q7 18 17-1Q11 22-12 9','#ffdbc4');
const star=path('M0-26L8-8 28-6 13 8 17 27 0 16-18 27-13 7-27-7-8-9Z','#ffdb75','stroke="#ffefbf" stroke-width="1.5"');
const birdPair=group(at(0,0,.88,-20),swallow)+group(at(-39,-25,.54,6),swallow);
const motifs={laba:redDates,valentine:rose,lantern:lamp,qingming:kite,may20:envelope,dragonboat:herb,qixi:swallow,
 midautumn:blossom,national:leaf,birthday:gift,halloween:pumpkin,lidong:snowflake,thanks:leaf,dongzhi:silver,christmas:fruit};

// One orbit, two depth planes. Hang things under the ring, let others trail
// through it. The upper-left quadrant is reserved for the small satellite.
export function ornament(turn,owner) {
  const icon=motifs[turn],flower=turn==='valentine'||turn==='midautumn',thread=turn==='lidong'||turn==='christmas';
  let back='',front='';
  const sparks=(coords)=>coords.map(([x,y,s])=>group(at(x,y,s),twinkle)).join('');
  const lights=(d,c='#ffe1a0')=>pen(d,c,1.7)+pen(d,'#fff5c3',5,'stroke-dasharray=".1 16"');
  if (turn==='qixi') {
    back=sparks([[-109,-128,1],[118,-105,1.4],[158,-120,.7]])+pen('M-180 13Q-101-244 136-119','#fff3cb',1.4,'stroke-dasharray="4 10"');
    front=pen('M-184 117C-89 161 31 81 179 4','#ffe8be',3,'opacity=".73"')+
      group(at(125,35,1.32,-20),birdPair)+group(at(4,100,.68,-20),swallow)+sparks([[54,86,1],[-80,121,.8]]);
  } else if (flower) {
    back=pen('M-183 33Q-109-93-207-182M-157-67Q-116-144-130-159M-168-68L-219-103',turn==='valentine'?'#8d5969':'#f3c891',5)+
      group(at(-195,-149,1.1,23),icon)+group(at(-132,-141,.78,12),icon)+group(at(-155,-85,.9),blossom);
    front=pen('M34 93Q135 95 186-8M110 70Q147 79 175 49',turn==='valentine'?'#598578':'#f3c891',3)+
      times(7,i=>group(at(65+i*19,88-i*i*2.1,i%3===1?1:.55,i*52),i%2?icon:blossom));
  } else if (turn==='lantern'||thread) {
    back=thread?times(5,i=>group(at(-180+i*84,-128-(i%3)*23,.27+.1*(i%3),30*i),snowflake)):group(at(-135,-128,.74),lamp);
    front=lights('M-121 97Q-71 137-16 92Q56 136 109 48Q159 77 218-12')+
      (turn==='lantern'?group(at(-16,116,.86),lamp)+group(at(110,79,1.35),lamp)+group(at(190,43,.76),lamp):
        times(8,i=>dot(-71+i*39,115-i*i*2.2,i%3===1?7:4,['#ffd672','#f38883','#ecf5ff'][i%3]))+
        group(at(125,78,1.22,16),icon));
  } else if(turn==='qingming'||turn==='may20') {
    const ribbon='M-127 96C-59 165 157 74 65 39C15 25 66 155 179-13';
    front=pen(ribbon,turn==='qingming'?'#ffe9a3':'#fff1c6',2.6,'stroke-dasharray="9 7"')+
      group(at(179,-22,1.31,27),icon);
    back=group(at(-149,-121,.97,-7),turn==='qingming'?birdPair:envelope);
  } else {
    back=group(at(-138,-118,.82,-28),icon)+sparks([[74,-126,1.34],[113,-111,.68],[-152,-76,.8]]);
    front=lights('M-105 93Q19 154 189-5')+group(at(119,52,1.46,14),icon)+
      group(at(-26,109,.63,-12),turn==='birthday'?star:turn==='thanks'?leaf:twinkle);
  }
  if (owner) back=group('translate(0 -5)',back);
  return [back,front].map(m=>svg('-180 -180 360 360',m));
}

// Landscape inks: distant hills, deep ridge, ink, river, light, rim, sky.
// Keeping the inks explicit lets the same silhouettes catch evening or snow.
const inks={
  laba:      ['#df937f','#a6616f','#613956','#d98979','#ffdb9f','#ffeedc','#e2a49c'],
  valentine: ['#e592a2','#ae586f','#65375c','#f6b6b7','#ffe7ae','#fff7dd','#efb5bd'],
  lantern:   ['#995171','#632b56','#301d43','#582650','#ff9957','#ffcf75','#ec7f69'],
  qingming:  ['#86baba','#519697','#225964','#8ac8bc','#fff2b5','#f5f8cf','#e3f3cc'],
  may20:     ['#b49ad0','#7878b2','#564680','#beacd5','#fff4ba','#fff6f0','#fac9c2'],
  dragonboat:['#7ebead','#379592','#134f5c','#369a94','#ffcb77','#fff2b1','#dceeb4'],
  qixi:      ['#746ba7','#493a82','#241e5a','#493d8b','#f4b4ae','#ffeda8','#b091de'],
  midautumn: ['#646492','#4b4672','#231f48','#45437e','#ffd381','#fff0bf','#efb481'],
  national:  ['#db8e63','#a8585c','#5b3047','#e79764','#ffdc78','#ffecb3','#ffc887'],
  birthday:  ['#e19fb8','#be729b','#6e446f','#f0a8b4','#ffe2a6','#fff0d7','#fecbc3'],
  halloween: ['#974a79','#652d64','#2b173f','#6e345a','#ff8c37','#ffcd75','#ef834e'],
  lidong:    ['#a1b0bc','#7985a2','#3c4566','#a5c1ce','#ffc18a','#fff1da','#e4e4d3'],
  thanks:    ['#d47652','#a14647','#642d45','#db744c','#ffc571','#ffdda1','#ffbc83'],
  dongzhi:   ['#56628b','#344979','#17234d','#3f5384','#ffbe78','#ffeed9','#bba4cd'],
  christmas: ['#477c8e','#27536b','#132d46','#3f7791','#ffc26a','#fff5df','#85c5bb']
};
const gold='#ffde8a', milk='#fff7db';
const lightDays=new Set(['laba','valentine','qingming','may20','dragonboat','national','birthday','lidong','thanks']);
const snowDays=new Set(['laba','lidong','dongzhi','christmas']);
const railDays=new Set(['national','christmas']);
const cloud=(x,y,s,c)=>group(at(x,y,s),path('M-89 3H-62q10-10 35-6 28-28 65-3 23-2 34 8h37q5 2-17 3H-89Z',c,'opacity=".32"')+pen('M-42 10H64m8 0h18',c,.8,'opacity=".6"'));
const pine=(c,lit)=>path('M0-73-13-42-7-44-20-21-10-23-28 0H28L12-24 21-21 7-43 13-42Z',c)+
 path('M0-73-9-49-4-50-15-29-7-33-22-7-4-21Z',lit,'opacity=".63"');
const canopy=(c,lit)=>path('M-2 3-4-30-17-47-3-38 0-65 4-43 17-51 4-32 2 4Z',c)+
 path('M-17-32Q-39-34-28-52Q-36-65-17-67Q-7-95 12-76Q31-78 26-59C41-42 20-29 9-34Z',c)+
 path('M-28-54Q-33-67-17-67Q-8-94 11-76Q23-81 26-62Q13-70 11-64Q6-73-4-68Q-15-70-15-56Z',lit,'opacity=".67"');
const smoke=`<path d="M0-2 Q-9-15 0-26T1-52M11-4Q7-12 15-23T17-41" fill="none" stroke="#fff7df" opacity=".73" stroke-width="3" class="alm-breath"/>`;
function cottage(id,c,lit,snow,spooky){
  return `<path d="M-38 0V-32L-5-61 25-39V0Z" fill="${c}"/>
   <path d="M-7-54-42-25H-43L-18-61 13-66 43-30 21-26Z" fill="${snow?'#e1eafa':lit}"/>
   <path d="M-48-24-8-65 29-28 24-26-8-54-43-22Z" fill="${snow?'#fff4e0':'#401f46'}"/>
   <path d="M25-27 39-30V0H25ZM12-57V-70H21V-48" fill="${c}" />
   <path d="M23-26-7-54-40-24V0H23Z" fill="${c}"/>
   <path d="M-31-21h12v14h-12ZM6-21h12v14H6ZM-13 0v-17q5-9 12 0V0" fill="${spooky?'#ff9b49':gold}"/>
   <path d="M-25-21V-6M12-21V-6M-32-14H21" stroke="${c}" stroke-width="2"/>
   <circle cx="-7" cy="-33" r="5" fill="${milk}"/>
   ${dot(-6,-9,36,`url(#${id}-sun)`,'opacity=".44"')}`;
}
function pagoda(c,lit,big){
  const tier=`<path d="M-27 0H27V-16L0-28-27-16Z" fill="${c}"/>
    <path d="M-45-24Q-27-15-1-40Q30-17 46-24L37-15Q0-24-37-15Z" fill="${c}"/>
    <path d="M-44-24Q-26-14 0-40Q27-17 46-24M-30-1H30" fill="none" stroke="${lit}" stroke-width="1.5"/>
    <path d="M-20-12h5v8h-5ZM-10-12h5v8h-5ZM0-12h5v8H0ZM10-12h5v8h-5Z" fill="${gold}"/>
    <circle cx="35" cy="-12" r="2.1" fill="${lit}"/><circle cx="-35" cy="-12" r="2.1" fill="${lit}"/>`;
  return big?group(at(0,-47,.58),tier)+group(at(0,-26,.79),tier)+tier+pen('M0-71V-87',c,2):tier;
}
// Hundreds of pinpoints share a few SVG paths, including in the 4K view.
function dust(n,fn,colors,widths){
  const paths=widths.map(()=>[]);
  for(let i=0;i<n;i++) {
    const p=fn(i);
    if(p)paths[i%widths.length].push('M'+round(p[0])+' '+round(p[1])+'h.02');
  }
  return paths.map((pts,i)=>pts.length?pen(pts.join(''),colors[i%colors.length],widths[i],`opacity=".${4+i%5}"`):'').join('');
}
// Low slivers of light deliberately sit on the water, not in the sky.
const shimmer=(x,y,k,color)=>group(at(x,y,k),
  pen('M-26 0h59m-49 4H8m5 0h5M-9 8H9m-12 5h7',color,2,'opacity=".66"'));
const reed=(x,y,s,color,edge)=>group(at(x,y,s),
  path('M-18 0Q-27-21-36-33Q-18-23-11-8Q-11-25-23-51Q-6-30-4-9Q-4-36 13-47Q3-20 4-9Q15-32 32-31Q15-16 11-5L26-12L23 1Z',color)+
  pen('M-10-5Q-10-33-16-49M4-3Q11-28 20-41',color,1.8)+
  pen('M-16-49l-4-11m40 19 5-8',edge,4));
function boatRace(ink,glint) {
  const rowers=times(5,i=>group(at(-61+i*21,-6),
    path('M-10 4Q-7-16 2-14L7-11 10 4',i%2?'#feaf32':milk)+
    dot(1,-17,5.5,ink)+pen('M-5-18H7m-11 0-6 5','#e85535',2.6)));
  const oars=times(5,i=>group(at(-61+i*21,-6),
    pen('M-4-10 5-6 10-9','#fff8d6',3)+
    '<g class="ink-oar">'+pen('M12-10-11 21',ink,2.6)+
    path('M-7 11-16 20-9 25-3 14Z','#ffdb67','stroke="#92424a" stroke-width=".95"')+'</g>'));
  // A seated drummer, five paddles, a red fringe and a single curling wake.
  return rowers+group(at(44,-10),dot(0,-22,5.4,ink)+
    path('M-7 8L-4-13 5-16 10 5','#ca302d')+
    pen('M-6-10-18-13-25-6M3-11-10-23-21-28',ink,2.3)+
    path('M-31-11H-13L-10 3H-32Z','#b73232')+
    pen('M-32-11H-13M-31-1H-12',gold,3))+
    path('M-97-10Q-86-27-116-37L-109-24-115-19-98-11-102-7Z','#f0a032')+
    path('M-97-12Q-15 2 72-8L98-20Q80 9 50 12H-65Q-91 9-97-12Z','#163c4c','stroke="#ffda82" stroke-width="2"')+
    path('M-94-9Q-17 5 75-5L91-13Q69 5 51 6H-60Q-82 5-94-9','#d94a33')+
    pen('M-77-3q5 8 11 1q5 9 11 2'+ 'q5 8 11 0'.repeat(10)+'q5 7 10-3',gold,1.3)+
    path('M57 3Q77-14 55-38L74-34 59-48 84-39Q97-37 99-30L116-25 114-16 95-17 91-13 108-12Q99-4 85-9L75 1','#e95732','stroke="#ffda8e" stroke-width="2"')+
    path('M77-35L68-49 85-40 92-42 92-55 99-46 96-36M65-25 50-32 65-16 54-18 67-9','#fdba36')+
    dot(91,-29,5.6,milk)+dot(92,-29,3.9,ink)+dot(93,-30,1,milk)+
    pen('M83-35 93-37 99-33M102-21Q130-9 128-31M99-20Q132-3 82 8',gold,1.5)+
    dot(112,-23,1.7,ink)+oars+
    pen('M-132 17Q-118 10-90 15T-40 17H45M-173 23h84m11 1h28M54 13Q94 24 119 1M99 15q14-3 19-9',glint,2);
}
// One continuous deck: the piers run into the valley, never end in mid-air.
// Keep a whole arch near the middle even on a narrow screen.
function viaduct(w,ink,rim){
  const count=Math.max(5,2*Math.floor(w/100)+1), span=w/count;
  const arches=times(count,i=>`M${i*50+5} 216v-32c0-27 40-27 40 0v32Z`);
  const woods=times(Math.ceil(w/9),i=>{
    const h=round(5+noise(i+12)*11), y=round(198+Math.sin(i*.09)*6);
    return `M${round(i*9+noise(i+7)*6)} ${y}l5 -${h} 5 ${h}Z`;
  });
  const spanLight=pen(times(count,i=>`M${50*i+6} 192v-8c0-25 38-25 38 0v8`),'#5c899f',1.8)+
    path(times(count+1,i=>`M${50*i-3} 159h6l-1 3h-4Z`),gold);
  return group(`scale(${w/1000} 1)`,
    path('M0 157H1000V219H0Z','#477994')+
    path('M0 166Q90 165 249 187T512 183T820 175L1000 163V219H0Z','#76a3bb')+
    path('M0 185C185 160 359 214 562 188S841 193 1000 171V218H0Z','#b9d8e6'))+
    path(woods,'#4d7e95','opacity=".62"')+
    group(`scale(${span/50} 1)`,
      path(`M0 156H${count*50}V216H0Z`+arches,ink,'fill-rule="evenodd"')+spanLight)+
    pen(`M0 156H${w}`,rim,2);
}

// Separate the foothills from the page with overlapping banks. The last
// wash ends in the same ink as the first few lines of the reading surface.
function shoreline(w,id,turn,paper){
  const rail=turn==='christmas',snow=snowDays.has(turn);
  const meadow=['national','thanks','laba'].includes(turn);
  const drift=rail?'M0 176C164 193 176 186 294 193S511 213 662 196S885 190 1000 180':
    meadow?'M0 188Q90 181 255 202T603 209Q864 207 1000 193':
    'M0 197C196 184 268 208 472 209S789 190 1000 195';
  const shore=rail?'M0 196C174 170 330 209 491 207S768 172 1000 195':
    snow?'M0 188Q96 183 248 203T596 210C768 192 912 207 1000 180':
    meadow?'M0 212C203 208 227 196 439 209S835 176 1000 195':
    'M0 201Q118 211 334 204T706 207Q882 214 1000 200';
  const end='V223H0Z';
  const banks=group(`scale(${w/1000} 1)`,
    path(drift+end,rail?'#bcd9eb':paper,rail?'':'opacity=".33"')+
    path(shore+end,rail?'#e3f1fa':paper,'opacity=".74"')+
    pen(shore,rail?'#fffaff':paper,1.25,'opacity=".9" vector-effect="non-scaling-stroke"')+
    path('M0 190C107 182 238 208 394 210Q226 213 0 201ZM1000 192Q871 180 707 205Q870 194 1000 214Z',paper,'opacity=".74"'));
  const flurry=rail ? [.07,.12,.18,.62,.75,.89,.95].map((x,i)=>
    group(at(w*x,196+noise(i+5)*14,i%3 ? .19 : .39),twinkle)).join('') : '';
  return banks+path(`M0 ${rail?195:180}H${w}V221H0Z`,`url(#${id}-hem)`)+flurry;
}

function special(h){
  const {id,c,w,y,side,post,turn,ink,low,rim,lit,snow}=h;
  const [l,r]=[side,w-side],s=post ? .92:Math.min(1,w/680);
  const sil=(x,z,k=1,name='pine')=>h.use(name,at(x,z,k));
  const church=(x,z,k)=>sil(x,z,k,'hut');
  const firs=(x,z,k=1)=>sil(x-23*k,z,k*.66)+sil(x+19*k,z-4,k*.78)+sil(x,z,k);
  const glow=(x,z,k,alpha=1)=>dot(x,z,k,`url(#${id}-sun)`,`opacity="${alpha}"`);
  const moon=(x,z,k,shade='#fff0c3')=>glow(x,z,k*2.4,.92)+dot(x,z,k,shade)+
     pen(`M${x-k*.76} ${z-k*.12}q${k*.05} ${-k*.5} ${k*.44} ${-k*.57}`,'#fff',1.2,'opacity=".68"');
  const garden=(x,z,scale,k)=>group(at(x,z,scale),times(12,i=>{
    const dx=(noise(i+23)-.5)*124,dy=-26*noise(i);
    return pen(`M${dx+7} 0L${dx} ${dy}`,ink,1.3)+h.use(k,at(dx,dy,.15+noise(i)*.36,i*67));
  }));
  const after=body=>`<g class="alm-after">${body}</g>`;
  const active=(body,name='alm-action')=>`<g class="${name}">${body}</g>`;
  let top='',land='',near='',center='';
  if(turn==='lantern'){
    const redLight=(x,z,k)=>group(at(x,z,k),glow(0,0,52)+lamp);
    const span=post?l:Math.min(l*.65,122);
    const ribbon=`M-12 47Q${span} 134 ${span*1.7} 10`;
    top=pen(ribbon,lit,1.7)+times(5,i=>{
      const t=(i+1)/6, x=-12*(1-t)**2+2*span*t*(1-t)+span*1.7*t*t,z=47*(1-t)**2+268*t*(1-t)+10*t*t;
      return pen(`M${x} ${z}v${i%2?18:11}`,lit,1.2)+redLight(x,z+(i%2?29:20),s*(i%2 ? .5:.36));
    });
    top+=times(9,i=>{const x=w-(i/10+.15)*side-(post?66:0);
      return group(at(x,20+Math.round(noise(7+i)*94),.18+noise(i)*.32),glow(0,0,54)+path('M-13-18H13L9 13H-8Z',gold)+dot(0,9,6,milk));
    });
    land=times(4,i=>sil(w-9-51*s*i,y,(i===1?1.38:.77)*s,i===1?'tower':'roof'))+sil(l,y,.9*s,'roof');
    const skiff=(x,z,k)=>group(at(x,z,k),
      pen('M-7-5V-32H16',ink,2.8)+redLight(16,-21,.35)+
      path('M-36-9Q-24-5-19-14Q-8-28 8-8L34-14L19 1H-26Z',ink)+
      pen('M-33-7Q-7 0 30-12M-23-8q9-19 26-1',lit,2)+shimmer(2,6,1,lit));
    land+=skiff(l+29*s,175,s*.87)+skiff(r-48*s,170,s*.64);
    near=times(7,i=>{
      const x=(i+.35)*w/7,z=180+(i%3)*6;
      return redLight(x,z,.17+(i%2)*.04)+shimmer(x,z+7,.38,lit);
    });
    const cord=pen('M0-31V-156',gold,1.1)+redLight(0,0,1.74)+
      path('M-13 39H11V74L-2 69-13 74Z','#e95b4e')+pen('M-7 46h12m-12 6h12m-12 6h6',gold,1.3);
    center=post?group(at(c,94,1.11),after(glow(0,0,125))+active(cord)):group(at(c,177,.51),redLight(0,0,1));
  }
  if(turn==='qingming'){
    const willows=times(10,i=>{
      const length=43+noise(i+1)*63,x=i*13;
      return group(at(x,-1+Math.sin(i*.3)*14,.85),pen(`M0 0q-12 23 5 ${length}`,low,1.4)+
        times(5,j=>group(at(1-4*Math.sin(j*.68),j*length/5,.52+j*.04,j%2?14:-46),
          path('M0 0Q-20 12-13 32Q-10 20 0 0',j%2?'#459588':'#799e75'))));
    });
    top=group(at(0,0,s),willows)+cloud(r,65,s,rim);
    const arch=`<path d="M-95 0Q0-77 95 0H36C36-38-36-38-36 0Z" fill="${ink}"/>
      <path d="M-95 0Q0-78 95 0M-93-8Q0-86 93-8" stroke="${low}" stroke-width="4"/>
      ${times(9,i=>pen(`M${i*20-80} ${-35+(i-4)**2*1.7}v-16`,ink,3))}`;
    land=group(at(l,y+2,.89*s),arch)+sil(r,y,s,'roof')+sil(r+47*s,y,s*.74,'tree');
    const rain=times(Math.ceil(w/9),i=>'M'+round(noise(i+6)*w)+' '+round(noise(i+8)*135)+'l-4 10');
    top+=active(pen(rain,'#fff',1.1,'opacity=".42"'),'ink-rain')+
      group(at(post?r-47:r+21,post?52:40,s*.76,-14),birdPair);
    land+=group(`translate(${l} ${y+3}) scale(${.86*s} ${-.65*s})`,path('M-90 0Q0-78 90 0H36C36-38-36-38-36 0Z',ink,'opacity=".26"'));
    const trail=pen('M-7 24C-14 92 46 36 39 65S0 95 55 107',ink,1.6)+
      path('M10 51l-7-6 1 9 14 2-1-9ZM37 75l-7-7v11l15-2-4-8Z','#d86251');
    center=group(at(post?c-34:l+8,post?63:80,post?1.04:s*.74,18),active(trail+kite))+
      after(group(at(r-25,83,.61),swallow));
    near=times(7,i=>group(at(18+(i+.5)*(w-30)/7,170+(i*19)%25,.56+noise(i)*.48),
        pen('M-15 0a15 3 0 1 1 30 0a15 3 0 1 1-30 0M-5 0H6',rim,1.4)))+
      reed(4,194,s,ink,rim)+reed(w-13,201,s*.9,low,lit)+shimmer(r-43,166,s,rim)+
      garden(w*.13,196,.39,'bloom')+garden(w*.91,194,.42,'bloom');
  }
  if(turn==='dragonboat'){
    // Steep karst banks and racing colours, not the quiet stone bridge of April.
    const cliff=(x,sy,flip)=>group(`translate(${x} 160) scale(${flip*sy} ${sy})`,
      path('M-10 0V-115Q6-132 13-113Q26-128 33-93L39-71 52-60Q71-124 85-79L100-38Q113-43 121-31L148 0Z','#439b87')+
      path('M-10-87Q0-109 19-81L36-28 52-40 72-32 96-12 143 2H-10Z',low)+
      path('M-6-69Q8-68 20-39Q32-19 47-25T79-13L119 1H-6Z',ink)+
      pen('M19-103 27-72 39-53M72-81l-10 24m-49 6 8 24M75-16l22 11','#b7de9b',2,'opacity=".44"'));
    const flag=(x,k,flip)=>group(`translate(${round(x)} 0) scale(${flip*k} ${k})`,
      pen('M-10 12Q37 74 141-12',ink,1.8)+
      times(5,i=>group(at(i*22+2,[24,32,33,29,20][i],.91,24-i*13),
        path('M-10 0H10L0 23Z',['#df4c38','#fca648',ink,'#ea633d','#9fd263'][i])+pen('M-8 2 0 18 8 2',milk,1))));
    top=cliff(0,s*1.08,1)+cliff(w,s*.8,-1)+cloud(l,125,s*.8,rim)+cloud(r,116,s*.78,rim)+
      flag(0,s,1)+(post?'':flag(w,s*.7,-1));
    land=sil(w-48*s,y,.73*s,'tower')+sil(w-8*s,y,.58*s,'roof')+shimmer(l*.5,166,s,rim);
    near=reed(7,205,s,ink,lit)+reed(w-16,200,s*.91,ink,lit);
    const k=post?Math.min(1.26,w/320):Math.min(.86,s);
    center=group(at(c-4,post?145:174,k),active(boatRace(ink,milk)+after(
      active(dust(18,i=>[98+34*noise(i+5),12-34*noise(i)],[milk],[3,1.6,2.4]),'ink-spray'))));
  }
  if (turn==='qixi'){
    const x0=post ? .14*w:l,x1=w-x0,z=post?121:148,cy=post?17:103;
    const line=`M${x0} ${z}Q${c} ${cy} ${x1} ${z}`;
    const arc=t=>at(x0+(x1-x0)*t,z+(cy-z)*2*t*(1-t),.57+Math.sin(t*3.14)*.27,Math.round((t-.5)*52));
    const roost=times(Math.min(28,Math.ceil((x1-x0)/30)),i=>{
      const t=(i+.5)/Math.min(28,Math.ceil((x1-x0)/30));
      return group(arc(t),group('translate(0 4) scale(.65)',swallow));
    });
    const signal=(x,cls,direction)=>group(at(x,z,.92),
      glow(0,0,63)+group(at(0,-10,1.28),twinkle)+shimmer(0,(y-z+10)/.92,.84,gold)+
      group(`scale(${direction} 1)`,pen('M0-16q9-35 46-38l26-12','#f9c8ee',1.4,'stroke-dasharray="2 4"')+
        dot(46,-54,2.8,gold)+group(at(72,-66,.44),twinkle)),cls);
    const stripe=`M-24 168Q${c} 159 ${w+26} -17`;
    top=times(6,i=>pen(stripe,'#ddc7ff',12*i+8,'opacity=".033"'))+
      dust(Math.ceil(w/2),i=>{
        const t=noise(i+17);
        return [w*t,162-12*t-154*t*t+(noise(i)*2-1)*21];
      },[milk,'#ffe3e4','#f2e3ff'],[1,1.9,1.25,2.25,1.15]);
    land=church(x0,y,s*.58)+church(x1,y,s*.58)+firs(0,y,s)+firs(w,y,s)+signal(x0,'alm-west',1)+signal(x1,'alm-east',-1);
    center=pen(line,'#fee6be',1.1,'stroke-dasharray="1.5 6"')+
      group('',pen(line,'#ffca93',6,'opacity=".34"')+pen(line,gold,1.9)+
        times(7,i=>group(arc((i+1)/8),pen('M0 2V19',lit,1.1)+dot(0,19,2.5,gold)))+
        roost+glow(c,(z+cy)/2,48)+group(arc(.5),twinkle)+
        shimmer(c,166,.95,gold)+shimmer(c-28,187,.56,lit),'alm-bridge')+
      group(at(c,post?70:156,post?1.36:.9,-10),active(birdPair))+
      after(group(at(c+40,post?57:141,.56),twinkle));
  }
  if(turn==='midautumn'){
    const x=post?c:l,z=post?77:78,k=post?52:37*s;
    top=moon(x,z,k,'#fff2b6')+cloud(x+18,z+19,s*.74,'#fff6d2')+cloud(r,58,.75,rim);
    land=sil(r,y,s*1.22,'tower')+sil(r-44*s,y,s*.82,'roof')+sil(w,y,s,'tree');
    const rabbit=`<ellipse cy="-14" rx="16" ry="20" fill="#ffefd1"/><ellipse cy="-34" cx="-3" rx="13" ry="12" fill="#fff6d8"/>
      <ellipse cy="-49" rx="4.5" ry="15" fill="#fff5db" transform="rotate(-10 0 -48)"/><ellipse cx="-11" cy="-48" rx="4" ry="13" fill="#ffe4b6" transform="rotate(-26 -10 -48)"/>
      <circle cx="13" cy="-10" r="6" fill="#fff9e3"/><circle cx="-11" cy="-35" r="1.4" fill="#5b3743"/>`;
    const teacup=`<path d="M-21 0Q-19 22 0 22T21 0" fill="#fff5d5"/><ellipse rx="21" ry="6" fill="#874d52" stroke="#ffecbf" stroke-width="2"/>
      <path d="M-18 8h36M-9 21h18" stroke="#d3885f" stroke-width="2"/>${after(glow(0,0,19)+dot(0,0,5,milk))}`;
    const cassia=pen('M-4 5Q36 38 123 9M32 22Q39 48 17 73M71 23Q100 26 132 52',ink,3)+
      times(6,i=>group(at(...[[23,27],[36,54],[53,20],[92,35],[118,45],[99,17]][i],.57,i*76),
        path('M0 0Q1-25 36-34Q32 0 0 0','#34656c')+pen('M0 0l23-22','#adbc8e',1.3)+h.use('bloom',at(4,9,.68))+h.use('bloom',at(-9,3,.47))));
    top+=group(at(0,-1,post?.95:s*.65),cassia);
    near=group(at(r-6,187,s*.91),rabbit)+garden(l,194,s,'bloom');
    const drop=x=>group(at(x,-20),active(pen(`M${-x*.65}-30Q0-19 0 21`,milk,1.4,'class="ink-pour"')+
      group(at(0,0,.7),twinkle)));
    center=post?group(at(c,155,1.13),
      path('M-105 16Q-6 5 106 17L104 27Q-4 38-103 25Z',ink)+pen('M-88 23Q0 31 90 22',lit,1.3)+
      group('translate(-39 0)',teacup)+group('translate(39 0)',teacup)+after(drop(-39)+drop(39))):
      times(8,i=>pen(`M${x-17-i*2} ${y+2+i*3}h${32+i*3}`,lit,2,'opacity=".75"'))+
        group(at(c,172,.71),group('translate(-27 0)',teacup)+group('translate(27 0)',teacup));
  }
  if(railDays.has(turn)) {
    const night=turn==='christmas';
    const express=()=>path('M-132-23H79Q106-21 140 0H-132Z','#fff0ce','stroke="#a94441" stroke-width="1.7"')+
      path('M82-20Q101-21 124-6H98Z',ink)+
      pen('M-132-4H121M-43-22V-3M45-22V-3','#cd393d',2)+
      times(3,i=>group(at(-129+i*88,0),
        path('M0 0h73l-6 4H11Z',ink)+times(i===2?3:6,j=>{
          const together=i===1 && (j===2 || j===3);
          return group(at(11*j+1,-17),path('M0 0H8Q10 0 10 2V8H0Z',together?gold:ink)+
            (together?dot(5,4,2.4,ink)+path('M0 8Q5 2 10 8Z',ink):''));
        })))+
      glow(132,-3,14)+dot(129,-3,1.9,milk);
    const locomotive=()=>times(3,i=>group(at(26-i*56,0),
      path('M0 0V-22Q2-26 6-26H48Q54-26 54-21V-3H58V0Z','#ba3446','stroke="#632e43" stroke-width="1.3"')+
      pen('M0-7H54M-1-23H55','#f1b046',3)+
      times(5,j=>path(`M${j*10+4}-19h6v8h-6Z`,'#ffe395'))+dot(9,1,4,ink)+dot(44,1,4,ink)))+
      path('M72 0V-29H94V-18H117L129-8V0Z','#a82d4c','stroke="#ffb353" stroke-width="2"')+
      path('M107-19V-31H103V-35H118V-31H114V-19M65-28V-33H99V-28Z',ink)+
      `<rect x="77" y="-25" width="11" height="11" rx="1" fill="${gold}"/>`+glow(130,-8,28,.89)+dot(128,-8,3,milk)+
      times(3,i=>dot(84+i*16,0,7,ink)+dot(84+i*16,0,3,gold))+
      active(path('M116-38Q110-62 70-68Q49-80 43-68Q16-61 34-54Q44-40 66-56Q76-47 85-54Q104-54 109-38Z','#e2fcff','opacity=".55"'),'ink-plume');
    land=times(4,i=>church(w-60*i,y,.56*s));
    if(night){
      const fir=group('translate(0 -2)',pine('#17453f','#50b9a8')+
        pen('M-9-46q20 7 19 7M13-36Q6-29-15-28M-14-23Q2-14 20-16',gold,1.1)+
        times(21,i=>dot(Math.sin(i*3.9)*(6+i*.75),-6-i*2.6,i%2?1.4:1.9,[gold,milk,'#ff876e'][i%3]))+
        group(at(0,-72,.34),star));
      const station=viaduct(w,ink,rim);
      const sx=post?c-48:l,sy=post?146:160,m=post?1.76:1.62*s;
      top=moon(post?c+76:r,post?53:61,19*s)+group(at(sx,sy,m),fir)+after(glow(sx,sy-73*m,56)+group(at(sx,sy-73*m,1.43),active(twinkle)));
      const clock=pen('M0 0V-71',ink,6)+dot(0,-69,21,ink)+dot(0,-69,16,'#fff4c3')+
        pen('M-9-73 0-69 1-80M-13-69h2m22 0h2M0-58v1',ink,2)+
        path('M-25-81Q-9-99 19-86L25-78Q-9-86-20-77Z',milk);
      land+=station+group(at(w-46*s,y-5,.79*s),clock);
      near=firs(9,189,s*.86)+firs(w-9,190,s*.82)+times(6,i=>group(at((i+.25)*w/6,post?38+noise(i)*61:116+noise(i)*38,.16+noise(i+3)*.17),snowflake));
    }else{
      top=moon(l,67,s*31)+cloud(l,80,s,rim)+cloud(r,63,s*.93,milk)+group(at(post?r-54:r+15,post?47:35,.59,-12),birdPair);
      const fields=times(Math.ceil(w/160),i=>group(at(160*i,0),
        path('M0 172Q52 155 92 167T161 172V220H0Z','#ffb947')+
        pen('M-1 173Q52 155 92 167T160 173M0 178Q79 168 160 179',rim,2)));
      land=times(6,i=>sil(i*33,y,s*(.44+.5*noise(5+i)),'tree'))+land+pen(`M0 154H${w}`,ink,5)+fields;
      const rice=pen('M0 8Q-1-35-22-24M-1-6Q-6-32 12-29M0 0Q-6-17-20-14','#ad5a2c',1.7)+
        pen('M-21-24l6 5m-1-7 5 7m0-7 3 7M12-29l-3 6m-3-5-2 6','#934228',3);
      near=times(Math.ceil(w/20),i=>group(at(i*20,210-noise(i)*14,.52+noise(i+3)*.32),rice));
    }
    center=group(at(c,152,post ? .9:Math.min(1.03,.91*s)),active(night?locomotive():express()));
  }
  if(turn==='lidong'||turn==='laba'||turn==='dongzhi'){
    const night=turn==='dongzhi',fire=turn==='lidong';
    top=moon(post?c+(night?-92:85):r,post?53:68,(night?28:23)*s)+cloud(r-16,80,s,milk);
    land=firs(l+35*s,y,s*.84)+firs(r+33*s,y,s)+church(l-18*s,y,1.06*s)+church(r-27*s,y,.71*s);
    if(fire)land+=after(glow(l-23*s,135,56));
    near=firs(0,211,s*1.25)+firs(w-9,209,s*1.05);
    // The winter solstice is a lacquer tray in the moonlight. Laba is seen
    // from inside, over a warm sill with its lattice and a slow clay pot.
    function bowl(color,spoon) {
      const food=night ? times(4,i=>group(at(-20+i*13,Math.sin(i*4)*4-1,.35),silver)) :
        times(13,i=>dot(-26+noise(i)*49,noise(54+i)*7-3,3+i%2,[milk,'#bd5156','#e9b168','#762d47'][i%4]))+
        group(at(-5,-2,.38),redDates);
      const lift=night ? group(at(9,-11,.82),silver)+
        pen('M4-18h1M10-22h1M14-17h1',ink,2.1)+dot(1,16,2.4,lit)+dot(6,23,1.3,lit):
        group(at(10,-8,.64),redDates);
      const spoonful=pen('M16-1 48-37',night?'#ffd79e':'#8e3f3d',7)+
        pen('M25-13 47-36',night?'#fff7c6':'#ef9b62',1.8)+
        path('M-12-6Q7-14 31-6Q29 9 9 9Q-9 8-12-6','#ab563e','stroke="#ffe5b6" stroke-width="1.5"');
      return `<ellipse cy="32" rx="33" ry="5" fill="${ink}" opacity=".35"/>
        <path d="M-40 0Q-34 34 0 34T40 0Z" fill="${color}" stroke="${ink}" stroke-width="1.2"/>
        <path d="M-34 12Q0 24 34 12M-12 33H12" stroke="${milk}" stroke-width="3"/>
        <path d="M-27 19l5 4 4-2m12 2 6 4 6-4m12-2 5 2 4-4" stroke="${gold}" stroke-width="1.6"/>
        <ellipse rx="40" ry="10" fill="${night?'#f6cea5':'#c76952'}" stroke="${milk}" stroke-width="3"/>
        ${food}${group(at(-19,-9,.8),smoke)}
        ${spoon?after(group(night?at(1,-34):'translate(1 -22) scale(-1 1)',active(glow(8,-8,34,.55)+spoonful+lift))):''}`;
    }
    if(fire){
      const fireplace=`<path d="M-64 5V-66H64V5Z" fill="${ink}"/>
        <path d="M-70-73H70V-61H-70ZM-75 0H75V10H-75Z" fill="#89504a"/>
        <path d="M-44 0V-27Q-44-55 0-55T44-27V0Z" fill="#2f2540"/>
        <path d="M-30-4 24-10M-26-15 33-2" stroke="#a56346" stroke-width="9"/>
        ${after(glow(0,-26,90)+active(path('M-19-3C-36-15-20-28-20-34Q-18-23-9-20Q4-28-6-53Q17-42 12-21Q22-26 19-32Q30-18 17-5Z','#ff9736')+
          path('M-8-3Q-20-10-11-21L-7-14Q6-22 4-32Q22-5 5-3Z','#ffe98b')))}
        <path d="M-62-52h11m99 0h10M-61-34h12m100 0h11M-60-19h10m101 0h10" stroke="#98534a" stroke-width="5"/>
        <path d="M-6-77H53Q65-77 65-63V-19H46V-58H-6Z" fill="#d5465f"/>
        <path d="M45-27H65M45-33H65M-3-75V-59M5-75V-59" stroke="#ffca9a" stroke-width="3"/>`;
      const wool=path('M0 0C-25 19-70-10-54 8S-102 27-112 9','none','stroke="#b73656" stroke-width="2.2"')+
        dot(0,0,16,'#c32e52','stroke="#ffcca6" stroke-width="1.3"')+
        pen('M-8-12Q6-8 13 3M-12-9Q7-2 12 10M-15-3Q1 2 7 13M-8 11Q-5 4-3 3M1-14Q8-11 12-5','#ff9984',1.65);
      const stitch=pen('M51-51l4 5 5-5m-9 9 4 5 5-5M13-70l5 5 5-5m3 0 5 5 5-5','#ffe1b6',1.8)+
        pen('M46-19v6m4-6v7m4-7v5m5-5v7m5-7v6','#c1425d',2.2);
      const mug=path('M-12-1L-14-19H12L10-1Z','#4d8786')+
        pen('M12-16Q26-17 12-6',ink,3)+pen('M-14-19H12',milk,2)+group(at(-1,-12,.25),twin)+group(at(-3,-24,.49),smoke);
      center=group(at(c,post?166:181,post?1.36:Math.min(.84,s*.92)),fireplace+stitch+
        group(at(66,1),wool)+group(at(-34,-73),mug));
    }else if(night){
      const tray=`<ellipse cy="23" rx="126" ry="21" fill="#492c4f" stroke="${gold}" stroke-width="1.7"/>
        <ellipse cy="20" rx="121" ry="18" fill="#743d5f" stroke="#e89678" stroke-width="2"/>`;
      center=group(at(c,post?144:167,post?1.21:Math.min(.88,s)),
        tray+group(at(-52,-4,.98),bowl('#8976ad',false))+group(at(46,1),bowl('#416798',true))+
        group(at(-95,26,.87,-16),h.use('bloom',at(-4,0,.42))+h.use('bloom',at(7,4,.27))));
      top+=times(5,i=>group(at(w*(.11+.13*i),44+(i*47)%58,.22+.05*(i%3)),snowflake));
    }else{
      const frame=path('M0 0H20V194H0ZM19 0H31V134H19Z','#813946')+
        pen('M5 0V160M13 0V168M25 0V126M14 45h22v16H20m0 63h16v-17H21','#cd7959',2.2);
      top+=group(at(0,0,s),frame)+group(`translate(${w} 0) scale(${-s} ${s})`,frame)+
        group(at(42*s,-5,s),pen('M0 0Q12 57-3 108',ink,1.5)+
          times(5,i=>group(at(3*Math.sin(i*.71),i*13+32,.47,29+i%2*48),redDates)));
      const counter=path(`M0 171Q${c} 152 ${w} 171V221H0Z`,'#8f4943')+
        pen(`M0 174Q${c} 157 ${w} 174M0 192H${w}`,'#e39c6c',2,'opacity=".7"');
      const pot=pen('M-32-20Q-66-38-47-9L-35-6M30-20Q65-38 47-9L35-6',ink,6)+
        path('M-38-26Q-55 2-23 6H26Q53 4 39-26Z',ink)+pen('M-26 7H27','#f7a25d',5)+
        group(at(-1,-27,1,-5),path('M-40-2Q2-37 40-2Z','#844454')+pen('M-45-2H46M-6-19h11',ink,5)+
          pen('M-25-8Q-17-13-7-14','#ffe6b3',2))+
        after(group(at(-27,-30,.8),smoke));
      center=counter+group(at(c,post?164:172,post?1.16:s),
        `<ellipse rx="42" ry="6" cy="5" fill="${ink}" opacity=".38"/>`+
        group(at(0,-4),pot)+
        group(at(-56,-5,.92),bowl('#806299',true))+group(at(54,-4,.92),bowl('#486799',false)));
      near=group(at(c+100*s,187,.62,13),redDates)+shimmer(l,183,.38,lit);
    }
  }
  if(turn==='halloween'){
    top=moon(l+9,66,43*s,'#ffc886')+times(5,i=>group(at(i%2?r-i*14-(post?32:0):l-i*6,41+i*16,.63-i*.07,20-i*6),
      path('M-32-9Q-29 0-22 5Q-12 2-9 15L0 21 8 15Q12 2 22 6L32-9Q12-14 6-3L3-9-2-7-9-10-7-3Q-21-14-32-9',ink)));
    const crooked=times(6,i=>group(at((i%2?l:r)+(Math.floor(i/2)-1)*52*s,y,s*(i<=3 ? .85:1.19),i%2?6:-7),
      church(0,0,1)+path('M-25-51-12-90-10-114 8-55Z',ink)+dot(-9,-74,3,gold)));
    land=crooked;
    const cat=`<path d="M-8 4Q-32-19-14-47Q-26-52-23-84L-9-71Q4-76 14-70L29-85Q32-52 19-45Q36-13 20 4" fill="#19162e"/>
      <path d="M4 2Q-42 13-45-5Q-51-22-67-16" stroke="#19162e" stroke-width="9"/>
      <ellipse cx="-8" cy="-58" rx="5" ry="5.7" fill="${gold}"/><ellipse cx="12" cy="-58" rx="5" ry="5.7" fill="${gold}"/>
      <path d="M-7-59v3m20-3v3" stroke="${ink}" stroke-width="2"/>
      <path d="M-19-39H21" stroke="#bb4760" stroke-width="5"/><circle cy="-35" r="5" fill="#f3b842"/>`;
    const treat=group(at(28,-21,.64,22),path('M-18 0-32-14V12ZM18 0 32 12V-14Z','#f1a44c')+
      dot(0,0,16,'#ffd392')+pen('M-2 0q7-3 5 4Q-2 11-8 4Q-12-11 4-8Q16-3 7 11','#ed634d',3.2));
    const paw=group(at(22,-14,1,-20),dot(10,3,10,'#19162e')+dot(10,1,4,'#fa9ea3')+
      pen('M4-4h.1M9-6h.1M14-5h.1','#fa9ea3',2.75));
    center=group(at(c,post?151:181,post?1.32:s*.9),after(active(group(at(0,0,1.08),cat+
        pen('M-14-50l-20-4m20 7-17 3M17-52l16-4m-16 7 14 3','#ffc38b',1)+
        path('M0-51h6l-3 3Z','#ffb598')+group(at(12,-13),active(treat+paw,'ink-paw')))+glow(-46,-5,61)))+
      group(at(-37,-3,1.09,-7),pumpkin)+group(at(32,4,.79,7),pumpkin));
    near=times(14,i=>glow(w*noise(i+47),175+noise(i)*15,6,.67));
  }
  if(turn==='valentine'||turn==='may20'||turn==='birthday'||turn==='thanks'){
    const autumn=turn==='thanks',love=turn==='valentine';
    const heather=autumn?'leaf':love?'rose':'bloom';
    top=cloud(w-side-12,69,s*.8,'#fff6e0')+moon(l,71,26*s)+cloud(l,82,s*.85,milk);
    if(autumn)top+=times(14,i=>group(at(i%2?noise(i)*l:w-noise(i)*l,(post?68:30)+i*7,noise(19+i)*.38+.2,23*i),leaf));
    land=times(9,i=>sil(i%2?w-i*23*s:i*23*s,y,(.38+noise(33+i)*.45)*s,'tree'))+church(r,y,s*.78);
    near=garden(28,196,s*.94,heather)+garden(w-28,183,s,heather);
    const scaled=(body,x=c,z=post?137:173)=>group(at(x,z,post?1.09:Math.min(s,.86)*.84),body);
    if(love){
      const bouquet=times(5,i=>group(at(0,8,.9,(i-2)*23),
        pen('M0 0Q11-19 0-66','#36796e',3)+path('M4-34Q-26-26-22-43L4-34Q24-67 27-42Z','#559682')+
        group(at(0,-62-i%2*21,.95,i*17),i%2?blossom:rose)));
      const border=path('M0 0V-69Q5-36 24-39Q34-59 43-63Q53-35 62-31Q76-38 94-36Q76-14 63-12L95 0Z','#2e6b64')+
        pen('M10 0Q39-9 42-64M36-21Q39-57 12-80M46-28Q70-43 83-66','#457669',2.2)+
        h.use('rose',at(11,-78,.78,10))+h.use('rose',at(43,-52,.51,-15))+h.use('rose',at(84,-68,.57,18));
      near+=group(at(0,201,s),border)+group(`translate(${w} 207) scale(${-s*.84} ${s*.84})`,border);
      const petals=times(7,i=>group(at((i%2?1:-1)*(56+noise(i)*58),-30-noise(i+7)*40,.55+i%2*.2,38*i),
        active(path('M0 0q-12-10 2-15Q18-6 0 0','#dc4961'),'ink-petal')));
      const fold=path('M-58-25 0 7 58-25V40H-58Z','#fff1ca','stroke="#cb7067" stroke-width="2"')+
        pen('M-57 39-9 2M57 39 9 2','#db8473',2)+group(at(0,7,.59),twin);
      center=scaled(path('M-57-25 0-62 57-25V31H-57Z','#ed9b86')+after(active(bouquet)+petals)+fold);
    }else if(turn==='birthday'){
      const festoon=pen('M-5 18Q60 99 151-6',ink,1.5)+times(6,i=>{
        const t=(i+1)/7,x=-5+130*t+26*t*t,z=18+162*t-186*t*t;
        return pen(`M${round(x)} ${round(z)}v${9+i%2*10}`,rim,1)+
          group(at(x,z+10+i%2*11,.26+i%2*.13,i*16),i%2?star:twin);
      });
      top+=group(at(0,-6,s),festoon)+group(`translate(${w} -9) scale(${-s*.82} ${s*.82})`,festoon);
      const berry=path('M0 14C-20-1-10-15 0-9C13-15 17 3 0 14Z','#d93656','stroke="#b22d48" stroke-width="1.2"')+
        path('M-12-12 0-10 6-16 7-11 13-8 3-7 1-3-3-7-10-7Z','#47836a')+
        pen('M-5-3h.3M0 1h.3M4-3h.3M-2 6h.3M5 3h.3',milk,1.7);
      const candle=(x,z)=>group(at(x,z),
        pen('M0 0V-29',milk,7)+pen('M0 0V-29','#ed8eac',7,'stroke-dasharray="4 5"')+
        pen('M0-30V-37',ink,1.3)+after(glow(0,-42,33)+active(path('M0-34Q-12-36 1-54Q13-35 0-34',gold,'stroke="#fff3c0" stroke-width="2"'))));
      const cake=`<ellipse cy="36" rx="100" ry="9" fill="#fff4d8"/>
        <path d="M-73-10H73V30Q0 46-73 30Z" fill="#d35779"/><path d="M-73 15Q0 29 73 15" stroke="#ffbb9e" stroke-width="9"/>
        <path d="M-73-10H73V4Q66 21 55 0T34 3T13 5T-8 6T-29 5T-50 4T-73 0Z" fill="${milk}"/>
        <ellipse cy="-11" rx="73" ry="12" fill="${milk}"/>
        ${candle(-22,-9)}${candle(0,-15)}${candle(22,-9)}
        ${times(12,i=>dot(-64+i*11.6,20-Math.pow(i-5.5,2)*.145,1.75,milk))}
        ${times(4,i=>group(at((i%2?-1:1)*(59-(i>1?17:0)),-17,.8,i%2?-13:13),berry))}
        ${group(at(48,32,.88,28),berry)}
        ${after(times(10,i=>group(at((i%2?-1:1)*(32+i*9),-12-noise(i)*84,.4+i%3*.15,16*i),twinkle)))}`;
      center=scaled(cake,c,post?133:166);
      near+=group(at(l,172,s*.91),gift)+group(at(r,179,s*.68),gift);
    }else if(autumn){
      const branch=(x,k)=>group(at(x,192,k),pen('M0 20Q-6-40 7-137M0-72l-29-41m33 8 34-34M0-58l54-40',ink,5)+
        times(11,i=>h.use('leaf',at(-20+noise(i+11)*84,-76-noise(i+30)*75,.54+noise(i+10)*.6,79*i))));
      land+=branch(l*.5,s)+branch(r+24*s,s*.78);
      const pencil=path('M4-5H72V5H4L-7 0Z','#e99e29','stroke="#a65030" stroke-width="1.25"')+
        path('M4-5V5L-7 0Z',milk)+pen('M60-4v8',ink,3)+pen('M6-2h49',gold,2);
      const note=path('M-90-32H38L73 3V44H-90Z','#fff4cf','stroke="#9a4939" stroke-width="1.4"')+
        path('M38-32V3H73Z','#f1b878')+pen('M-74-15H-22M-74 0H-39M-74 16H-26M-74 30H-54','#da9b6c',1.8);
      const pressed=h.use('leaf',at(0,0,1.65,-14))+after(pen('M-20-1 14-16M-14 5 18-9M-6 10 12 2',milk,2.5));
      center=scaled(group(at(4,-4,1,-6),note)+group(at(41,24,.91,-39),pencil)+
        group(at(0,-33,post?1.36:1,-6),active(pressed)),c,post?129:171);
    }else{
      const book=`<path d="M-87-30Q-21-47 0-13Q38-45 87-32V28Q28 23 0 40Q-37 24-87 27Z" fill="${ink}"/>
        <path d="M-82-39Q-27-55 0-20Q25-53 82-39V19Q31 11 0 34Q-36 13-82 19Z" fill="#fff5dc"/>
        <path d="M0-17V32M-71-25Q-43-31-17-20M15-14Q41-33 69-26M-72-11Q-41-17-17-5M-71 3Q-44-3-18 9M17-1Q41-19 72-13M17 10Q42-5 71 1" stroke="#c88574" stroke-width="1.7"/>
        <path d="M39-32H51V37L45 31 39 36Z" fill="#dc506e"/>
        <path d="M-48-38h12V28l-6-5-6 4Z" fill="#697ad2"/>`;
      const thread=pen('M-42-38C-77-76-22-101 0-75Q40-113 54-70Q60-51 45-32',rim,2.4,'stroke-dasharray="3 5"');
      const home=path('M-20 16V-6L0-21 20-6V16Z','#fff4d5','stroke="#693f74" stroke-width="1.6"')+
        pen('M-24-3 0-22 24-3',ink,4)+group(at(0,4,.48),twin);
      center=scaled(book+after(active(thread+group(at(0,-60),home)+group(at(72,-52,.54),twinkle)+group(at(-68,-61,.47),twinkle))));
      near+=group(at(l,165,s*.77,-14),envelope);
    }
  }
  return {top,land,near,center};
}

export function landscape(aspect,turn,post,owner) {
  const [far,low,ink,river,lit,rim,sky]=inks[turn];
  const w=Math.max(post?336:284,Math.min(4600,Math.round(220*aspect))), c=w/2, y=160;
  // Letter on a landscape phone has a tall facing page: extend the sky
  // rather than stretching the composition or cropping either bank.
  const air=post?Math.max(0,Math.round(w/aspect)-220):0;
  const id=post?'alm-post':'alm-day';
  const side=Math.min(w*(post ? .15:.16),213);
  const snow=snowDays.has(turn),day=lightDays.has(turn),train=railDays.has(turn);
  const gradient=(name,list)=>`<linearGradient id="${id}-${name}" x2="0" y2="1">${list.map(([color,op,pos])=>`<stop offset="${pos}" stop-color="${color}" stop-opacity="${op}"/>`).join('')}</linearGradient>`;
  const paper=post?'var(--yl-letter)':'var(--yl-paper)';
  const skyLight=gradient('air',[[sky,0,0],[sky,.28,.46],[sky,.86,1]]);
  const water=gradient('water',[[river,1,0],[low,1,1]]);
  const hem=gradient('hem',[[paper,0,0],[paper,.34,.4],[paper,1,.95]]);
  const symbols={
    leaf:()=>leaf,rose:()=>rose,bloom:()=>blossom,
    hut:()=>cottage(id,ink,rim,snow,turn==='halloween'),
    roof:()=>pagoda(ink,rim,false),tower:()=>pagoda(ink,rim,true),
    tree:()=>canopy(low,lit),pine:()=>pine(ink,snow?'#e2ecf7':lit)
  };
  const used=new Set();
  const use=(k,p)=>{used.add(k);return `<use href="#${id}-${k}" transform="${p}"/>`};
  const {top,land,near,center}=special({id,c,w,y,side,post,turn,ink,low,rim,lit,snow,use});
  const defs=`<defs>${skyLight}${hem}${water}
    <radialGradient id="${id}-sun"><stop stop-color="${rim}" stop-opacity=".86"/><stop offset=".45" stop-color="${lit}" stop-opacity=".42"/><stop offset="1" stop-color="${lit}" stop-opacity="0"/></radialGradient>
    ${[...used].map(k=>`<g id="${id}-${k}">${symbols[k]()}</g>`).join('')}</defs>`;
  const stars=dust(Math.round((w+air)/(snow?7:13)),i=>{
    const x=noise(i)*w,z=noise(i+11)*(142+air)-air;
    return !post && Math.abs(x-c)<116?null:[x,z];
  },[milk],snow?[1.8,2.7,2,3,1.5]:[1.1,1.8,1.42,2.1,1.1])+
    times(Math.ceil(w/182),i=>group(at(noise(i+44)*w,126+noise(i)*23,.31),twinkle));
  const ridge=(level,amp,color,seed)=>{
    const count=Math.ceil(w/71);
    let d=`M-8 164V${level}`;
    for(let i=0;i<=count;i++) {
      const x=Math.round((w+16)*i/count)-8;
      const z=level-amp*(Math.abs(x-c)/c+.33)*(noise(i+seed)+.23);
      d+=`L${x-18} ${Math.round(z+8)}L${x} ${Math.round(z)}l18 7`;
    }
    return path(d+`V164Z`,color);
  };
  const plane=(top,height,fill)=>`<rect y="${top}" width="${w}" height="${height}" fill="${fill}"/>`;
  const bed=train||snow?plane(159,62,snow?'#cedfec':lit):
    plane(159,62,`url(#${id}-water)`)+times(Math.ceil(w/10),i=>{
      const x=noise(i+41)*w;
      return pen(`M${Math.round(x)} ${Math.round(161+noise(i+31)*38)}h${4+i%9*3}`,i%3?rim:lit,.5+i%3*.46,`opacity=".${2+i%4}"`);
    });
  const lights=dust(Math.ceil(w/8),i=>[noise(i+135)*w,158-noise(i)*8],[lit,milk],[2,1.6,2.2,2.4,1.5]);
  const field=plane(49,114,`url(#${id}-air)`)+stars+ridge(145,post?42:28,far,1)+ridge(157,post?36:26,low,9)+
    (day?'':lights)+bed;
  // David looks back along the same river. Leave text and the east/west
  // positions of the stars unmirrored on the joint Qixi night.
  const panorama=field+top+land+center+near;
  const face=owner&&turn!=='qixi'?group(`translate(${w} 0) scale(-1 1)`,panorama):panorama;
  return svg(`0 ${-air} ${w} ${220+air}`,defs+face+shoreline(w,id,turn,paper));
}
