/* Admin: Control Center (top of every public page) + Dashboard (#/admin). Visible only after Google sign-in with the authorized account.
 * NOTE: hiding UI is not security - all writes are enforced by database.rules.json. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, S = SAN.store, C = SAN.config;
  const A = (SAN.actions = SAN.actions || {});
  const F = (SAN.forms = SAN.forms || {});
  const { $, $$, esc, icon } = U;
  const AD = (SAN.admin = {});
  const isAdmin = () => !!(SAN.session && SAN.session.isAdmin && !SAN.session.previewMode);
  const catName = (id) => (C.categories.find((c) => c.id === id) || { name: id }).name;

  const SECTIONS = [
    ['overview', 'Overview', 'grid'], ['services', 'Services', 'briefcase'], ['searchKeywords', 'Search keywords', 'search'], ['ads', 'Advertisements', 'megaphone'],
    ['logo', 'Logo', 'image'], ['settings', 'Website settings', 'settings'], ['reviews', 'Reviews', 'message'], ['contact', 'Contact & payment', 'landmark'], ['orders', 'Orders & Customers', 'users'], ['invoices', 'Invoices', 'file-text']
  ];
  let section = 'overview';
  let svcFilter = { q: '', cat: 'all' };

  const run = async (promise, ok) => {
    try { await promise; if (ok) U.toast(ok, 'success'); return true; } catch (e) { console.error(e); U.toast(SAN.api.friendlyError(e), 'error'); return false; }
  };

  /* ---------- Admin Control Center ---------- */
  AD.renderCenter = function () {
    const host = $('#adminCenter');
    if (!host) return;
    if (!isAdmin() || SAN.currentPage === 'admin') { host.hidden = true; host.innerHTML = ''; return; }
    const g = S.state.gigs, ads = S.state.ads;
    host.hidden = false;
    host.innerHTML = `<section class="admin-center glass" aria-label="Admin Control Center">
      <div class="ac-head"><span class="pill pill-gold">${icon('shield')} Admin Control Center</span><span class="muted ac-user">${esc(SAN.session.user.email)}</span><label class="admin-preview-switch"><span>Customer view</span><input type="checkbox" data-action="preview-mode" ${SAN.session.previewMode ? 'checked' : ''}><i class="switch-ui"><b></b></i></label></div>
      <div class="ac-actions">
        <button class="btn btn-primary btn-sm" type="button" data-action="add-service">${icon('plus')} Add service</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="add-ad">${icon('megaphone')} Add advertisement</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/admin/logo">${icon('image')} Logo</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/admin/settings">${icon('settings')} Settings</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="go" data-href="#/admin/overview">${icon('grid')} Dashboard</button>
        <button class="btn btn-ghost btn-sm" type="button" data-action="signout">${icon('logout')} Sign out</button>
      </div>
      <div class="ac-stats"><span class="chip-stat"><b>${g.length}</b> services</span><span class="chip-stat"><b>${g.filter((x) => !x.visible).length}</b> hidden</span>
      <span class="chip-stat"><b>${ads.filter((a) => a.active).length}</b> active ads</span><span class="chip-stat"><b>${S.state.reviews.length}</b> reviews</span></div></section>`;
  };

  /* ---------- form helpers ---------- */
  const err = (id) => `<small class="field-error" data-err="${id}" role="alert"></small>`;
  function showErrors(form, errors) {
    $$('[data-err]', form).forEach((e) => { e.textContent = errors[e.dataset.err] || ''; });
    const first = Object.keys(errors)[0];
    if (first && form.elements[first]) form.elements[first].focus();
    return !first;
  }
  function uploadField(prefix, value, folder, label) {
    const prevHtml = value && U.mediaUrl(value) ? (U.youtubeId(value) ? `<div class="up-yt"><img src="${esc(U.youtubeThumb(value))}" alt="Preview"><i>${icon('video')}</i></div>` : `<img src="${esc(U.mediaUrl(value))}" alt="Preview" onerror="this.style.display='none'">`) : '';
    return `<div class="field upload-field"><label for="${prefix}-url">${label || 'Media URL'}</label>
      <div class="upload-row"><input id="${prefix}-url" name="url" type="url" inputmode="url" placeholder="Paste the link here (YouTube or Google Drive)" value="${esc(value)}" autocomplete="off">
      <button class="btn btn-primary btn-sm url-upload-btn" type="button" data-url-upload>${icon('upload')} <span>URL Upload</span></button>${U.uploadReady() ? `<input type="file" accept="image/*" hidden data-file-input><button class="btn btn-ghost btn-sm" type="button" data-file-pick data-only="image">${icon('image')} From device</button>` : ''}</div>
      <small class="hint">Copy the link from YouTube or Google Drive (Share &rarr; Anyone with the link), paste it above and press <b>URL Upload</b>. No need to open Google Drive here.</small>
      <small class="url-status" aria-live="polite"></small>
      <div class="upload-preview">${prevHtml}</div>${err('url')}</div>`;
  }
  // "URL Upload": checks the pasted link, saves it into the form and shows a preview.
  function bindUpload(form) {
    const input = form.elements.url; if (!input) return;
    const prev = $('.upload-preview', form), status = $('.url-status', form), btn = $('[data-url-upload]', form), errEl = $('[data-err="url"]', form);
    const check = (v) => (form._urlCheck ? form._urlCheck(v) : !!U.mediaUrl(v));
    const label = $('span', btn);
    const preview = (v) => {
      if (!v || !check(v)) { prev.innerHTML = ''; return; }
      prev.innerHTML = U.youtubeId(v) ? `<div class="up-yt"><img src="${esc(U.youtubeThumb(v))}" alt="Preview"><i>${icon('video')}</i></div>` : `<img src="${esc(U.mediaUrl(v))}" alt="Preview" onerror="this.style.display='none'">`;
    };
    const setStatus = (text, kind) => { if (status) { status.textContent = text; status.className = 'url-status ' + (kind || ''); } };
    form._saveUrl = function () {
      const v = input.value.trim();
      if (errEl) errEl.textContent = '';
      if (!v) { setStatus('Paste a link first.', 'bad'); input.focus(); return false; }
      if (!check(v)) { setStatus(form._urlHint || 'That link does not look right. Check it and try again.', 'bad'); input.focus(); return false; }
      input.value = U.safeUrl(v); form.dataset.urlSaved = input.value;
      preview(input.value); setStatus('URL saved. Ready to use.', 'ok');
      btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('saved', 'pop'); if (label) label.textContent = 'URL saved';
      return true;
    };
    form._resetUrl = function () { input.value = ''; form.dataset.urlSaved = ''; prev.innerHTML = ''; setStatus('', ''); btn.classList.remove('saved', 'pop'); if (label) label.textContent = 'URL Upload'; };
    btn.addEventListener('click', form._saveUrl);
    const pick = $('[data-file-pick]', form), fileIn = $('[data-file-input]', form);
    if (pick) {
      pick.addEventListener('click', () => fileIn.click());
      fileIn.addEventListener('change', async () => {
        if (!fileIn.files[0]) return; pick.disabled = true; setStatus('Uploading photo...', '');
        try { input.value = await U.uploadImage(fileIn.files[0], (p) => setStatus('Uploading photo... ' + p + '%', '')); form._saveUrl(); }
        catch (e) { setStatus(e.message, 'bad'); }
        pick.disabled = false; fileIn.value = '';
      });
    }
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); form._saveUrl(); } });
    input.addEventListener('input', () => {
      form.dataset.urlSaved = ''; btn.classList.remove('saved', 'pop'); if (label) label.textContent = 'URL Upload'; setStatus('', '');
      preview(input.value.trim());
    });
  }
  const urlOk = (v) => !v || !!U.safeUrl(v);

  /* ---------- Service form ---------- */
  function openServiceForm(g) {
    const edit = !!g;
    g = g || { cat: 'video', title: '', price: '', desc: '', url: '', keywords: '', visible: true, featured: false, order: null };
    const m = U.modal({
      title: edit ? 'Edit service' : 'Add new service', size: 'lg',
      html: `<form data-form="service" novalidate>
        <div class="form-grid">
          <div class="field"><label for="sv-cat">Category</label><select id="sv-cat" name="cat">${C.categories.map((c) => `<option value="${c.id}" ${c.id === g.cat ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <div class="field"><label for="sv-title">Service name *</label><input id="sv-title" name="title" type="text" maxlength="150" value="${esc(g.title)}" required autofocus>${err('title')}</div>
        </div>
        <div class="field"><label for="sv-price">Price</label><textarea id="sv-price" name="price" rows="2" maxlength="600" placeholder="e.g. Rs. 2,500 / video">${esc(g.price)}</textarea>${err('price')}</div>
        <div class="field"><label for="sv-amount">Cart price in Rs. (number only, optional)</label><input id="sv-amount" name="amount" type="number" min="0" step="1" value="${g.amount == null ? '' : g.amount}" placeholder="e.g. 2500"><small class="hint">If filled, the cart and orders always use exactly this amount (fixes wrong totals such as Rs. 1). If empty, the number is read from the price text.</small>${err('amount')}</div>
        <div class="field"><label for="sv-desc">Description</label><textarea id="sv-desc" name="desc" rows="5" maxlength="4000">${esc(g.desc)}</textarea>${err('desc')}</div>
        ${uploadField('sv', g.url, 'services', 'Image / video / Google Drive link')}
        <div class="field"><label for="sv-keywords">Search keywords (comma separated)</label><input id="sv-keywords" name="keywords" maxlength=1000 value="${esc(g.keywords || '')}" placeholder="video, youtube, reels, editing, montage"><small class="hint">These words make this service appear when customers search them.</small></div>
        <div class="form-grid">
          <div class="field"><label for="sv-order">Display order (optional)</label><input id="sv-order" name="order" type="number" step="1" value="${g.order === null ? '' : g.order}" placeholder="Lower numbers first">${err('order')}</div>
          <div class="field checks"><label class="check"><input type="checkbox" name="visible" ${g.visible ? 'checked' : ''}> Visible to visitors</label>
          <label class="check"><input type="checkbox" name="featured" ${g.featured ? 'checked' : ''}> Featured on homepage</label></div>
        </div>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Cancel</button><button class="btn btn-primary" type="submit">${edit ? 'Save changes' : 'Add service'}</button></div>
      </form>`
    });
    const form = $('form', m.el);
    form._svc = { id: edit ? g.id : null, prevCat: g.cat, modal: m };
    bindUpload(form);
  }
  F.service = async (form) => {
    if (form.dataset.uploading) return;
    const f = form.elements, e = {};
    const title = f.title.value.trim(), url = f.url.value.trim(), order = f.order.value.trim();
    if (!title) e.title = 'Service name is required.';
    if (f.price.value.length > 600) e.price = 'Price is too long (600 max).';
    if (f.desc.value.length > 4000) e.desc = 'Description is too long (4000 max).';
    if (!urlOk(url)) e.url = 'Enter a valid http(s) URL or upload an image.';
    if (order && !isFinite(Number(order))) e.order = 'Order must be a number.';
    if (!showErrors(form, e)) return;
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.classList.add('loading');
    const ok = await run(SAN.api.saveGig({
      id: form._svc.id, cat: f.cat.value, prevCat: form._svc.prevCat,
      data: { title, price: f.price.value.trim(), desc: f.desc.value.trim(), amount: f.amount.value.trim() === '' ? null : Math.max(0, Number(f.amount.value)), url: url ? U.safeUrl(url) : '', keywords: (f.keywords.value || '').trim(), visible: f.visible.checked, featured: f.featured.checked, order: order === '' ? null : Number(order) }
    }), form._svc.id ? 'Service updated.' : 'Service added.');
    btn.disabled = false; btn.classList.remove('loading');
    if (ok) form._svc.modal.close();
  };
  A['add-service'] = () => openServiceForm(null);
  A['edit-service'] = (el) => { const c = el.closest('[data-id]'); const g = S.state.gigs.find((x) => x.id === c.dataset.id && x.cat === c.dataset.cat); if (g) openServiceForm(g); };
  A['delete-service'] = async (el) => {
    const c = el.closest('[data-id]'); const g = S.state.gigs.find((x) => x.id === c.dataset.id && x.cat === c.dataset.cat);
    if (!g || !(await U.confirm(`Delete "${g.title}" permanently?`, { danger: true, okText: 'Delete' }))) return;
    run(SAN.api.deleteGig(g.cat, g.id), 'Service deleted.');
  };
  A['toggle-visible'] = (el) => {
    const c = el.closest('[data-id]'); const g = S.state.gigs.find((x) => x.id === c.dataset.id && x.cat === c.dataset.cat);
    if (g) run(SAN.api.patchGig(g.cat, g.id, { visible: !g.visible }), g.visible ? 'Service hidden.' : 'Service is now visible.');
  };

  /* ---------- Advertisement list (shown on the homepage for the admin, and inside the ad manager) ---------- */
  const adThumb = (a) => (U.youtubeId(a.url) ? `<span class="ad-row-thumb"><img src="${esc(U.youtubeThumb(a.url))}" alt="" loading="lazy"><i>${icon('video')}</i></span>` : (U.mediaUrl(a.url) ? `<span class="ad-row-thumb"><img src="${esc(U.mediaUrl(a.url))}" alt="" loading="lazy"></span>` : `<span class="ad-row-thumb"><i>${icon('image')}</i></span>`));
  AD.adList = function () {
    const ads = S.state.ads, n = ads.length, active = ads.filter((a) => a.active).length;
    const head = `<div class="ad-admin-head"><div><span class="pill pill-gold">${icon('megaphone')} Advertisement list</span><p class="muted ad-admin-sub">Only you can see this. Ads play in this order &middot; ${active} of ${n} active.</p></div><button class="btn btn-primary btn-sm" type="button" data-action="add-ad">${icon('plus')} Add to list</button></div>`;
    if (!n) return head + `<div class="empty">${icon('megaphone')}<h3>The list is empty</h3><p>Paste a YouTube or image link and press Add to list.</p></div>`;
    return head + `<ol class="ad-list">${ads.map((a, i) => `<li class="ad-row ${a.active ? '' : 'off'}" data-id="${esc(a.id)}" style="--i:${i}">
      <input class="ad-pos" type="number" min="1" max="${n}" value="${i + 1}" data-ad-pos aria-label="Play position of ${esc(a.title || 'advertisement')}" title="Change the play order">
      ${adThumb(a)}
      <div class="row-main"><strong>${esc(a.title || 'Untitled')}</strong><span class="muted">${a.mediaType === 'youtube' ? 'YouTube video' : 'Image banner'} &middot; ${a.mediaType === 'youtube' ? (a.muted ? 'Muted' : 'Sound on') + ' &middot; ' : ''}${a.duration > 0 ? a.duration + ' min &middot; ' : ''}<b class="${a.active ? 'st-on' : 'st-off'}">${a.active ? 'Active' : 'Inactive'}</b></span></div>
      <div class="row-actions">${sw(a.active, 'toggle-ad', a.active ? 'Active - click to deactivate' : 'Inactive - click to activate')}
        <button class="icon-btn" type="button" data-action="ad-up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>${icon('up')}</button>
        <button class="icon-btn" type="button" data-action="ad-down" aria-label="Move down" ${i === n - 1 ? 'disabled' : ''}>${icon('down')}</button>
        <button class="icon-btn" type="button" data-action="edit-ad" aria-label="Edit">${icon('edit')}</button>
        <button class="icon-btn danger" type="button" data-action="delete-ad" aria-label="Delete">${icon('trash')}</button></div></li>`).join('')}</ol>`;
  };

  /* ---------- Ad manager (add to list / edit) ---------- */
  const AD_HINT = { youtube: 'Paste a YouTube video link (youtube.com/watch..., youtu.be/..., or Shorts).', image: 'Paste an image link or a Google Drive share link (Anyone with the link).' };
  function openAdForm(a) {
    const edit = !!a;
    a = a || { title: '', desc: '', url: '', link: '', mediaType: 'youtube', muted: true, captions: false, active: true };
    const type0 = a.mediaType === 'youtube' ? 'youtube' : 'image';
    let unsub = null;
    const m = U.modal({
      title: edit ? 'Edit advertisement' : 'Advertisement manager', size: 'lg',
      onClose: () => { if (unsub) unsub(); },
      html: `<form data-form="ad" novalidate class="ad-form">
        <div class="seg" role="tablist" aria-label="Advertisement type">
          <button type="button" role="tab" data-ad-type="youtube" class="${type0 === 'youtube' ? 'on' : ''}" aria-selected="${type0 === 'youtube'}">${icon('video')} Upload video</button>
          <button type="button" role="tab" data-ad-type="image" class="${type0 === 'image' ? 'on' : ''}" aria-selected="${type0 === 'image'}">${icon('image')} Upload image</button>
        </div>
        <input type="hidden" name="mediaType" value="${type0}">
        ${uploadField('ad', a.url, 'ads', type0 === 'youtube' ? 'YouTube video link' : 'Image / Google Drive link')}
        <div class="form-grid">
          <div class="field"><label for="ad-title">Title</label><input id="ad-title" name="title" type="text" maxlength="120" value="${esc(a.title)}">${err('title')}</div>
          <div class="field" data-only="image"><label for="ad-link">Clickable link (optional)</label><input id="ad-link" name="link" type="text" inputmode="url" maxlength="2000" placeholder="https://..." value="${esc(a.link)}">${err('link')}</div>
        </div>
        <div class="field"><label for="ad-dur">Show for (minutes, optional)</label><input id="ad-dur" name="duration" type="number" min="0" max="1440" step="0.5" value="${a.duration > 0 ? a.duration : ''}" placeholder="e.g. 2 — then it switches to the next ad automatically"><small class="hint">Leave empty for the default (images 6.5 s, videos until they end).</small></div>
        <div class="field"><label for="ad-desc">Description</label><textarea id="ad-desc" name="desc" rows="2" maxlength="500">${esc(a.desc)}</textarea>${err('desc')}</div>
        <div class="field checks"><label class="check" data-only="youtube"><input type="checkbox" name="muted" ${a.muted !== false ? 'checked' : ''}> Muted (recommended - browsers only autoplay muted videos reliably)</label>
          <label class="check" data-only="youtube"><input type="checkbox" name="captions" ${a.captions ? 'checked' : ''}> Show captions by default</label>
          <label class="check"><input type="checkbox" name="active" ${a.active ? 'checked' : ''}> Active (show on the website)</label></div>
        <p class="hint lock-note" data-only="youtube">${icon('shield')} Video ads autoplay and are locked: visitors cannot pause, change the volume or click the video.</p>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>${edit ? 'Cancel' : 'Close'}</button><button class="btn btn-primary" type="submit">${edit ? 'Save changes' : icon('plus') + ' Add to list'}</button></div>
      </form>${edit ? '' : `<div class="ad-modal-list" id="adModalList">${AD.adList()}</div>`}`
    });
    const form = $('form', m.el); form._ad = { id: edit ? a.id : null, modal: m };
    const setType = (t) => {
      form.elements.mediaType.value = t;
      $$('[data-ad-type]', form).forEach((b) => { const on = b.dataset.adType === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
      $$('[data-only]', form).forEach((el) => { el.hidden = el.dataset.only !== t; });
      $('label[for="ad-url"]', form).textContent = t === 'youtube' ? 'YouTube video link' : 'Image / Google Drive link';
      form._urlHint = AD_HINT[t]; form.elements.url.placeholder = AD_HINT[t];
      form._urlCheck = (v) => (t === 'youtube' ? !!U.youtubeId(v) : !!U.mediaUrl(v) && !U.youtubeId(v));
    };
    bindUpload(form);
    $$('[data-ad-type]', form).forEach((b) => b.addEventListener('click', () => { if (form.elements.mediaType.value === b.dataset.adType) return; setType(b.dataset.adType); form._resetUrl(); }));
    setType(type0);
    if (edit && a.url) { form.dataset.urlSaved = a.url; }
    const listEl = $('#adModalList', m.el);
    if (listEl) unsub = SAN.bus.on('ads', () => { listEl.innerHTML = AD.adList(); });
    $('#ad-url', form).focus({ preventScroll: true });
  }
  F.ad = async (form) => {
    const f = form.elements, e = {};
    const type = f.mediaType.value;
    if (!form.dataset.urlSaved || form.dataset.urlSaved !== f.url.value.trim()) { if (!form._saveUrl()) return; } // press URL Upload automatically
    const url = f.url.value.trim(), link = f.link.value.trim();
    if (type === 'image' && link && !U.safeLink(link)) e.link = 'Enter a valid link (https://...).';
    if (!form._ad.id && S.state.ads.some((x) => x.url === U.safeUrl(url))) { U.toast('This URL is already in the list.', 'info'); return; }
    if (!showErrors(form, e)) return;
    const btn = $('button[type=submit]', form); btn.disabled = true; btn.classList.add('loading');
    const isNew = !form._ad.id;
    const ok = await run(SAN.api.saveAd({ id: form._ad.id, data: { title: f.title.value.trim(), desc: f.desc.value.trim(), url: U.safeUrl(url), link: type === 'image' && link ? U.safeLink(link) : '', mediaType: type, muted: f.muted.checked, captions: f.captions.checked, active: f.active.checked, duration: Number(f.duration.value) > 0 ? Number(f.duration.value) : null } }), isNew ? 'Added to the advertisement list.' : 'Advertisement updated.');
    btn.disabled = false; btn.classList.remove('loading');
    if (!ok) return;
    if (isNew) { form._resetUrl(); f.duration.value = ''; f.title.value = ''; f.desc.value = ''; f.link.value = ''; f.muted.checked = true; f.captions.checked = false; f.active.checked = true; f.url.focus(); }
    else form._ad.modal.close();
  };
  F['search-keyword'] = async (form) => {
    const label = form.elements.label.value.trim(); if (!label) return;
    if ((S.state.searchKeywords || []).some(w => w.label.toLowerCase() === label.toLowerCase() && w.cat === form.elements.cat.value)) return U.toast('That keyword already exists for this category.', 'info');
    const ok = await run(SAN.api.addSearchKeyword(label, form.elements.cat.value), 'Search keyword added.'); if (ok) form.reset();
  };
  A['delete-keyword'] = async (el) => { const id = el.closest('[data-id]').dataset.id; const w = (S.state.searchKeywords || []).find(x=>x.id===id); if (w && await U.confirm(`Delete search keyword "${w.label}"?`, {danger:true, okText:'Delete'})) run(SAN.api.deleteSearchKeyword(id), 'Keyword deleted.'); };
  A['add-ad'] = () => openAdForm(null);
  const adOf = (el) => S.state.ads.find((x) => x.id === el.closest('[data-id]').dataset.id);
  A['edit-ad'] = (el) => { const a = adOf(el); if (a) openAdForm(a); };
  A['delete-ad'] = async (el) => { const a = adOf(el); if (a && (await U.confirm(`Delete advertisement "${a.title || 'Untitled'}"?`, { danger: true, okText: 'Delete' }))) run(SAN.api.deleteAd(a.id), 'Advertisement deleted.'); };
  A['toggle-ad'] = (el) => { const a = adOf(el); if (a) run(SAN.api.patchAd(a.id, { active: !a.active }), a.active ? 'Advertisement deactivated.' : 'Advertisement activated.'); };
  function moveAdTo(id, pos) {
    const ids = S.state.ads.map((a) => a.id), i = ids.indexOf(id), j = Math.max(0, Math.min(ids.length - 1, pos));
    if (i < 0 || i === j) return;
    ids.splice(j, 0, ids.splice(i, 1)[0]);
    run(SAN.api.reorderAds(ids));
  }
  A['ad-up'] = (el) => { const id = el.closest('[data-id]').dataset.id; moveAdTo(id, S.state.ads.findIndex((a) => a.id === id) - 1); };
  A['ad-down'] = (el) => { const id = el.closest('[data-id]').dataset.id; moveAdTo(id, S.state.ads.findIndex((a) => a.id === id) + 1); };
  // type a new number (1, 2, 3...) to change the play order
  document.addEventListener('change', (e) => {
    const inp = e.target.closest && e.target.closest('[data-ad-pos]'); if (!inp) return;
    if (!isAdmin()) return;
    const n = parseInt(inp.value, 10);
    if (!isFinite(n)) { inp.value = inp.defaultValue; return; }
    moveAdTo(inp.closest('[data-id]').dataset.id, n - 1);
  });

  /* ---------- Settings forms ---------- */
  F.logo = async (form) => {
    if (form.dataset.uploading) return;
    const url = form.elements.url.value.trim();
    if (!url || !U.mediaUrl(url)) return showErrors(form, { url: 'Paste a valid image URL or Google Drive share link.' });
    const btn = $('button[type=submit]', form); btn.disabled = true;
    await run(SAN.api.updateSettings({ logo: U.safeUrl(url) }), 'Logo updated.');
    btn.disabled = false; form.dataset.dirty = '';
  };
  A['reset-logo'] = async () => { if (await U.confirm('Switch back to the default logo?', { okText: 'Reset' })) run(SAN.api.updateSettings({ logo: '' }), 'Default logo restored.'); };

  F.settings = async (form) => {
    const f = form.elements, e = {};
    const wa = f.whatsapp.value.replace(/\D/g, '');
    if (wa && (wa.length < 9 || wa.length > 15)) e.whatsapp = 'Enter the number with country code, digits only (e.g. 94714980024).';
    if (f.heroTitle.value.length > 150) e.heroTitle = 'Max 150 characters.';
    if (f.heroSubtitle.value.length > 400) e.heroSubtitle = 'Max 400 characters.';
    if (!showErrors(form, e)) return;
    const btn = $('button[type=submit]', form); btn.disabled = true;
    await run(SAN.api.updateSettings({ whatsapp: wa, heroTitle: f.heroTitle.value.trim(), heroSubtitle: f.heroSubtitle.value.trim(), footerNote: f.footerNote.value.trim() }), 'Website settings saved.');
    btn.disabled = false; form.dataset.dirty = '';
  };
  F.contact = async (form) => {
    const f = form.elements, e = {};
    ['fb', 'yt', 'tg'].forEach((k) => { if (f[k].value.trim() && !U.safeLink(f[k].value)) e[k] = 'Enter a valid link.'; });
    if (f.bank.value.length > 2000) e.bank = 'Max 2000 characters.';
    if (!showErrors(form, e)) return;
    const btn = $('button[type=submit]', form); btn.disabled = true;
    await run(SAN.api.updateSettings({ fb: U.safeLink(f.fb.value), yt: U.safeLink(f.yt.value), tg: U.safeLink(f.tg.value), bank: f.bank.value.trim() }), 'Contact & payment details saved.');
    btn.disabled = false; form.dataset.dirty = '';
  };

  /* ---------- Dashboard ---------- */
  const thumb = (url) => (U.youtubeId(url) ? `<span class="thumb-ph">${icon('video')} YouTube</span>` : (U.mediaUrl(url) && !U.isVideo(url) ? `<img src="${esc(U.mediaUrl(url))}" alt="" loading="lazy">` : `<span class="thumb-ph">${icon(U.isVideo(url) ? 'video' : 'image')}</span>`));
  const sw = (on, action, label) => `<button class="switch ${on ? 'on' : ''}" type="button" role="switch" aria-checked="${on}" aria-label="${label}" data-action="${action}"><i></i></button>`;
  const secHead = (t, sub, btn) => `<div class="dash-head"><div><h2>${t}</h2>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${btn || ''}</div>`;
  const sf = (id, label, inner, hint) => `<div class="field"><label for="${id}">${label}</label>${inner}${hint ? `<small class="hint">${hint}</small>` : ''}${err(id)}</div>`;

  const views = {
    overview() {
      const g = S.state.gigs, ads = S.state.ads, rs = S.state.reviews;
      const orders = (SAN.cart && SAN.cart.orders) || [];
      const money = (n) => SAN.cart.money(n);
      const live = orders.filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected');
      const paidSum = live.filter((o) => o.paymentStatus === 'Paid').reduce((n, o) => n + (Number(o.total) || 0), 0);
      const dueSum = live.filter((o) => o.paymentStatus !== 'Paid').reduce((n, o) => n + (Number(o.total) || 0), 0);
      const a = rs.length ? (rs.reduce((s, r) => s + r.rating, 0) / rs.length).toFixed(1) : '-';
      const stat = (ic, n, l, sub, opts) => `<div class="stat card rise" style="--i:${stat.k++}">${icon(ic)}<b ${typeof n === 'number' ? `data-count="${n}" ${opts && opts.prefix ? `data-prefix="${opts.prefix}"` : ''}` : ''}>${typeof n === 'number' ? 0 : n}</b><span>${l}</span>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
      stat.k = 0;
      const norm = (s) => (!s || s === 'New' ? 'Pending' : s);
      const statuses = ['Pending', 'Accepted', 'In progress', 'Completed', 'Rejected'];
      const st = statuses.map((x) => [x, orders.filter((o) => norm(o.status) === x).length]);
      const maxSt = Math.max(1, ...st.map((x) => x[1]));
      const recent = orders.slice(0, 5);
      return secHead('Dashboard', 'A live look at your store, orders and payments.') + `<div class="stats">
        ${stat('cart', orders.length, 'Orders', live.filter((o) => norm(o.status) === 'Pending').length + ' pending')}
        ${stat('landmark', paidSum, 'Paid revenue', orders.filter((o) => o.paymentStatus === 'Paid').length + ' paid orders', { prefix: 'Rs. ' })}
        ${stat('clock', dueSum, 'Awaiting payment', 'Bank transfers to verify', { prefix: 'Rs. ' })}
        ${stat('bolt', S.state.online === null ? '...' : S.state.online ? 'Online' : 'Offline', 'Database', 'Live connection')}
        ${stat('briefcase', g.length, 'Services', g.filter((x) => !x.visible).length + ' hidden')}
        ${stat('megaphone', ads.filter((x) => x.active).length, 'Active ads', ads.length + ' in the list')}
        ${stat('message', rs.length, 'Reviews', 'Average ' + a)}
        ${stat('users', new Set(orders.map((o) => o.uid || (o.customer || {}).email)).size, 'Customers', 'Who ordered')}</div>
        <div class="dash-two">
        <div class="card pad rise" style="--i:8"><h3>Orders by status</h3><div class="cat-bars">${st.map((x, i) => `<div class="bar-row"><span>${x[0]}</span><div class="bar"><i style="width:${Math.round((x[1] / maxSt) * 100)}%;--d:${i * 90}ms"></i></div><b>${x[1]}</b></div>`).join('')}</div>
        <h3 class="mt">Services by category</h3><div class="cat-bars">${C.categories.map((c, i) => { const n = g.filter((x) => x.cat === c.id).length; return `<div class="bar-row"><span>${esc(c.name)}</span><div class="bar"><i style="width:${g.length ? Math.round((n / g.length) * 100) : 0}%;--d:${i * 90}ms"></i></div><b>${n}</b></div>`; }).join('')}</div></div>
        <div class="card pad rise" style="--i:9"><div class="recent-head"><h3>Recent orders</h3><a class="btn btn-ghost btn-sm" href="#/admin/orders">View all</a></div>
        ${recent.length ? `<ul class="recent-list">${recent.map((o) => { const c = o.customer || {}; return `<li><span class="rc-av">${esc((c.name || '?').charAt(0).toUpperCase())}</span><div><b>${esc(c.name || 'Customer')}</b><small>${esc((o.items || []).map((i) => i.title).join(', ') || '-')}</small></div><div class="rc-end"><b>${money(o.total || 0)}</b><span class="tag ${o.paymentStatus === 'Paid' ? 'ok' : 'wait'}">${esc(o.paymentStatus === 'Paid' ? 'Paid' : (o.paymentStatus || 'Pending'))}</span></div></li>`; }).join('')}</ul>` : '<p class="muted">No orders yet. New orders appear here instantly.</p>'}</div></div>
        <div class="quick"><button class="btn btn-primary" type="button" data-action="add-service">${icon('plus')} Add service</button><button class="btn btn-ghost" type="button" data-action="add-ad">${icon('plus')} Add to ad list</button><a class="btn btn-ghost" href="#/home">${icon('external')} View website</a></div>`;
    },
    services() {
      const list = S.state.gigs.filter((g) => (svcFilter.cat === 'all' || g.cat === svcFilter.cat) && (!svcFilter.q || (g.title + ' ' + g.desc + ' ' + g.price + ' ' + (g.keywords || '') + ' ' + catName(g.cat)).toLowerCase().includes(svcFilter.q.toLowerCase())));
      return secHead('Services', 'Add, edit, hide or delete services.', `<button class="btn btn-primary" type="button" data-action="add-service">${icon('plus')} Add service</button>`)
        + `<div class="toolbar"><input type="search" id="dsq" placeholder="Search services..." value="${esc(svcFilter.q)}" aria-label="Search services"><select id="dsc" aria-label="Filter by category"><option value="all">All categories</option>${C.categories.map((c) => `<option value="${c.id}" ${svcFilter.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>`
        + `<div class="rows" id="svcRows">${rowsServices(list)}</div>`;
    },
    searchKeywords() {
      const words = S.state.searchKeywords || [];
      return secHead('Search keywords', 'Add terms customers may type (for example video, editing, reels). Choose a category to make that term filter the matching services.')
        + `<form class="card pad" data-form="search-keyword"><div class="form-grid"><div class="field"><label for="kw-label">Keyword</label><input id="kw-label" name="label" maxlength="60" required placeholder="e.g. video"></div><div class="field"><label for="kw-cat">Match category</label><select id="kw-cat" name="cat"><option value="all">All services</option>${C.categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></div></div><button class="btn btn-primary" type="submit">${icon('plus')} Add keyword</button></form>
        <div class="rows">${words.length ? words.map(w=>`<div class="row" data-id="${esc(w.id)}"><div class="row-main"><strong>${esc(w.label)}</strong><span class="muted">${esc(w.cat === 'all' ? 'All services' : catName(w.cat))}</span></div><div class="row-actions"><button class="icon-btn danger" type="button" data-action="delete-keyword" aria-label="Delete keyword">${icon('trash')}</button></div></div>`).join('') : '<div class="empty"><h3>No custom keywords yet</h3><p>Add keywords above. Service names and descriptions are also searchable automatically.</p></div>'}</div>`;
    },
    ads() {
      return secHead('Advertisements', 'Plays on the homepage in this order. Change the number to re-order, switch ads on or off.', `<button class="btn btn-primary" type="button" data-action="add-ad">${icon('plus')} Add to list</button>`)
        + `<div class="ad-admin glass inline">${AD.adList()}</div>`;
    },
    logo() {
      const cur = S.logo();
      return secHead('Logo', 'Shown in the header and used as the browser tab icon.')
        + `<div class="card pad"><div class="logo-prev"><img data-logo src="${esc(cur)}" alt="Current logo" width="96" height="96"></div>
        <form data-form="logo" novalidate>${uploadField('lg', S.state.settings.logo || '', 'branding', 'Logo image (square works best)')}
        <div class="modal-actions left"><button class="btn btn-primary" type="submit">Save logo</button><button class="btn btn-ghost" type="button" data-action="reset-logo">Use default logo</button></div></form></div>`;
    },
    settings() {
      const s = S.state.settings;
      return secHead('Website settings', 'Leave a field empty to use the built-in default.')
        + `<form class="card pad" data-form="settings" novalidate>
        ${sf('whatsapp', 'WhatsApp number (with country code)', `<input id="whatsapp" name="whatsapp" type="tel" inputmode="numeric" value="${esc(s.whatsapp || '')}" placeholder="${esc(C.whatsapp)}">`, 'Used by every Buy Now button. Default: ' + esc(C.whatsapp))}
        ${sf('heroTitle', 'Homepage headline', `<input id="heroTitle" name="heroTitle" type="text" maxlength="150" value="${esc(s.heroTitle || '')}">`)}
        ${sf('heroSubtitle', 'Homepage description', `<textarea id="heroSubtitle" name="heroSubtitle" rows="3" maxlength="400">${esc(s.heroSubtitle || '')}</textarea>`)}
        ${sf('footerNote', 'Footer note', `<input id="footerNote" name="footerNote" type="text" maxlength="200" value="${esc(s.footerNote || '')}">`)}
        <div class="modal-actions left"><button class="btn btn-primary" type="submit">Save settings</button></div></form>`;
    },
    reviews() {
      const rs = S.state.reviews;
      return secHead('Reviews', 'Delete spam or inappropriate reviews.')
        + `<div class="rows">${rs.length ? rs.map((r) => `<div class="row" data-id="${esc(r.id)}"><div class="row-main"><strong>${esc(r.name)} ${U.stars(r.rating)}</strong><span class="muted">${esc(U.formatDate(r.ts))}</span><p class="row-text">${esc(r.msg)}</p>${r.reply ? `<p class="row-text rev-reply-mini">${icon('reply')} ${esc(r.reply.text)}</p>` : ''}</div>
          <div class="row-actions"><button class="icon-btn" type="button" data-action="reply-review" aria-label="Reply">${icon('reply')}</button><button class="icon-btn danger" type="button" data-action="delete-review" aria-label="Delete review">${icon('trash')}</button></div></div>`).join('') : `<div class="empty">${icon('message')}<h3>No reviews yet</h3></div>`}</div>`;
    },
    orders() {
      const list = (SAN.cart && SAN.cart.orders) || [];
      const customers = {};
      list.forEach(o => { const c=o.customer||{}; const k=o.uid||c.email||c.phone||o.id; if(!customers[k] || Number(o.createdAt)>Number(customers[k].createdAt)) customers[k]=o; });
      const rows = list.map(o => { const c=o.customer||{}; const items=(o.items||[]).map(i=>i.title).join(', '); return `<tr><td><b>${esc(c.name||'Customer')}</b><small>${esc(c.email||'')}</small><small>${esc(c.phone||'')}</small><small>WhatsApp: ${esc(c.whatsapp||'—')}</small><small>Order ID: ${esc(o.id)}</small></td><td>${esc(items||'—')}<small>${esc(o.notes||'No additional notes')}</small></td><td>${esc(SAN.cart.money(o.total||0))}</td><td><small>${esc(o.method||'—')}</small><small>${esc(o.reference||'No reference')}</small>${o.slip&&U.safeUrl(o.slip)?`<small><a class="slip-link" href="${esc(U.safeUrl(o.slip))}" target="_blank" rel="noopener noreferrer">View payment slip</a></small>`:''}<small>${esc(o.paymentStatus||'Pending')}</small></td><td><select data-order-status="${esc(o.id)}"><option ${o.status==='New'?'selected':''}>New</option><option ${o.status==='In progress'?'selected':''}>In progress</option><option ${o.status==='Completed'?'selected':''}>Completed</option><option ${o.status==='Cancelled'?'selected':''}>Cancelled</option></select><button class="btn btn-ghost btn-sm" type="button" data-action="order-paid" data-id="${esc(o.id)}">Mark paid</button><button class="icon-btn danger" type="button" data-action="delete-order" data-id="${esc(o.id)}" aria-label="Delete order">${icon('trash')}</button></td></tr>`; }).join('');
      return secHead('Orders & Customers', 'Customer-submitted checkout forms and order history. Payment is manually verified by the owner.') + `<div class="stats"><div class="stat card"><b>${list.length}</b><span>Total orders</span></div><div class="stat card"><b>${Object.keys(customers).length}</b><span>Customers</span></div><div class="stat card"><b>${list.filter(o=>o.paymentStatus==='Paid').length}</b><span>Paid orders</span></div><div class="stat card"><b>${list.filter(o=>o.status==='New').length}</b><span>New orders</span></div></div><div class="table-wrap"><table class="orders-table"><thead><tr><th>Customer details</th><th>Order items</th><th>Total</th><th>Payment details</th><th>Order management</th></tr></thead><tbody>${rows||'<tr><td colspan="5">No orders received yet.</td></tr>'}</tbody></table></div><h3 class="customer-db-title">Customer database</h3><div class="rows">${Object.values(customers).map(o=>{const c=o.customer||{};return `<div class="row"><div class="row-main"><strong>${esc(c.name||'Customer')}</strong><span>${esc(c.email||'')}</span><span>${esc(c.phone||'')} ${c.whatsapp?' · WhatsApp: '+esc(c.whatsapp):''}</span><small class="muted">Latest order: ${esc(o.id)}</small></div></div>`}).join('')||'<div class="empty">Customer details will appear here after the first order.</div>'}</div>`;
    },
    contact() {
      const s = S.state.settings;
      return secHead('Contact & payment', 'Social links and bank details shown on the Contact page.')
        + `<form class="card pad" data-form="contact" novalidate>
        ${sf('fb', 'Facebook URL', `<input id="fb" name="fb" type="text" inputmode="url" value="${esc(s.fb || '')}" placeholder="https://facebook.com/...">`)}
        ${sf('yt', 'YouTube URL', `<input id="yt" name="yt" type="text" inputmode="url" value="${esc(s.yt || '')}" placeholder="https://youtube.com/...">`)}
        ${sf('tg', 'Telegram URL', `<input id="tg" name="tg" type="text" inputmode="url" value="${esc(s.tg || '')}" placeholder="https://t.me/...">`)}
        ${sf('bank', 'Bank details', `<textarea id="bank" name="bank" rows="6" maxlength="2000">${esc(s.bank || '')}</textarea>`, 'Shown publicly on the Contact page, exactly as typed.')}
        <div class="modal-actions left"><button class="btn btn-primary" type="submit">Save details</button></div></form>`;
    }
  };

  function rowsServices(list) {
    if (!list.length) return `<div class="empty">${icon('briefcase')}<h3>No services found</h3></div>`;
    return list.map((g) => `<div class="row" data-id="${esc(g.id)}" data-cat="${esc(g.cat)}"><div class="row-media">${thumb(g.url)}</div>
      <div class="row-main"><strong>${esc(g.title)}</strong><span class="muted">${esc(catName(g.cat))}${g.featured ? ' · Featured' : ''}</span><span class="price-sm">${esc(g.price.split('\n')[0])}</span></div>
      <div class="row-actions">${sw(g.visible, 'toggle-visible', 'Visible to visitors')}
      <button class="icon-btn" type="button" data-action="edit-service" aria-label="Edit ${esc(g.title)}">${icon('edit')}</button>
      <button class="icon-btn danger" type="button" data-action="delete-service" aria-label="Delete ${esc(g.title)}">${icon('trash')}</button></div></div>`).join('');
  }

  views.invoices = () => (SAN.invoice ? SAN.invoice.render() : '<div class="empty">Invoice Studio is loading…</div>');
  AD.views = views; AD.SECTIONS = SECTIONS; AD.run = run; AD.getSection = () => section; AD.sw = sw; AD.secHead = secHead; AD.sf = sf; AD.err = err; AD.showErrors = showErrors;
  AD.setSection = (s) => { if (views[s]) section = s; AD.renderDash(true); };

  AD.renderDash = function (full) {
    const host = $('#adminDash');
    if (!host) return;
    if (!SAN.session.ready) { host.innerHTML = '<div class="empty"><span class="spinner"></span><p>Checking your session...</p></div>'; return; }
    if (!isAdmin()) {
      host.innerHTML = `<div class="card pad lock">${icon('user', 'big')}<h2>Customer account</h2><p class="muted">You are signed in as ${esc(SAN.session.user ? SAN.session.user.email : 'a customer')}. Admin tools are only available to the authorized owner account.</p><a class="btn btn-primary" href="#/home">Explore the store</a></div>`;
      return;
    }
    if (full || !$('.dash', host)) {
      host.innerHTML = `<div class="dash"><nav class="dash-nav glass" aria-label="Dashboard">${SECTIONS.map((s) => `<button type="button" data-action="dash" data-s="${s[0]}" class="${s[0] === section ? 'on' : ''}" ${s[0] === section ? 'aria-current="page"' : ''}>${icon(s[2])}<span>${s[1]}</span></button>`).join('')}
        <button type="button" data-action="signout" class="out">${icon('logout')}<span>Sign out</span></button></nav><div class="dash-body" id="dashBody"></div></div>`;
    }
    const body = $('#dashBody');
    body.innerHTML = views[section]();
    body.classList.remove('fade'); void body.offsetWidth; body.classList.add('fade');
    U.countUp(body);
    $$('form[data-form]', body).forEach((f) => { bindUpload(f); f.addEventListener('input', () => { f.dataset.dirty = '1'; }); });
    const q = $('#dsq', body);
    if (q) {
      q.addEventListener('input', U.debounce(() => { svcFilter.q = q.value; $('#svcRows').innerHTML = rowsServices(filteredSvc()); }, 150));
      $('#dsc', body).addEventListener('change', (e) => { svcFilter.cat = e.target.value; $('#svcRows').innerHTML = rowsServices(filteredSvc()); });
    }
  };
  const filteredSvc = () => S.state.gigs.filter((g) => (svcFilter.cat === 'all' || g.cat === svcFilter.cat) && (!svcFilter.q || (g.title + ' ' + g.desc + ' ' + g.price + ' ' + (g.keywords || '') + ' ' + catName(g.cat)).toLowerCase().includes(svcFilter.q.toLowerCase())));

  // Refresh only the parts affected by a data change, without wiping unsaved form input.
  AD.refresh = function (what) {
    AD.renderCenter();
    if (SAN.currentPage !== 'admin' || !isAdmin() || !$('#dashBody')) return;
    const touches = { x: ['orders', 'overview', 'offers', 'packages', 'notifications'], gigs: ['overview', 'services', 'packages'], searchKeywords: ['searchKeywords'], ads: ['overview', 'ads'], reviews: ['overview', 'reviews'], settings: ['overview', 'logo', 'settings', 'contact'], online: ['overview'], orders: ['orders', 'overview'], invoices: ['invoices'] }[what] || [];
    if (touches.indexOf(section) < 0) return;
    const form = $('#dashBody form[data-form]');
    if (form && (form.dataset.dirty || form.contains(document.activeElement))) return;
    AD.renderDash(false);
  };

  SAN.bus.on('orders', () => AD.refresh('orders'));
  A.dash = (el) => { location.hash = '#/admin/' + el.dataset.s; };
  A.go = (el) => { location.hash = el.dataset.href; };
  A['order-paid'] = (el) => { const id=el.dataset.id; if(id) run(SAN.cart.updateOrder(id,{paymentStatus:'Paid'}),'Payment marked as paid.'); };
  A['delete-order'] = async (el) => { const id=el.dataset.id; if(id && await U.confirm('Permanently delete this order?',{danger:true,okText:'Delete'})) run(SAN.cart.deleteOrder(id),'Order deleted.'); };
  document.addEventListener('change', (e) => { const el=e.target.closest('[data-order-status]'); if(el) run(SAN.cart.updateOrder(el.dataset.orderStatus,{status:el.value}),'Order status updated.'); });
  // Defence in depth: every admin action refuses to run unless the signed-in user is the admin (the database rules enforce this too).
  ['add-service', 'edit-service', 'delete-service', 'toggle-visible', 'add-ad', 'edit-ad', 'delete-ad', 'toggle-ad', 'ad-up', 'ad-down', 'reset-logo', 'order-paid', 'delete-order', 'delete-keyword', 'dash'].forEach((name) => {
    const fn = A[name]; if (!fn) return;
    A[name] = function (el, ev) { if (!isAdmin()) { U.toast('Only the admin can do this.', 'error'); return; } return fn(el, ev); };
  });
  ['service', 'ad', 'logo', 'settings', 'contact', 'search-keyword'].forEach((name) => {
    const fn = F[name]; if (!fn) return;
    F[name] = function (form, ev) { if (!isAdmin()) { U.toast('Only the admin can do this.', 'error'); return; } return fn(form, ev); };
  });
  document.addEventListener('change', (e) => { const el = e.target.closest && e.target.closest('[data-order-status]'); if (el && !isAdmin()) e.stopImmediatePropagation(); }, true);
  A.signin = () => SAN.session.signIn();
  A['preview-mode'] = (el) => SAN.session.setPreview(!!el.checked);
  A.signout = () => SAN.session.signOut();
})();
