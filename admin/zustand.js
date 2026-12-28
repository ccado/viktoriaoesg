/* Gemeinsame Daten des Admin-Bereichs. Alle anderen Dateien lesen und ändern sie über "app". */
export const S = window.OSG.Store;
export const DB = window.OSGDB;
export const app = {
  inhalte: S.load(),
  anfragen: [],
  view: location.hash.replace('#', '') || 'dashboard',
  abgleichZeit: null,
  profiles: [],
  invites: [],
  requests: [],
  myProfile: null,
  zweiFaktor: { geraete: [], codeFehlt: false },
  internRows: { members: [], internal_docs: [], tasks: [] }
};
