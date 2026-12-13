/* Admin: "Home page" editor (every homepage text, link and the centre photo) and "Categories" manager
 * (add / edit / delete service categories, with image, description and icon). Saved in the database,
 * so every visitor sees the same content on the next load. Only the admin account can write (see rules). */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, S = SAN.store, C = SAN.config;
  const { $, $$, esc, icon } = U;
  const H = (SAN.home = {});
  const AD = SAN.admin;
  const isAdmin = () => !!(SAN.session && SAN.session.isAdmin && !SAN.session.previewMode);
  const A = (SAN.actions = SAN.actions || {});
  const F = (SAN.forms = SAN.forms || {});

  /* ---------- defaults: read from the page markup once, so "empty" always means "original text" ---------- */
  const orig = {}, origHref = {}, origSrc = {}, plain = {};
  const stripTo = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent.replace(/\s+/g, ' ').trim(); };
  $$('[data-hc]').forEach((el) => {
    const k = el.dataset.hc;
    orig[k] = el.innerHTML;
    plain[k] = k.indexOf('heroH') === 0 ? stripTo(el.innerHTML.replace(/<span class="grad-text">([^<]*)<\/span>/, '*$1*')) : stripTo(el.innerHTML);
  });
  $$('[data-hc-href]').forEach((el) => { origHref[el.dataset.hcHref] = el.getAttribute('href'); plain[el.dataset.hcHref] = el.getAttribute('href'); });
  $$('[data-hc-src]').forEach((el) => { origSrc[el.dataset.hcSrc] = el.getAttribute('src'); plain[el.dataset.hcSrc] = ''; });

  /* ---------- editable fields (label, input type) ---------- */
  const FIELDS = [
    ['Hero (top of the homepage)', [
      ['pill', 'Top pill text'],
      ['heroH', 'Main headline. Put words between *stars* to show them in the gradient colour', 'ta'],
      ['heroP', 'Description', 'ta'],
      ['ctaA', 'Button 1 text'], ['ctaAHref', 'Button 1 link (e.g. #/contact)'],
      ['ctaB', 'Button 2 text'], ['ctaBHref', 'Button 2 link (e.g. #/services)'],
      ['pt1', 'Tick point 1'], ['pt2', 'Tick point 2'], ['pt3', 'Tick point 3'],
      ['fc1', 'Floating card 1 text'], ['fc2', 'Floating card 2 text'], ['fc3', 'Floating card 3 text'], ['fc4', 'Floating card 4 text'],
      ['heroImg', 'Centre photo (image URL or Google Drive share link). Empty = original logo', 'img']
    ]],
    ['Packages section', [['pkgEy', 'Small label'], ['pkgT', 'Heading'], ['pkgP', 'Text', 'ta']]],
    ['Popular services section', [['featEy', 'Small label'], ['featT', 'Heading'], ['featP', 'Text', 'ta']]],
    ['Categories section', [['catEy', 'Small label'], ['catT', 'Heading'], ['catP', 'Text', 'ta']]],
    ['Why choose us section', [
      ['whyEy', 'Small label'], ['whyT', 'Heading'],
      ['wc1t', 'Card 1 title'], ['wc1p', 'Card 1 text', 'ta'], ['wc2t', 'Card 2 title'], ['wc2p', 'Card 2 text', 'ta'],
      ['wc3t', 'Card 3 title'], ['wc3p', 'Card 3 text', 'ta'], ['wc4t', 'Card 4 title'], ['wc4p', 'Card 4 text', 'ta']
    ]],
    ['Reviews section', [['revEy', 'Small label'], ['revT', 'Heading']]],
    ['Bottom call-to-action', [['ctaT', 'Heading'], ['ctaP', 'Text', 'ta'], ['ctaW', 'WhatsApp button text'], ['ctaC', 'Second button text'], ['ctaCHref', 'Second button link']]]
  ];
  const KEYS = FIELDS.reduce((a, g) => a.concat(g[1].map((f) => f[0])), []);
  const isHashLink = (v) => /^#\/[a-z0-9\/-]*$/i.test(v);
  const linkOk = (v) => isHashLink(v) || !!U.safeLink(v);

  /* ---------- rendering on the public homepage ---------- */
  const render = (k, v) => esc(v).replace(/\*([^*]+)\*/g, (m, t) => (k.indexOf('heroH') === 0 ? '<span class="grad-text">' + t + '</span>' : t));
  H.home = () => S.home();
  H.apply = function () {
    const h = S.home(), st = S.state.settings || {};
    $$('[data-hc]').forEach((el) => {
      const k = el.dataset.hc;
      let v = h[k];
      if ((v === undefined || v === '') && k === 'heroH' && st.heroTitle) v = st.heroTitle;
      if ((v === undefined || v === '') && k === 'heroP' && st.heroSubtitle) v = st.heroSubtitle;
      const html = v !== undefined && v !== '' ? render(k, String(v).slice(0, 600)) : orig[k];
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    $$('[data-hc-href]').forEach((el) => {
      const k = el.dataset.hcHref, v = h[k];
      el.setAttribute('href', v && linkOk(v) ? v : origHref[k]);
    });
    const img = $('[data-hc-src="heroImg"]');
    if (img) {
      const url = h.heroImg ? U.mediaUrl(h.heroImg) : null;
      const want = url || origSrc.heroImg;
      img.onerror = () => { if (img.getAttribute('src') !== origSrc.heroImg) img.src = origSrc.heroImg; };
      if (img.getAttribute('src') !== want) img.src = want;
    }
  };

  /* ---------- admin: Home page section ---------- */
  const fieldHtml = (h, [k, label, type]) => {
    const val = h[k] !== undefined ? String(h[k]) : '';
    const ph = plain[k] || '';
    const id = 'hc-' + k;
    const input = type === 'ta'
      ? `<textarea id="${id}" name="${k}" rows="3" maxlength="600" placeholder="${esc(ph)}">${esc(val)}</textarea>`
      : `<input id="${id}" name="${k}" type="text" maxlength="600" value="${esc(val)}" placeholder="${esc(ph)}">`;
    return `<div class="field"><label for="${id}">${esc(label)}</label>${input}<small class="hint">${type === 'img' ? 'Shown in the round centre of the hero. Upload to Google Drive, set "Anyone with the link", paste the link.' : 'Leave empty to use the original text (shown as grey placeholder).'}</small><small class="field-error" data-err="${id}"></small></div>`;
  };
  const homeView = () => {
    const h = S.home();
    return AD.secHead('Home page', 'Change any text, link or photo on the homepage. Save to publish it for everyone.', `<button class="btn btn-ghost" type="button" data-action="home-reset">Reset all to original</button>`)
      + `<form class="card pad home-edit" data-form="home" novalidate>`
      + FIELDS.map(([title, list]) => `<h3 class="hc-group">${esc(title)}</h3><div class="form-grid">${list.map((f) => fieldHtml(h, f)).join('')}</div>`).join('')
      + `<div class="modal-actions left"><button class="btn btn-primary" type="submit">Save home page</button></div></form>`;
  };

  F.home = async (form) => {
    if (!isAdmin()) { U.toast('Only the admin can do this.', 'error'); return; }
    const f = form.elements, next = {}, errs = {};
    KEYS.forEach((k) => {
      const el = f[k]; if (!el) return;
      const v = String(el.value || '').trim();
      const slot = $('[data-err="hc-' + k + '"]', form);
      if (slot) slot.textContent = '';
      if (!v) return;
      if (k === 'heroImg') { const u = U.mediaUrl(v); if (!u) { errs[k] = 'Enter a valid image URL or Google Drive link.'; return; } next[k] = v; return; }
      if (/Href$/.test(k) && !linkOk(v)) { errs[k] = 'Use #/services style links or a full https:// link.'; return; }
      next[k] = v.slice(0, 600);
    });
    Object.keys(errs).forEach((k) => { const e = $('[data-err="hc-' + k + '"]', form); if (e) e.textContent = errs[k]; });
    if (Object.keys(errs).length) { U.toast('Please fix the highlighted fields.', 'error'); return; }
    if (S.home().catOv) next.catOv = S.home().catOv; // keep category overrides
    const btn = $('button[type=submit]', form); btn.disabled = true;
    try {
      await SAN.api.updateSettings({ home: JSON.stringify(next) });
      U.toast('Home page saved.', 'success');
      form.dataset.dirty = '';
    } catch (e) { console.error(e); U.toast(SAN.api.friendlyError(e), 'error'); }
    btn.disabled = false;
  };

  A['home-reset'] = async (el) => {
    if (!isAdmin()) return;
    if (!(await U.confirm('Reset all homepage texts and the centre photo to the original?', { danger: true, okText: 'Reset' }))) return;
    const keep = S.home().catOv ? { catOv: S.home().catOv } : {};
    try { await SAN.api.updateSettings({ home: JSON.stringify(keep) }); U.toast('Homepage reset to original.', 'success'); } catch (e) { U.toast(SAN.api.friendlyError(e), 'error'); }
  };

  /* ---------- admin: Categories section ---------- */
  const ICONS = ['video', 'pen', 'users', 'code', 'briefcase', 'tag', 'image', 'layers', 'megaphone', 'bolt', 'gift', 'package', 'star', 'camera', 'message'];
  const catsView = () => {
    const counts = {};
    S.state.gigs.forEach((g) => { counts[g.cat] = (counts[g.cat] || 0) + 1; });
    const rows = C.categories.map((c) => `<div class="row" data-id="${esc(c.id)}">
      <div class="row-media">${c.image ? `<img src="${esc(U.mediaUrl(c.image) || c.image)}" alt="" loading="lazy">` : `<span class="thumb-ph">${icon(c.icon || 'tag')}</span>`}</div>
      <div class="row-main"><strong>${esc(c.name)}</strong><span class="muted">${esc(c.blurb || '')}</span><span class="price-sm">${counts[c.id] || 0} service${(counts[c.id] || 0) === 1 ? '' : 's'} · ${c.custom ? 'Custom' : 'Built-in'}</span></div>
      <div class="row-actions"><button class="icon-btn" type="button" data-action="cat-edit" aria-label="Edit ${esc(c.name)}">${icon('edit')}</button>${c.custom ? `<button class="icon-btn danger" type="button" data-action="delete-tab" aria-label="Delete ${esc(c.name)}">${icon('trash')}</button>` : ''}</div></div>`).join('');
    return AD.secHead('Service categories', 'Add your own category (for example "Sale" or "Wedding"). It appears on the homepage and Services page with the same animated card, and you can pick it when adding a service.', `<button class="btn btn-primary" type="button" data-action="cat-add">${icon('plus')} Add category</button>`)
      + `<div class="rows">${rows}</div>`;
  };

  function catModal(c) {
    const edit = !!c;
    const custom = !c || c.custom;
    const v = (x) => esc(x || '');
    const m = U.modal({
      title: edit ? 'Edit category' : 'Add category', size: 'md',
      html: `<form data-form="category" novalidate>
        <div class="field"><label for="ct-name">Category name *</label><input id="ct-name" name="name" maxlength="40" required value="${v(c && c.name)}"><small class="field-error" data-err="ct-name"></small></div>
        <div class="field"><label for="ct-blurb">Short description (shown on the card)</label><textarea id="ct-blurb" name="blurb" rows="2" maxlength="200">${v(c && c.blurb)}</textarea></div>
        <div class="field"><label for="ct-image">Card image (URL or Google Drive link, optional)</label><input id="ct-image" name="image" type="text" value="${v(c && c.image)}" placeholder="Leave empty for a plain card"><small class="field-error" data-err="ct-image"></small></div>
        <div class="form-grid">
          ${custom ? `<div class="field"><label for="ct-icon">Icon</label><select id="ct-icon" name="icon">${ICONS.map((i) => `<option value="${i}" ${(c && c.icon) === i ? 'selected' : ''}>${i}</option>`).join('')}</select></div>
          <div class="field"><label for="ct-order">Position (optional, lower first)</label><input id="ct-order" name="order" type="number" step="1" value="${c && c.order != null ? esc(c.order) : ''}"></div>` : '<p class="hint">Built-in category: you can change its name, description and image. Its id stays the same so existing services keep working.</p>'}
        </div>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Cancel</button><button class="btn btn-primary" type="submit">${edit ? 'Save category' : 'Add category'}</button></div>
      </form>`
    });
    const form = $('form', m.el);
    form._cat = { id: c ? c.id : null, custom, modal: m, order: c ? c.order : null };
  }
  const onlyAdmin = (fn) => function () { if (!isAdmin()) { U.toast('Only the admin can do this.', 'error'); return; } return fn.apply(this, arguments); };
  A['cat-add'] = onlyAdmin(() => catModal(null));
  A['cat-edit'] = onlyAdmin((el) => {
    const id = el.closest('[data-id]').dataset.id;
    const c = C.categories.find((x) => x.id === id);
    if (c) catModal(c);
  });

  F.category = onlyAdmin(async (form) => {
    const f = form.elements, meta = form._cat;
    const name = f.name.value.trim(), blurb = (f.blurb.value || '').trim();
    const imgRaw = (f.image.value || '').trim();
    const errName = $('[data-err="ct-name"]', form), errImg = $('[data-err="ct-image"]', form);
    errName.textContent = ''; errImg.textContent = '';
    if (!name) { errName.textContent = 'Enter a category name.'; return; }
    const dup = C.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== meta.id);
    if (dup) { errName.textContent = 'A category with this name already exists.'; return; }
    let image = '';
    if (imgRaw) { image = U.mediaUrl(imgRaw) || ''; if (!image) { errImg.textContent = 'Enter a valid image URL or Google Drive link.'; return; } }
    const btn = $('button[type=submit]', form); btn.disabled = true;
    let ok = false;
    try {
      if (!meta.custom) {
        // built-in category: store the override inside the home page settings
        const h = S.home(); h.catOv = h.catOv || {};
        h.catOv[meta.id] = { name, blurb, image };
        await SAN.api.updateSettings({ home: JSON.stringify(h) });
      } else {
        const order = f.order && f.order.value.trim() !== '' ? Number(f.order.value) : (meta.order != null ? meta.order : Date.now());
        const icn = f.icon ? f.icon.value : 'tag';
        if (meta.id) await SAN.db.ref('tabs/' + meta.id).update({ name, blurb, image, icon: icn, order });
        else await SAN.db.ref('tabs/t' + Date.now().toString(36)).set({ name, blurb, image, icon: icn, order });
      }
      ok = true;
      U.toast(meta.id ? 'Category updated.' : 'Category added. Pick it when adding a service.', 'success');
    } catch (e) { console.error(e); U.toast(SAN.api.friendlyError(e), 'error'); }
    btn.disabled = false;
    if (ok) meta.modal.close();
  });

  /* ---------- wiring into the dashboard ---------- */
  function install() {
    const S2 = AD.SECTIONS, at = S2.findIndex((s) => s[0] === 'services');
    S2.splice(at < 0 ? S2.length : at + 1, 0, ['categories', 'Categories', 'tag'], ['home', 'Home page', 'layers']);
    const V = AD.views;
    V.home = homeView;
    V.categories = catsView;
    // Shortcut on the Services page to the category manager
    const svc = V.services;
    V.services = () => svc() + `<div class="card pad hc-shortcut"><span class="muted">Want your own category, like "Sale"?</span><button class="btn btn-ghost btn-sm" type="button" data-action="dash" data-s="categories">${icon('tag')} Manage categories</button></div>`;
  }
  install();
})();
