/* Public pages: home, services, reviews, contact + carousel, modals for details/orders. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, S = SAN.store, C = SAN.config;
  const A = (SAN.actions = SAN.actions || {});
  const { $, $$, esc, icon } = U;
  const P = (SAN.pages = {});
  const isAdmin = () => !!(SAN.session && SAN.session.isAdmin && !SAN.session.previewMode);
  const catById = (id) => C.categories.find((c) => c.id === id) || { id, name: id, icon: 'tag', blurb: '' };
  const view = { cat: 'all', q: '' };

  /* ---------- helpers ---------- */
  const skeleton = (n) => Array.from({ length: n }, () => '<div class="card skeleton-card" aria-hidden="true"><div class="sk sk-media"></div><div class="sk sk-line"></div><div class="sk sk-line short"></div><div class="sk sk-line"></div></div>').join('');
  const empty = (ic, title, text, extra) => `<div class="empty">${icon(ic)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${extra || ''}</div>`;
  const loadError = (what) => empty('alert', `Couldn't load ${what}`, 'Please check your connection. If you are the site owner, make sure the Firebase database rules allow public reads.');

  function reveal(root) {
    const items = $$('.reveal:not(.in)', root || document);
    if (!('IntersectionObserver' in window) || U.reduceMotion()) { items.forEach((i) => i.classList.add('in')); return; }
    if (!reveal.io) reveal.io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); reveal.io.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
    items.forEach((i) => reveal.io.observe(i));
  }
  SAN.reveal = reveal;

  function media(g, forModal) {
    const url = U.mediaUrl(g.url);
    if (!url) return `<div class="media-ph">${icon('image')}</div>`;
    if (U.isVideo(url)) return `<video src="${esc(url)}" controls preload="metadata" playsinline></video>`;
    return `<img src="${esc(url)}" alt="${esc(g.title)}" ${forModal ? '' : 'loading="lazy"'} decoding="async" ${forModal ? 'data-zoom' : ''}>`;
  }

  /* ---------- service cards ---------- */
  const cartBtn = (g) => { const inCart = !!(SAN.cart && SAN.cart.has && SAN.cart.has(g.id)); return `<button class="btn btn-primary btn-sm add-cart-btn${inCart ? ' in-cart' : ''}" type="button" data-action="add-cart">${inCart ? icon('check') + ' In cart' : icon('cart') + ' Add to cart'}</button>`; };
  function card(g) {
    const cat = catById(g.cat);
    const admin = isAdmin();
    return `<article class="card service-card reveal" data-id="${esc(g.id)}" data-cat="${esc(g.cat)}">
      <div class="card-media" data-action="details" role="button" tabindex="0" aria-label="View details: ${esc(g.title)}">${media(g)}
        <span class="badge">${esc(cat.name)}</span>${g.visible ? '' : '<span class="badge badge-hidden">Hidden</span>'}</div>
      <div class="card-body"><h3>${esc(g.title)}</h3><p class="price">${esc(g.price)}</p><p class="desc">${esc(g.desc)}</p></div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm" type="button" data-action="details">View details</button>
        <button class="btn btn-wa btn-sm" type="button" data-action="wa-order">${icon('whatsapp')} Order Now</button>
        ${cartBtn(g)}
      </div>
      ${admin ? `<div class="card-admin"><button class="btn btn-ghost btn-sm" type="button" data-action="edit-service">${icon('edit')} Edit</button>
        <button class="btn btn-danger btn-sm" type="button" data-action="delete-service">${icon('trash')} Delete</button></div>` : ''}
    </article>`;
  }
  const gigsVisible = () => S.state.gigs.filter((g) => g.visible || isAdmin());
  const findGig = (el) => { const c = el.closest('[data-id]'); return c && S.state.gigs.find((g) => g.id === c.dataset.id && g.cat === c.dataset.cat); };

  /* ---------- orders ---------- */
  function sendOrder(g, note) {
    const msg = `Order: ${g.title}\nPrice: ${g.price.replace(/\n/g, ' ')}\nNote: ${note || 'No note.'}`;
    window.open(`https://wa.me/${S.whatsapp()}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  }
  function openOrder(g) {
    const m = U.modal({
      title: 'Place your order', size: 'sm',
      html: `<h3 class="order-title">${esc(g.title)}</h3><p class="price pre-line">${esc(g.price)}</p>
        <div class="field"><label for="orderNote">Tell us what you need</label>
        <textarea id="orderNote" rows="4" maxlength="500" placeholder="Describe your requirements (optional)" autofocus></textarea></div>
        <div class="modal-actions"><button class="btn btn-ghost" type="button" data-modal-close>Cancel</button>
        <button class="btn btn-wa" type="button" id="orderSend">${icon('whatsapp')} Send order on WhatsApp</button></div>`
    });
    $('#orderSend', m.el).addEventListener('click', () => { sendOrder(g, $('#orderNote', m.el).value.trim()); m.close(); });
  }
  function openDetails(g) {
    const cat = catById(g.cat);
    const m = U.modal({
      title: g.title, size: 'lg',
      html: `<div class="detail"><div class="detail-media">${media(g, true)}</div>
        <div class="detail-info"><span class="badge badge-static">${esc(cat.name)}</span>
        <p class="price pre-line">${esc(g.price)}</p><div class="desc pre-line">${esc(g.desc) || '<span class="muted">No description provided.</span>'}</div>
        <div class="field"><label for="orderNote">Notes for your order (optional)</label><textarea id="orderNote" rows="3" maxlength="500" placeholder="Describe your requirements"></textarea></div>
        <button class="btn btn-primary btn-block" type="button" id="detailAddCart">${icon('cart')} Add to cart</button></div></div>`
    });
    const addCart = $('#detailAddCart', m.el); if (addCart) addCart.addEventListener('click', () => { SAN.cart.add(g, addCart); m.close(); });
    const zoom = $('[data-zoom]', m.el);
    if (zoom) zoom.addEventListener('click', () => U.lightbox(zoom.src, g.title));
  }
  A.details = (el) => { const g = findGig(el); if (g) openDetails(g); };
  A.buy = (el) => { const g = findGig(el); if (g) openOrder(g); };
  A['add-cart'] = (el) => { const g = findGig(el); if (g && SAN.cart) SAN.cart.add(g, el); };
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.card-media[data-action="details"]')) { e.preventDefault(); A.details(e.target); }
  });

  /* ---------- home ---------- */
  P.renderFeatured = function () {
    const host = $('#featuredGrid');
    if (!host) return;
    if (S.state.errors.gigs) { host.innerHTML = loadError('services'); return; }
    if (!S.state.loaded.gigs) { host.innerHTML = skeleton(3); return; }
    const vis = gigsVisible();
    let list = vis.filter((g) => g.featured);
    if (!list.length) list = vis;
    list = list.slice(0, 6);
    host.innerHTML = list.length ? list.map(card).join('') : empty('briefcase', 'No services yet', isAdmin() ? 'Use "Add service" in the Admin Control Center.' : 'New services are coming soon.');
    reveal(host);
  };

  P.renderCategories = function () {
    const host = $('#categoryCards');
    if (!host) return;
    const counts = {};
    S.state.gigs.filter((g) => g.visible).forEach((g) => { counts[g.cat] = (counts[g.cat] || 0) + 1; });
    host.innerHTML = C.categories.map((c) => `<a class="cat-card reveal" href="#/services/${c.id}">
      ${c.image ? `<img src="${esc(U.mediaUrl(c.image) || c.image)}" alt="" loading="lazy" decoding="async" width="600" height="400">` : '<div class="cat-noimg"></div>'}
      <div class="cat-overlay"><span class="cat-ic">${icon(c.icon)}</span><h3>${esc(c.name)}</h3><p>${esc(c.blurb)}</p>
      <span class="cat-count">${S.state.loaded.gigs ? (counts[c.id] || 0) + ' service' + ((counts[c.id] || 0) === 1 ? '' : 's') : '&nbsp;'} ${icon('arrow')}</span></div></a>`).join('');
    reveal(host);
  };

  /* ---------- advertisement slider ----------
   * - horizontal scroll-snap slider: swipe, drag (PC), arrow buttons, dots, or the "Up next" list
   * - YouTube ads autoplay; the video area is locked (no click / tap / keyboard control, no right-click)
   * - only IMAGE ads are clickable (when the admin gave a link)
   * - videos play one at a time and the slider moves to the next ad when a video ends */
  let car = null, lastIndex = 0, adSig = '';
  const adPlayable = (a) => (a.mediaType === 'youtube' ? !!U.youtubeId(a.url) : !!U.mediaUrl(a.url));
  const adIsVideo = (a) => a.mediaType === 'youtube' && !!U.youtubeId(a.url);

  function Carousel(root, ads, start) {
    const scroller = $('.slides', root), slides = $$('.slide', root), dots = $$('.dot-btn', root);
    const block = root.closest('.ad-block') || root, chips = $$('[data-ad-go]', block);
    const n = ads.length, reduce = U.reduceMotion();
    let i = Math.max(0, Math.min(start || 0, n - 1)), timer = null, player = null, token = 0, destroyed = false, inView = true, st = null;

    const stopPlayer = () => { if (player) { try { player.destroy(); } catch (e) { /* ignore */ } player = null; } $$('.yt-host', root).forEach((h) => { h.innerHTML = ''; }); slides.forEach((s) => s.classList.remove('is-playing')); };
    const advance = () => { if (n > 1 && !destroyed) go(i + 1); };

    function paintActive() {
      dots.forEach((d, x) => { d.classList.toggle('on', x === i); d.setAttribute('aria-current', x === i ? 'true' : 'false'); });
      slides.forEach((s, x) => { s.setAttribute('aria-hidden', x === i ? 'false' : 'true'); if (s.tagName === 'A') s.tabIndex = x === i ? 0 : -1; s.classList.toggle('is-current', x === i); });
      chips.forEach((c) => { const on = Number(c.dataset.adGo) === i; c.classList.toggle('on', on); c.setAttribute('aria-current', on ? 'true' : 'false'); if (on && c.scrollIntoView && !reduce) { const strip = c.parentNode; strip.scrollTo({ left: c.offsetLeft - strip.clientWidth / 2 + c.clientWidth / 2, behavior: 'smooth' }); } });
      lastIndex = i;
    }

    function playVideo(a, slide) {
      const my = ++token;
      const fallback = () => { if (my === token && n > 1) timer = setTimeout(advance, 6000); };
      U.loadYouTube().then((YT) => {
        if (destroyed || my !== token) return;
        const host = $('.yt-host', slide); host.innerHTML = '<div class="yt-mount"></div>';
        const vars = { autoplay: 1, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, iv_load_policy: 3, playsinline: 1, cc_load_policy: a.captions ? 1 : 0, mute: a.muted !== false ? 1 : 0 };
        if (/^https?:$/.test(location.protocol)) vars.origin = location.origin;
        player = new YT.Player($('.yt-mount', host), {
          host: 'https://www.youtube-nocookie.com', videoId: U.youtubeId(a.url), width: '100%', height: '100%', playerVars: vars,
          events: {
            onReady(e) {
              if (my !== token) return;
              if (a.muted !== false) e.target.mute();
              e.target.playVideo();
              // Browsers may block autoplay with sound: fall back to muted autoplay so the ad still runs.
              setTimeout(() => { if (my !== token || !player) return; const s = e.target.getPlayerState(); if (s !== 1 && s !== 3) { e.target.mute(); e.target.playVideo(); } }, 1800);
            },
            onStateChange(e) {
              if (my !== token) return;
              if (e.data === 1) slide.classList.add('is-playing');
              else if (e.data === 0) { if (n > 1 && !(Number(a.duration) > 0)) go(i + 1); else { e.target.seekTo(0); e.target.playVideo(); } }
              else if (e.data === 2 && inView && !document.hidden) e.target.playVideo(); // visitors cannot pause the ad
            },
            onError() { fallback(); }
          }
        });
      }).catch(fallback);
    }

    function activate(k) {
      i = k; clearTimeout(timer); stopPlayer(); paintActive();
      const a = ads[i], dur = Number(a.duration) > 0 ? Number(a.duration) * 60000 : 0;
      root.style.setProperty('--dur', (dur || 6500) + 'ms'); root.classList.remove('timed'); void root.offsetWidth; if (n > 1 && (dur || !adIsVideo(a))) root.classList.add('timed');
      if (adIsVideo(a)) { playVideo(a, slides[i]); if (dur && n > 1) timer = setTimeout(advance, dur); }
      else if (n > 1) timer = setTimeout(() => { if (inView && !document.hidden) advance(); else timer = setTimeout(advance, 3000); }, dur || 6500);
    }
    function go(k) {
      k = (k + n) % n;
      const prevI = i;
      activate(k);
      scroller.scrollTo({ left: k * scroller.clientWidth, behavior: reduce || Math.abs(k - prevI) > 1 ? 'auto' : 'smooth' });
    }

    // the visitor scrolls / swipes sideways
    scroller.addEventListener('scroll', () => {
      clearTimeout(st);
      st = setTimeout(() => { const k = Math.round(scroller.scrollLeft / Math.max(1, scroller.clientWidth)); if (k !== i && k >= 0 && k < n) activate(k); }, 140);
    }, { passive: true });

    const prev = $('.car-prev', root), next = $('.car-next', root);
    if (prev) prev.addEventListener('click', () => go(i - 1));
    if (next) next.addEventListener('click', () => go(i + 1));
    dots.forEach((d, x) => d.addEventListener('click', () => go(x)));
    chips.forEach((c) => c.addEventListener('click', () => go(Number(c.dataset.adGo))));
    root.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); } });

    // video ads: no right-click menu, no dragging, no focus
    $$('.slide-video', root).forEach((s) => { s.addEventListener('contextmenu', (e) => e.preventDefault()); s.addEventListener('dragstart', (e) => e.preventDefault()); });

    // mouse drag-to-scroll on PC
    let drag = null, dragged = false;
    scroller.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('button')) return; drag = { x: e.clientX, left: scroller.scrollLeft }; dragged = false; });
    window.addEventListener('pointermove', (e) => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) { dragged = true; scroller.classList.add('dragging'); } if (dragged) scroller.scrollLeft = drag.left - dx; });
    const endDrag = () => { if (!drag) return; drag = null; if (dragged) { scroller.classList.remove('dragging'); const k = Math.max(0, Math.min(n - 1, Math.round(scroller.scrollLeft / scroller.clientWidth))); scroller.scrollTo({ left: k * scroller.clientWidth, behavior: 'smooth' }); } };
    window.addEventListener('pointerup', endDrag); window.addEventListener('pointercancel', endDrag);
    scroller.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);

    // pause the video while the slider is off screen
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((es) => es.forEach((en) => {
        inView = en.isIntersecting;
        if (player && player.getPlayerState) { try { if (inView) player.playVideo(); else player.pauseVideo(); } catch (e) { /* ignore */ } }
      }), { threshold: 0.25 });
      io.observe(root);
    }
    const onVis = () => { if (!player || !player.getPlayerState) return; try { if (document.hidden) player.pauseVideo(); else if (inView) player.playVideo(); } catch (e) { /* ignore */ } };
    document.addEventListener('visibilitychange', onVis);

    scroller.scrollLeft = i * scroller.clientWidth;
    activate(i);
    return { destroy() { destroyed = true; clearTimeout(timer); clearTimeout(st); stopPlayer(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pointerup', endDrag); window.removeEventListener('pointercancel', endDrag); } };
  }

  function adSlide(a, x) {
    const label = esc(a.title || 'Advertisement');
    const copy = (btn) => `<div class="slide-copy">${a.title ? `<h3>${esc(a.title)}</h3>` : ''}${a.desc ? `<p>${esc(a.desc)}</p>` : ''}${btn || ''}</div>`;
    if (adIsVideo(a)) {
      // not a link and not interactive: the shield sits above the player and swallows every click / tap
      return `<div class="slide slide-video" role="group" aria-label="${label}"><img class="slide-poster" src="${esc(U.youtubeThumb(a.url))}" alt="" decoding="async"><div class="yt-host" aria-hidden="true"></div><div class="shield" aria-hidden="true"></div><span class="slide-spin" aria-hidden="true"></span>${copy('')}</div>`;
    }
    const link = U.safeLink(a.link);
    const inner = `<img src="${esc(U.mediaUrl(a.url))}" alt="${label}" ${x ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async" draggable="false">${copy(link ? `<span class="btn btn-primary btn-sm">Learn more ${icon('arrow')}</span>` : '')}`;
    return link ? `<a class="slide slide-image is-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer" aria-label="${label}" draggable="false">${inner}</a>` : `<div class="slide slide-image" role="group" aria-label="${label}">${inner}</div>`;
  }
  const adChip = (a, x) => `<button class="ad-chip" type="button" data-ad-go="${x}" aria-label="Play advertisement ${x + 1}: ${esc(a.title || 'Untitled')}"><span class="ad-chip-n">${x + 1}</span><span class="ad-chip-thumb">${adIsVideo(a) ? `<img src="${esc(U.youtubeThumb(a.url))}" alt="" loading="lazy"><i class="ad-chip-play">${icon('video')}</i>` : `<img src="${esc(U.mediaUrl(a.url))}" alt="" loading="lazy">`}</span><span class="ad-chip-txt"><b>${esc(a.title || 'Advertisement')}</b><small>${adIsVideo(a) ? 'Video' : 'Image'}</small></span></button>`;

  P.renderAds = function () {
    const host = $('#adsMount'), sec = $('#adsSection');
    if (!host) return;
    const admin = isAdmin();
    const ads = S.state.ads.filter((a) => a.active && adPlayable(a));
    const sig = ads.map((a) => [a.id, a.url, a.mediaType, a.muted, a.captions, a.title, a.desc, a.link, a.duration].join('|')).join('~') + (admin ? '#admin' : '');

    // Admin list (every ad, active or not). Refreshed without restarting the slider.
    const panelHtml = () => (admin && SAN.admin && SAN.admin.adList ? SAN.admin.adList() : '');
    if (car && sig === adSig && host.querySelector('.ad-block')) { const pn = $('#adAdminPanel', host); if (pn) pn.innerHTML = panelHtml(); return; }
    if (car) { car.destroy(); car = null; }
    adSig = sig;

    if (!ads.length) {
      if (admin && S.state.loaded.ads) {
        sec.hidden = false;
        host.innerHTML = `<div class="ad-block"><div class="empty dashed">${icon('megaphone')}<h3>No active advertisements</h3><p>Only you can see this notice. Add an advertisement to show the slider here.</p><button class="btn btn-primary btn-sm" type="button" data-action="add-ad">${icon('plus')} Add advertisement</button></div><div class="ad-admin glass" id="adAdminPanel">${panelHtml()}</div></div>`;
      } else { sec.hidden = true; host.innerHTML = ''; }
      return;
    }
    sec.hidden = false;
    const multi = ads.length > 1;
    host.innerHTML = `<div class="ad-block"><div class="carousel glass" role="region" aria-roledescription="carousel" aria-label="Featured offers" tabindex="0"><div class="slides">${ads.map(adSlide).join('')}</div>${multi ? `<div class="car-progress" aria-hidden="true"><i></i></div><button class="car-btn car-prev" type="button" aria-label="Previous advertisement">${icon('left')}</button><button class="car-btn car-next" type="button" aria-label="Next advertisement">${icon('right')}</button><div class="dots">${ads.map((_, x) => `<button class="dot-btn" type="button" aria-label="Go to advertisement ${x + 1}"></button>`).join('')}</div>` : ''}</div>`
      + (multi ? `<div class="ad-upnext" aria-label="All advertisements"><span class="ad-upnext-label">${icon('megaphone')} ${ads.length} offers</span><div class="ad-strip">${ads.map(adChip).join('')}</div></div>` : '')
      + (admin ? `<div class="ad-admin glass" id="adAdminPanel">${panelHtml()}</div>` : '') + '</div>';
    car = Carousel($('.carousel', host), ads, Math.min(lastIndex, ads.length - 1));
  };

  /* ---------- reviews ---------- */
  const avg = (rs) => (rs.length ? rs.reduce((s, r) => s + r.rating, 0) / rs.length : 0);
  function reviewCard(r) {
    return `<article class="card review-card reveal" data-id="${esc(r.id)}">
      <header><span class="avatar" aria-hidden="true">${esc(r.name.trim().charAt(0).toUpperCase() || '?')}</span>
      <div class="rev-meta"><b>${esc(r.name)}</b>${U.stars(r.rating)}</div><time class="muted">${esc(U.formatDate(r.ts))}</time></header>
      <p>${esc(r.msg)}</p>
      ${r.reply ? `<div class="rev-reply"><b>${icon('reply')} SAN Graphic Store replied</b><p>${esc(r.reply.text)}</p></div>` : ''}
      ${isAdmin() ? `<div class="rev-admin"><button class="btn btn-ghost btn-sm" type="button" data-action="reply-review">${icon('reply')} ${r.reply ? 'Edit reply' : 'Reply'}</button><button class="btn btn-danger btn-sm" type="button" data-action="delete-review">${icon('trash')} Delete</button></div>` : ''}</article>`;
  }
  P.renderReviews = function () {
    const rs = S.state.reviews;
    const home = $('#homeReviews');
    if (home) {
      if (S.state.errors.reviews) home.innerHTML = loadError('reviews');
      else if (!S.state.loaded.reviews) home.innerHTML = skeleton(3);
      else home.innerHTML = rs.length ? rs.slice(0, 3).map(reviewCard).join('') : empty('message', 'No reviews yet', 'Be the first to share your experience.');
      reveal(home);
    }
    const list = $('#reviewList');
    if (list) {
      if (S.state.errors.reviews) list.innerHTML = loadError('reviews');
      else if (!S.state.loaded.reviews) list.innerHTML = skeleton(3);
      else list.innerHTML = rs.length ? rs.map(reviewCard).join('') : empty('message', 'No reviews yet', 'Be the first to share your experience.');
      reveal(list);
    }
    const sum = $('#reviewSummary');
    if (sum) {
      const a = avg(rs);
      sum.innerHTML = rs.length ? `<div class="avg">${a.toFixed(1)}</div><div>${U.stars(Math.round(a))}<p class="muted">${rs.length} review${rs.length === 1 ? '' : 's'}</p></div>` : '<p class="muted">No ratings yet</p>';
    }
  };
  A['delete-review'] = async (el) => {
    if (!isAdmin()) return;
    const id = el.closest('[data-id]').dataset.id;
    if (!(await U.confirm('Delete this review permanently?', { danger: true, okText: 'Delete' }))) return;
    try { await SAN.api.deleteReview(id); U.toast('Review deleted.', 'success'); } catch (e) { U.toast(SAN.api.friendlyError(e), 'error'); }
  };

  // Star picker + form
  let rating = 5;
  function setRating(v) {
    rating = v;
    $$('#starPicker button').forEach((b) => { const on = Number(b.dataset.v) <= v; b.classList.toggle('on', on); b.setAttribute('aria-checked', Number(b.dataset.v) === v ? 'true' : 'false'); });
  }
  function initReviewForm() {
    const form = $('#reviewForm');
    if (!form) return;
    $('#starPicker').innerHTML = [1, 2, 3, 4, 5].map((v) => `<button type="button" role="radio" data-v="${v}" aria-label="${v} star${v > 1 ? 's' : ''}">${icon('star', 'star')}</button>`).join('');
    $('#starPicker').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setRating(Number(b.dataset.v)); });
    setRating(5);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = (t) => { $('#reviewErr').textContent = t || ''; };
      err('');
      if (form.elements.website.value) { form.reset(); return; } // honeypot
      const name = form.elements.name.value.trim(), msg = form.elements.msg.value.trim();
      if (name.length < 2 || name.length > 60) return err('Please enter your name (2-60 characters).');
      if (msg.length < 5 || msg.length > 500) return err('Your review should be 5-500 characters.');
      const last = Number(U.ls.get('san_review_ts') || 0);
      if (Date.now() - last < 60000) return err('Please wait a minute before posting another review.');
      if (!SAN.db) return err('Reviews are unavailable right now.');
      const btn = $('button[type=submit]', form);
      btn.disabled = true; btn.classList.add('loading');
      try {
        await SAN.api.submitReview({ name, msg, rating });
        U.ls.set('san_review_ts', String(Date.now()));
        form.reset(); setRating(5);
        U.toast('Thank you! Your review was posted.', 'success');
      } catch (er) { err(SAN.api.friendlyError(er)); }
      btn.disabled = false; btn.classList.remove('loading');
    });
  }

  /* ---------- services page ---------- */
  function renderChips() {
    const host = $('#svcChips');
    if (!host) return;
    const vis = gigsVisible();
    const chip = (id, label, n) => `<button type="button" class="chip ${view.cat === id ? 'on' : ''}" data-cat="${id}" aria-pressed="${view.cat === id}">${esc(label)} <span class="chip-n">${n}</span></button>`;
    host.innerHTML = chip('all', 'All', vis.length) + C.categories.map((c) => chip(c.id, c.name, vis.filter((g) => g.cat === c.id).length)).join('') + `<a class="chip chip-pkg-red" href="#/packages">${icon('gift')} Packages <small>Special deals</small></a>`;
  }
  P.setCategory = (c) => { view.cat = c === 'all' || C.categories.some((x) => x.id === c) ? c : 'all'; renderChips(); P.renderServices(); };
  P.renderServices = function () {
    const host = $('#svcGrid'), count = $('#svcCount');
    if (!host) return;
    renderChips();
    if (S.state.errors.gigs) { host.innerHTML = loadError('services'); count.textContent = ''; return; }
    if (!S.state.loaded.gigs) { host.innerHTML = skeleton(6); count.textContent = 'Loading services...'; return; }
    const q = view.q.trim().toLowerCase();
    const matchedKeyword = q ? (S.state.searchKeywords || []).find(w => w.label.toLowerCase().includes(q) || q.includes(w.label.toLowerCase())) : null;
    const keywordCat = matchedKeyword && matchedKeyword.cat !== 'all' ? matchedKeyword.cat : null;
    const list = gigsVisible().filter((g) => (view.cat === 'all' || g.cat === view.cat) && (!q || (keywordCat ? g.cat === keywordCat : (g.title + ' ' + g.desc + ' ' + g.price + ' ' + (g.keywords || '') + ' ' + catById(g.cat).name).toLowerCase().includes(q))));
    count.textContent = `${list.length} service${list.length === 1 ? '' : 's'} found`;
    host.innerHTML = list.length ? list.map(card).join('') : empty('search', 'No services found', q ? 'Try a different search term or category.' : 'Nothing here yet.');
    reveal(host);
  };
  function initServicesControls() {
    const input = $('#svcSearch');
    if (!input) return;
    input.setAttribute('list', 'svcSearchSuggestions');
    const dl = document.createElement('datalist'); dl.id = 'svcSearchSuggestions'; input.parentNode.appendChild(dl);
    const refreshSuggestions = () => { const names = [...S.state.gigs.map(g=>g.title), ...(S.state.searchKeywords||[]).map(w=>w.label), ...C.categories.map(c=>c.name)]; dl.innerHTML = [...new Set(names.filter(Boolean))].sort((a,b)=>a.localeCompare(b)).map(v=>`<option value="${esc(v)}"></option>`).join(''); };
    refreshSuggestions(); SAN.bus.on('gigs', refreshSuggestions); SAN.bus.on('searchKeywords', refreshSuggestions);
    input.addEventListener('input', U.debounce(() => { view.q = input.value; P.renderServices(); }, 150));
    $('#svcChips').addEventListener('click', (e) => { const b = e.target.closest('button.chip'); if (b) { P.setCategory(b.dataset.cat); history.replaceState(null, '', b.dataset.cat === 'all' ? '#/services' : '#/services/' + b.dataset.cat); } });
  }

  /* ---------- contact ---------- */
  function socials() {
    const s = S.state.settings;
    const list = [['Facebook', 'facebook', s.fb, 'fb'], ['YouTube', 'youtube', s.yt, 'yt'], ['Telegram', 'telegram', s.tg, 'tg']];
    return list.map((x) => ({ name: x[0], ic: x[1], url: U.safeLink(x[2]), key: x[3] })).filter((x) => x.url);
  }
  P.renderContact = function () {
    const host = $('#contactCards');
    if (!host) return;
    const wa = S.whatsapp();
    const soc = socials();
    host.innerHTML = `<a class="card contact-card reveal" href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer"><span class="ci wa">${icon('whatsapp')}</span><div><h3>WhatsApp</h3><p>${esc(U.phone(wa))}</p></div>${icon('external', 'ext')}</a>`
      + soc.map((x) => `<a class="card contact-card reveal" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer"><span class="ci ${x.key}">${icon(x.ic)}</span><div><h3>${esc(x.name)}</h3><p>Visit our ${esc(x.name)}</p></div>${icon('external', 'ext')}</a>`).join('');
    const bank = String(S.state.settings.bank || '').trim();
    $('#bankDetails').textContent = bank || 'Bank details not set yet.';
    $('#bankCopy').hidden = !bank;
    reveal(host);
  };
  A.copy = async (el) => {
    const t = $(el.dataset.target).textContent;
    U.toast((await U.copy(t)) ? 'Copied to clipboard.' : 'Could not copy automatically.', 'info');
  };

  /* ---------- settings-driven bits (logo, hero text, footer, WhatsApp links) ---------- */
  P.applySettings = function () {
    const s = S.state.settings;
    const logo = U.mediaUrl(S.logo());
    $$('[data-logo]').forEach((im) => { if (im.getAttribute('src') !== logo) im.src = logo; });
    const fav = $('#favicon');
    if (fav && S.state.loaded.settings && s.logo && U.safeUrl(s.logo)) { fav.removeAttribute('type'); fav.href = U.mediaUrl(s.logo); }
    if (s.footerNote) $('#footerNoteText').textContent = s.footerNote;
    $$('[data-wa]').forEach((a) => { a.href = `https://wa.me/${S.whatsapp()}?text=${encodeURIComponent(a.dataset.wa || '')}`; });
    const soc = socials();
    $('#footerSocial').innerHTML = soc.map((x) => `<a class="icon-btn" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(x.name)}">${icon(x.ic)}</a>`).join('')
      + `<a class="icon-btn" href="https://wa.me/${S.whatsapp()}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">${icon('whatsapp')}</a>`;
    P.renderContact();
    if (SAN.home && SAN.home.apply) SAN.home.apply();
    P.renderCategories();
  };

  A.lightbox = (el) => { const im = el.closest('img'); if (im) U.lightbox(im.src, im.alt); };

  P.init = function () {
    initServicesControls();
    initReviewForm();
    $('#year').textContent = new Date().getFullYear();
  };
  P.renderAll = function () { P.renderFeatured(); P.renderCategories(); P.renderAds(); P.renderReviews(); P.renderServices(); P.applySettings(); };
})();
