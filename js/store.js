/* Data layer: ONE listener per database node, cached state, and all write helpers.
 * Database paths are unchanged from the original site:
 *   gigs/{video|graphic|ai|office}/{id} -> { url, title, price, desc }   (+ optional visible, featured, order, createdAt)
 *   reviews/{id}                        -> { name, stars, msg }          (+ optional rating, ts)
 *   siteSettings                        -> { fb, yt, tg, bank }          (+ optional logo, whatsapp, heroTitle, heroSubtitle, footerNote)
 *   ads/{id}  (new)                     -> { title, desc, url, link, active, order, createdAt }
 */
(function () {
  'use strict';
  const SAN = window.SAN, U = SAN.utils, C = SAN.config;
  C.baseCategories = C.baseCategories || C.categories.slice();
  const CATS = { indexOf: (id) => C.categories.findIndex((c) => c.id === id) };

  const S = (SAN.store = {
    state: { tabs: [], gigs: [], ads: [], reviews: [], searchKeywords: [], settings: {}, loaded: {}, errors: {}, online: null },
    started: false
  });
  const emit = (k) => SAN.bus.emit(k);
  const fail = (key) => (e) => {
    console.error('[' + key + ']', e);
    S.state.errors[key] = e;
    S.state.loaded[key] = true;
    emit(key);
  };
  const num = (v) => (v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v));

  S.whatsapp = () => String(S.state.settings.whatsapp || '').replace(/\D/g, '') || C.whatsapp;
  S.logo = () => U.mediaUrl(S.state.settings.logo) || U.mediaUrl(C.defaultLogo) || C.defaultLogo;
  // Homepage content (texts, links, centre photo, category overrides) is stored as one JSON string in siteSettings/home.
  S.home = () => { try { const h = JSON.parse(S.state.settings.home || '{}'); return h && typeof h === 'object' ? h : {}; } catch (e) { return {}; } };
  // Rebuild the category list: base categories (with admin overrides) followed by admin-created categories (tabs/{id}).
  S.rebuildCats = () => {
    const ov = (S.home().catOv) || {};
    C.categories.length = 0;
    C.baseCategories.forEach((c) => {
      const o = ov[c.id] || {};
      C.categories.push(Object.assign({}, c, o.name ? { name: String(o.name).slice(0, 40) } : {}, o.blurb ? { blurb: String(o.blurb).slice(0, 200) } : {}, o.image ? { image: String(o.image).slice(0, 2000) } : {}));
    });
    (S.state.tabs || []).forEach((t) => C.categories.push({ id: t.id, name: t.name, icon: t.icon || 'tag', image: t.image || '', blurb: t.blurb || 'Special services and offers.', custom: true }));
  };

  S.start = function () {
    if (S.started || !SAN.db) return;
    S.started = true;
    const db = SAN.db;

    const parseGigs = (snap) => {
      const out = [];
      snap.forEach((catSnap) => {
        const cat = catSnap.key;
        if (CATS.indexOf(cat) < 0) return;
        catSnap.forEach((ch) => {
          const d = ch.val() || {};
          out.push({
            id: ch.key, cat,
            title: String(d.title || ''), price: String(d.price || ''), desc: String(d.desc || ''), url: String(d.url || ''), keywords: String(d.keywords || ''),
            amount: num(d.amount), visible: d.visible !== false, featured: d.featured === true,
            order: num(d.order), ts: num(d.createdAt) || U.pushIdTime(ch.key)
          });
        });
      });
      out.sort((a, b) => (a.order === null ? 1e15 : a.order) - (b.order === null ? 1e15 : b.order) || a.ts - b.ts);
      S.state.gigs = out; S.state.loaded.gigs = true; delete S.state.errors.gigs;
      emit('gigs');
    };
    db.ref('gigs').on('value', (snap) => { S._gigSnap = snap; parseGigs(snap); }, fail('gigs'));

    // admin-created Services tabs: tabs/{id} -> { name, order }
    db.ref('tabs').on('value', (snap) => {
      const tabs = [];
      snap.forEach((ch) => { const d = ch.val() || {}; if (d.name) tabs.push({ id: ch.key, name: String(d.name).slice(0, 40), order: Number(d.order) || 0, image: String(d.image || ''), blurb: String(d.blurb || ''), icon: String(d.icon || 'tag') }); });
      tabs.sort((a, b) => a.order - b.order);
      S.state.tabs = tabs;
      S.rebuildCats();
      S.state.loaded.tabs = true;
      if (S._gigSnap) parseGigs(S._gigSnap);
      emit('gigs'); emit('tabs');
    }, (e) => { console.error('[tabs]', e); });

    db.ref('ads').on('value', (snap) => {
      const out = [];
      snap.forEach((ch) => {
        const d = ch.val() || {};
        out.push({
          id: ch.key, title: String(d.title || ''), desc: String(d.desc || ''), url: String(d.url || ''), link: String(d.link || ''), mediaType: String(d.mediaType || (U.youtubeId(d.url) ? 'youtube' : 'image')), muted: d.muted !== false, captions: d.captions === true,
          active: d.active !== false, duration: num(d.duration), order: num(d.order), ts: num(d.createdAt) || U.pushIdTime(ch.key)
        });
      });
      out.sort((a, b) => (a.order === null ? 1e15 : a.order) - (b.order === null ? 1e15 : b.order) || a.ts - b.ts);
      S.state.ads = out; S.state.loaded.ads = true; delete S.state.errors.ads;
      emit('ads');
    }, fail('ads'));

    db.ref('reviews').limitToLast(200).on('value', (snap) => {
      const out = [];
      snap.forEach((ch) => {
        const d = ch.val() || {};
        const fromStars = (String(d.stars || '').match(/⭐/g) || []).length;
        const rating = Math.min(5, Math.max(1, Number(d.rating) || fromStars || 5));
        out.push({ id: ch.key, name: String(d.name || 'Anonymous'), msg: String(d.msg || ''), rating, ts: num(d.ts) || U.pushIdTime(ch.key), reply: d.reply && d.reply.text ? { text: String(d.reply.text), ts: num(d.reply.ts) } : null });
      });
      out.sort((a, b) => b.ts - a.ts);
      S.state.reviews = out; S.state.loaded.reviews = true; delete S.state.errors.reviews;
      emit('reviews');
    }, fail('reviews'));

    db.ref('siteSettings').on('value', (snap) => {
      S.state.settings = snap.val() || {};
      S.state.loaded.settings = true; delete S.state.errors.settings;
      S.rebuildCats();
      emit('settings');
    }, fail('settings'));

    db.ref('searchKeywords').on('value', (snap) => {
      const out = []; snap.forEach((ch) => { const d = ch.val() || {}; if (d.label) out.push({ id: ch.key, label: String(d.label), cat: String(d.cat || 'all') }); });
      out.sort((a,b) => a.label.localeCompare(b.label)); S.state.searchKeywords = out; S.state.loaded.searchKeywords = true; emit('searchKeywords');
    }, fail('searchKeywords'));

    db.ref('.info/connected').on('value', (s) => { S.state.online = s.val() === true; emit('online'); });
  };

  /* ---------- writes ---------- */
  const api = (SAN.api = {});
  const TS = () => firebase.database.ServerValue.TIMESTAMP;

  api.friendlyError = (e) => {
    const m = String((e && (e.code || e.message)) || e || '');
    if (/permission[_ -]denied|unauthorized/i.test(m)) return 'Permission denied by Firebase rules. Sign in with the admin Google account and make sure the updated rules are published.';
    if (/network|offline/i.test(m)) return 'Network problem. Please check your connection and try again.';
    if (/storage\/(retry-limit|canceled)/i.test(m)) return 'Upload was interrupted. Please try again.';
    return (e && e.message) || 'Something went wrong. Please try again.';
  };

  api.saveGig = async function (p) {
    const db = SAN.db;
    const clean = { amount: p.data.amount == null ? null : p.data.amount, title: p.data.title, price: p.data.price, desc: p.data.desc, url: p.data.url, keywords: p.data.keywords || '', visible: !!p.data.visible, featured: !!p.data.featured };
    const order = p.data.order == null ? null : Number(p.data.order);
    if (!p.id) {
      const rec = Object.assign({}, clean, { createdAt: TS() });
      if (order !== null) rec.order = order;
      return db.ref('gigs/' + p.cat).push().set(rec);
    }
    if (p.prevCat && p.prevCat !== p.cat) {
      const raw = (await db.ref(`gigs/${p.prevCat}/${p.id}`).once('value')).val() || {};
      const rec = Object.assign({}, raw, clean);
      if (order === null) delete rec.order; else rec.order = order;
      return db.ref().update({ [`gigs/${p.prevCat}/${p.id}`]: null, [`gigs/${p.cat}/${p.id}`]: rec });
    }
    const upd = {};
    Object.keys(clean).forEach((k) => { upd[`gigs/${p.cat}/${p.id}/${k}`] = clean[k]; });
    upd[`gigs/${p.cat}/${p.id}/order`] = order;
    return db.ref().update(upd);
  };
  api.patchGig = (cat, id, patch) => SAN.db.ref(`gigs/${cat}/${id}`).update(patch);
  api.deleteGig = (cat, id) => SAN.db.ref(`gigs/${cat}/${id}`).remove();

  api.saveAd = async function (p) {
    const d = { title: p.data.title, desc: p.data.desc, url: p.data.url, link: p.data.link, mediaType: p.data.mediaType || 'image', muted: p.data.muted !== false, captions: p.data.captions === true, active: !!p.data.active, duration: p.data.duration > 0 ? Number(p.data.duration) : null };
    if (!p.id) {
      const max = S.state.ads.reduce((m, a) => Math.max(m, a.order === null ? -1 : a.order), -1);
      return SAN.db.ref('ads').push().set(Object.assign({}, d, { order: max + 1, createdAt: TS() }));
    }
    return SAN.db.ref('ads/' + p.id).update(d);
  };
  api.addSearchKeyword = (label, cat) => SAN.db.ref('searchKeywords').push({ label: String(label).trim(), cat: cat || 'all', createdAt: TS() });
  api.deleteSearchKeyword = (id) => SAN.db.ref('searchKeywords/' + id).remove();
  api.patchAd = (id, patch) => SAN.db.ref('ads/' + id).update(patch);
  api.deleteAd = (id) => SAN.db.ref('ads/' + id).remove();
  api.reorderAds = (ids) => {
    const upd = {};
    ids.forEach((id, i) => { upd[`ads/${id}/order`] = i; });
    return SAN.db.ref().update(upd);
  };

  // Uses update() (never set()) so unrelated settings are not wiped. Empty strings remove the key.
  api.updateSettings = (obj) => {
    const upd = {};
    Object.keys(obj).forEach((k) => { upd[k] = obj[k] === '' || obj[k] === undefined ? null : obj[k]; });
    return SAN.db.ref('siteSettings').update(upd);
  };

  api.submitReview = (r) => SAN.db.ref('reviews').push({
    name: r.name, stars: '⭐'.repeat(r.rating), msg: r.msg, rating: r.rating, ts: TS()
  });
  api.deleteReview = (id) => SAN.db.ref('reviews/' + id).remove();

  // Firebase Storage uploads are intentionally disabled: this project uses public Google Drive share links instead.
  api.uploadImage = async function () { throw new Error('Firebase Storage upload is disabled. Upload to Google Drive, set access to Anyone with the link, then paste the share URL.'); };
})();
