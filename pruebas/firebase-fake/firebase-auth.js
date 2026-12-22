// Firebase Auth simulado para las pruebas automáticas (sin red).
// Una sesión por instancia (como Firebase): localStorage «__fake_user» (instancia principal)
// o «__fake_user:<instancia>» = correo. Entrar con correo solo funciona con la contraseña «Correcta123».
window.__calls = window.__calls || [];
const BASE = 'romero-tracker-wallets';
const key = n => (n === BASE ? '__fake_user' : '__fake_user:' + n);
export const uidOf = m => (m === 'ana@test.com' ? 'u-test' : 'u-' + m.replace(/\W/g, ''));
const auths = {};
export function getAuth(app) {
  const n = app?.name || BASE;
  if (!auths[n]) { const m = localStorage.getItem(key(n)); auths[n] = { name: n, currentUser: m ? { uid: uidOf(m), email: m } : null, authStateReady: async () => {} }; }
  return auths[n];
}
export const signOut = async a => { localStorage.removeItem(key(a.name)); a.currentUser = null; };
export const setPersistence = async () => {}, browserLocalPersistence = {}, onAuthStateChanged = () => {};
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => { window.__calls.push('google'); throw { code: 'auth/popup-closed-by-user' } };
export const createUserWithEmailAndPassword = async (a, m) => { window.__calls.push('create:' + m); throw { code: 'auth/email-already-in-use' } };
export const signInWithEmailAndPassword = async (a, m, p) => {
  window.__calls.push('signin:' + m);
  if (p !== 'Correcta123') throw { code: 'auth/invalid-credential' };
  localStorage.setItem(key(a.name), m); a.currentUser = { uid: uidOf(m), email: m };
};
export const sendEmailVerification = async () => {}, sendPasswordResetEmail = async (a, m) => { window.__calls.push('reset:' + m) };
