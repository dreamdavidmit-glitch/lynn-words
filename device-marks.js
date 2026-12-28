// Local UI receipts only: never put learning data, sessions or messages here.
(function(root) {
  'use strict';
  const memory = new Map();

  function has(key, value) {
    if (memory.get(key) === value) return true;
    try { if (root.localStorage.getItem(key) === value) return true; } catch {}
    try { return root.sessionStorage.getItem(key) === value; } catch { return false; }
  }

  // A separate, tiny store survives a full localStorage bucket. Never make a
  // blocked database a prerequisite for entering the universe or learning.
  function receipt(key, value, write) {
    return new Promise(resolve => {
      let settled = false;
      const finish = ok => { settled = true; clearTimeout(timer); resolve(ok); };
      const timer = setTimeout(() => finish(false), 1200);
      try {
        const open = root.indexedDB.open('lynn-ui-receipts', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('seen');
        open.onerror = open.onblocked = () => finish(false);
        open.onsuccess = () => {
          const db = open.result;
          try {
            if (settled) return;
            const tx = db.transaction('seen', write ? 'readwrite' : 'readonly');
            const store = tx.objectStore('seen');
            const operation = write ? store.put(value, key) : store.get(key);
            tx.oncomplete = () => finish(write || operation.result === value);
            tx.onabort = () => finish(false);
          } catch { finish(false); }
          finally { db.close(); }
        };
      } catch { finish(false); }
    });
  }

  async function restore(key, value) {
    if (has(key, value)) return true;
    if (await receipt(key, value, false)) memory.set(key, value);
    return has(key, value);
  }

  function mark(key, value) {
    memory.set(key, value);
    let saved = false;
    try {
      root.localStorage.setItem(key, value);
      saved = root.localStorage.getItem(key) === value;
    } catch {}
    if (!saved) {
      try { root.sessionStorage.setItem(key, value); } catch {}
    }
    return receipt(key, value, true).then(copied => saved || copied);
  }

  root.LynnMarks = Object.freeze({has, restore, mark});
})(globalThis);
