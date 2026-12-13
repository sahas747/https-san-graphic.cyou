/* SAN Graphic Store - site configuration.
 * The Firebase config below is the SAME project config used by the original site.
 * (Firebase web API keys are public identifiers; protection comes from Auth + Security Rules.) */
(function () {
  'use strict';
  const SAN = (window.SAN = window.SAN || {});

  SAN.config = {
    firebase: {
      apiKey: 'AIzaSyDtxtI0W6R4eZCdpJrzvEosBEGl8EGC6Oc',
      authDomain: 'san-graphic-store.firebaseapp.com',
      databaseURL: 'https://san-graphic-store-default-rtdb.firebaseio.com',
      projectId: 'san-graphic-store',
      storageBucket: 'san-graphic-store.firebasestorage.app',
      messagingSenderId: '424910899617',
      appId: '1:424910899617:web:00d369f925bb3b906fa3e0'
    },

    // Only this Google account may use admin features (also enforced in the Firebase rules).
    adminEmail: 'slfilepodda1@gmail.com',

    // Free photo hosting for payment slips / images (Cloudinary, unsigned upload). Leave empty to hide the upload buttons.
    // Setup: cloudinary.com (free) > Settings > Upload > Add upload preset > Signing mode: Unsigned > copy the preset name.
    upload: { cloudName: '', uploadPreset: '', folder: 'san-graphic-store', maxMB: 8 },

    // Default WhatsApp number (same as the original MY_NUMBER). Can be overridden in Admin > Website settings.
    whatsapp: '94714980024',

    // Original logo; admin can replace it from the dashboard.
    defaultLogo: 'https://lh3.googleusercontent.com/d/12tUVHak4M3bJmr3BwXRjyC-wo_UymID3',
    fallbackLogo: 'assets/favicon.svg',

    // Category ids MUST stay identical to the existing database nodes: gigs/video, gigs/graphic, gigs/ai, gigs/office
    categories: [
      { id: 'video', name: 'Video Editing', icon: 'video', image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=600', blurb: 'Promos, reels and YouTube edits with a clean, cinematic finish.' },
      { id: 'graphic', name: 'Graphic Designing', icon: 'pen', image: 'https://images.unsplash.com/photo-1626785774573-4b799315345d?w=600', blurb: 'Logos, posters and social media designs that look sharp.' },
      { id: 'social', name: 'Social Media Management', icon: 'users', image: 'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=600', blurb: 'Page management and content creation for Facebook and Instagram.' },
      { id: 'ai', name: 'AI Web Development', icon: 'code', image: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=600', blurb: 'Modern websites and web apps built with AI-assisted workflows.' },
      { id: 'office', name: 'Office Works', icon: 'briefcase', image: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=600', blurb: 'Documents, presentations and spreadsheets done properly.' }
    ]
  };
})();
