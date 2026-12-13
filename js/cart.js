/* Customer cart, checkout (bank transfer) and owner order/customer database.
 * Orders are manual-payment requests: no card data is ever collected. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, $ = U.$, $$ = U.$$;
  const Cart = SAN.cart = { items: [], orders: [], selected: {}, ready: false, _uid: null, _seen: null, _lastTotal: 0 };
  const esc = U.esc, icon = U.icon;
  const money = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-LK', { maximumFractionDigits: 2 });
  // Reads the real price from text like "Rs. 2,500 / video", "Rs 2 500", "2.500/=", "රු. 1500" or a multi-line price list.
  function priceOf(raw) {
    const s = String(raw || '').replace(/(\d)[,\s](?=\d{3}(?!\d))/g, '$1').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1');
    const m = s.match(/(?:rs\.?|lkr|රු\.?|රුපියල්|₨)\s*(\d+(?:\.\d{1,2})?)/i) || s.match(/(\d+(?:\.\d{1,2})?)\s*(?:rs\b|lkr|\/=|\/-|රු|රුපියල්|rupees?)/i);
    if (m && Number(m[1]) > 0) return Number(m[1]);
    const nums = (s.match(/\d+(?:\.\d{1,2})?/g) || []).map(Number).filter((n) => n > 0);
    return nums.length ? Math.max.apply(null, nums) : 0;
  }
  Cart.priceOf = priceOf;
  const base = (x) => (Number(x.fixed) > 0 ? Number(x.fixed) : priceOf(x.price) || Number(x.amount) || 0);
  const amt = (x) => { const b = base(x), p = SAN.x ? SAN.x.discountFor(x.id) : 0; return p ? Math.round(b * (100 - p) / 100) : b; };
  Cart.amt = amt;
  const userRef = () => SAN.session && SAN.session.user && SAN.session.user.uid;
  const chosenItems = () => Cart.items.filter((x) => Cart.selected[x.id] !== false);
  const totalOf = (list) => list.reduce((n, x) => n + amt(x), 0);

  Cart.has = (id) => Cart.items.some((x) => x.id === id);

  /* ---------- badge + card buttons ---------- */
  function bump() { const b = $('#cartCount'); if (!b) return; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  Cart.syncButtons = function () {
    $$('.service-card').forEach((card) => {
      const btn = $('.add-cart-btn', card); if (!btn) return;
      const inCart = Cart.has(card.dataset.id);
      if (btn.classList.contains('in-cart') === inCart) return;
      btn.classList.toggle('in-cart', inCart);
      btn.innerHTML = inCart ? icon('check') + ' In cart' : icon('cart') + ' Add to cart';
    });
  };
  function paint() {
    const badge = $('#cartCount'); if (badge) badge.textContent = String(Cart.items.length);
    Cart.syncButtons();
    if (SAN.currentPage === 'cart') Cart.render();
  }
  // a small glowing dot flies from the button to the cart link
  function fly(a) {
    const target = $('.cart-nav');
    const done = () => bump();
    if (!a || !target || U.reduceMotion() || !target.offsetWidth || !a.width) return done();
    const b = target.getBoundingClientRect();
    const dot = document.createElement('div'); dot.className = 'fly-dot';
    dot.style.left = a.left + a.width / 2 + 'px'; dot.style.top = a.top + a.height / 2 + 'px';
    document.body.appendChild(dot);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const anim = dot.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0 },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 - 70}px)) scale(1.25)`, opacity: 1, offset: 0.45 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.25)`, opacity: .5, offset: 1 }
    ], { duration: 720, easing: 'cubic-bezier(.45,.05,.55,.95)' });
    anim.onfinish = () => { dot.remove(); done(); };
  }

  /* ---------- data ---------- */
  Cart.start = function () {
    const uid = userRef();
    if (!SAN.db || !uid || Cart._uid === uid) return;
    if (Cart._uid) SAN.db.ref('users/' + Cart._uid + '/cart').off();
    Cart._uid = uid; Cart.ready = false;
    SAN.db.ref('users/' + uid + '/cart').on('value', (snap) => {
      const v = snap.val() || {};
      Cart.items = Object.keys(v).map((id) => Object.assign({ id }, v[id] || {}));
      Cart.items.sort((a, b) => (Number(a.addedAt) || 0) - (Number(b.addedAt) || 0));
      Cart.ready = true; paint();
    }, (e) => { console.error(e); U.toast('Could not load your cart. Check Firebase rules.', 'error'); });
  };
  Cart.stop = function () {
    if (Cart._uid && SAN.db) SAN.db.ref('users/' + Cart._uid + '/cart').off();
    Cart._uid = null; Cart.items = []; Cart.ready = false; paint();
  };
  Cart.add = async function (g, src) {
    const uid = userRef(); if (!uid) return U.toast('Please sign in with Google first.', 'error');
    if (Cart.has(g.id)) { location.hash = '#/cart'; return; }
    const ref = SAN.db.ref('users/' + uid + '/cart/' + g.id);
    const item = { id: g.id, cat: g.cat, title: g.title, price: g.price, amount: Number(g.amount) > 0 ? Number(g.amount) : priceOf(g.price), fixed: Number(g.amount) > 0 ? Number(g.amount) : 0, desc: g.desc || '', url: g.url || '', addedAt: firebase.database.ServerValue.TIMESTAMP };
    const btn = src && src.closest ? src.closest('.add-cart-btn') || src : null;
    const rect = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
    if (btn && btn.classList) btn.classList.add('adding');
    try {
      await ref.set(item);
      fly(rect);
      U.toast('"' + g.title + '" added to your cart.', 'success', { label: 'View cart', href: '#/cart' });
    } catch (e) { console.error(e); U.toast(SAN.api.friendlyError(e), 'error'); }
    if (btn && btn.classList) btn.classList.remove('adding');
  };
  Cart.remove = async (id) => { const uid = userRef(); if (uid) await SAN.db.ref('users/' + uid + '/cart/' + id).remove(); };
  Cart.clear = async () => { const uid = userRef(); if (uid && Cart.items.length) await SAN.db.ref('users/' + uid + '/cart').remove(); };
  Cart.toggle = (id, on) => { Cart.selected[id] = !!on; Cart.render(); };

  /* ---------- cart page ---------- */
  const thumbOf = (x) => (x.url && !/youtube|youtu\.be|\.mp4|\.webm/i.test(x.url) && U.mediaUrl(x.url) ? `<img src="${esc(U.mediaUrl(x.url))}" alt="">` : '<span>✦</span>');
  Cart.render = function (enter) {
    const host = $('#cartContent'); if (!host) return;
    if (enter) Cart._seen = null;
    if (!SAN.session.user) { host.innerHTML = '<div class="empty"><h3>Sign in required</h3><p>Sign in with Google to use your personal cart.</p></div>'; return; }
    if (!Cart.ready) { host.innerHTML = '<div class="empty"><span class="spinner"></span><p>Loading your cart…</p></div>'; return; }
    const items = Cart.items;
    if (!items.length) { Cart._seen = new Set(); host.innerHTML = `<div class="empty cart-empty"><span class="cart-empty-ic">${icon('cart', 'big')}</span><h3>Your cart is empty</h3><p>Add services from the store to get started.</p><a class="btn btn-primary" href="#/services">Browse services</a></div>`; return; }
    const chosen = chosenItems(), total = totalOf(chosen), from = Cart._lastTotal;
    const seen = Cart._seen;
    const html = `<div class="cart-layout"><div class="cart-list"><div class="cart-toolbar"><b>${items.length} item${items.length === 1 ? '' : 's'} in your cart</b><button class="btn btn-ghost btn-sm" type="button" data-cart-clear>Clear cart</button></div>${items.map((x, i) => `<article class="cart-item ${!seen || !seen.has(x.id) ? 'enter' : ''}" style="--i:${i}" data-cart-row="${esc(x.id)}"><label class="cart-check"><input type="checkbox" data-cart-select="${esc(x.id)}" ${Cart.selected[x.id] === false ? '' : 'checked'} aria-label="Select ${esc(x.title)}"></label><div class="cart-thumb">${thumbOf(x)}</div><div class="cart-info"><b>${esc(x.title)}</b><small>${esc((x.cat || 'service'))}</small><strong>${esc((x.price || 'Price on request').split('\n')[0])}</strong><small class="item-amt">Counted as ${money(amt(x))}${SAN.x && SAN.x.discountFor(x.id) ? ' (-' + SAN.x.discountFor(x.id) + '% offer)' : ''}</small></div><button class="icon-btn danger" type="button" data-cart-remove="${esc(x.id)}" aria-label="Remove ${esc(x.title)}">${icon('trash')}</button></article>`).join('')}</div>
      <aside class="card pad cart-summary"><span class="eyebrow">ORDER SUMMARY</span><h2>Checkout</h2><div class="summary-line"><span>Selected items</span><b>${chosen.length}</b></div><div class="summary-line total"><span>Estimated total</span><b data-count="${total}" data-from="${from}" data-prefix="Rs. ">${money(total)}</b></div>
      <ul class="trust-list"><li>${icon('shield')} Secure Google account</li><li>${icon('landmark')} Pay by bank transfer</li><li>${icon('whatsapp')} Support on WhatsApp</li></ul>
      <p class="muted small">Prices are estimates based on the listed service price. Final price can be confirmed by SAN before work begins.</p><button class="btn btn-primary btn-block btn-lg pulse-cta" type="button" data-cart-checkout ${chosen.length ? '' : 'disabled'}>Continue to checkout ${icon('arrow')}</button></aside></div>`;
    host.innerHTML = html;
    Cart._seen = new Set(items.map((x) => x.id)); Cart._lastTotal = total;
    U.countUp(host);
  };

  /* ---------- checkout: details -> payment (bank transfer) -> review -> success ---------- */
  function checkout(overrideItems, initialNotes) {
    const isCartCheckout = !Array.isArray(overrideItems);
    const chosen = Array.isArray(overrideItems) ? overrideItems : chosenItems();
    if (!chosen.length) return U.toast('Select at least one item.', 'error');
    const total = totalOf(chosen), user = SAN.session.user;
    if (!user) {
      if (overrideItems && overrideItems.length) Cart._pendingCheckout = { items: overrideItems, notes: initialNotes || '' };
      U.toast('Please continue with Google to place your order.', 'info');
      if (SAN.session && SAN.session.signIn) SAN.session.signIn();
      return;
    }
    const bank = String(SAN.store.state.settings.bank || '').trim();
    const pf = (SAN.x && SAN.x.profile) || {};
    const data = { name: pf.name || user.displayName || '', phone: pf.phone || '', whatsapp: pf.whatsapp || '', notes: initialNotes || '', method: 'Bank transfer', reference: '', slip: '' };
    let step = 0;
    const STEPS = ['Your details', 'Payment', 'Review'];
    const m = U.modal({ title: 'Secure checkout', size: 'lg', html: '<div id="co"></div>' });
    const root = $('#co', m.el);

    const stepper = () => `<ol class="stepper" aria-label="Checkout progress">${STEPS.map((s, i) => `<li class="${i < step ? 'done' : ''} ${i === step ? 'on' : ''}" ${i === step ? 'aria-current="step"' : ''}><span class="st-dot">${i < step ? icon('check') : i + 1}</span><span class="st-name">${s}</span></li>`).join('')}<i class="st-bar"><b style="width:${(step / (STEPS.length - 1)) * 100}%"></b></i></ol>`;
    const methods = [['Bank transfer', 'landmark', 'Transfer to our bank account and share the slip'], ['Pay after confirmation', 'clock', 'We confirm the work first, you pay afterwards'], ['Other / discuss', 'message', 'Tell us how you would like to pay']];

    function panel() {
      if (step === 0) return `<div class="co-panel"><h3>Customer details</h3><p class="muted">We use these to contact you about your order.</p>
        <div class="form-grid"><div class="field"><label for="co-name">Full name *</label><input id="co-name" name="name" maxlength="100" required value="${esc(data.name)}" autocomplete="name"><small class="field-error" data-err="name"></small></div>
        <div class="field"><label for="co-email">Email</label><input id="co-email" type="email" readonly value="${esc(user.email || '')}"></div>
        <div class="field"><label for="co-phone">Phone number *</label><input id="co-phone" name="phone" type="tel" maxlength="25" required placeholder="07X XXX XXXX" value="${esc(data.phone)}" autocomplete="tel"><small class="field-error" data-err="phone"></small></div>
        <div class="field"><label for="co-wa">WhatsApp number *</label><input id="co-wa" name="whatsapp" type="tel" maxlength="25" required placeholder="07X XXX XXXX" autocomplete="tel" value="${esc(data.whatsapp)}"><small class="field-error" data-err="whatsapp"></small></div></div>
        <div class="field"><label for="co-notes">Additional details / requirements</label><textarea id="co-notes" name="notes" rows="3" maxlength="1500" placeholder="Tell us anything we need to know about your order">${esc(data.notes)}</textarea></div></div>`;
      if (step === 1) {
        const isBank = data.method === 'Bank transfer';
        return `<div class="co-panel"><h3>Payment method</h3><div class="pay-methods" role="radiogroup" aria-label="Payment method">${methods.map((x) => `<label class="pay-card ${data.method === x[0] ? 'on' : ''}"><input type="radio" name="method" value="${esc(x[0])}" ${data.method === x[0] ? 'checked' : ''}><span class="pay-ic">${icon(x[1])}</span><span><b>${esc(x[0])}</b><small>${esc(x[2])}</small></span></label>`).join('')}</div>
        ${isBank ? `<div class="bank-box"><div class="bank-box-head"><span class="bank-ic">${icon('landmark')}</span><div><b>Bank transfer details</b><small>Transfer the exact amount, then add your reference below</small></div><button class="btn btn-ghost btn-sm" type="button" data-co-copy="bank">${icon('copy')} Copy</button></div>
          <pre class="bank-lines" id="coBank">${esc(bank || 'Bank details are not available yet. Please contact SAN GRAPHIC & AI on WhatsApp for the account number.')}</pre>
          <div class="amount-due"><span>Amount to transfer</span><b>${money(total)}</b><button class="icon-btn" type="button" data-co-copy="amount" aria-label="Copy amount">${icon('copy')}</button></div></div>
          <div class="form-grid"><div class="field"><label for="co-ref">Transaction reference / ID</label><input id="co-ref" name="reference" maxlength="100" placeholder="Enter it if you have already paid" value="${esc(data.reference)}"></div>
          <div class="field"><label for="co-slip">Payment slip photo (optional)</label>${U.uploadReady() ? `<div class="slip-up"><input id="co-file" type="file" accept="image/*" hidden><button class="btn btn-ghost" type="button" data-co-pick>${icon('upload')} <span>${data.slip ? 'Change photo' : 'Upload slip photo'}</span></button><div class="slip-bar" hidden><i></i></div></div>` : ''}<input id="co-slip" name="slip" type="url" inputmode="url" maxlength="1000" placeholder="${U.uploadReady() ? 'or paste an image link' : 'Paste an image link of your slip (Google Drive etc.)'}" value="${esc(data.slip)}"><div class="slip-prev">${data.slip && U.mediaUrl(data.slip) ? `<img src="${esc(U.mediaUrl(data.slip))}" alt="Your slip">` : ''}</div><small class="field-error" data-err="slip"></small></div></div>
          <p class="muted small">You can also send the slip on WhatsApp after placing the order. Never share card PINs, passwords or full card numbers.</p>` : `<p class="muted pay-note">${data.method === 'Pay after confirmation' ? 'No payment is needed now. We will contact you to confirm the work and the final price.' : 'We will contact you on WhatsApp to agree a payment method.'}</p>`}</div>`;
      }
      return `<div class="co-panel"><h3>Review your order</h3>
        <div class="review-items">${chosen.map((x) => `<div class="review-line"><span>${esc(x.title)}</span><b>${money(amt(x))}</b></div>`).join('')}</div>
        <div class="checkout-total"><span>${chosen.length} item${chosen.length === 1 ? '' : 's'} &middot; ${esc(data.method)}</span><b>${money(total)}</b></div>
        <div class="review-grid"><div><small>Name</small><b>${esc(data.name)}</b></div><div><small>Phone</small><b>${esc(data.phone)}</b></div><div><small>Email</small><b>${esc(user.email || '')}</b></div><div><small>Payment</small><b>${esc(data.method)}${data.reference ? ' &middot; ' + esc(data.reference) : ''}</b></div></div>
        ${data.notes ? `<p class="review-note"><small>Notes</small>${esc(data.notes)}</p>` : ''}
        <label class="check agree"><input type="checkbox" name="agree"> I confirm these details are correct and understand payment is pending until verified.</label><small class="field-error" data-err="agree"></small></div>`;
    }
    function draw(dir) {
      root.innerHTML = `${stepper()}<div class="co-body ${dir > 0 ? 'from-right' : dir < 0 ? 'from-left' : ''}">${panel()}</div>
        <div class="modal-actions co-actions">${step === 0 ? '<button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>' : '<button class="btn btn-ghost" type="button" data-co-back>&larr; Back</button>'}
        ${step < 2 ? `<button class="btn btn-primary" type="button" data-co-next>Continue ${icon('arrow')}</button>` : `<button class="btn btn-primary" type="button" data-co-submit>${icon('check')} Place order</button>`}</div>`;
      const first = $('input:not([readonly]):not([type=radio]):not([type=checkbox]),textarea', root); if (first && step !== 2) first.focus({ preventScroll: true });
    }
    function read() {
      $$('input[name],textarea[name]', root).forEach((el) => { if (el.type === 'radio' || el.type === 'checkbox') return; if (el.name in data) data[el.name] = el.value.trim(); });
      const r = $('input[name=method]:checked', root); if (r) data.method = r.value;
    }
    const fail = (name, msg) => { const e = $(`[data-err="${name}"]`, root); if (e) e.textContent = msg; const i = $(`[name="${name}"]`, root); if (i) { i.focus(); i.classList.add('shake'); setTimeout(() => i.classList.remove('shake'), 500); } return false; };
    function validate() {
      read();
      if (step === 0) { if (data.name.length < 2) return fail('name', 'Please enter your full name.'); if (data.phone.replace(/\D/g, '').length < 9) return fail('phone', 'Please enter a valid phone number.'); if ((data.whatsapp || data.phone).replace(/\D/g, '').length < 9) return fail('whatsapp', 'Please enter your WhatsApp number so we can chat with you about the order.'); if (!data.whatsapp) data.whatsapp = data.phone; }
      if (step === 1 && data.method === 'Bank transfer' && data.slip && !U.safeUrl(data.slip)) return fail('slip', 'Enter a valid link (https://...).');
      return true;
    }
    async function submit(btn) {
      read();
      const agree = $('input[name=agree]', root);
      if (!agree.checked) return fail('agree', 'Please tick the box to confirm your order.');
      btn.disabled = true; btn.classList.add('loading');
      const bankPay = data.method === 'Bank transfer';
      const order = { uid: user.uid, customer: { name: data.name, email: user.email || '', phone: data.phone, whatsapp: data.whatsapp }, items: chosen.map((x) => ({ id: x.id, cat: x.cat, title: x.title, price: x.price, amount: amt(x) })), total, method: data.method, reference: data.reference, notes: data.notes, paymentStatus: bankPay ? (data.reference || data.slip ? 'Pending verification' : 'Awaiting payment') : 'Pay after confirmation', status: 'Pending', createdAt: firebase.database.ServerValue.TIMESTAMP };
      if (data.slip) order.slip = U.safeUrl(data.slip);
      try {
        const ref = SAN.db.ref('orders').push(); await ref.set(order);
        if (isCartCheckout) {
          const ids = chosen.map((x) => x.id), upd = {}; ids.forEach((id) => { upd['users/' + user.uid + '/cart/' + id] = null; });
          await SAN.db.ref().update(upd); Cart.selected = {};
        }
        if (SAN.x) SAN.x.afterOrder(ref.key, data);
        success(ref.key, bankPay);
      } catch (err) { console.error(err); U.toast(SAN.api.friendlyError(err), 'error'); btn.disabled = false; btn.classList.remove('loading'); }
    }
    function success(id, bankPay) {
      const wa = SAN.store.whatsapp();
      const msg = `Hello SAN GRAPHIC & AI, I placed order ${id} (${money(total)}).${data.slip ? ' Payment slip: ' + data.slip : (bankPay ? ' I will send my bank transfer slip here.' : '')}`;
      root.innerHTML = `<div class="co-success"><svg class="tick" viewBox="0 0 52 52" aria-hidden="true"><circle class="tick-c" cx="26" cy="26" r="24"/><path class="tick-p" d="M14 27l8 8 16-17"/></svg>
        <h3>Order placed!</h3><p class="muted">Thank you, ${esc(data.name.split(' ')[0] || 'friend')}. Your order has been sent to the SAN dashboard.</p>
        <div class="order-id"><small>Order ID</small><code id="coOrderId">${esc(id)}</code><button class="icon-btn" type="button" data-co-copy="id" aria-label="Copy order ID">${icon('copy')}</button></div>
        <div class="next-steps"><div><span>1</span>${bankPay ? 'We verify your bank transfer.' : 'We contact you to confirm the work.'}</div><div><span>2</span>Work starts once everything is confirmed.</div><div><span>3</span>You receive your order on WhatsApp / email.</div></div>
        <div class="modal-actions"><a class="btn btn-wa" href="https://wa.me/${wa}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener noreferrer">${icon('whatsapp')} ${bankPay ? (data.slip ? 'Send order + slip on WhatsApp' : 'Send slip on WhatsApp') : 'Chat on WhatsApp'}</a><button class="btn btn-primary" type="button" data-co-done>Back to store</button></div></div>`;
      $$('.stepper', m.el).forEach((s) => s.remove());
      burst(root);
    }
    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-co-next]')) { if (validate()) { step++; draw(1); } }
      else if (e.target.closest('[data-co-back]')) { read(); step--; draw(-1); }
      else if (e.target.closest('[data-co-pick]')) $('#co-file', root).click();
      else if (e.target.closest('[data-co-submit]')) submit(e.target.closest('[data-co-submit]'));
      else if (e.target.closest('[data-co-done]')) { m.close(); location.hash = '#/services'; }
      else if (e.target.closest('[data-co-copy]')) {
        const k = e.target.closest('[data-co-copy]').dataset.coCopy;
        const text = k === 'bank' ? $('#coBank', root).textContent : k === 'amount' ? String(total) : $('#coOrderId', root).textContent;
        U.toast((await U.copy(text)) ? 'Copied to clipboard.' : 'Could not copy automatically.', 'info');
      }
    });
    root.addEventListener('change', async (e) => {
      if (e.target.id !== 'co-file' || !e.target.files[0]) return;
      const bar = $('.slip-bar', root), fill = $('.slip-bar i', root), pick = $('[data-co-pick]', root);
      bar.hidden = false; pick.disabled = true;
      try {
        const url = await U.uploadImage(e.target.files[0], (p) => { fill.style.width = p + '%'; });
        data.slip = url; $('#co-slip', root).value = url; $('.slip-prev', root).innerHTML = `<img src="${esc(url)}" alt="Your slip">`; $('span', pick).textContent = 'Change photo'; U.toast('Slip uploaded.', 'success');
      } catch (err) { U.toast(err.message, 'error'); }
      bar.hidden = true; fill.style.width = '0'; pick.disabled = false;
    });
    root.addEventListener('change', (e) => { if (e.target.name === 'method') { read(); draw(0); const c = $('.pay-card.on input', root); if (c) c.focus(); } });
    draw(0);
  }
  // celebration confetti (CSS only, removed automatically)
  function burst(root) {
    if (U.reduceMotion()) return;
    const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
    const colors = ['#e9c46a', '#8b5cf6', '#c4b5fd', '#3ddc97', '#f0556a'];
    for (let i = 0; i < 36; i++) { const p = document.createElement('i'); p.style.cssText = `--x:${(Math.random() * 2 - 1) * 260}px;--y:${-120 - Math.random() * 180}px;--r:${Math.random() * 720 - 360}deg;--d:${(Math.random() * 0.25).toFixed(2)}s;background:${colors[i % colors.length]}`; box.appendChild(p); }
    root.appendChild(box); setTimeout(() => box.remove(), 2200);
  }

  document.addEventListener('click', (e) => {
    const remove = e.target.closest('[data-cart-remove]');
    if (remove) {
      const id = remove.dataset.cartRemove, row = remove.closest('.cart-item');
      if (row && !U.reduceMotion()) row.classList.add('leaving');
      setTimeout(() => Cart.remove(id).catch((err) => U.toast(SAN.api.friendlyError(err), 'error')), row && !U.reduceMotion() ? 280 : 0);
    }
    if (e.target.closest('[data-cart-clear]')) U.confirm('Remove every item from your cart?', { danger: true, okText: 'Clear cart' }).then((ok) => ok && Cart.clear());
    if (e.target.closest('[data-cart-checkout]')) checkout();
  });
  document.addEventListener('change', (e) => { const el = e.target.closest('[data-cart-select]'); if (el) { Cart.selected[el.dataset.cartSelect] = el.checked; Cart.render(); } });
  SAN.bus.on('auth', () => { if (userRef()) Cart.start(); else Cart.stop(); });
  SAN.bus.on('settings', () => { if (SAN.currentPage === 'cart') Cart.render(); });
  // Owner-only orders listener. The database rules are the actual security boundary.
  SAN.bus.on('auth', () => {
    const adm = SAN.session.isAdmin;
    if (adm && !Cart._ordersListening && SAN.db) {
      Cart._ordersListening = true;
      SAN.db.ref('orders').limitToLast(500).on('value', (snap) => { const a = []; snap.forEach((ch) => a.push(Object.assign({ id: ch.key }, ch.val() || {}))); a.sort((x, y) => (Number(y.createdAt) || 0) - (Number(x.createdAt) || 0)); Cart.orders = a; SAN.bus.emit('orders'); }, (err) => { Cart.ordersError = err; console.error(err); SAN.bus.emit('orders'); });
    } else if (!adm && Cart._ordersListening && SAN.db) {
      SAN.db.ref('orders').off(); Cart._ordersListening = false; Cart.orders = [];
    }
  });
  Cart.updateOrder = (id, patch) => SAN.db.ref('orders/' + id).update(patch);
  Cart.deleteOrder = (id) => SAN.db.ref('orders/' + id).remove();
  Cart.checkoutGig = (g) => {
    // Buy Now creates a one-item checkout session directly; it never writes to or clears the saved cart.
    const item = { id: g.id, cat: g.cat, title: g.title, price: g.price || '', amount: Number(g.amount) > 0 ? Number(g.amount) : priceOf(g.price), fixed: Number(g.amount) > 0 ? Number(g.amount) : 0, desc: g.desc || '', url: g.url || '' };
    checkout([item], '');
  };
  SAN.bus.on('auth', () => {
    if (SAN.session.user && Cart._pendingCheckout) {
      const pending = Cart._pendingCheckout; Cart._pendingCheckout = null;
      checkout(pending.items, pending.notes);
    }
  });
  Cart.money = money;
  Cart.escape = esc;
})();
