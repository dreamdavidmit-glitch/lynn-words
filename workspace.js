// Keep the gate small. Templates are inert (also for the preload scanner):
// only load a workspace on entry intent, and import tools on actual use.
(() => {
  'use strict';
  const inFlight = new Map();
  // Study retries via reload, Care in place. Remember only failed script revisions.
  const retryKey = 'lynn:workspace:retry:js';
  let failed, serial = 0;
  function mark(src, broken) {
    if (failed.has(src) === broken) return;
    if (broken) failed.add(src); else failed.delete(src);
    let backup = null;
    try {
      if (failed.size) sessionStorage.setItem(retryKey, JSON.stringify([...failed]));
      else sessionStorage.removeItem(retryKey);
    } catch {
      if (failed.size) backup = {[retryKey]: [...failed]};
    }
    // Restricted storage: only borrow an empty history entry, never replace route state.
    try {
      const state = history.state;
      if ((backup && state === null) || (Array.isArray(state?.[retryKey]) && Object.keys(state).length === 1))
        history.replaceState(backup, '');
    } catch {}
  }
  function attach(node, mount) {
    return new Promise(resolve => {
      const done = event => {
        node.onload = node.onerror = null;
        if (event.type === 'error') {
          if (node.tagName === 'LINK') node.removeAttribute('href');
          else node.remove();
          resolve(false);
        } else resolve(true);
      };
      node.onload = node.onerror = done;
      mount();
    });
  }

  // Only these two exact styles are decorative. Keep the letter usable
  // while they load (or offline), without exposing unbounded SVG/canvas.
  const paper = new Map([
    ['yearlight.css?v=lake84', `
      .year-view .year-hills,.year-post .year-hills,.year-view svg,.year-post svg,.year-post canvas{display:none!important}
      .year-view{grid-column:1/-1;min-width:0;text-align:center;padding:12px;overflow-wrap:anywhere}
      .year-view,.year-post{border:0;border-radius:18px;background:#fffaff;color:#422952}
      .year-route,.year-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
      .year-route{justify-content:center}
      .year-post{box-sizing:border-box;width:min(28rem,92vw);max-height:90vh;overflow:auto;overflow-wrap:anywhere}
      .year-status:not(.year-alert){position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
      .year-open,.year-lake,.year-post button{display:inline-flex;align-items:center;min-height:44px;max-width:100%;color:#603581}
      .year-open,.year-post button{border:0;border-radius:12px;background:#eee3fb;padding:0 14px}
      .year-post [hidden]{display:none!important}`],
    ['noel.css?v=apple18', `
      .christmas-card{grid-column:1/-1;min-width:0;overflow-wrap:anywhere}
      .christmas-card,.apple-note{background:#fffaf2!important;color:#402746;border-radius:16px;padding:12px!important}
      .christmas-card button{min-height:44px;max-width:100%;color:#583069;border:0;border-radius:10px;background:#f5e8f6}
      .christmas-card img,.apple-note img{max-width:48px;height:auto}`]
  ]);
  const retryPaper = new Set();
  function retryStyles() { for (const retry of retryPaper) retry(); }
  window.addEventListener('online', retryStyles);

  function decorate(link, css) {
    const fallback = document.createElement('style');
    fallback.textContent = css;
    document.head.append(fallback);
    function attempt() {
      retryPaper.delete(attempt);
      attach(link, () => { link.href = link.dataset.href; }).then(ok => {
        if (ok) {
          // A 200 with an empty stylesheet still fires load.
          try { if (link.sheet?.cssRules.length) return fallback.remove(); } catch {}
          link.removeAttribute('href');
        }
        retryPaper.add(attempt);
      });
    }
    attempt();
  }

  // Only two leaf scripts can fail independently. Recover once off the login
  // path; a later explicit click retries just that script, never the workspace.
  function recover(orbit, retry) {
    const event = document.getElementById('care-app') ? 'lynn-care-rendered' : 'lynn-home-rendered';
    const selector = orbit ? '[data-universe]' : '[data-retry-report]';
    let pending, opening = false;
    function offer() {
      const host = document.querySelector(orbit ? 'world-portals' : '.study-desk');
      if (!host || host.querySelector(selector)) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn secondary';
      button.style.gridColumn = '1 / -1';
      if (orbit) button.dataset.universe = host.getAttribute('destination');
      else button.dataset.retryReport = '';
      button.textContent = (orbit ? '小小宇宙' : '词卡纠错和送词') + '未加载 · 点此重试';
      if (orbit) {
        // Without the planet the mascot otherwise overlaps the links below.
        const art = host.querySelector('.valley-art');
        if (art) art.hidden = true;
        host.append(button);
      } else host.querySelector('.daily-scenes')?.after(button);
    }
    function attempt() {
      if (pending) return pending;
      pending = retry().catch(() => false).then(ok => {
        pending = null;
        if (ok) {
          window.removeEventListener(event, offer);
          document.removeEventListener('click', open, true);
          // Upgrading world-portals replaces its fallback automatically.
          if (orbit) {
            const art = document.querySelector('world-portals .valley-art');
            if (art) art.hidden = false;
          } else {
            const button = document.querySelector(selector);
            if (button && button.hasAttribute('aria-busy')) {
              const note = document.createElement('span');
              note.setAttribute('role', 'status');
              note.textContent = '纠错和送词已恢复，可在四级词卡上使用。';
              button.replaceWith(note);
            } else button?.remove();
          }
        }
        return ok;
      });
      return pending;
    }
    async function open(e) {
      const button = e.target.closest?.(selector);
      if (!button) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (opening) return;
      // An ordinary load (including the pinned offline cache) already failed.
      if (!pending && navigator.onLine === false) return window.alert('当前离线，联网后请再点一次重试。');
      opening = true;
      const portal = button.closest('world-portals');
      button.setAttribute('aria-busy', 'true');
      const ok = await attempt();
      opening = false;
      button.removeAttribute('aria-busy');
      if (!(portal || button).isConnected) return;
      if (!ok) {
        window.alert('暂时没有加载成功，请检查网络后再点一次重试。');
      } else if (orbit) (portal ? portal.querySelector('.orbit-sky') : button)?.click();
    }
    window.addEventListener(event, offer);
    document.addEventListener('click', open, true);
    offer();
    if (navigator.onLine !== false) attempt();
  }

  function request(template, group, only) {
    const jobs = [];
    // Activate links in place. Don't change which rule wins in the cascade.
    if (!only) for (const link of document.querySelectorAll('link[data-panel="'+group+'"]')) {
      if (link.hasAttribute('href')) continue;
      const css = group === 'workspace' && link.rel === 'stylesheet' && paper.get(link.dataset.href);
      if (css) decorate(link, css);
      else jobs.push(attach(link, () => { link.href = link.dataset.href; }));
    }
    const sources = new Map();
    if (!failed) {
      let saved;
      try { saved = JSON.parse(sessionStorage.getItem(retryKey)); } catch {}
      try { saved = history.state?.[retryKey] ?? saved; } catch {}
      failed = new Set(Array.isArray(saved) ? saved : []);
    }
    for (const stub of template.content.querySelectorAll('script[src]')) {
      if (stub.dataset.ready || (only ? stub !== only : stub.dataset.deferred)) continue;
      const script = document.createElement('script');
      // Concurrent fetch, ordered execution (some panels extend earlier ones).
      script.async = false;
      if (stub.type) script.type = stub.type;
      script.src = stub.getAttribute('src');
      const src = script.src;
      if (failed.has(src)) {
        const url = new URL(src);
        const id = Date.now().toString(36) + '-' + ++serial;
        if (navigator.serviceWorker?.controller || navigator.onLine === false) {
          // Keep the SW's exact query. Vary module identity and avoid
          // WebKit's failed no-CORS preload for classic scripts.
          url.hash = 'retry-' + id;
          script.crossOrigin = 'anonymous';
        } else url.searchParams.set('lw-retry', id);
        script.src = url.href;
      }
      const start = () => attach(script, () => document.head.append(script)).then(ok => {
        mark(src, !ok);
        return ok;
      });
      // A failed prerequisite must not leave a partially registered module.
      // Start downloading it now, but execute it only once its dependencies exist.
      const waitFor = (stub.dataset.requires || '').split(' ').map(s => sources.get(s)).filter(Boolean);
      let job;
      if (waitFor.length) {
        const hint = document.createElement('link');
        hint.rel = 'preload'; hint.as = 'script'; hint.href = script.src;
        if (script.crossOrigin) hint.crossOrigin = script.crossOrigin;
        // A failed prerequisite is not proof that this preload failed.
        let skipped = false;
        hint.onload = hint.onerror = event => {
          hint.onload = hint.onerror = null;
          if (event.type === 'error' && !stub.dataset.ready) mark(src, true);
          if (skipped) hint.remove();
        };
        document.head.append(hint);
        job = Promise.all(waitFor).then(ok => {
          if (ok.every(Boolean)) return start().finally(() => hint.remove());
          skipped = true;
          if (!hint.onload || !hint.relList.supports('preload')) hint.remove();
          return false;
        });
      } else job = start();
      const name = stub.getAttribute('src').split('?')[0];
      sources.set(name, job);
      jobs.push(job.then(ok => {
        if (ok) stub.dataset.ready = 'true';
        else if (!only && group === 'workspace' && !stub.dataset.requires &&
                 (name === 'word-report.js' || name === 'universe/entry.js')) {
          stub.dataset.deferred = 'true';
          recover(name === 'universe/entry.js', () => request(template, group, stub));
          return true;
        }
        return ok;
      }));
    }
    return Promise.all(jobs).then(results => results.every(Boolean));
  }

  function load(group) {
    if (group === 'workspace') retryStyles();
    if (inFlight.has(group)) return inFlight.get(group);
    const template = document.getElementById(group);
    if (!template?.content) return Promise.resolve(false);
    const task = request(template, group).catch(() => false).then(ok => {
      // Import tools may retry, but never re-run a successful script or
      // register a workspace listener twice after a login failure.
      if (!ok) inFlight.delete(group);
      return ok;
    });
    inFlight.set(group, task);
    return task;
  }

  const enter = () => load('workspace');
  function intent(event) {
    if (!event.target.matches('.sync-entry-layer input[type="password"], #care-app .login-wrap input[type="password"]')) return;
    document.removeEventListener('input', intent, true);
    document.removeEventListener('pointerdown', intent, true);
    enter();
  }
  document.addEventListener('input', intent, true);
  document.addEventListener('pointerdown', intent, true);
  window.LynnAssets = Object.freeze({enter, load});
})();
