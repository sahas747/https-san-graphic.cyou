/* Firebase initialisation - uses the existing compat SDK (v9.17.1) loaded by index.html.
 * Same project and Realtime Database. Google Auth is enabled; Firebase Storage is intentionally not used. */
(function () {
  'use strict';
  const SAN = (window.SAN = window.SAN || {});

  SAN.fbReady = typeof window.firebase !== 'undefined' && !!window.firebase.initializeApp;
  SAN.db = null;
  SAN.auth = null;
  SAN.storage = null;

  if (!SAN.fbReady) return;

  try {
    if (!firebase.apps.length) firebase.initializeApp(SAN.config.firebase);
    SAN.db = firebase.database();
    SAN.auth = typeof firebase.auth === 'function' ? firebase.auth() : null;
    // Firebase Storage is intentionally not initialized; public media is served via Google Drive share links.
  } catch (e) {
    console.error('Firebase init failed', e);
    SAN.fbReady = false;
  }
})();
