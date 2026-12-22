// Firestore simulado: un documento por usuario en localStorage («__fake_doc» para u-test, «__fake_doc:<uid>» para el resto).
// Con localStorage «__fake_offline» = 1, el servidor no responde (como sin conexión).
export const initializeFirestore = () => ({}), memoryLocalCache = () => ({});
export const doc = (db, col, id) => ({ path: col + '/' + id, key: id === 'u-test' ? '__fake_doc' : '__fake_doc:' + id });
export const serverTimestamp = () => Date.now();
const read = ref => { const s = localStorage.getItem(ref.key); return s ? JSON.parse(s) : null; };
const snap = d => ({ exists: () => !!d, data: () => d });
export async function getDocFromServer(ref) { if (localStorage.getItem('__fake_offline')) throw { code: 'unavailable', message: 'offline' }; return snap(read(ref)); }
export async function runTransaction(db, fn) {
  if (localStorage.getItem('__fake_offline')) throw { code: 'unavailable' };
  let next = null, target = null; await fn({ get: async r => snap(read(r)), set: (r, v) => { target = r; next = v; } });
  if (next) { localStorage.setItem(target.key, JSON.stringify(next)); window.__writes = (window.__writes || 0) + 1; }
}
