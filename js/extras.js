/* SAN extras: offers, packages, notifications, order accept/reject + WhatsApp chat, review replies, profile, visual effects. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, S = SAN.store, C = SAN.config, AD = SAN.admin;
  const A = (SAN.actions = SAN.actions || {}), F = (SAN.forms = SAN.forms || {});
  const { $, $$, esc, icon } = U;
  const X = (SAN.x = { packages: [], offers: [], notes: [], broadcast: [], read: {}, profile: {}, myOrders: {}, myOrderData: {} });
  const isAdmin = () => !!(SAN.session && SAN.session.isAdmin && !SAN.session.previewMode);
  const uid = () => SAN.session.user && SAN.session.user.uid;
  const TS = () => firebase.database.ServerValue.TIMESTAMP;
  const money = (n) => SAN.cart.money(n);
  const num = (v) => (v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v));
  const only = (fn) => function () { if (!isAdmin()) { U.toast('Only the admin can do this.', 'error'); return; } return fn.apply(this, arguments); };
  const run = (p, ok) => AD.run(p, ok);
  const norm = (s) => (!s || s === 'New' ? 'Pending' : s);
  const bus = () => { SAN.bus.emit('x'); if (AD) AD.refresh('x'); };

  /* ---------- helpers ---------- */
  X.waNumber = (c) => { let d = String((c && (c.whatsapp || c.phone)) || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '94' + d.slice(1); else if (d.length === 9) d = '94' + d; return d; };
  X.waLink = (o) => { const c = o.customer || {}, n = X.waNumber(c); if (!n) return ''; const t = `Hello ${c.name || ''}, this is SAN Graphic Store about your order ${o.id}.`; return `https://wa.me/${n}?text=${encodeURIComponent(t)}`; };
  X.discountFor = (id) => { const now = Date.now(); return X.offers.reduce((m, o) => (o.active && o.gigId === id && o.percent > 0 && (!o.until || o.until > now) ? Math.max(m, o.percent) : m), 0); };
  const pkgAsGig = (p) => ({ id: p.id, cat: 'package', title: p.title, price: p.price || (p.amount ? 'Rs. ' + p.amount : ''), amount: p.amount, desc: p.desc, url: p.url });
  const findItem = (id) => S.state.gigs.find((g) => g.id === id) || (X.packages.find((p) => p.id === id) ? pkgAsGig(X.packages.find((p) => p.id === id)) : null);
  const timeAgo = (ts) => { const s = Math.max(1, (Date.now() - ts) / 1000); if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return U.formatDate(ts); };

  /* ---------- listeners ---------- */
  const listen = (path, key, map, sort) => SAN.db.ref(path).on('value', (snap) => {
    const out = []; snap.forEach((ch) => { out.push(map(ch.key, ch.val() || {})); });
    out.sort(sort || ((a, b) => (a.order === null ? 1e15 : a.order) - (b.order === null ? 1e15 : b.order) || a.ts - b.ts));
    X[key] = out; X.loaded = X.loaded || {}; X.loaded[key] = true; paint();
  }, (e) => console.error(path, e));
  function start() {
    if (X.started || !SAN.db) return; X.started = true;
    listen('packages', 'packages', (id, d) => ({ id, title: String(d.title || ''), price: String(d.price || ''), desc: String(d.desc || ''), url: String(d.url || ''), badge: String(d.badge || ''), itemIds: String(d.itemIds || '').split(',').filter(Boolean), includes: String(d.includes || ''), amount: num(d.amount), visible: d.visible !== false, featured: d.featured === true, order: num(d.order), ts: num(d.createdAt) || U.pushIdTime(id) }));
    listen('offers', 'offers', (id, d) => ({ id, title: String(d.title || ''), desc: String(d.desc || ''), badge: String(d.badge || ''), url: String(d.url || ''), gigId: String(d.gigId || ''), percent: num(d.percent) || 0, until: num(d.until) || 0, active: d.active !== false, order: num(d.order), ts: num(d.createdAt) || U.pushIdTime(id) }));
    listen('announcements', 'broadcast', (id, d) => ({ id, title: String(d.title || ''), msg: String(d.msg || ''), type: String(d.type || 'info'), ts: num(d.ts) || 0, scope: 'all' }), (a, b) => b.ts - a.ts);
    SAN.bus.on('auth', userData);
  }
  let curUid = null, orderRefs = {};
  function userData() {
    const id = uid();
    if (curUid && curUid !== id) { SAN.db.ref('notifications/' + curUid).off(); SAN.db.ref('users/' + curUid + '/notifRead').off(); SAN.db.ref('users/' + curUid + '/profile').off(); SAN.db.ref('users/' + curUid + '/myOrders').off(); Object.keys(orderRefs).forEach((k) => orderRefs[k].off()); orderRefs = {}; X.notes = []; X.read = {}; X.profile = {}; X.myOrders = {}; X.myOrderData = {}; }
    if (!id || curUid === id) { if (!id) { curUid = null; paint(); } return; }
    curUid = id; X.baseline = Date.now() - 2000;
    SAN.db.ref('notifications/' + id).on('value', (s) => { const out = []; s.forEach((ch) => { const d = ch.val() || {}; out.push({ id: ch.key, title: String(d.title || ''), msg: String(d.msg || ''), type: String(d.type || 'info'), orderId: String(d.orderId || ''), ts: num(d.ts) || 0, scope: 'me' }); }); out.sort((a, b) => b.ts - a.ts); const fresh = out.filter((n) => n.ts > X.baseline && !X.read[n.id] && !X.notes.some((o) => o.id === n.id)); X.notes = out; paint(); if (X.notes.length && fresh[0] && !isAdmin()) { U.toast(fresh[0].title, 'info', { label: 'View', href: '#/notifications' }); SAN.bus.emit('notice', fresh[0]); } }, (e) => console.error(e));
    SAN.db.ref('users/' + id + '/notifRead').on('value', (s) => { X.read = s.val() || {}; paint(); });
    SAN.db.ref('users/' + id + '/profile').on('value', (s) => { X.profile = s.val() || {}; X.profileLoaded = true; maybeAskProfile(); });
    SAN.db.ref('users/' + id + '/myOrders').on('value', (s) => {
      X.myOrders = s.val() || {};
      Object.keys(X.myOrders).forEach((oid) => { if (orderRefs[oid]) return; orderRefs[oid] = SAN.db.ref('orders/' + oid); orderRefs[oid].on('value', (o) => { if (o.val()) X.myOrderData[oid] = Object.assign({ id: oid }, o.val()); else delete X.myOrderData[oid]; paint(); }, () => {}); });
    });
  }
  const allNotes = () => X.notes.concat(X.broadcast).sort((a, b) => b.ts - a.ts);
  const unread = () => allNotes().filter((n) => !X.read[n.id]);

  /* ---------- profile / WhatsApp number ---------- */
  function maybeAskProfile() {
    if (!X.profileLoaded || isAdmin() || X.asked || !SAN.session.user) return;
    if (String(X.profile.whatsapp || '').replace(/\D/g, '').length >= 9) return;
    X.asked = true;
    const m = U.modal({ title: 'Add your WhatsApp number', size: 'sm', html: `<p class="muted">We use it to chat with you directly about your orders.</p><form data-form="profile" novalidate><div class="field"><label for="pf-wa">WhatsApp number *</label><input id="pf-wa" name="whatsapp" type="tel" maxlength="25" placeholder="07X XXX XXXX" autocomplete="tel" required><small class="field-error" data-err="whatsapp"></small></div><div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Later</button><button class="btn btn-primary" type="submit">Save</button></div></form>` });
    $('form', m.el)._m = m;
  }
  F.profile = async (form) => {
    const w = form.elements.whatsapp.value.trim();
    if (w.replace(/\D/g, '').length < 9) { $('[data-err="whatsapp"]', form).textContent = 'Enter a valid WhatsApp number.'; return; }
    if (await run(SAN.db.ref('users/' + uid() + '/profile').update({ whatsapp: w, name: (SAN.session.user.displayName || '').slice(0, 100) }), 'WhatsApp number saved.')) form._m.close();
  };
  X.afterOrder = (key, d) => {
    const id = uid(); if (!id) return;
    const upd = {}; upd['users/' + id + '/myOrders/' + key] = true;
    upd['users/' + id + '/profile'] = { name: d.name, phone: d.phone, whatsapp: d.whatsapp || d.phone };
    SAN.db.ref().update(upd).catch(console.error);
  };

  /* ---------- notifications ---------- */
  X.notify = (toUid, title, msg, type, orderId) => {
    const rec = { title, msg, type: type || 'info', ts: TS() }; if (orderId) rec.orderId = orderId;
    return toUid === 'all' ? SAN.db.ref('announcements').push(rec) : SAN.db.ref('notifications/' + toUid).push(rec);
  };
  const STATUS_MSG = {
    Accepted: ['Order accepted ✅', 'Your order was accepted. We will start working on it and contact you on WhatsApp.', 'success'],
    Rejected: ['Order not accepted', 'Sorry, we could not accept your order. Message us on WhatsApp for details.', 'error'],
    'In progress': ['Order in progress', 'We are working on your order now.', 'info'],
    Completed: ['Order completed 🎉', 'Your order is complete. Thank you for choosing SAN Graphic Store!', 'success']
  };
  X.setStatus = async (o, status) => {
    if (norm(o.status) === status) return;
    if (!(await run(SAN.cart.updateOrder(o.id, { status }), 'Order marked as ' + status + '.'))) return;
    const m = STATUS_MSG[status];
    if (m && o.uid) { try { await X.notify(o.uid, m[0], m[1] + ' (Order ' + o.id.slice(-6) + ')', m[2], o.id); } catch (e) { console.error(e); } }
  };
  const orderOf = (el) => SAN.cart.orders.find((x) => x.id === (el.dataset.id || el.closest('[data-id]').dataset.id));
  /* ---------- admin: customer / order search (live filter + popup) ---------- */
  X.oq = X.oq || '';
  const digits = (t) => String(t || '').replace(/\D/g, '');
  X.applyOrderFilter = () => {
    const q = (X.oq || '').trim().toLowerCase(), qd = digits(q); let shown = 0, total = 0;
    document.querySelectorAll('[data-oq]').forEach((el) => { total++; const t = el.dataset.oq || ''; const ok = !q || t.includes(q) || (qd.length >= 3 && t.includes(qd)); el.hidden = !ok; if (ok) shown++; });
    const nm = document.getElementById('orderNoMatch'); if (nm) nm.hidden = !(q && total && !shown);
  };
  const buildPop = () => {
    const pop = document.getElementById('orderPop'); if (!pop) return;
    const q = (X.oq || '').trim().toLowerCase(), qd = digits(q), seen = {}, hits = [];
    SAN.cart.orders.forEach((o) => { const c = o.customer || {}, k = o.uid || c.email || o.id; if (seen[k]) return; const t = [c.name, c.email, c.phone, c.whatsapp].filter(Boolean).join(' ').toLowerCase(); if (q && (t.includes(q) || (qd.length >= 3 && digits(t).includes(qd)))) { seen[k] = 1; hits.push(c); } });
    pop.innerHTML = q ? (hits.length ? hits.slice(0, 6).map((c) => `<button type="button" class="o-hit" data-action="o-pick" data-val="${esc(c.email || c.phone || c.name || '')}"><b>${esc(c.name || 'Customer')}</b><small>${esc(c.email || '')}</small><small>${esc(c.phone || '')}${c.whatsapp ? ' · WA ' + esc(c.whatsapp) : ''}</small></button>`).join('') : '<div class="o-none">No customer found</div>') : '';
    pop.hidden = !q;
  };
  document.addEventListener('input', (e) => { const el = e.target; if (!el || el.id !== 'orderSearch') return; X.oq = el.value; X.applyOrderFilter(); buildPop(); });
  document.addEventListener('focusin', (e) => { if (e.target && e.target.id === 'orderSearch') buildPop(); });
  document.addEventListener('click', (e) => { const pop = document.getElementById('orderPop'); if (pop && !e.target.closest('.o-search')) pop.hidden = true; });
  A['o-pick'] = (el) => { const i = document.getElementById('orderSearch'); if (!i) return; i.value = el.dataset.val || ''; X.oq = i.value; X.applyOrderFilter(); const pop = document.getElementById('orderPop'); if (pop) pop.hidden = true; };
  new MutationObserver(() => { if (X.oq) X.applyOrderFilter(); }).observe(document.body, { childList: true, subtree: true });
  A['order-accept'] = only((el) => { const o = orderOf(el); if (o) X.setStatus(o, 'Accepted'); });
  A['order-complete'] = only((el) => { const o = orderOf(el); if (o) X.setStatus(o, 'Completed'); });
  A['order-reject'] = only(async (el) => { const o = orderOf(el); if (o && await U.confirm('Reject this order? The customer will be notified.', { danger: true, okText: 'Reject' })) X.setStatus(o, 'Rejected'); });
  document.addEventListener('change', (e) => { const el = e.target.closest && e.target.closest('[data-ostatus]'); if (!el || !isAdmin()) return; const o = SAN.cart.orders.find((x) => x.id === el.dataset.ostatus); if (o) X.setStatus(o, el.value); });
  A['read-all'] = () => { const upd = {}; unread().forEach((n) => { upd[n.id] = true; }); if (Object.keys(upd).length) SAN.db.ref('users/' + uid() + '/notifRead').update(upd); };
  A['read-one'] = (el) => { const id = el.closest('[data-nid]').dataset.nid; if (!X.read[id]) SAN.db.ref('users/' + uid() + '/notifRead/' + id).set(true); };
  A['del-note'] = (el) => { const id = el.closest('[data-nid]').dataset.nid; if (X.notes.some((n) => n.id === id)) SAN.db.ref('notifications/' + uid() + '/' + id).remove(); };

  X.renderNotifs = function () {
    const host = $('#notifContent'); if (!host) return;
    if (!SAN.session.user) { host.innerHTML = '<div class="empty"><h3>Sign in required</h3></div>'; return; }
    const orders = Object.values(X.myOrderData).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    const list = allNotes();
    host.innerHTML = `<div class="notif-layout"><section><div class="cart-toolbar"><b>${list.length} notification${list.length === 1 ? '' : 's'} · ${unread().length} unread</b><button class="btn btn-ghost btn-sm" type="button" data-action="read-all">${icon('check')} Mark all read</button></div>
      ${list.length ? list.map((n, i) => `<article class="notif ${X.read[n.id] ? '' : 'unread'} t-${esc(n.type)}" style="--i:${i}" data-nid="${esc(n.id)}"><span class="notif-ic">${icon(n.scope === 'all' ? 'gift' : n.type === 'error' ? 'alert' : 'bell')}</span><div><b>${esc(n.title)}</b><p>${esc(n.msg)}</p><small class="muted">${esc(timeAgo(n.ts))}${n.scope === 'all' ? ' · Announcement' : ''}</small></div><div class="notif-act">${X.read[n.id] ? '' : `<button class="icon-btn" type="button" data-action="read-one" aria-label="Mark read">${icon('check')}</button>`}${n.scope === 'me' ? `<button class="icon-btn danger" type="button" data-action="del-note" aria-label="Delete">${icon('trash')}</button>` : ''}</div></article>`).join('') : `<div class="empty">${icon('bell')}<h3>No notifications yet</h3><p>Order updates and announcements will appear here.</p></div>`}</section>
      <aside class="card pad my-orders"><span class="eyebrow">MY ORDERS</span>${orders.length ? orders.map((o) => `<div class="my-order"><div><b>${esc((o.items || []).map((i) => i.title).join(', ') || 'Order')}</b><small class="muted">${money(o.total || 0)} · ${esc(U.formatDate(o.createdAt))}</small></div><span class="status st-${esc(norm(o.status).replace(/\s/g, '-').toLowerCase())}">${esc(norm(o.status))}</span></div>`).join('') : '<p class="muted">Your orders will be listed here with their status.</p>'}</aside></div>`;
  };
  function paintBell() { const n = unread().length, b = $('#bellCount'); if (!b) return; b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n); }

  /* ---------- offers (home) ---------- */
  const fmtLeft = (ms) => { const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return (d ? d + 'd ' : '') + String(h).padStart(2, '0') + 'h ' + String(m).padStart(2, '0') + 'm ' + String(s % 60).padStart(2, '0') + 's'; };
  X.renderOffers = function () {
    const host = $('#offersMount'), sec = $('#offersSection'); if (!host) return;
    const now = Date.now(), list = X.offers.filter((o) => o.active && (!o.until || o.until > now));
    if (!list.length) { sec.hidden = true; host.innerHTML = ''; return; }
    sec.hidden = false;
    host.innerHTML = `<div class="section-head reveal"><span class="eyebrow">Limited time</span><h2>Special offers</h2></div><div class="offers-grid">${list.map((o, i) => `<article class="offer-card reveal" style="--i:${i}" data-oid="${esc(o.id)}">${o.url && U.mediaUrl(o.url) ? `<img class="offer-bg" src="${esc(U.mediaUrl(o.url))}" alt="" loading="lazy">` : ''}<div class="offer-inner"><span class="offer-badge">${icon('gift')} ${esc(o.badge || 'Offer')}</span>${o.percent ? `<div class="offer-pct"><b>${o.percent}%</b><span>OFF</span></div>` : ''}<h3>${esc(o.title)}</h3><p>${esc(o.desc)}</p>${o.until ? `<div class="offer-timer" data-until="${o.until}">${fmtLeft(o.until - now)}</div>` : ''}<button class="btn btn-primary btn-sm" type="button" data-action="offer-go">${o.gigId ? icon('cart') + ' Add to cart' : 'Browse services ' + icon('arrow')}</button></div></article>`).join('')}</div>`;
    if (SAN.reveal) SAN.reveal(host);
  };
  setInterval(() => { $$('.offer-timer').forEach((t) => { const left = Number(t.dataset.until) - Date.now(); if (left <= 0) X.renderOffers(); else t.textContent = fmtLeft(left); }); }, 1000);
  A['offer-go'] = (el) => { const o = X.offers.find((x) => x.id === el.closest('[data-oid]').dataset.oid); if (!o) return; const it = o.gigId && findItem(o.gigId); if (it) SAN.cart.add(it, el); else location.hash = '#/services'; };

  /* ---------- packages (customer) ---------- */
  const pkgPrice = (p) => (p.amount ? money(p.amount) : p.price);
  function pkgCard(p) {
    const inCart = SAN.cart && SAN.cart.has(p.id), pct = X.discountFor(p.id);
    const items = p.includes ? p.includes.split('\n').filter(Boolean).map((t) => ({ title: t })) : p.itemIds.map((id) => S.state.gigs.find((g) => g.id === id)).filter(Boolean);
    return `<article class="card pkg-card pkg-big reveal${p.featured ? ' is-star' : ''}" data-id="${esc(p.id)}">${p.badge ? `<span class="pkg-ribbon">${esc(p.badge)}</span>` : ''}${p.url && U.mediaUrl(p.url) ? `<div class="card-media"><img src="${esc(U.mediaUrl(p.url))}" alt="${esc(p.title)}" loading="lazy"></div>` : `<div class="pkg-hero">${icon('package', 'big')}</div>`}
      <div class="card-body"><h3>${esc(p.title)}</h3><p class="price">${esc(pkgPrice(p))}${pct ? ` <span class="tag ok">-${pct}%</span>` : ''}</p><p class="desc">${esc(p.desc)}</p>${items.length ? `<ul class="pkg-items">${items.map((g) => `<li>${icon('check')} ${esc(g.title)}</li>`).join('')}</ul>` : ''}</div>
      <div class="card-actions"><button class="btn btn-wa btn-sm" type="button" data-action="buy-pkg">${icon('shopping-bag')} Buy Now</button><button class="btn btn-ghost btn-sm add-cart-btn${inCart ? ' in-cart' : ''}" type="button" data-action="add-pkg">${inCart ? icon('check') + ' In cart' : icon('cart') + ' Add to cart'}</button></div>
      ${isAdmin() ? `<div class="card-admin"><button class="btn btn-ghost btn-sm" type="button" data-action="edit-package">${icon('edit')} Edit</button><button class="btn btn-danger btn-sm" type="button" data-action="delete-package">${icon('trash')} Delete</button></div>` : ''}</article>`;
  }
  X.renderPackages = function () {
    const host = $('#pkgGrid'); if (!host) return;
    const list = X.packages.filter((p) => p.visible || isAdmin());
    host.className = 'pkg-showcase';
    const hs = $('#homePkgSection'), hg = $('#homePkgGrid');
    if (hs && hg) { const pop = list.filter((p) => p.featured), pick = (pop.length ? pop : list).slice(0, 3); hs.hidden = !pick.length; hg.innerHTML = pick.map(pkgCard).join(''); if (SAN.reveal) SAN.reveal(hg); }
    host.innerHTML = list.length ? list.map(pkgCard).join('') : `<div class="empty">${icon('package')}<h3>No packages yet</h3><p>${isAdmin() ? 'Create one in Dashboard → Packages.' : 'Packages are coming soon.'}</p></div>`;
    if (SAN.reveal) SAN.reveal(host);
  };
  A['buy-pkg'] = (el) => { const p = X.packages.find((x) => x.id === el.closest('[data-id]').dataset.id); if (p && SAN.cart && SAN.cart.checkoutGig) SAN.cart.checkoutGig(pkgAsGig(p)); else U.toast('Checkout is loading. Please try again.', 'error'); };
  A['import-catalog'] = only(async () => {
    if (!(await U.confirm('Import the SAN Graphic Store price list? Services/packages with the same name are updated; others are added. Nothing is deleted.', { okText: 'Import' }))) return;
    const cat = SAN.catalog, upd = {}; let o = 0;
    cat.services.forEach((g) => { const ex = S.state.gigs.find((x) => x.cat === g.cat && x.title.trim().toLowerCase() === g.title.toLowerCase()); const id = ex ? ex.id : SAN.db.ref('gigs/' + g.cat).push().key, b = 'gigs/' + g.cat + '/' + id + '/', cn = (C.categories.find((c) => c.id === g.cat) || {}).name || '';
      upd[b + 'title'] = g.title; upd[b + 'price'] = g.price; upd[b + 'amount'] = g.amount; upd[b + 'desc'] = `Professional ${g.title.toLowerCase()} by SAN Graphic Store. Starting price: ${g.price}. The final price depends on your requirements - order on WhatsApp for details.`; upd[b + 'keywords'] = (cn + ', ' + g.title).toLowerCase(); upd[b + 'visible'] = true; upd[b + 'order'] = o++; if (!ex) upd[b + 'createdAt'] = TS(); });
    cat.packages.forEach((p) => { const ex = X.packages.find((x) => x.title.trim().toLowerCase() === p.title.toLowerCase()), id = ex ? ex.id : SAN.db.ref('packages').push().key, b = 'packages/' + id + '/';
      upd[b + 'title'] = p.title; upd[b + 'price'] = p.price; upd[b + 'amount'] = p.amount; upd[b + 'includes'] = p.includes; upd[b + 'desc'] = 'Special combo package by SAN Graphic Store.'; upd[b + 'badge'] = p.badge || null; upd[b + 'featured'] = p.featured; upd[b + 'visible'] = true; upd[b + 'order'] = p.order; if (!ex) upd[b + 'createdAt'] = TS(); });
    run(SAN.db.ref().update(upd), 'Price list imported: ' + cat.services.length + ' services and ' + cat.packages.length + ' packages.');
  });
  A['add-pkg'] = (el) => { const p = X.packages.find((x) => x.id === el.closest('[data-id]').dataset.id); if (p) SAN.cart.add(pkgAsGig(p), el); };
  // keep the cart-button state of package cards in sync
  const origSync = SAN.cart.syncButtons; SAN.cart.syncButtons = function () { origSync(); $$('.pkg-card').forEach((card) => { const b = $('.add-cart-btn', card); if (!b) return; const on = SAN.cart.has(card.dataset.id); if (b.classList.contains('in-cart') === on) return; b.classList.toggle('in-cart', on); b.innerHTML = on ? icon('check') + ' In cart' : icon('cart') + ' Add package'; }); };

  /* ---------- review replies ---------- */
  A['reply-review'] = only((el) => {
    const r = S.state.reviews.find((x) => x.id === el.closest('[data-id]').dataset.id); if (!r) return;
    const m = U.modal({ title: 'Reply to review', size: 'sm', html: `<p class="muted"><b>${esc(r.name)}</b>: ${esc(r.msg)}</p><form data-form="reply" novalidate><div class="field"><label for="rp-t">Your reply</label><textarea id="rp-t" name="text" rows="4" maxlength="600" required>${esc(r.reply ? r.reply.text : '')}</textarea><small class="field-error" data-err="text"></small></div><div class="modal-actions">${r.reply ? '<button class="btn btn-danger" type="button" data-rp-del>Remove reply</button>' : ''}<button class="btn btn-ghost" type="button" data-modal-close>Cancel</button><button class="btn btn-primary" type="submit">${icon('reply')} Post reply</button></div></form>` });
    const f = $('form', m.el); f._r = { id: r.id, m };
    const del = $('[data-rp-del]', m.el); if (del) del.addEventListener('click', async () => { if (await run(SAN.db.ref('reviews/' + r.id + '/reply').remove(), 'Reply removed.')) m.close(); });
  });
  F.reply = only(async (form) => {
    const t = form.elements.text.value.trim(); if (!t) { $('[data-err="text"]', form).textContent = 'Write a reply first.'; return; }
    if (await run(SAN.db.ref('reviews/' + form._r.id + '/reply').set({ text: t, ts: TS() }), 'Reply posted.')) form._r.m.close();
  });

  /* ---------- admin: offers / packages / notifications / orders ---------- */
  const sw = (on, action, label) => AD.sw(on, action, label);
  const head = (t, s, b) => AD.secHead(t, s, b);
  function installAdmin() {
    const S2 = AD.SECTIONS, at = S2.findIndex((s) => s[0] === 'reviews');
    S2.splice(at < 0 ? S2.length : at + 1, 0, ['offers', 'Offers', 'gift'], ['packages', 'Packages', 'package'], ['notifications', 'Notifications', 'bell']);
    const V = AD.views;
    const svcV = V.services; V.services = () => svcV().replace('</div></div><div class="toolbar', `</div><button class="btn btn-ghost" type="button" data-action="import-catalog">${icon('upload')} Import price list</button></div><div class="toolbar`);
    V.offers = () => head('Offers', 'Beautiful limited-time offers on the homepage. Link an offer to a service or package to give a real discount in the cart.', `<button class="btn btn-primary" type="button" data-action="add-offer">${icon('plus')} New offer</button>`)
      + `<div class="rows">${X.offers.length ? X.offers.map((o) => `<div class="row" data-id="${esc(o.id)}"><div class="row-main"><strong>${esc(o.title)} ${o.percent ? `<span class="tag ok">-${o.percent}%</span>` : ''}</strong><span class="muted">${esc(o.badge || 'Offer')} · ${o.until ? 'Ends ' + esc(U.formatDate(o.until)) : 'No end date'}${o.gigId && findItem(o.gigId) ? ' · ' + esc(findItem(o.gigId).title) : ''} · <b class="${o.active ? 'st-on' : 'st-off'}">${o.active ? 'Active' : 'Inactive'}</b></span></div><div class="row-actions">${sw(o.active, 'toggle-offer', o.active ? 'Active' : 'Inactive')}<button class="icon-btn" type="button" data-action="edit-offer" aria-label="Edit">${icon('edit')}</button><button class="icon-btn danger" type="button" data-action="delete-offer" aria-label="Delete">${icon('trash')}</button></div></div>`).join('') : `<div class="empty">${icon('gift')}<h3>No offers yet</h3></div>`}</div>`;
    V.packages = () => head('Packages', 'Bundle several services into a package. Customers see them under the Packages tab.', `<button class="btn btn-ghost" type="button" data-action="import-catalog">${icon('upload')} Import price list</button><button class="btn btn-primary" type="button" data-action="add-package">${icon('plus')} New package</button>`)
      + `<div class="rows">${X.packages.length ? X.packages.map((p) => `<div class="row" data-id="${esc(p.id)}"><div class="row-main"><strong>${esc(p.title)}</strong><span class="muted">${esc(pkgPrice(p))} · ${p.itemIds.length} service${p.itemIds.length === 1 ? '' : 's'}${p.featured ? ' · Featured' : ''}</span></div><div class="row-actions">${sw(p.visible, 'toggle-package', 'Visible')}<button class="icon-btn" type="button" data-action="edit-package" aria-label="Edit">${icon('edit')}</button><button class="icon-btn danger" type="button" data-action="delete-package" aria-label="Delete">${icon('trash')}</button></div></div>`).join('') : `<div class="empty">${icon('package')}<h3>No packages yet</h3></div>`}</div>`;
    V.notifications = () => {
      const custs = {}; SAN.cart.orders.forEach((o) => { if (o.uid && !custs[o.uid]) custs[o.uid] = (o.customer || {}).name + ' · ' + ((o.customer || {}).email || ''); });
      return head('Notifications', 'Send updates to everyone or to one customer. Order accept / reject notifications are sent automatically.')
        + `<form class="card pad" data-form="notify" novalidate><div class="form-grid"><div class="field"><label for="nf-to">Send to</label><select id="nf-to" name="to"><option value="all">Everyone (announcement)</option>${Object.keys(custs).map((k) => `<option value="${esc(k)}">${esc(custs[k])}</option>`).join('')}</select></div><div class="field"><label for="nf-title">Title *</label><input id="nf-title" name="title" maxlength="120" required></div></div><div class="field"><label for="nf-msg">Message *</label><textarea id="nf-msg" name="msg" rows="3" maxlength="600" required></textarea></div><small class="field-error" data-err="nf"></small><button class="btn btn-primary" type="submit">${icon('send')} Send notification</button></form>
        <h3 class="customer-db-title">Recent announcements</h3><div class="rows">${X.broadcast.length ? X.broadcast.slice(0, 20).map((n) => `<div class="row" data-id="${esc(n.id)}"><div class="row-main"><strong>${esc(n.title)}</strong><span class="muted">${esc(U.formatDate(n.ts))}</span><p class="row-text">${esc(n.msg)}</p></div><div class="row-actions"><button class="icon-btn danger" type="button" data-action="delete-announce" aria-label="Delete">${icon('trash')}</button></div></div>`).join('') : '<div class="empty"><p>No announcements yet.</p></div>'}</div>`;
    };
    const stBtns = (o, st) => `<div class="st-btns" role="group" aria-label="Order status"><button class="btn btn-sm st-btn st-accept ${st === 'Accepted' || st === 'In progress' ? 'is-on' : ''}" type="button" data-action="order-accept" data-id="${esc(o.id)}">${icon('check')} Accept</button><button class="btn btn-sm st-btn st-reject ${st === 'Rejected' ? 'is-on' : ''}" type="button" data-action="order-reject" data-id="${esc(o.id)}">${icon('ban')} Reject</button><button class="btn btn-sm st-btn st-complete ${st === 'Completed' ? 'is-on' : ''}" type="button" data-action="order-complete" data-id="${esc(o.id)}">${icon('check')} Complete</button></div>`;
    const oq = (o) => { const c = o.customer || {}; const t = [c.name, c.email, c.phone, c.whatsapp].filter(Boolean).join(' ').toLowerCase(); return esc(t + ' ' + t.replace(/\D/g, '')); };
    V.orders = () => {
      const list = SAN.cart.orders, custs = {};
      list.forEach((o) => { const c = o.customer || {}, k = o.uid || c.email || o.id; if (!custs[k] || Number(o.createdAt) > Number(custs[k].createdAt)) custs[k] = o; });
      const cnt = (s) => list.filter((o) => norm(o.status) === s).length;
      const card = (o, i) => { const c = o.customer || {}, st = norm(o.status), wa = X.waLink(o), pending = st === 'Pending';
        return `<article class="order-card ${pending ? 'is-pending' : ''}" data-oq="${oq(o)}" data-id="${esc(o.id)}" style="--i:${i}"><header><div><b>${esc(c.name || 'Customer')}</b><small>${esc(c.email || '')}</small></div><span class="status st-${esc(st.replace(/\s/g, '-').toLowerCase())}">${esc(st)}</span></header>
          <div class="oc-items">${(o.items || []).map((it) => `<span>${esc(it.title)} <em>${money(it.amount || 0)}</em></span>`).join('')}</div>
          <div class="oc-meta"><span>${icon('landmark')} ${esc(o.method || '—')} · ${esc(o.paymentStatus || 'Pending')}</span><b>${money(o.total || 0)}</b></div>
          ${o.notes ? `<p class="oc-note">${esc(o.notes)}</p>` : ''}${o.reference ? `<small class="muted">Ref: ${esc(o.reference)}</small>` : ''}${o.slip && U.safeUrl(o.slip) ? ` <a class="slip-link" href="${esc(U.safeUrl(o.slip))}" target="_blank" rel="noopener noreferrer">View slip</a>` : ''}
          <footer>${stBtns(o, st)}
          ${wa ? `<a class="btn btn-wa btn-sm" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')} Chat on WhatsApp</a>` : '<small class="muted">No WhatsApp number</small>'}
          <button class="btn btn-primary btn-sm" type="button" data-action="create-invoice" data-id="${esc(o.id)}">${icon('file-text')} Create Invoice</button><button class="btn btn-wa btn-sm" type="button" data-action="share-invoice" data-id="${esc(o.id)}">${icon('share-2')} Share Invoice</button><button class="btn btn-ghost btn-sm" type="button" data-action="order-paid" data-id="${esc(o.id)}">Mark paid</button><button class="icon-btn danger" type="button" data-action="delete-order" data-id="${esc(o.id)}" aria-label="Delete order">${icon('trash')}</button></footer><small class="muted">Order ${esc(o.id)} · ${esc(U.formatDate(o.createdAt))}</small></article>`; };
      return head('Orders & Customers', 'New orders stay Pending until you Accept or Reject them. Customers are notified automatically.')
        + `<div class="o-search"><svg class="icon" aria-hidden="true"><use href="#i-search"></use></svg><input id="orderSearch" type="search" placeholder="Search customer by name, phone or email..." aria-label="Search customers" autocomplete="off" value="${esc(X.oq || '')}"><div class="o-pop" id="orderPop" hidden></div></div><p class="muted" id="orderNoMatch" hidden>No customer or order matches your search.</p>
        <div class="stats"><div class="stat card"><b>${list.length}</b><span>Total orders</span></div><div class="stat card"><b>${cnt('Pending')}</b><span>Pending</span></div><div class="stat card"><b>${cnt('Accepted') + cnt('In progress') + cnt('Completed')}</b><span>Accepted</span></div><div class="stat card"><b>${Object.keys(custs).length}</b><span>Customers</span></div></div>
        <div class="orders-grid">${list.length ? list.map(card).join('') : '<div class="empty"><h3>No orders received yet</h3></div>'}</div>
        <h3 class="customer-db-title">Customer database</h3><div class="rows">${Object.keys(custs).map((k) => { const o = custs[k], c = o.customer || {}, wa = X.waLink(o); const mine = list.filter((x) => (x.uid || (x.customer || {}).email || x.id) === k); return `<div class="row cust-row" data-oq="${oq(o)}"><div class="row-main"><strong>${esc(c.name || 'Customer')}</strong><span>${esc(c.email || '')}</span><span>${esc(c.phone || '')}${c.whatsapp ? ' · WhatsApp: ' + esc(c.whatsapp) : ''}</span><div class="cust-orders">${mine.map((x) => { const xs = norm(x.status); return `<div class="cust-order"><div class="co-top"><span class="status st-${esc(xs.replace(/\s/g, '-').toLowerCase())}">${esc(xs)}</span><small class="muted">${esc((x.items || []).map((i) => i.title).join(', ') || '—')} · ${money(x.total || 0)} · ${esc(U.formatDate(x.createdAt))}</small></div>${stBtns(x, xs)}</div>`; }).join('')}</div></div>${wa ? `<div class="row-actions"><a class="btn btn-wa btn-sm" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')} Chat</a></div>` : ''}</div>`; }).join('') || '<div class="empty">Customers appear after the first order.</div>'}</div>`;
    };
  }

  // ----- offer form
  const dtLocal = (ts) => { if (!ts) return ''; const d = new Date(ts - new Date().getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
  function offerForm(o) {
    const e = !!o; o = o || { title: '', desc: '', badge: 'Special offer', url: '', gigId: '', percent: 10, until: 0, active: true };
    const opts = '<option value="">— No specific service (just announce) —</option>' + C.categories.map((c) => `<optgroup label="${esc(c.name)}">${S.state.gigs.filter((g) => g.cat === c.id).map((g) => `<option value="${esc(g.id)}" ${g.id === o.gigId ? 'selected' : ''}>${esc(g.title)}</option>`).join('')}</optgroup>`).join('') + (X.packages.length ? `<optgroup label="Packages">${X.packages.map((p) => `<option value="${esc(p.id)}" ${p.id === o.gigId ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</optgroup>` : '');
    const m = U.modal({ title: e ? 'Edit offer' : 'New offer', size: 'lg', html: `<form data-form="offer" novalidate><div class="form-grid"><div class="field"><label for="of-t">Title *</label><input id="of-t" name="title" maxlength="100" value="${esc(o.title)}" required></div><div class="field"><label for="of-b">Badge</label><input id="of-b" name="badge" maxlength="30" value="${esc(o.badge)}"></div></div><div class="field"><label for="of-d">Description</label><textarea id="of-d" name="desc" rows="2" maxlength="400">${esc(o.desc)}</textarea></div><div class="form-grid"><div class="field"><label for="of-g">Applies to</label><select id="of-g" name="gigId">${opts}</select></div><div class="field"><label for="of-p">Discount % (0 = none)</label><input id="of-p" name="percent" type="number" min="0" max="100" value="${o.percent}"></div></div><div class="form-grid"><div class="field"><label for="of-u">Ends at (optional)</label><input id="of-u" name="until" type="datetime-local" value="${dtLocal(o.until)}"></div><div class="field"><label for="of-i">Background image link (optional)</label><input id="of-i" name="url" type="url" value="${esc(o.url)}"></div></div><div class="field checks"><label class="check"><input type="checkbox" name="active" ${o.active ? 'checked' : ''}> Active</label></div><small class="field-error" data-err="of"></small><div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Cancel</button><button class="btn btn-primary" type="submit">${e ? 'Save' : 'Create offer'}</button></div></form>` });
    $('form', m.el)._o = { id: e ? o.id : null, m };
  }
  F.offer = only(async (form) => {
    const f = form.elements, t = f.title.value.trim(), pc = Math.min(100, Math.max(0, Number(f.percent.value) || 0));
    if (!t) { $('[data-err="of"]', form).textContent = 'Title is required.'; return; }
    const until = f.until.value ? new Date(f.until.value).getTime() : null, img = f.url.value.trim();
    if (img && !U.safeUrl(img)) { $('[data-err="of"]', form).textContent = 'Enter a valid image link.'; return; }
    const d = { title: t, desc: f.desc.value.trim(), badge: f.badge.value.trim(), url: img ? U.safeUrl(img) : null, gigId: f.gigId.value || null, percent: pc, until, active: f.active.checked };
    const id = form._o.id, ref = id ? SAN.db.ref('offers/' + id) : SAN.db.ref('offers').push();
    if (await run(id ? ref.update(d) : ref.set(Object.assign({}, d, { createdAt: TS() })), id ? 'Offer updated.' : 'Offer created.')) form._o.m.close();
  });
  const byId = (list, el) => list.find((x) => x.id === el.closest('[data-id]').dataset.id);
  A['add-offer'] = only(() => offerForm(null)); A['edit-offer'] = only((el) => { const o = byId(X.offers, el); if (o) offerForm(o); });
  A['toggle-offer'] = only((el) => { const o = byId(X.offers, el); if (o) run(SAN.db.ref('offers/' + o.id).update({ active: !o.active })); });
  A['delete-offer'] = only(async (el) => { const o = byId(X.offers, el); if (o && await U.confirm(`Delete offer "${o.title}"?`, { danger: true, okText: 'Delete' })) run(SAN.db.ref('offers/' + o.id).remove(), 'Offer deleted.'); });

  // ----- package form
  function packageForm(p) {
    const e = !!p; p = p || { title: '', price: '', desc: '', url: '', badge: '', itemIds: [], includes: '', amount: null, visible: true, featured: false, order: null };
    const m = U.modal({ title: e ? 'Edit package' : 'New package', size: 'lg', html: `<form data-form="package" novalidate><div class="form-grid"><div class="field"><label for="pk-t">Package name *</label><input id="pk-t" name="title" maxlength="120" value="${esc(p.title)}" required></div><div class="field"><label for="pk-b">Badge (e.g. Best value)</label><input id="pk-b" name="badge" maxlength="30" value="${esc(p.badge)}"></div></div><div class="form-grid"><div class="field"><label for="pk-p">Price text</label><input id="pk-p" name="price" maxlength="600" value="${esc(p.price)}" placeholder="e.g. Rs. 7,500 (save Rs. 1,500)"></div><div class="field"><label for="pk-a">Cart price in Rs. (number) *</label><input id="pk-a" name="amount" type="number" min="0" step="1" value="${p.amount == null ? '' : p.amount}"></div></div><div class="field"><label for="pk-d">Description</label><textarea id="pk-d" name="desc" rows="3" maxlength="4000">${esc(p.desc)}</textarea></div><div class="field"><label for="pk-inc">What is included (one item per line)</label><textarea id="pk-inc" name="includes" rows="4" maxlength="2000">${esc(p.includes || '')}</textarea></div><div class="field"><label>Linked services (optional)</label><div class="pk-pick">${C.categories.map((c) => { const gs = S.state.gigs.filter((g) => g.cat === c.id); return gs.length ? `<fieldset><legend>${esc(c.name)}</legend>${gs.map((g) => `<label class="check"><input type="checkbox" name="item" value="${esc(g.id)}" ${p.itemIds.indexOf(g.id) >= 0 ? 'checked' : ''}> ${esc(g.title)}</label>`).join('')}</fieldset>` : ''; }).join('') || '<p class="muted">Add services first.</p>'}</div></div><div class="form-grid"><div class="field"><label for="pk-i">Image link (optional)</label><input id="pk-i" name="url" type="url" value="${esc(p.url)}"></div><div class="field"><label for="pk-o">Display order</label><input id="pk-o" name="order" type="number" step="1" value="${p.order == null ? '' : p.order}"></div></div><div class="field checks"><label class="check"><input type="checkbox" name="visible" ${p.visible ? 'checked' : ''}> Visible to customers</label><label class="check"><input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}> Featured</label></div><small class="field-error" data-err="pk"></small><div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Cancel</button><button class="btn btn-primary" type="submit">${e ? 'Save package' : 'Create package'}</button></div></form>` });
    $('form', m.el)._p = { id: e ? p.id : null, m };
  }
  F.package = only(async (form) => {
    const f = form.elements, t = f.title.value.trim(), er = $('[data-err="pk"]', form);
    const amount = f.amount.value === '' ? null : Math.max(0, Number(f.amount.value)), img = f.url.value.trim();
    const ids = $$('input[name=item]:checked', form).map((x) => x.value);
    if (!t) { er.textContent = 'Package name is required.'; return; }
    if (!amount && !f.price.value.trim()) { er.textContent = 'Enter a cart price.'; return; }
    if (img && !U.safeUrl(img)) { er.textContent = 'Enter a valid image link.'; return; }
    const d = { title: t, badge: f.badge.value.trim(), price: f.price.value.trim(), amount, desc: f.desc.value.trim(), url: img ? U.safeUrl(img) : null, itemIds: ids.join(','), includes: f.includes.value.trim(), order: f.order.value === '' ? null : Number(f.order.value), visible: f.visible.checked, featured: f.featured.checked };
    const id = form._p.id, ref = id ? SAN.db.ref('packages/' + id) : SAN.db.ref('packages').push();
    if (await run(id ? ref.update(d) : ref.set(Object.assign({}, d, { createdAt: TS() })), id ? 'Package updated.' : 'Package created.')) form._p.m.close();
  });
  A['add-package'] = only(() => packageForm(null)); A['edit-package'] = only((el) => { const p = byId(X.packages, el); if (p) packageForm(p); });
  A['toggle-package'] = only((el) => { const p = byId(X.packages, el); if (p) run(SAN.db.ref('packages/' + p.id).update({ visible: !p.visible })); });
  A['delete-package'] = only(async (el) => { const p = byId(X.packages, el); if (p && await U.confirm(`Delete package "${p.title}"?`, { danger: true, okText: 'Delete' })) run(SAN.db.ref('packages/' + p.id).remove(), 'Package deleted.'); });


  /* ---------- admin: custom Services tabs (e.g. "Sale") ---------- */
  function tabsModal() {
    const m = U.modal({ title: 'Services tabs', size: 'sm', html: '<p class="muted">Create your own tab (for example <b>Sale</b>). Then pick it in the Category box when you add a service.</p><form data-form="tab" novalidate><div class="field"><label for="tb-n">New tab name</label><input id="tb-n" name="name" maxlength="40" placeholder="e.g. Sale" required></div><small class="field-error" data-err="tb"></small><button class="btn btn-primary btn-block" type="submit">' + icon('plus') + ' Add tab</button></form><div id="tabList" class="rows" style="margin-top:16px"></div>' });
    const paint = () => { const h = $('#tabList', m.el); if (!h) return; h.innerHTML = (S.state.tabs || []).length ? S.state.tabs.map((t) => `<div class="row" data-id="${esc(t.id)}"><div class="row-main"><strong>${esc(t.name)}</strong><span class="muted">${S.state.gigs.filter((g) => g.cat === t.id).length} services</span></div><div class="row-actions"><button class="icon-btn danger" type="button" data-action="delete-tab" aria-label="Delete tab">${icon('trash')}</button></div></div>`).join('') : '<div class="empty"><p>No custom tabs yet.</p></div>'; };
    paint(); SAN.bus.on('tabs', paint); SAN.bus.on('gigs', paint);
    $('form', m.el)._t = { m };
  }
  A['manage-tabs'] = only(() => tabsModal());
  F.tab = only(async (form) => {
    const n = form.elements.name.value.trim(), er = $('[data-err="tb"]', form);
    if (!n) { er.textContent = 'Enter a tab name.'; return; }
    if (C.categories.some((c) => c.name.toLowerCase() === n.toLowerCase())) { er.textContent = 'A tab with this name already exists.'; return; }
    er.textContent = '';
    const id = 't' + Date.now().toString(36);
    if (await run(SAN.db.ref('tabs/' + id).set({ name: n, order: Date.now() }), 'Tab added. Choose it as the Category when adding a service.')) form.reset();
  });
  A['delete-tab'] = only(async (el) => {
    const t = (S.state.tabs || []).find((x) => x.id === el.closest('[data-id]').dataset.id); if (!t) return;
    const n = S.state.gigs.filter((g) => g.cat === t.id).length;
    if (!(await U.confirm(`Delete the tab "${t.name}"${n ? ' and its ' + n + ' service' + (n === 1 ? '' : 's') : ''}?`, { danger: true, okText: 'Delete' }))) return;
    const upd = {}; upd['tabs/' + t.id] = null; upd['gigs/' + t.id] = null;
    run(SAN.db.ref().update(upd), 'Tab deleted.');
  });

  // ----- send notification
  F.notify = only(async (form) => {
    const f = form.elements, t = f.title.value.trim(), m = f.msg.value.trim(), er = $('[data-err="nf"]', form);
    if (!t || m.length < 3) { er.textContent = 'Enter a title and a message.'; return; }
    er.textContent = '';
    if (await run(X.notify(f.to.value, t, m, 'info'), 'Notification sent.')) { form.reset(); }
  });
  A['delete-announce'] = only((el) => run(SAN.db.ref('announcements/' + el.closest('[data-id]').dataset.id).remove(), 'Announcement deleted.'));
  A['go-orders'] = () => { location.hash = '#/admin/orders'; };

  /* ---------- paint + routing ---------- */
  function paint() { paintBell(); X.renderOffers(); X.renderPackages(); if (SAN.currentPage === 'notifications') X.renderNotifs(); SAN.cart && SAN.cart.syncButtons(); bus(); }
  X.onRoute = (page) => { if (page === 'notifications') X.renderNotifs(); if (page === 'packages') X.renderPackages(); };
  SAN.bus.on('gigs', () => { X.renderPackages(); });
  SAN.bus.on('auth', () => { X.renderPackages(); if (SAN.currentPage === 'notifications') X.renderNotifs(); setTimeout(maybeAskProfile, 800); });

  /* ---------- visual effects ---------- */
  function fx() {
    if (U.reduceMotion()) return;
    const bar = document.createElement('div'); bar.className = 'scroll-bar'; bar.innerHTML = '<i></i>'; document.body.appendChild(bar);
    const spot = document.createElement('div'); spot.className = 'cursor-glow'; spot.setAttribute('aria-hidden', 'true'); document.body.appendChild(spot);
    const upd = () => { const h = document.documentElement; bar.firstChild.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)})`; };
    window.addEventListener('scroll', upd, { passive: true }); upd();
    if (window.matchMedia('(hover:hover)').matches) {
      let raf = 0;
      document.addEventListener('pointermove', (e) => {
        if (raf) return; raf = requestAnimationFrame(() => { raf = 0; spot.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; spot.style.opacity = '1';
          const c = e.target.closest && e.target.closest('.card, .offer-card, .order-card, .cat-card'); if (!c) return;
          const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px');
          if (c.matches('.service-card, .pkg-card, .offer-card, .cat-card, .review-card')) c.style.transform = `perspective(900px) rotateX(${((y / r.height) - .5) * -5}deg) rotateY(${((x / r.width) - .5) * 6}deg) translateY(-4px)`; });
      }, { passive: true });
      document.addEventListener('pointerout', (e) => { const c = e.target.closest && e.target.closest('.service-card, .pkg-card, .offer-card, .cat-card, .review-card'); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
    }
    document.addEventListener('pointerdown', (e) => { const b = e.target.closest && e.target.closest('.btn'); if (!b) return; const r = b.getBoundingClientRect(), s = document.createElement('i'); s.className = 'ripple'; s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; b.appendChild(s); setTimeout(() => s.remove(), 650); });
  }

  installAdmin(); start(); fx(); paint();
})();
