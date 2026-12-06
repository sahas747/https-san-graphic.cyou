/* Google authentication: all Google accounts are customers; one verified account has admin privileges. */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, C = SAN.config;
  const ses = (SAN.session = { user: null, isAdmin: false, previewMode: false, ready: false, busy: false });
  const authorized = (u) => !!u && String(u.email || '').toLowerCase() === C.adminEmail.toLowerCase() && u.emailVerified === true;
  function message(e) {
    switch (e && e.code) {
      case 'auth/unauthorized-domain': return 'This website domain is not authorized in Firebase. Add it under Authentication > Settings > Authorized domains.';
      case 'auth/operation-not-allowed': return 'Google sign-in is not enabled in Firebase Authentication yet.';
      case 'auth/network-request-failed': return 'Network error while signing in. Please try again.';
      default: return (e && e.message) || 'Sign-in failed.';
    }
  }
  ses.init = function () {
    if (!SAN.auth) { ses.ready = true; SAN.bus.emit('auth'); return; }
    SAN.auth.getRedirectResult().catch((e) => U.toast(message(e), 'error'));
    SAN.auth.onAuthStateChanged((user) => {
      ses.user = user || null;
      ses.isAdmin = authorized(user);
      if (!ses.isAdmin) ses.previewMode = false;
      ses.ready = true; ses.busy = false;
      document.body.classList.toggle('is-admin', ses.isAdmin && !ses.previewMode);
      document.body.classList.toggle('is-authenticated', !!user);
      SAN.bus.emit('auth');
    });
  };
  ses.signIn = async function () {
    if (!SAN.auth) { U.toast('Sign-in is unavailable because Firebase could not load.', 'error'); return; }
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    ses.busy = true; SAN.bus.emit('auth');
    try { await SAN.auth.signInWithPopup(provider); }
    catch (e) {
      ses.busy = false; SAN.bus.emit('auth');
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return SAN.auth.signInWithRedirect(provider);
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return;
      U.toast(message(e), 'error');
    }
  };
  ses.setPreview = function (on) {
    if (!ses.isAdmin) return;
    ses.previewMode = !!on;
    document.body.classList.toggle('is-admin', ses.isAdmin && !ses.previewMode);
    SAN.bus.emit('auth');
    U.toast(ses.previewMode ? 'Customer view enabled. Admin permissions remain protected.' : 'Admin view restored.', 'info');
  };
  ses.signOut = async function () {
    if (!SAN.auth) return;
    await SAN.auth.signOut(); ses.previewMode = false;
    U.toast('Signed out.', 'info');
    if (/^#\/admin/.test(location.hash)) location.hash = '#/home';
  };
})();
