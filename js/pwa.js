/* Installable web app (PWA): "Download app" bar, offline-friendly service worker, and browser notifications.
 * - The bar hides itself once the app is installed (standalone mode) and comes back if the app is uninstalled,
 *   because the browser fires beforeinstallprompt again on the next visit.
 * - Notifications appear on the phone/PC while the site or installed app is still running in the background.
 *   Notifications for a fully closed app need Firebase Cloud Messaging + a server function (see README). */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, $ = U.$;
  const bar = $('#installBar'), installBtn = $('#installBtn'), closeBtn = $('#installClose'), notifyBtn = $('#notifyBtn');
  if (!bar) return;
  const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  const canNotify = () => 'Notification' in window;
  const notifyPending = () => canNotify() && Notification.permission === 'default' && 'serviceWorker' in navigator;
  let deferred = null, installable = false;

  // Service worker: caches the site shell so the installed app opens quickly, and shows notifications.
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('[sw]', e));
  }

  function paint() {
    if (isStandalone()) { bar.hidden = true; return; }
    const dismissed = (() => { try { return sessionStorage.getItem('san_bar_closed') === '1'; } catch (e) { return false; } })();
    installBtn.hidden = !(installable || isIOS);
    installBtn.textContent = installable ? 'Download app' : 'How to install';
    notifyBtn.hidden = !notifyPending();
    const show = (installable || isIOS || notifyPending()) && !dismissed;
    bar.hidden = !show;
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e; installable = true; paint();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null; installable = false; paint();
    U.toast('App installed. You can open it from your home screen.', 'success');
  });
  installBtn.addEventListener('click', async () => {
    if (deferred) {
      deferred.prompt();
      const choice = await deferred.userChoice.catch(() => null);
      deferred = null; installable = false;
      if (choice && choice.outcome === 'accepted') bar.hidden = true; else paint();
      return;
    }
    U.modal({
      title: 'Install on iPhone / iPad', size: 'sm',
      html: '<ol class="install-steps"><li>Tap the <b>Share</b> button in Safari.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. The app icon appears on your home screen.</li></ol>'
    });
  });
  closeBtn.addEventListener('click', () => { try { sessionStorage.setItem('san_bar_closed', '1'); } catch (e) {} bar.hidden = true; });

  notifyBtn.addEventListener('click', async () => {
    if (!canNotify()) return;
    const p = await Notification.requestPermission();
    paint();
    if (p === 'granted') U.toast('Notifications are on.', 'success');
    else if (p === 'denied') U.toast('Notifications are blocked. You can allow them in the browser site settings.', 'error');
  });

  // Short two-tone chime (Web Audio) so the customer hears a new message while the site is open.
  function chime() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = chime.ctx || (chime.ctx = new Ctx());
      if (ctx.state === 'suspended') ctx.resume();
      [[880, 0], [1320, 0.18]].forEach(([freq, at]) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = freq;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.35);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.4);
      });
    } catch (e) { /* audio blocked until the user taps something: ignore */ }
  }

  // New customer notification or announcement: chime when the site is open, and a phone/PC notification
  // with sound and vibration when the page is in the background or the app is minimised.
  SAN.bus.on('notice', (n) => {
    if (!document.hidden) { chime(); return; }
    if (!canNotify() || Notification.permission !== 'granted') return;
    const title = 'SAN Graphic Store';
    const body = [n.title, n.msg].filter(Boolean).join(' - ').slice(0, 180);
    const opts = {
      body, icon: 'assets/icon-192.png', badge: 'assets/icon-192.png', tag: 'san-' + n.id,
      renotify: true, requireInteraction: true, silent: false, vibrate: [300, 120, 300, 120, 300],
      data: { url: './#/notifications' }
    };
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => { try { new Notification(title, opts); } catch (e) {} });
    } else { try { new Notification(title, opts); } catch (e) {} }
  });

  paint();
  window.matchMedia && matchMedia('(display-mode: standalone)').addEventListener && matchMedia('(display-mode: standalone)').addEventListener('change', paint);
  SAN.pwa = { paint };
})();
