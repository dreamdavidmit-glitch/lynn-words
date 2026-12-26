// A tiny, resolution-independent orrery. Only display geometry, never application state.
// The far half of each ring is drawn first, the sphere occludes it, then the near half.
// All coordinates live on the same 360-unit dial; nothing is clipped to a card.
(() => {
  if (!window.customElements || customElements.get('nest-orbit')) return;
  let serial = 0;
  const palettes = {
    plum:   ['#ffebbf','#ffb399','#dc8bae','#a073cf','#6541af','#372171','#1d1347'],
    indigo: ['#ffe4bd','#ffafa2','#cd98eb','#837bde','#4e43b4','#302273','#181441'],
    dusk:   ['#fff4c1','#ffbd87','#ef8985','#c06393','#814482','#48275f','#240f40'],
    tide:   ['#fff2c8','#f9c0b5','#9edddd','#6d97d7','#4b51ac','#2c2678','#191440']
  };
  const fix = n => Math.round(n*10)/10;
  function engraving() {
    // Horizontal clouds on a tilted sphere. Join the pen strokes to keep the DOM small.
    const inks = ['#fff6ed','#fff0cb','#fad0df','#b6a1ff','#3c206b','#432981'];
    const paths = inks.map(()=>'');
    for (let i=0; i<94; i++) {
      const y=fix(-175+i*3.8+Math.sin(i*32)*1.3);
      const b=fix(y*.72+9*Math.sin(i/7)), w=fix(4+12*Math.sin(i*.32));
      const c=i%6;
      paths[c]+='M-191 '+y+' Q-104 '+(b+w)+' -62 '+b+'T24 '+(b+w)+' Q81 '+(b+w*2)+' 190 '+(y+11);
    }
    return paths.map((d,i)=>'<path d="'+d+'" fill="none" stroke="'+inks[i]+'" opacity="'+(i%2?'.17':'.26')+'" stroke-width="'+(i%2?'1.3':'.7')+'"/>').join('');
  }
  function constellations(){
    const points=[[],[],[]];
    for(let i=0;i<126;i++){
      const x=fix(Math.sin(i*207.483+1)*647), y=fix(Math.sin(i*810.45)*274);
      if(x*x+y*y<30000)continue;
      points[i%3].push('M'+x+' '+y+'h.1');
    }
    return points.map((p,i)=>'<path d="'+p.join('')+'" stroke-linecap="round" stroke="'+['#fff','#fff8df','#9475c7'][i]+'" stroke-width="'+[2,3,1.7][i]+'" opacity=".68"/>').join('');
  }
  const ink = engraving(), stars = constellations();
  // A row of lit beads represents the groups of the active reading list.
  // In listening the same arc is cut into the silhouette of a sound wave.
  function inlay(tone,done,total,paint) {
    const row=[];
    const height=x=>fix(68*Math.sqrt(1-(x/373)**2));
    if (tone==='tide') {
      let d='';
      for(let i=-30;i<=30;i++){
        const x=i*7, y=height(x);
        const h=fix(1.5+Math.cos(i/19)**2*(5+13*Math.cos(i/3)**2+7*Math.sin(i*11)**2));
        d+='M'+x+' '+fix(y-h/2)+'v'+h;
      }
      return '<path d="'+d+'" stroke="#fff8c6" opacity=".32" stroke-width="5"/>'+
        '<path d="'+d+'" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>';
    }
    if (!Number.isInteger(total)||total<1||total>48) return '';
    for(let i=1;i<=total;i++) {
      const x=total===1?0:fix(-214+428*(i-1)/(total-1)),y=height(x);
      const on=i<=done;
      if(on)row.push(`<circle cx="${x}" cy="${y}" r="16" fill="${paint('shine')}"/>`);
      row.push(`<circle cx="${x}" cy="${y}" r="${on?4.7:3.7}" fill="${on?'#fffddd':'#6c428c'}" stroke="#ffebbf" stroke-width="1.4"/>`);
    }
    return '<g class="reading-beads">'+row.join('')+'</g>';
  }
  function drawing(tone,done,total,id) {
    const palette=palettes[tone]||palettes.plum;
    const [light,peach,rose,sky,violet,plum,night]=palette;
    const paint = key=>'url(#'+id+key+')';
    // Cut annular bands, rather than a thick stroke: the inner and outer edges
    // turn continuously even at the two ends of an almost edge-on ring.
    const band=(r,dy,color,width,opacity=1,front=false)=>{
      const rx=r-width, h=dy*rx/r, arc=(x,y,sweep)=>' A'+x+' '+y+' 0 0 '+sweep+' ';
      const path=front?'M-'+r+' 0'+arc(r,dy,0)+r+' 0 H'+rx+arc(rx,h,1)+(-rx)+' 0Z':
        'M-'+r+' 0'+arc(r,dy,0)+r+' 0'+arc(r,dy,0)+(-r)+' 0 M-'+rx+' 0'+arc(rx,h,1)+rx+' 0'+arc(rx,h,1)+(-rx)+' 0';
      return '<path d="'+path+'" fill="'+color+'" opacity="'+opacity+'"/>';
    };
    const glint=(x,y,s,tone='#fff9dc')=>'<g transform="translate('+x+' '+y+') scale('+s+')"><circle r="23" fill="'+paint('shine')+'"/><path d="M0 -16Q1 -1 10 0 Q1 1 0 16 Q-1 1 -10 0 Q-1 -1 0 -16Z" fill="'+tone+'"/></g>';
    const rings=[
      [275,49,'#e5ccff',1.3,.7],[290,52,'#ccb6fa',9,.38],[309,55.5,paint('dust'),17,.53],
      [326,58.8,paint('dust'),16,.84],[330,59.7,'#fff1d8',3.3,.92],
      [358,64.6,paint('dust'),23],[366,66,'#ffd3b0',4,.86],
      [382,69,'#fff5d8',3.4,.96],[402,73,'#ba8bca',1,.67],[428,78,'#fff8e8',1.1,.8]
    ];
    return `<svg viewBox="-180 -180 360 360" width="100%" height="100%" fill="none" overflow="visible" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="${id}globe"><circle r="165"/></clipPath>
        <linearGradient id="${id}gas" x1=".2" y1="0" x2=".62" y2="1">
          <stop stop-color="${light}"/><stop offset=".14" stop-color="${peach}"/><stop offset=".32" stop-color="${rose}"/>
          <stop offset=".51" stop-color="${sky}"/><stop offset=".77" stop-color="${violet}"/><stop offset="1" stop-color="${plum}"/>
        </linearGradient>
        <radialGradient id="${id}light" cx=".19" cy=".13" r=".89">
          <stop stop-color="#fffad6" stop-opacity=".84"/><stop offset=".23" stop-color="${peach}" stop-opacity=".16"/>
          <stop offset=".47" stop-color="${violet}" stop-opacity=".04"/><stop offset=".74" stop-color="${plum}" stop-opacity=".47"/>
          <stop offset=".94" stop-color="${night}" stop-opacity=".92"/><stop offset="1" stop-color="${plum}" stop-opacity=".78"/>
        </radialGradient>
        <radialGradient id="${id}rim">
          <stop offset=".78" stop-color="${peach}" stop-opacity="0"/><stop offset=".94" stop-color="${rose}" stop-opacity=".12"/>
          <stop offset=".987" stop-color="#ffc0bc" stop-opacity=".42"/><stop offset="1" stop-color="#fff6d7" stop-opacity=".96"/>
        </radialGradient>
        <radialGradient id="${id}shine"><stop stop-color="#fffef5"/><stop offset=".18" stop-color="#fff3cf" stop-opacity=".7"/><stop offset="1" stop-color="#fff1b9" stop-opacity="0"/></radialGradient>
        <radialGradient id="${id}pearl" cx=".26" cy=".16" r=".87"><stop stop-color="#fffceb"/><stop offset=".34" stop-color="${peach}"/><stop offset=".7" stop-color="${rose}"/><stop offset="1" stop-color="${plum}"/></radialGradient>
        <linearGradient id="${id}dust"><stop stop-color="${rose}"/><stop offset=".11" stop-color="#ffffe6"/><stop offset=".43" stop-color="#ffd0a4"/><stop offset=".65" stop-color="#ffd9c9"/><stop offset=".92" stop-color="${sky}"/><stop offset="1" stop-color="#ffe8ba"/></linearGradient>
        <linearGradient id="${id}tangent"><stop stop-color="${violet}" stop-opacity="0"/><stop offset=".23" stop-color="${rose}" stop-opacity=".56"/><stop offset=".65" stop-color="#fff5db"/><stop offset="1" stop-color="#ffe4c9" stop-opacity=".48"/></linearGradient>
        <linearGradient id="${id}rise" gradientUnits="userSpaceOnUse" x1="-564" y1="0" x2="440" y2="0">
          <stop stop-color="${rose}" stop-opacity="0"/><stop offset=".41" stop-color="#fff8db"/>
          <stop offset=".81" stop-color="#fff4c4" stop-opacity=".76"/><stop offset="1" stop-color="#fff1d7" stop-opacity=".15"/>
        </linearGradient>
      </defs>
      <circle r="245" fill="${paint('shine')}" opacity=".46"/>
      ${stars}
      <g class="orbit-far" stroke="${paint('tangent')}" stroke-width="1.5">
        <path d="M-1460 128 Q-829 476 -152 177T890 -205"/>
        <path opacity=".72" d="M-1460 115 Q-829 466 -151 166T890 -218" stroke-dasharray="1 8" stroke-linecap="round" stroke-width="2"/>
        <path opacity=".78" stroke="${paint('rise')}" d="M-779 100 Q-410 -287 528 -169"/>
      </g>
      <g class="orbit-tilt" transform="rotate(-17)">
        <g class="orbit-band" opacity=".94">${rings.map(a=>band(...a)).join('')}</g>
        <g clip-path="${paint('globe')}">
          <circle r="165" fill="${paint('gas')}"/>
          <g opacity=".75">
            <path d="M-173-91C-120-44 30-147 84-119Q149-91 178-95L174-42Q88-91-12-61T-170-57Z" fill="${peach}" opacity=".68"/>
            <path d="M-176-53C-75-28-10-112 44-82S108-114 169-69C89-103 89-28 31-57S-61-13-176-35Z" fill="${peach}"/>
            <path d="M-175-18C-95-5-12-70 6-36C30 2 100-83 173-32Q90-47 54-22C15-3-1-3-14-25C-33-52-83 11-175-18Z" fill="${light}" opacity=".6"/>
            <path d="M-182 2Q-123 25-60-8C-15-34 28 21 91-14T179-2Q109-11 55 18C-13 57-34-13-56 3Q-117 39-188 21Z" fill="${rose}"/>
            <path d="M-174 20C-56 65-33-14 25 33C63 60 120-8 183 25L172 47Q123 28 68 50C32 65-19 35-49 52Q-128 71-174 20Z" fill="${violet}" opacity=".58"/>
            <path d="M-175 79C-144 117-53 32-11 59S73 111 180 57Q102 112 24 89Q-53 63-99 114Z" fill="${rose}" opacity=".68"/>
            <path d="M-166 95Q-60 81-12 106T161 81Q49 144-1 117T-144 119Z" fill="${sky}"/>
            ${ink}
          </g>
          <circle r="165" fill="${paint('light')}"/>
          <path d="M-175 66Q6 115 175 68" stroke="${night}" stroke-width="16" opacity=".31"/>
          <circle r="165" fill="${paint('rim')}"/>
        </g>
        <g clip-path="${paint('globe')}">${rings.map(([r,h,c,w,o])=>band(r,h,c,w,o,true)).join('')}</g>
        <path d="M-329 0A329 60 0 0 0 329 0" stroke="white" stroke-width="1.1"/>
        ${inlay(tone,done,total,paint)}
        <circle cx="-282" cy="33" r="5.8" fill="${paint('pearl')}"/>
        <circle cx="219" cy="-67" r="12" fill="${paint('pearl')}"/>
        ${glint(-192,51,1.2)}${glint(145,57,.75)}${glint(314,-34,.65)}
      </g>
      <g class="companion">
        <circle cx="-231" cy="-104" r="24" fill="${paint('pearl')}" stroke="#fff6e1" stroke-width="1"/>
        <ellipse cx="-231" cy="-105" rx="32" ry="32" stroke="#fffdf0" stroke-dasharray="2 6" opacity=".69"/>
      </g>
      ${glint(-155,-154,1.38)}${glint(218,108,1.08)}${glint(121,-181,.69)}
      <g class="orbit-outliers">${glint(-350,-14,.86)}${glint(-407,184,1.14)}</g>
    </svg>`;
  }
  customElements.define('nest-orbit',class extends HTMLElement{
    connectedCallback() {
      if (this.querySelector('svg')) return;
      this.setAttribute('aria-hidden','true');
      this.insertAdjacentHTML('afterbegin', drawing(this.getAttribute('tone'),Number(this.dataset.done),
        Number(this.dataset.total),'nest-orbit-'+(++serial)+'-'));
    }
  });
})();
