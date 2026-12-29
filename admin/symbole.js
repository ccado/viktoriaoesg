/* Einfache Liniensymbole für Menü und Dashboard, 24er Raster */
const P = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  anfragen: '<path d="M4 5h16v14H4z"/><path d="m4 7 8 6 8-6"/>',
  mitglieder: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.6c2.1.8 3.5 2.7 3.5 5.4"/>',
  aufgaben: '<path d="m3.5 6 1.5 1.5L8 4.5M3.5 13 5 14.5l3-3M3.5 20 5 21.5l3-3"/><path d="M12 6h9M12 13h9M12 20h9"/>',
  kalender: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  intern: '<path d="M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v10H3z"/>',
  news: '<path d="M4 4h13v16H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v9a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h5"/>',
  events: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  teams: '<path d="M8 3 3 6l1.5 5L7 10v11h10V10l2.5 1L21 6l-5-3a4 4 0 0 1-8 0z"/>',
  depts: '<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',
  people: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7"/>',
  docs: '<path d="M6 3h8l5 5v13H6z"/><path d="M14 3v5h5M9 13h7M9 17h7"/>',
  gallery: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m4 18 5.5-5 4 3.5 3-2.5 4 4"/>',
  faq: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.5a2.7 2.7 0 1 1 4 2.4c-.8.5-1.3 1-1.3 2M12 17v.1"/>',
  partners: '<path d="M12 20.5S3.5 15.5 3.5 9.5A4.5 4.5 0 0 1 12 7.4a4.5 4.5 0 0 1 8.5 2.1c0 6-8.5 11-8.5 11z"/>',
  pages: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
  zugaenge: '<circle cx="8" cy="15" r="4.5"/><path d="m11.3 11.7 8.2-8.2M16 7l3 3"/>',
  meinerechte: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.7 7.5 9 4.3-1.3 7.5-4.5 7.5-9V6z"/><path d="m8.8 12 2.2 2.2 4.2-4.4"/>',
  settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>'
};
export const symbol = (name) => (Object.hasOwn(P, name) ? `<svg class="sym" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>` : '');
