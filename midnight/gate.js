(() => {
  'use strict';
  if (location.hostname === 'dreamdavidmit-glitch.github.io') {
    const hash = location.hash;
    location.replace('https://two-windows-2027.pages.dev/' +
      (hash === '#David' || hash === '#Lynn' ? hash : ''));
    return;
  }

  const form = document.querySelector('form');
  const field = form.elements.code;
  const button = form.querySelector('button');
  const caption = button.querySelector('span');
  const idle = caption.textContent;
  const feedback = document.getElementById('feedback');
  let pending = null;
  let retryAt = 0;
  let tick;

  function refresh() {
    clearTimeout(tick);
    const left = Math.ceil((retryAt - Date.now()) / 1000);
    field.readOnly = !!pending;
    button.disabled = !!pending || left > 0;
    caption.textContent = pending ? '正在拆信…' : left > 0 ? left + ' 秒后再试' : idle;
    if (left > 0) tick = setTimeout(refresh, 1000);
    else if (retryAt) {
      retryAt = 0;
      feedback.textContent = '';
    }
  }

  function retryTime(value) {
    const now = Date.now();
    const time = /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value);
    return Number.isFinite(time) ? Math.max(time, now) : now + 5000;
  }

  function correct(message) {
    feedback.textContent = message;
    field.setAttribute('aria-invalid', 'true');
    field.focus();
    field.select();
  }

  function ascii(text) {
    return text.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
  }

  field.addEventListener('input', () => {
    if (/[０-９]/.test(field.value)) field.value = ascii(field.value);
    field.removeAttribute('aria-invalid');
    if (!retryAt) feedback.textContent = '';
  });
  field.addEventListener('paste', event => {
    if (!event.clipboardData || pending) return;
    const text = ascii(event.clipboardData.getData('text/plain')).replace(/\s/g, '');
    event.preventDefault();
    const full = text.length === 8;
    if (!/^[0-9]{1,8}$/.test(text) ||
        (!full && field.value.length - field.selectionEnd + field.selectionStart + text.length > 8)) {
      correct('请粘贴 8 位数字，或重新输入。');
      return;
    }
    if (full) field.select();
    field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || Date.now() < retryAt) return;
    const code = field.value;
    if (!/^[0-9]{8}$/.test(code)) {
      correct('通行码需要 8 位数字，再看看吧。');
      return;
    }
    const request = new AbortController();
    pending = request;
    refresh();
    feedback.textContent = '';
    const timeout = setTimeout(() => request.abort(), 12000);
    let wrong = false;
    let accepted = false;
    try {
      const response = await fetch('/api/enter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        signal: request.signal,
        body: JSON.stringify({ code })
      });
      const result = response.status === 200 ? await response.json().catch(() => null) : null;
      if (pending !== request) return;
      if (result?.ok === true) {
        field.value = '';
        accepted = true;
        location.reload();
      } else if (response.status === 401) {
        wrong = true;
      } else if (response.status === 429) {
        retryAt = retryTime(response.headers.get('Retry-After'));
        feedback.textContent = '试得有点快，稍等片刻再拆信吧。';
      } else {
        feedback.textContent = '山谷邮局暂时没能打开信封，请稍后重试。';
      }
    } catch {
      if (pending === request) feedback.textContent = request.signal.aborted
        ? '等得有点久了，请再试一次。' : '暂时连不上邮局，请检查网络后重试。';
    } finally {
      clearTimeout(timeout);
      if (pending === request && !accepted) {
        pending = null;
        refresh();
        if (wrong) correct('通行码没对上，再检查一下生日顺序吧。');
      }
    }
  });

  // iOS can shrink the visual viewport without resizing the page.
  const viewport = window.visualViewport;
  viewport?.addEventListener('resize', () => {
    const compact = viewport.scale === 1 && viewport.height < 530 &&
      viewport.height < innerHeight - 80;
    document.body.classList.toggle('typing', compact);
    if (compact) form.scrollIntoView({ block: 'start' });
  });
  window.addEventListener('pagehide', () => {
    pending?.abort();
    pending = null;
    field.value = '';
    field.removeAttribute('aria-invalid');
    feedback.textContent = '';
    clearTimeout(tick);
  });
  window.addEventListener('pageshow', refresh);
  field.disabled = false;
  refresh();
})();
