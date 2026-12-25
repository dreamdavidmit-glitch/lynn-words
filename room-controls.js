// One toolbar for the embedded room, the Care entrance and fullscreen.
// Reuse the original buttons, live labels, form fields and their handlers.
const paths = {
  light:'M9 18h6m-5 3h4M8.7 15c0-2.2-3.2-3-3.2-7a6.5 6.5 0 0 1 13 0c0 4-3.2 4.8-3.2 7zM10 8l2 2 2-2m-2 2v5',
  sky:'M2 16h20M5 20h14M7 16a5 5 0 0 1 10 0M12 3v3m-8 1 2 2m14-2-2 2M2 12l1 .5m19-.5-1 .5',
  sound:'M11 4 6 9H3v6h3l5 5zM15 9a4.5 4.5 0 0 1 0 6M18 5.8a8.6 8.6 0 0 1 0 12.4',
  muted:'M11 4 6 9H3v6h3l5 5zM16 10l5 5m0-5-5 5',
  speak:'M5 18 3 21l.8-5a9 8.5 0 1 1 4 3L5 20m3-9h.2m3.7 0h.2m3.7 0h.2',
  expand:'M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5',
  restore:'M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4'
};
function icon(name) {
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[name]+'"/></svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}
function tool(button, label, name, on) {
  if (!button) return;
  button.classList.add('room-tool');
  button.dataset.short=label;
  button.style.setProperty('--room-icon',icon(name));
  if (on) button.style.setProperty('--room-icon-on',icon(on));
  if (!button.title) button.title=label;
}
function panelTitle(panel, title, trigger, close) {
  const heading=document.createElement('div');
  heading.className='room-panel-title';
  const text=document.createElement('strong');
  text.textContent=title;
  const button=document.createElement('button');
  button.type='button';
  button.setAttribute('aria-label','关闭'+title);
  button.textContent='×';
  button.onclick=()=>{close();trigger.focus({preventScroll:true});};
  heading.append(text,button);
  panel.prepend(heading);
  panel.setAttribute('role','group');
  panel.setAttribute('aria-label',title);
}
function groupLights(list, channels, owner) {
  const groups=new Map();
  for (const label of [...list.children]) {
    const input=label.querySelector('[data-room-light]');
    if (!input) {
      label.classList.add('room-switch-all');
      continue;
    }
    const key=input.dataset.roomLight;
    const zone=key==='hall-main'?'hall':key.startsWith('david-')?'david':'lynn';
    if (!groups.has(zone)) groups.set(zone,[]);
    // Keep the unabridged name accessible even when a photo has a long caption.
    const name=channels[key].label;
    const span=document.createElement('span');
    span.textContent=name.replace(/^(?:David|Lynn)\s*(?:·\s*)?/,'');
    label.title=name;
    label.replaceChildren(span,input);
    groups.get(zone).push(label);
  }
  for (const zone of [owner,owner==='lynn'?'david':'lynn','hall']) {
    if (!groups.has(zone)) continue;
    const title=document.createElement('b');
    title.textContent=zone==='hall'?'公共区域':zone==='lynn'?'Lynn 的房间':'David 的房间';
    list.append(title,...groups.get(zone));
  }
}
export function arrangeRoomControls({hud, tools, location, peer, lights, channels, owner, fullscreen, closeLights, dusk}) {
  const identity=document.createElement('div');
  identity.className='room-identity';
  identity.append(location,peer);
  hud.prepend(identity);
  tools.setAttribute('role','group');
  tools.setAttribute('aria-label','房间操作');
  const light=lights.querySelector('[data-room-light-trigger]');
  const panel=lights.querySelector('[data-room-light-panel]');
  // Older keepsake widgets set a viewport-only inline limit, which can
  // overflow shorter in-page stages. The shared stylesheet sizes both panels.
  panel.style.removeProperty('max-height');
  const sky=tools.querySelector('[data-room-dusk-trigger]');
  const timePanel=tools.querySelector('.room-dusk-panel');
  const together=tools.querySelector(':scope > .room-light-trigger:not(.room-ambient-toggle,.room-speech-trigger)');
  if (together) {
    together.classList.add('room-sunset-invite');
    hud.append(together);
  }
  tools.prepend(lights);
  tools.append(fullscreen);
  tool(light,'灯光','light');
  tool(sky,'窗景','sky');
  tool(tools.querySelector('[data-room-ambient]'),'声音','muted','sound');
  tool(tools.querySelector('.room-speech-trigger'),'说话','speak');
  tool(fullscreen,'全屏','expand','restore');
  const list=panel.querySelector('[data-room-main-lights]');
  const pictures=panel.querySelector('[data-room-picture-lights]');
  const presets=panel.querySelector('[data-room-light-scene]').parentElement;
  presets.classList.add('room-presets');
  panel.querySelector('strong').remove();
  panel.prepend(presets,panel.querySelector('.room-dimmer'));
  groupLights(list,channels,owner);
  groupLights(pictures,channels,owner);
  panelTitle(panel,'房间灯光',light,closeLights);
  if (timePanel) {
    timePanel.style.removeProperty('max-height');
    const projector=timePanel.querySelector('.night-projector');
    if (projector) timePanel.querySelector('[data-room-dusk-play]').after(projector);
    panelTitle(timePanel,'窗景与时间',sky,()=>dusk.close());
    sky.addEventListener('click',closeLights);
    light.addEventListener('click',()=>dusk.close());
  }
  // Pointer dismissal is handled by the light and sky controls themselves.
  // Keyboard users can also tab between tools without a menu left over the scene.
  tools.addEventListener('focusin',event=>{
    if (!lights.contains(event.target)) closeLights();
    if (!sky?.parentElement.contains(event.target)) dusk?.close();
  });
  tools.addEventListener('focusout',event=>{
    if (event.relatedTarget && !tools.contains(event.relatedTarget)) {
      closeLights();dusk?.close();
    }
  });
  light.addEventListener('keydown',event=>{
    if (event.key==='Escape' && panel.classList.contains('open')) closeLights();
  });
}
