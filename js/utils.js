/* Small shared helpers: DOM, escaping, toasts, modals, image compression. No dependencies. */
(function () {
  'use strict';
  const SAN = (window.SAN = window.SAN || {});
  const U = (SAN.utils = {});

  /* ---------- tiny event bus ---------- */
  const handlers = {};
  SAN.bus = {
    on(evt, fn) {
      (handlers[evt] = handlers[evt] || []).push(fn);
      return () => { handlers[evt] = handlers[evt].filter((f) => f !== fn); };
    },
    emit(evt, data) {
      (handlers[evt] || []).slice().forEach((fn) => {
        try { fn(data); } catch (e) { console.error(e); }
      });
    }
  };

  /* ---------- DOM ---------- */
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.icon = (name, cls) => `<svg class="icon ${cls || ''}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.raf = (fn) => { let q = false; return () => { if (q) return; q = true; requestAnimationFrame(() => { q = false; fn(); }); }; };
  U.reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- safe storage ---------- */
  U.ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };

  /* ---------- urls ---------- */
  U.safeUrl = (u) => {
    const s = String(u || '').trim();
    if (!s) return '';
    try {
      const x = new URL(s, location.href);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
    } catch (e) { return ''; }
  };
  // For outbound links typed by the admin (adds https:// when missing).
  U.safeLink = (u) => {
    let s = String(u || '').trim();
    if (!s) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    try {
      const x = new URL(s);
      return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
    } catch (e) { return ''; }
  };
  U.isVideo = (u) => /\.(mp4|webm)(\?|#|$)/i.test(String(u || '').replace(/%2F/gi, '/'));
  // Accept Google Drive share links. The file must be shared as 'Anyone with the link'.
  U.driveFileId = (value) => {
    const s = String(value || '').trim();
    if (!/drive\.google\.com|docs\.google\.com/i.test(s)) return '';
    const m = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/) || s.match(/\/uc\?[^#]*id=([a-zA-Z0-9_-]+)/);
    return m ? m[1] : '';
  };
  U.mediaUrl = (value) => {
    const s = U.safeUrl(value); if (!s) return '';
    const id = U.driveFileId(s);
    return id ? `https://drive.google.com/uc?export=view&id=${encodeURIComponent(id)}` : s;
  };
  U.drivePreviewUrl = (value) => {
    const id = U.driveFileId(value); return id ? `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview` : U.safeUrl(value);
  };
  U.youtubeId = (value) => {
    const s = String(value || '').trim();
    const m = s.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : '';
  };
  U.youtubeThumb = (value) => { const id = U.youtubeId(value); return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ''; };
  // Load the YouTube IFrame API once. Resolves with window.YT.
  let ytPromise = null;
  U.loadYouTube = () => {
    if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
    if (ytPromise) return ytPromise;
    ytPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); resolve(window.YT); };
      const t = document.createElement('script'); t.src = 'https://www.youtube.com/iframe_api'; t.async = true;
      t.onerror = () => { ytPromise = null; reject(new Error('YouTube API blocked')); };
      document.head.appendChild(t);
    });
    return ytPromise;
  };
  U.youtubeEmbed = (value, muted, captions) => {
    const id = U.youtubeId(value); if (!id) return '';
    const q = new URLSearchParams({ rel: '0', playsinline: '1', mute: muted ? '1' : '0', cc_load_policy: captions ? '1' : '0' });
    return `https://www.youtube-nocookie.com/embed/${id}?${q.toString()}`;
  };

  /* ---------- dates ---------- */
  U.formatDate = (ts) => {
    if (!ts) return '';
    try { return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ts)); } catch (e) { return ''; }
  };
  // Firebase push ids embed their creation time; lets old records (no date field) show a date.
  U.pushIdTime = (id) => {
    const C = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
    let t = 0;
    for (let i = 0; i < 8; i++) {
      const k = C.indexOf(String(id).charAt(i));
      if (k < 0) return 0;
      t = t * 64 + k;
    }
    return t > 1.3e12 && t < Date.now() + 864e5 ? t : 0;
  };

  U.stars = (n) => {
    let h = '';
    for (let i = 1; i <= 5; i++) h += `<svg class="icon star ${i <= n ? 'on' : ''}" aria-hidden="true" focusable="false"><use href="#i-star"></use></svg>`;
    return `<span class="stars" role="img" aria-label="${n} out of 5 stars">${h}</span>`;
  };

  U.phone = (n) => {
    n = String(n || '').replace(/\D/g, '');
    return n.length === 11 ? `+${n.slice(0, 2)} ${n.slice(2, 4)} ${n.slice(4, 7)} ${n.slice(7)}` : n ? '+' + n : '';
  };

  U.copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (er) { ok = false; }
      ta.remove();
      return ok;
    }
  };

  /* ---------- count-up numbers: <b data-count="120" data-prefix="Rs. "> ---------- */
  U.countUp = (root) => {
    U.$$('[data-count]', root || document).forEach((el) => {
      const end = Number(el.dataset.count) || 0, from = Number(el.dataset.from) || 0, pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
      const fmt = (n) => pre + Math.round(n).toLocaleString('en-LK') + suf;
      if (U.reduceMotion() || end === from) { el.textContent = fmt(end); return; }
      const t0 = performance.now(), dur = 900;
      const step = (t) => { const k = Math.min(1, (t - t0) / dur); el.textContent = fmt(from + (end - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  };

  /* ---------- toast ---------- */
  U.toast = (msg, type, action) => {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast ' + (type || 'info');
    t.textContent = msg;
    if (action && action.href) {
      const a = document.createElement('a'); a.className = 'toast-action'; a.href = action.href; a.textContent = action.label || 'View';
      t.appendChild(a);
    }
    root.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, type === 'error' ? 6000 : (action ? 4800 : 3200));
  };

  /* ---------- modal ---------- */
  let active = null;
  U.modal = function (opts) {
    if (active) active.close(true);
    const o = Object.assign({ title: '', html: '', size: 'md', bare: false, onClose: null }, opts);
    const prev = document.activeElement;
    const root = document.getElementById('modalRoot');
    const back = document.createElement('div');
    back.className = 'modal-backdrop' + (o.bare ? ' bare' : '');
    back.innerHTML = o.bare
      ? `<div class="modal-bare" role="dialog" aria-modal="true" aria-label="${U.esc(o.title || 'Preview')}" tabindex="-1">${o.html}</div>`
      : `<div class="modal modal-${o.size}" role="dialog" aria-modal="true" aria-labelledby="modalTitle" tabindex="-1">
           <div class="modal-head"><h2 id="modalTitle">${U.esc(o.title)}</h2>
           <button class="icon-btn" type="button" data-modal-close aria-label="Close">${U.icon('x')}</button></div>
           <div class="modal-body">${o.html}</div></div>`;
    root.appendChild(back);
    document.body.classList.add('modal-open');
    const dlg = back.firstElementChild;
    let closed = false;

    const api = { el: dlg, backdrop: back, close };
    active = api;

    function focusables() {
      return U.$$('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])', dlg).filter((e) => e.offsetParent !== null);
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'Tab') {
        const f = focusables();
        if (!f.length) { e.preventDefault(); return; }
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function close(immediate) {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey, true);
      back.classList.remove('show');
      const finish = () => {
        back.remove();
        if (active === api) {
          active = null;
          document.body.classList.remove('modal-open');
          if (prev && prev.focus && document.contains(prev)) prev.focus({ preventScroll: true });
        }
        if (typeof o.onClose === 'function') o.onClose();
      };
      if (immediate === true || U.reduceMotion()) finish(); else setTimeout(finish, 220);
    }
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    back.addEventListener('click', (e) => { if (e.target.closest('[data-modal-close]')) close(); });
    document.addEventListener('keydown', onKey, true);
    requestAnimationFrame(() => {
      back.classList.add('show');
      const af = dlg.querySelector('[autofocus]');
      (af || dlg).focus({ preventScroll: true });
    });
    return api;
  };

  U.confirm = (message, opts) => new Promise((resolve) => {
    const o = Object.assign({ title: 'Please confirm', okText: 'Confirm', danger: false }, opts);
    const m = U.modal({
      title: o.title, size: 'sm',
      html: `<p class="confirm-msg">${U.esc(message)}</p>
             <div class="modal-actions"><button class="btn btn-ghost" type="button" data-c="no">Cancel</button>
             <button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" type="button" data-c="yes" autofocus>${U.esc(o.okText)}</button></div>`,
      onClose: () => resolve(false)
    });
    m.el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]');
      if (!b) return;
      resolve(b.dataset.c === 'yes');
      m.close();
    });
  });

  U.lightbox = (src, alt) => {
    const m = U.modal({ bare: true, title: alt || 'Image preview', html: `<img src="${U.esc(src)}" alt="${U.esc(alt || '')}"><button class="icon-btn lb-close" type="button" data-modal-close aria-label="Close preview">${U.icon('x')}</button>` });
    m.backdrop.addEventListener('click', () => m.close());
  };

  /* ---------- free image hosting (Cloudinary unsigned upload) ---------- */
  U.uploadReady = () => { const u = (SAN.config || {}).upload || {}; return !!(u.cloudName && u.uploadPreset); };
  // Resolves with the public https URL of the uploaded image.
  U.uploadImage = async (file, onProgress) => {
    const cfg = SAN.config.upload || {};
    if (!U.uploadReady()) throw new Error('Photo upload is not set up yet.');
    if (!/^image\//.test(file.type)) throw new Error('Please choose an image file (JPG, PNG, WEBP).');
    if (file.size > (cfg.maxMB || 8) * 1048576 * 4) throw new Error('That file is too large.');
    const c = await U.compressImage(file, 1600, 0.85);
    const fd = new FormData(); fd.append('file', c.blob, 'upload.' + c.ext); fd.append('upload_preset', cfg.uploadPreset); if (cfg.folder) fd.append('folder', cfg.folder);
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); x.open('POST', `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`);
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100)); };
      x.onload = () => { try { const r = JSON.parse(x.responseText); if (x.status < 300 && r.secure_url) resolve(r.secure_url); else reject(new Error((r.error && r.error.message) || 'Upload failed.')); } catch (e) { reject(new Error('Upload failed.')); } };
      x.onerror = () => reject(new Error('Network problem during upload.'));
      x.send(fd);
    });
  };

  /* ---------- image compression (canvas, no library) ---------- */
  U.compressImage = async (file, maxSize, quality) => {
    maxSize = maxSize || 1600; quality = quality || 0.86;
    const keep = { blob: file, contentType: file.type, ext: (file.type.split('/')[1] || 'img').replace('svg+xml', 'svg').replace('jpeg', 'jpg') };
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return keep;
    try {
      const bmp = await (window.createImageBitmap ? createImageBitmap(file) : new Promise((res, rej) => {
        const im = new Image(); const url = URL.createObjectURL(file);
        im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = rej; im.src = url;
      }));
      const w0 = bmp.width, h0 = bmp.height;
      const scale = Math.min(1, maxSize / Math.max(w0, h0));
      const c = document.createElement('canvas');
      c.width = Math.round(w0 * scale); c.height = Math.round(h0 * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/webp', quality));
      if (blob && blob.type === 'image/webp' && (blob.size < file.size || scale < 1)) return { blob, contentType: 'image/webp', ext: 'webp' };
      return keep;
    } catch (e) { return keep; }
  };
})();
