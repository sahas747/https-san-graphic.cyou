/* SAN GRAPHIC & AI - official service & package list (used by Admin > Services > "Import price list"). */
(function () {
  'use strict';
  const SAN = (window.SAN = window.SAN || {});
  const L = (cat, rows) => rows.map((r) => ({ cat, title: r[0], price: r[1], amount: r[2] }));
  const S = [].concat(
    L('video', [['Basic Video Editing', 'Rs. 1,500+', 1500], ['Professional Video Editing', 'Rs. 3,000+', 3000], ['YouTube Video Editing', 'Rs. 2,500+', 2500], ['Short Video / Reels Editing', 'Rs. 1,000+', 1000], ['TikTok Video Editing', 'Rs. 1,000+', 1000], ['Wedding Highlight Video', 'Rs. 5,000+', 5000], ['Music Video Editing', 'Rs. 4,000+', 4000], ['Cinematic Video Editing', 'Rs. 5,000+', 5000]]),
    L('social', [['Facebook Page Management', 'Rs. 5,000 / Month', 5000], ['Instagram Management', 'Rs. 5,000 / Month', 5000], ['Facebook + Instagram Management', 'Rs. 8,000 / Month', 8000], ['Social Media Content Creation', 'Rs. 5,000+', 5000], ['Complete Social Media Management', 'Rs. 15,000+ / Month', 15000]])
  );
  const P = [
    ['Package 01 – Music Creator', 5000, ['Music Video Editing', 'Professional YouTube Thumbnail']],
    ['Package 02 – YouTube Starter', 4000, ['2 YouTube Video Edits', '2 Professional Thumbnails']],
    ['Package 03 – Social Media Creator', 5000, ['5 Reels / Short Videos', '5 Social Media Designs']],
    ['Package 04 – Business Promotion', 6000, ['Promotional Video', 'Business Poster', 'Social Media Advertisement']],
    ['Package 05 – Professional Artist', 8000, ['Music Video Editing', 'Cinematic Color Grading', '2 Professional Thumbnails', '1 Promotional Poster']],
    ['Package 06 – Complete Brand', 12000, ['Logo Design', '5 Social Media Designs', '2 Promotional Videos', '2 Reels']]
  ].map((p, i) => ({ title: p[0], amount: p[1], price: 'Rs. ' + p[1].toLocaleString('en-US'), includes: p[2].join('\n'), badge: i === 5 ? 'Best value' : i === 4 ? 'Popular' : '', featured: i >= 4, order: i }));
  SAN.catalog = { services: S, packages: P };
})();
