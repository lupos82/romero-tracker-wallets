// Firebase Auth simulado para las pruebas automáticas (modo invitado, sin red).
window.__calls = [];
const auth = { currentUser: null, authStateReady: async () => {} };
export const getAuth = () => auth, setPersistence = async () => {}, browserLocalPersistence = {}, onAuthStateChanged = () => {};
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => { window.__calls.push('google'); throw { code: 'auth/popup-closed-by-user' } };
export const createUserWithEmailAndPassword = async (a, m) => { window.__calls.push('create:' + m); throw { code: 'auth/email-already-in-use' } };
export const signInWithEmailAndPassword = async (a, m) => { window.__calls.push('signin:' + m); throw { code: 'auth/invalid-credential' } };
export const sendEmailVerification = async () => {}, sendPasswordResetEmail = async (a, m) => { window.__calls.push('reset:' + m) };
