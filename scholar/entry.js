// Leave login, learning and the room independent of the planner and its downloads.
(() => {
  'use strict';
  function init() {
    const care = !!document.getElementById('care-app');
    const root = document.getElementById(care ? 'care-app' : 'app');
    const ticket = () => {
      try {
        return care ? sessionStorage.getItem('lynn:careAdminToken') : window.LynnSync?.connected() && true;
      } catch { return null; }
    };
    if (!root) return;
    let current, session, trigger, opening = false, deep = location.hash === '#scholar';
    const caption = care ? '升学规划' : '看 David 的升学规划';
    async function open(button) {
      if (opening || current || !ticket()) return;
      const before = ticket();
      session = before;
      deep = false;
      opening = true;
      button.textContent = '打开中…';
      button.setAttribute('aria-busy', 'true');
      const active = () => !!before && before === ticket();
      const done = () => {
        current = null;
        session = null;
        if (location.hash === '#scholar') history.replaceState(history.state, '', location.pathname + location.search);
        root.querySelector('[data-open-scholar]')?.focus({preventScroll:true});
      };
      try {
        const {start} = await import('./board.js?v=admit1');
        if (active()) current = await start({owner:care, active, done});
        button.textContent = caption;
      } catch {
        button.textContent = '重试打开升学规划';
      } finally {
        opening = false;
        button.removeAttribute('aria-busy');
        if (!current) session = null;
      }
    }
    function mount() {
      const now = ticket();
      if (current && session !== now) current.dispose();
      if (!now) { trigger?.remove(); trigger = null; return; }
      if (trigger?.isConnected && root.contains(trigger)) {
        if (deep) open(trigger);
        return;
      }
      const area = root.querySelector(care ? '.words-entry .learn-actions' : '.david-study');
      if (!area) return;
      let btn = area.querySelector('[data-open-scholar]');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.openScholar = '';
        btn.setAttribute('aria-haspopup','dialog');
        btn.textContent = caption;
        if (care) {
          btn.className = 'words-entry-action';
          btn.style.cssText = 'white-space:nowrap;min-width:5.8em;flex-grow:1';
        } else {
          btn.style.cssText = 'display:block;grid-column:1/-1;justify-self:stretch;max-width:100%;font:inherit;font-weight:650;cursor:pointer;color:inherit;background:#ab89ed20;border:1px solid #a988dc70;min-height:44px;padding:9px 14px;border-radius:16px';
        }
        btn.onclick = () => open(btn);
        area.append(btn);
      }
      trigger = btn;
      if (deep) open(btn);
    }
    // Some workspace scripts finish after the home event; watch only for the
    // corresponding portal, never re-render while a plan is being edited.
    const portal = care ? '.words-entry' : '.david-study';
    new MutationObserver(records => {
      if (current && ticket() !== session) current.dispose();
      if (trigger?.isConnected && root.contains(trigger)) return;
      if (records.some(r => Array.from(r.addedNodes).some(n => n.nodeType === 1 &&
        (n.matches(portal) || n.querySelector(portal))))) mount();
    }).observe(root, {childList:true, subtree:true});
    for (const e of ['lynn-home-rendered', 'lynn-care-rendered', 'lynn-sync-status', 'pageshow']) {
      window.addEventListener(e, () => queueMicrotask(mount));
    }
    window.addEventListener('hashchange', () => { deep = location.hash === '#scholar'; mount(); });
    mount();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
