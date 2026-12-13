/* App bootstrap: router, navigation, Glass UI toggle, global event delegation, store wiring. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, S = SAN.store;
  const { $, $$ } = U;
  const A = (SAN.actions = SAN.actions || {});
  const F = (SAN.forms = SAN.forms || {});

  const TITLES = {
    home: 'SAN Graphic Store | Video Editing, Graphic Design & AI Web Development',
    services: 'Services | SAN Graphic Store',
    reviews: 'Customer Reviews | SAN Graphic Store',
    contact: 'Contact & Payment | SAN Graphic Store',
    admin: 'Admin Dashboard | SAN Graphic Store',
    cart: 'Shopping Cart & Checkout | SAN Graphic Store',
    packages: 'Packages | SAN Graphic Store',
    notifications: 'Notifications | SAN Graphic Store'
  };

  /* ---------- Glass UI toggle (preference saved in localStorage) ---------- */
  function setGlass(on, save) {
    document.documentElement.setAttribute('data-glass', on ? 'on' : 'off');
    const b = $('#glassToggle');
    b.setAttribute('aria-checked', String(on));
    $('.gt-state', b).textContent = on ? 'on' : 'off';
    if (save) U.ls.set('san_glass', on ? 'on' : 'off');
  }

  /* ---------- router ---------- */
  let lastPage = null;
  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    let page = TITLES[parts[0]] ? parts[0] : 'home';
    let arg = parts[1];
    if (page === 'admin' && SAN.session.ready && (!SAN.session.isAdmin || SAN.session.previewMode)) { page = 'home'; history.replaceState(null, '', '#/home'); }
    if (SAN.session.ready && SAN.session.isAdmin && !SAN.session.previewMode && page !== 'admin') { page = 'admin'; parts[1] = undefined; history.replaceState(null, '', '#/admin'); }
    SAN.currentPage = page;

    $$('.page').forEach((p) => p.classList.toggle('is-active', p.dataset.page === page));
    $$('[data-nav]').forEach((a) => { const on = a.dataset.nav === page; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = TITLES[page];

    if (page === 'services') SAN.pages.setCategory(arg || 'all');
    if (page === 'cart' && SAN.cart) SAN.cart.render(page !== lastPage);
    if (page === 'admin') { arg = parts[1]; SAN.admin.setSection(arg || 'overview'); }
    if (SAN.x) SAN.x.onRoute(page);
    SAN.admin.renderCenter();

    if (page !== lastPage) {
      window.scrollTo(0, 0);
      const el = $('#page-' + page);
      el.classList.remove('is-active'); void el.offsetWidth; el.classList.add('is-active'); // restart the enter animation
      $('#main').focus({ preventScroll: true });
    }
    lastPage = page;
    closeMenu();
    SAN.reveal(document);
  }

  function closeMenu() {
    $('#navLinks').classList.remove('open');
    const b = $('#navBurger');
    b.setAttribute('aria-expanded', 'false');
    b.setAttribute('aria-label', 'Open menu');
  }

  /* ---------- wiring ---------- */
  function init() {
    // Glass preference
    setGlass(document.documentElement.getAttribute('data-glass') !== 'off', false);
    $('#glassToggle').addEventListener('click', () => setGlass(document.documentElement.getAttribute('data-glass') === 'off', true));
    $('#previewToggle').addEventListener('click', () => { SAN.session.setPreview(!SAN.session.previewMode); location.hash = SAN.session.previewMode ? '#/home' : '#/admin'; });

    // Mobile menu
    $('#navBurger').addEventListener('click', () => {
      const open = $('#navLinks').classList.toggle('open');
      $('#navBurger').setAttribute('aria-expanded', String(open));
      $('#navBurger').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });

    // Header shadow on scroll
    const hdr = $('#siteHeader');
    const onScroll = () => hdr.classList.toggle('scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

    // Global delegated actions + forms
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-action]');
      if (!el) return;
      const fn = A[el.dataset.action];
      if (fn) fn(el, e);
    });
    document.addEventListener('submit', (e) => {
      const f = e.target.closest('form[data-form]');
      if (!f) return;
      e.preventDefault();
      if (F[f.dataset.form]) F[f.dataset.form](f, e);
    });
    // Broken images fall back gracefully (error events do not bubble, so capture)
    document.addEventListener('error', (e) => {
      const t = e.target;
      if (!t || t.tagName !== 'IMG') return;
      if (t.hasAttribute('data-logo') && !t.dataset.failed) { t.dataset.failed = '1'; t.src = SAN.config.fallbackLogo; return; }
      const box = t.closest('.card-media, .detail-media, .row-media, .upload-preview');
      t.remove();
      if (box && !box.querySelector('.media-ph')) box.insertAdjacentHTML('afterbegin', `<div class="media-ph">${U.icon('image')}</div>`);
    }, true);

    SAN.pages.init();
    window.addEventListener('hashchange', route);

    if (!SAN.fbReady || !SAN.db) {
      const b = $('#fbBanner');
      b.hidden = false;
      b.textContent = 'Could not connect to the database. Please check your internet connection and reload the page.';
      S.state.loaded.gigs = S.state.loaded.ads = S.state.loaded.reviews = S.state.loaded.settings = true;
      S.state.errors.gigs = S.state.errors.reviews = new Error('Firebase unavailable');
    }

    // Re-render affected UI when data changes (batched per frame)
    const paint = {
      gigs: U.raf(() => { SAN.pages.renderFeatured(); SAN.pages.renderCategories(); SAN.pages.renderServices(); SAN.admin.refresh('gigs'); }),
      ads: U.raf(() => { SAN.pages.renderAds(); SAN.admin.refresh('ads'); }),
      searchKeywords: U.raf(() => SAN.admin.refresh('searchKeywords')),
      reviews: U.raf(() => { SAN.pages.renderReviews(); SAN.admin.refresh('reviews'); }),
      settings: U.raf(() => { SAN.pages.applySettings(); SAN.admin.refresh('settings'); }),
      online: U.raf(() => SAN.admin.refresh('online')),
      auth: U.raf(() => {
        // admin-only controls on cards appear/disappear
        SAN.pages.renderFeatured(); SAN.pages.renderServices(); SAN.pages.renderReviews(); SAN.pages.renderAds();
        SAN.admin.renderCenter();
        if (SAN.currentPage === 'admin') SAN.admin.renderDash(true);
        const signed = !!SAN.session.user;
        const gate = $('#authGate'); if (gate) gate.hidden = !SAN.session.ready || signed;
        const main = $('#main'); if (main) main.hidden = !SAN.session.ready || !signed;
        const footer = $('.site-footer'); if (footer) footer.hidden = !SAN.session.ready || !signed;
        const login = $('#googleLoginBtn'); if (login) { login.hidden = signed; login.disabled = SAN.session.busy; login.classList.toggle('is-loading', SAN.session.busy); }
        const chip = $('#accountChip'); if (chip) chip.hidden = !signed;
        const email = $('#accountEmail'); if (email) email.textContent = signed ? SAN.session.user.email : '';
        const avatar = $('#accountAvatar'); if (avatar) { const u = SAN.session.user; if (signed && u.photoURL) { avatar.innerHTML = '<img referrerpolicy="no-referrer" alt="" src="' + U.esc(u.photoURL) + '">'; const im = avatar.firstChild; im.onerror = () => { avatar.textContent = (u.displayName || u.email || 'U').charAt(0).toUpperCase(); }; } else avatar.textContent = signed ? (u.displayName || u.email || 'U').charAt(0).toUpperCase() : 'U'; }
        const preview = $('#previewToggle'); if (preview) { preview.hidden = !SAN.session.isAdmin; preview.setAttribute('aria-checked', String(!SAN.session.previewMode)); preview.classList.toggle('active', !SAN.session.previewMode); const previewLabel = preview.querySelector('span:first-child'); if (previewLabel) previewLabel.textContent = 'Admin panel'; }
        const a = $('[data-nav="admin"]'); if (a) a.hidden = !SAN.session.isAdmin || SAN.session.previewMode;
        route();
      })
    };
    Object.keys(paint).forEach((k) => SAN.bus.on(k, paint[k]));


    SAN.pages.renderAll();
    route();
    S.start();
    SAN.session.init();
  }

  init();
})();
