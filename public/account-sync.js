/* Romero’s Tracker Wallets: optional Firebase account, no own backend.
 * Account data is held in memory; guest data retains the original localStorage.
 * Only wallet metadata and preferences are synced. No prices, balances or movements.
 */
(() => {
  'use strict';
  const prefix = 'rtw:';
  const mem = new Map();
  const SDK = 'https://www.gstatic.com/firebasejs/13.4.0/';
  const fields = ['wallets', 'settings'];
  let scope = 'boot', auth, authAPI, db, fs, uid = null, email = '', ref;
  let baseline = null, revision = 0, timer, inflight = null, pending = false;
  let conflict = false, locked = false, starting, status = 'boot', error = '', busy = false;
  let bar, label, detail, primary, secondary, retry, switcher, menu;
  let guestEnabled = false;
  const lang = () => document.documentElement.lang === 'en' ? 'en' : 'es';
  const tr = (es, en) => lang() === 'en' ? en : es;
  const readGuest = key => { try { return localStorage.getItem(prefix + key); } catch { return null; } };
  const putGuest = (key, val) => { try { localStorage.setItem(prefix + key, val); } catch {} };
  /* Copia local por cuenta (solo en este dispositivo): saldos y movimientos ya consultados y
   * la última copia de la nube, para poder abrir la app sin conexión. Se borra al cerrar sesión. */
  const userKey = key => prefix + 'u:' + uid + ':' + key;
  const readUser = key => { try { return uid ? localStorage.getItem(userKey(key)) : null; } catch { return null; } };
  const putUser = (key, val) => { try { if (uid) localStorage.setItem(userKey(key), val); } catch {} };
  const dropUser = id => { try { Object.keys(localStorage).filter(k => k.startsWith(prefix + 'u:' + id + ':') || (k.startsWith(prefix + 'lastuid') && localStorage.getItem(k) === id)).forEach(k => localStorage.removeItem(k)); } catch {} };
  const saveCloudCopy = () => { if (!baseline) return; putUser('cloud', JSON.stringify({ ...baseline, revision, email })); try { localStorage.setItem(prefix + 'lastuid:' + slotId, uid); } catch {} };
  /* Varias cuentas en el mismo dispositivo: cada cuenta usa su propia instancia de Firebase
   * (su propia sesión guardada). «rtw:slots» = cuentas abiertas; «rtw:slot» = la que se ve ahora
   * («guest» = modo invitado). Cambiar de cuenta = elegir otra instancia y recargar. */
  const BASE_SLOT = 'romero-tracker-wallets', MAX_SLOTS = 5;
  let slotId = BASE_SLOT, appApi = null; const apps = {};
  const readSlots = () => { try { const v = JSON.parse(localStorage.getItem(prefix + 'slots') || '[]'); return Array.isArray(v) ? v.filter(x => x && typeof x.id === 'string' && x.id.startsWith(BASE_SLOT) && typeof x.uid === 'string') : []; } catch { return []; } };
  const writeSlots = l => { try { localStorage.setItem(prefix + 'slots', JSON.stringify(l.slice(0, MAX_SLOTS))); } catch {} };
  const upsertSlot = (id, u) => { const l = readSlots().filter(x => x.id !== id); l.push({ id, uid: u.uid, email: u.email || '' }); l.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })); writeSlots(l); };
  const removeSlot = id => writeSlots(readSlots().filter(x => x.id !== id));
  const storedSlot = () => { try { return localStorage.getItem(prefix + 'slot') || BASE_SLOT; } catch { return BASE_SLOT; } };
  const setActiveSlot = id => { try { localStorage.setItem(prefix + 'slot', id); } catch {} };
  const freeSlot = () => { const used = new Set(readSlots().map(x => x.id)); for (let i = 1; i <= MAX_SLOTS; i++) { const id = i === 1 ? BASE_SLOT : BASE_SLOT + '-' + i; if (!used.has(id)) return id; } return null; };
  function authFor(id) { if (!apps[id]) { const app = appApi.initializeApp(config, id); apps[id] = { app, auth: authAPI.getAuth(app) }; } return apps[id].auth; }
  /* Sin conexión: se abre la última copia guardada, en modo solo lectura. */
  function openOffline(id) {
    uid = id; let c = null;
    try { c = JSON.parse(readUser('cloud') || 'null'); } catch {}
    if (!c || typeof c.wallets !== 'string' || typeof c.settings !== 'string') return false;
    scope = 'cloud-offline'; email = c.email || ''; mem.clear(); mem.set('wallets', c.wallets); mem.set('settings', c.settings);
    window.addEventListener('online', () => { if (!locked) { rootLock(); location.reload(); } }, { once: true });
    setStatus('ready'); return true;
  }
  const isNetErr = e => navigator.onLine === false || ['unavailable', 'firestore/unavailable', 'auth/network-request-failed'].includes(e?.code) || /network|offline|fetch/i.test(String(e?.message || ''));
  const parse = (s, fallback) => s == null ? fallback : JSON.parse(s);
  const config = window.RTW_FIREBASE_CONFIG || {};
  const configured = ['apiKey','authDomain','projectId','appId'].every(k => typeof config[k] === 'string' && config[k].trim());
  const webOrigin = location.protocol === 'https:' || (location.protocol === 'http:' && ['localhost','127.0.0.1'].includes(location.hostname));
  /* Redes permitidas por familia de dirección (igual que src/lib/chains.ts). */
  const EVM = ['ethereum','polygon','bsc','arbitrum','optimism','base','avalanche','hyperliquid','xdc'];
  const FAMILIES = {
    evm: [EVM, /^0x[0-9a-fA-F]{40}$/],
    btc: [['bitcoin'], /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[0-9a-zA-Z]{11,87})$/],
    tron: [['tron'], /^T[1-9A-HJ-NP-Za-km-z]{33}$/],
    sol: [['solana'], /^[1-9A-HJ-NP-Za-km-z]{32,44}$/],
    xrp: [['xrp'], /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/],
    xlm: [['stellar'], /^G[A-Z2-7]{55}$/],
    icp: [['icp'], /^(?:[0-9a-f]{64}|[a-z2-7]{5}(?:-[a-z2-7]{5}){9}-[a-z2-7]{3})$/],
    xpr: [['xpr'], /^[a-z1-5.]{1,12}$/],
    qubic: [['qubic'], /^[A-Z]{60}$/],
  };
  const TAGS = ['pago','cobro','compra','venta','traspaso','comision','otro','none'];
  const CURRENCIES = ['EUR','USD','GBP','CHF','JPY','CAD','AUD','MXN','BRL','PLN','SEK','NOK','DKK','CZK','CNY'];
  /* Comentarios de movimientos: texto corto por id de movimiento. */
  function notesOf(n) {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return {};
    const o = {}; let c = 0;
    for (const [k, v] of Object.entries(n)) { if (typeof k === 'string' && k.length <= 200 && typeof v === 'string' && v.trim() && v.length <= 200 && ++c <= 2000) o[k] = v; }
    return c ? { notes: o } : {};
  }
  /* Etiquetas de movimientos y grupo de la wallet. */
  function tagsOf(t) {
    if (!t || typeof t !== 'object' || Array.isArray(t)) return {};
    const o = {}; let c = 0;
    for (const [k, v] of Object.entries(t)) { if (typeof k === 'string' && k.length <= 200 && TAGS.includes(v) && ++c <= 3000) o[k] = v; }
    return c ? { tags: o } : {};
  }
  const groupOf = g => (typeof g === 'string' && g.trim() && g.length <= 40 ? { group: g.trim() } : {});
  function canonicalWallets(value) {
    if (!Array.isArray(value) || value.length > 200) throw Error('wallet-limit');
    let addresses = 0; const ids = new Set();
    return value.map(w => {
      if (!w || typeof w.id !== 'string' || !w.id || w.id.length > 100 || ids.has(w.id) || typeof w.name !== 'string' || w.name.length > 100 || !Array.isArray(w.addresses) || !w.addresses.length) throw Error('wallet-invalid');
      ids.add(w.id);
      if (!['ledger','trezor','metamask','trust','phantom','exchange','other'].includes(w.kind)) throw Error('wallet-invalid');
      return {id:w.id,name:w.name,kind:w.kind,addresses:w.addresses.map(a => {
        const fam = a && Object.prototype.hasOwnProperty.call(FAMILIES, a.family) ? FAMILIES[a.family] : null;
        if (++addresses > 500 || !fam || typeof a.address !== 'string' || a.address.length > 100 || !Array.isArray(a.chains) || !a.chains.length || a.chains.length > 20) throw Error('wallet-invalid');
        if (!a.chains.every(c => fam[0].includes(c)) || !fam[1].test(a.address)) throw Error('wallet-invalid');
        return {address:a.address,family:a.family,chains:[...a.chains]};
      }),createdAt:Number.isFinite(w.createdAt)?w.createdAt:0,...groupOf(w.group),...notesOf(w.notes),...tagsOf(w.tags)};
    });
  }
  function canonicalSettings(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return {};
    const o={};
    for (const [k,v] of Object.entries({theme:['light','dark'],currency:CURRENCIES,lang:['es','en'],hideSmall:[true,false],hideSpam:[true,false],notice:[true,false]})) if (v.includes(s[k])) o[k]=s[k];
    return o;
  }
  function payload(wallets,settings) {
    const w=JSON.stringify(canonicalWallets(wallets)), s=JSON.stringify(canonicalSettings(settings));
    if (new TextEncoder().encode(w).length>180000) throw Error('wallet-limit');
    return {wallets:w,settings:s};
  }
  const same = (a,b) => !!a && !!b && a.wallets===b.wallets && a.settings===b.settings;
  const desired = () => payload(parse(mem.get('wallets'),[]), parse(mem.get('settings'),{}));
  function rootLock() { locked=true; const root=document.getElementById('root'); if(root) root.hidden=true; }
  function reloadClean() { rootLock(); pending=false; clearTimeout(timer); mem.clear(); location.reload(); }
  function setStatus(s,e='') { status=s; error=e; paint(); }
  const errorText = e => {
    const c=e?.code || e?.message || '';
    if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request') return tr('Inicio cancelado.','Sign-in cancelled.');
    if(c==='auth/popup-blocked') return tr('Permite ventanas emergentes y vuelve a intentar.','Allow pop-ups and retry.');
    if(c==='auth/unauthorized-domain') return tr('Falta autorizar este dominio en Firebase.','This domain must be authorized in Firebase.');
    if(c==='permission-denied'||c==='firestore/permission-denied') return tr('Acceso denegado. Revisa las reglas de Firestore.','Permission denied. Check Firestore rules.');
    if(c==='wallet-limit') return tr('Límite de 200 wallets o 500 direcciones alcanzado.','Limit of 200 wallets or 500 addresses reached.');
    if(c==='wallet-invalid') return tr('Hay una dirección o wallet no válida. Revisa la copia o la lista.','Invalid wallet or address. Check the list or backup.');
    if(c==='auth/email-already-in-use') return tr('Ya existe una cuenta con ese correo. Pulsa «Entrar».','An account with that email already exists. Use «Sign in».');
    if(c==='auth/invalid-credential'||c==='auth/wrong-password'||c==='auth/user-not-found'||c==='auth/invalid-login-credentials') return tr('Correo o contraseña incorrectos.','Wrong email or password.');
    if(c==='auth/invalid-email') return tr('El correo no es válido.','Invalid email address.');
    if(c==='auth/missing-password') return tr('Escribe la contraseña.','Enter your password.');
    if(c==='auth/weak-password'||c==='auth/password-does-not-meet-requirements'||c==='weak-password') return tr('La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas y números.','Password must be at least 8 characters with uppercase, lowercase and numbers.');
    if(c==='auth/too-many-requests') return tr('Demasiados intentos. Espera unos minutos y vuelve a probar.','Too many attempts. Wait a few minutes and try again.');
    if(c==='auth/operation-not-allowed') return tr('El acceso con correo y contraseña no está activado en Firebase.','Email/password sign-in is not enabled in Firebase.');
    if(c==='auth/network-request-failed') return tr('Sin conexión. Revisa internet y vuelve a probar.','No connection. Check your internet and retry.');
    if(c==='password-mismatch') return tr('Las dos contraseñas no coinciden.','The two passwords do not match.');
    return tr('No se pudo conectar o sincronizar. Reintenta sin borrar tus datos.','Connection or sync failed. Retry without deleting your data.');
  };
  /* Contraseña: mínimo 8 caracteres, con mayúsculas, minúsculas y números. */
  const passRules = p => [
    [p.length>=8, tr('Al menos 8 caracteres','At least 8 characters')],
    [/[A-Z]/.test(p), tr('Una letra mayúscula','An uppercase letter')],
    [/[a-z]/.test(p), tr('Una letra minúscula','A lowercase letter')],
    [/[0-9]/.test(p), tr('Un número','A number')],
  ];
  const passOk = p => passRules(p).every(r => r[0]);
  function paint() {
    if(!bar)return;
    primary.hidden=secondary.hidden=retry.hidden=true;
    const nSlots=readSlots().length;
    switcher.hidden=!(nSlots&&['cloud','cloud-offline','guest'].includes(scope)&&status!=='boot');
    switcher.textContent=tr('Cambiar cuenta','Switch account')+(nSlots>1?' ('+nSlots+')':'');
    switcher.disabled=busy;
    if(status==='boot'){ label.textContent=tr('Comprobando sesión…','Checking session…'); detail.textContent=''; return; }
    if(scope==='cloud-offline'){
      label.textContent=email || tr('Tu cuenta','Your account');
      detail.textContent=tr('Sin conexión · última copia guardada, solo lectura','Offline · last saved copy, read-only');
      retry.hidden=false; retry.textContent=tr('Reintentar','Retry');
      bar.dataset.status='error'; for(const b of [primary,secondary,retry])b.disabled=busy; return;
    }
    if(scope==='cloud'){
      label.textContent=email || tr('Tu cuenta','Your account');
      if(status==='loading'){detail.textContent=tr('Recuperando tus wallets…','Loading your wallets…');}
      else if(status==='load-error'){ detail.textContent=error; retry.hidden=false; retry.textContent=tr('Reintentar','Retry'); }
      else if(conflict){detail.textContent=tr('Cambios en otro dispositivo. Descarga una copia antes de recargar.','Changes on another device. Download a backup before reloading.'); retry.hidden=false; retry.textContent=tr('Recargar desde la nube','Reload from cloud'); }
      else if(pending||inflight){detail.textContent=error||tr('Guardando cambios…','Saving changes…');if(error){retry.hidden=false;retry.textContent=tr('Reintentar','Retry');}}
      else {detail.textContent=error||tr('Wallets sincronizadas en la nube','Wallets synced to cloud');}
      primary.hidden=false; primary.textContent=tr('Cerrar sesión','Sign out');
      if(status!=='load-error'&&status!=='loading'&&!conflict){secondary.hidden=false; secondary.textContent=tr('Sincronizar','Sync');}
    } else if(scope==='guest'){
      label.textContent=tr('Modo invitado','Guest mode');
      detail.textContent=error||tr('Wallets guardadas en este navegador','Wallets saved in this browser');
      if(guestEnabled){ primary.hidden=false; primary.textContent=tr('Acceder o crear cuenta','Sign in or sign up'); }
      else if(configured&&webOrigin){ retry.hidden=false; retry.textContent=tr('Reintentar conexión','Retry connection'); }
      else if(!configured){detail.textContent=tr('Guardado local · Sincronización pendiente de configurar','Local storage · Cloud sync not configured');}
      else {detail.textContent=tr('Abre la web HTTPS para iniciar sesión.','Open the HTTPS website to sign in.');}
    } else {label.textContent=tr('Sesión no disponible','Session unavailable');detail.textContent=error;retry.hidden=false;retry.textContent=tr('Reintentar','Retry');}
    for(const b of [primary,secondary,retry])b.disabled=busy;
    bar.dataset.status=conflict||error?'error':(scope==='cloud'?'cloud':'guest');
  }
  function mountBar(){
    if(bar)return;
    bar=document.createElement('section');bar.id='rtw-account';bar.setAttribute('aria-label','Cuenta / Account');
    const msg=document.createElement('div');msg.className='rtw-account-copy';label=document.createElement('strong');detail=document.createElement('span');detail.setAttribute('role','status');msg.append(label,detail);
    const actions=document.createElement('div');actions.className='rtw-account-actions';
    primary=document.createElement('button');secondary=document.createElement('button');retry=document.createElement('button');switcher=document.createElement('button');
    switcher.className='rtw-account-switch';switcher.setAttribute('aria-haspopup','menu');switcher.hidden=true;
    for(const b of [switcher,primary,secondary,retry]){b.type='button';actions.append(b);}
    menu=document.createElement('div');menu.className='rtw-switch-menu';menu.setAttribute('role','menu');menu.hidden=true;
    switcher.addEventListener('click',e=>{e.stopPropagation();menu.hidden?openSwitch():(menu.hidden=true);});
    document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target))menu.hidden=true;});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true;});
    primary.className='rtw-account-primary';primary.addEventListener('click',()=>scope==='cloud'?logout():login());secondary.addEventListener('click',syncNow);retry.addEventListener('click',()=>{if(scope==='cloud-offline'){location.reload();return;}if(conflict){if(confirm(tr('¿Recargar? Los cambios locales no sincronizados se perderán. Descarga primero una copia en Configuración.','Reload? Unsynced changes will be lost. Download a backup in Settings first.')))reloadClean();}else if(status==='load-error'||scope!=='cloud')location.reload();else flush();});
    bar.append(msg,actions,menu);document.body.prepend(bar);document.body.classList.add('rtw-account-layout');
    new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});paint();
  }
  async function loadCloud(user){
    scope='cloud';uid=user.uid;email=user.email||'';ref=fs.doc(db,'portfolios',uid);setStatus('loading');
    if(navigator.onLine===false&&openOffline(uid))return true;
    try{
      const snap=await fs.getDocFromServer(ref);
      if(locked||auth.currentUser?.uid!==uid)return false;
      const data=snap.exists()?snap.data():{wallets:'[]',settings:'{}',revision:0};
      if(!Number.isInteger(data.revision)||data.revision<0||typeof data.wallets!=='string'||typeof data.settings!=='string')throw Error('wallet-invalid');
      baseline=payload(JSON.parse(data.wallets),JSON.parse(data.settings));revision=data.revision;
      mem.clear();mem.set('wallets',baseline.wallets);mem.set('settings',baseline.settings);
      saveCloudCopy();
      setStatus('ready');return true;
    }catch(e){if(isNetErr(e)&&openOffline(uid))return true;scope='cloud';setStatus('load-error',errorText(e));return false;}
  }
  function schedule(){
    if(locked||scope!=='cloud'||!baseline||conflict)return;
    try{pending=!same(desired(),baseline);}catch(e){pending=true;setStatus('ready',errorText(e));return;}
    if(pending){error='';clearTimeout(timer);timer=setTimeout(()=>{void flush();},350);}
    paint();
  }
  async function flush(){
    clearTimeout(timer);
    if(locked||scope!=='cloud'||!baseline||conflict)return false;
    if(inflight){await inflight;return pending&&!conflict&&!error?flush():!pending;}
    let p;try{p=desired();}catch(e){pending=true;setStatus('ready',errorText(e));return false;}
    if(same(p,baseline)){pending=false;error='';paint();return true;}
    pending=true;error='';const expected=revision, owner=uid, target=ref;
    inflight=(async()=>{
      try{
        await fs.runTransaction(db,async tx=>{
          if(locked||auth.currentUser?.uid!==owner)throw Error('account-changed');
          const s=await tx.get(target);if(locked||auth.currentUser?.uid!==owner)throw Error('account-changed');const r=s.exists()?s.data().revision:0;
          if(r!==expected)throw Error('revision-conflict');
          tx.set(target,{...p,revision:expected+1,updatedAt:fs.serverTimestamp()});
        });
        if(locked)return false;
        baseline=p;revision=expected+1;pending=!same(desired(),baseline);error='';saveCloudCopy();return true;
      }catch(e){pending=true;if(e?.message==='revision-conflict'){conflict=true;error='';}else error=errorText(e);return false;}
    })();paint();const ok=await inflight;inflight=null;paint();if(ok&&pending&&!locked) return flush();return ok;
  }
  function guestOk(){
    if(scope!=='guest')return true;
    let guestCount=0;try{guestCount=parse(readGuest('wallets'),[]).length||0;}catch{}
    return !guestCount||confirm(tr('Las wallets de invitado se mantienen separadas. Para llevarlas a tu cuenta, descarga una copia desde Configuración e impórtala después de iniciar sesión. ¿Continuar?','Guest wallets stay separate. To move them, download a backup in Settings and import it after signing in. Continue?'));
  }
  /* Menú «Cambiar cuenta»: cuentas abiertas en este dispositivo, añadir otra y modo invitado. */
  function openSwitch(){
    const list=readSlots(), current=scope==='guest'?'guest':slotId;
    const item=(text,sub,on,fn,extra='')=>{const b=el('button',{type:'button',role:'menuitem',class:'rtw-switch-item'+extra},[el('span',{class:'rtw-switch-main',text}),...(sub?[el('span',{class:'rtw-switch-sub',text:sub})]:[])]);if(on){b.setAttribute('aria-current','true');b.prepend(el('span',{class:'rtw-switch-check',text:'✓'}));}b.addEventListener('click',e=>{e.stopPropagation();menu.hidden=true;fn();});return b;};
    const kids=[el('div',{class:'rtw-switch-title',text:tr('Cuentas en este dispositivo','Accounts on this device')})];
    for(const x of list)kids.push(item(x.email||tr('Cuenta sin correo','Account without email'),x.id===current?tr('Viendo ahora','Viewing now'):'',x.id===current,()=>{if(x.id!==current)switchTo(x.id);}));
    const free=freeSlot();
    kids.push(item(tr('+ Añadir otra cuenta','+ Add another account'),free?'':tr('Máximo '+MAX_SLOTS+' cuentas','Up to '+MAX_SLOTS+' accounts'),false,()=>{if(free&&auth)openDialog();},free?'':' rtw-switch-off'));
    kids.push(item(tr('Modo invitado (sin cuenta)','Guest mode (no account)'),tr('Wallets guardadas solo en este navegador','Wallets saved only in this browser'),current==='guest',()=>{if(current!=='guest')switchTo('guest');}));
    menu.replaceChildren(...kids);menu.hidden=false;menu.querySelector('[aria-current]')?.focus();
  }
  async function switchTo(id){
    if(busy)return;
    if(scope==='cloud'&&(pending||inflight)){busy=true;paint();const ok=await flush();busy=false;if(!ok&&!confirm(tr('Hay cambios sin guardar en la nube. ¿Cambiar de cuenta de todos modos?','Some changes are not saved to the cloud. Switch account anyway?'))){paint();return;}}
    setActiveSlot(id);if(!locked)reloadClean();
  }
  /* Tras entrar en una instancia nueva: se apunta la cuenta y se pasa a verla. Si ya estaba abierta, se reutiliza. */
  async function finishLogin(target,a){
    const u=a.currentUser;if(!u)return;
    const dup=readSlots().find(x=>x.uid===u.uid&&x.id!==target);
    if(dup){try{await authAPI.signOut(a);}catch{}setActiveSlot(dup.id);}
    else{upsertSlot(target,u);setActiveSlot(target);}
    if(!locked)reloadClean();
  }
  const loginTarget=()=>freeSlot();
  function login(){ if(busy||!guestEnabled||!auth)return; openDialog(); }
  async function loginGoogle(){
    if(busy||!auth)return;
    const target=loginTarget();if(!target)return dlgError(tr('Ya tienes '+MAX_SLOTS+' cuentas abiertas. Cierra sesión en alguna para añadir otra.','You already have '+MAX_SLOTS+' accounts open. Sign out of one to add another.'));
    if(!guestOk())return;
    busy=true;error='';paint();dlgBusy(true);
    try{const a=authFor(target);await authAPI.setPersistence(a,authAPI.browserLocalPersistence);const p=new authAPI.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await authAPI.signInWithPopup(a,p);await finishLogin(target,a);}
    catch(e){busy=false;dlgBusy(false);dlgError(errorText(e));paint();}
  }
  async function loginEmail(mode,mail,pass,pass2){
    if(busy||!auth)return;
    mail=(mail||'').trim();
    const target=loginTarget();if(!target)return dlgError(tr('Ya tienes '+MAX_SLOTS+' cuentas abiertas. Cierra sesión en alguna para añadir otra.','You already have '+MAX_SLOTS+' accounts open. Sign out of one to add another.'));
    if(mode==='signup'){ if(!passOk(pass))return dlgError(errorText({code:'weak-password'})); if(pass!==pass2)return dlgError(errorText({code:'password-mismatch'})); }
    if(!guestOk())return;
    busy=true;error='';paint();dlgBusy(true);
    try{
      const a=authFor(target);await authAPI.setPersistence(a,authAPI.browserLocalPersistence);
      if(mode==='signup'){ const cred=await authAPI.createUserWithEmailAndPassword(a,mail,pass); try{await authAPI.sendEmailVerification(cred.user);}catch{} }
      else await authAPI.signInWithEmailAndPassword(a,mail,pass);
      await finishLogin(target,a);
    }catch(e){busy=false;dlgBusy(false);dlgError(errorText(e));paint();}
  }
  async function resetPassword(mail){
    mail=(mail||'').trim();
    if(!mail)return dlgError(tr('Escribe tu correo y vuelve a pulsar «¿Has olvidado tu contraseña?».','Enter your email and press «Forgot your password?» again.'));
    dlgBusy(true);
    try{await authAPI.sendPasswordResetEmail(auth,mail);dlgInfo(tr('Si existe una cuenta con ese correo, te hemos enviado un enlace para cambiar la contraseña. Revisa también el correo no deseado.','If an account exists for that email, we sent a link to reset the password. Check your spam folder too.'));}
    catch(e){dlgError(errorText(e));}
    dlgBusy(false);
  }
  /* Ventana de acceso: Google o correo + contraseña (entrar / crear cuenta). */
  let dlg, dlgMode='signin', dlgEls={};
  function dlgError(t){ if(!dlg)return; dlgEls.msg.textContent=t||''; dlgEls.msg.dataset.kind='error'; }
  function dlgInfo(t){ if(!dlg)return; dlgEls.msg.textContent=t||''; dlgEls.msg.dataset.kind='info'; }
  function dlgBusy(b){ if(!dlg)return; dlg.querySelectorAll('button,input').forEach(x=>{ if(!x.classList.contains('rtw-dlg-close')) x.disabled=b; }); }
  function el(tag,attrs={},kids=[]){const e=document.createElement(tag);for(const[k,v] of Object.entries(attrs)){if(k==='text')e.textContent=v;else if(k==='class')e.className=v;else e.setAttribute(k,v);}for(const c of kids)e.append(c);return e;}
  function renderRules(){
    const p=dlgEls.pass.value; dlgEls.rules.replaceChildren(...passRules(p).map(([ok,t])=>el('li',{class:ok?'ok':'',text:(ok?'✓ ':'○ ')+t})));
  }
  function setMode(m){
    dlgMode=m; const up=m==='signup';
    dlgEls.tabIn.setAttribute('aria-selected',String(!up)); dlgEls.tabUp.setAttribute('aria-selected',String(up));
    dlgEls.pass2Wrap.hidden=!up; dlgEls.rules.hidden=!up; dlgEls.forgot.hidden=up;
    dlgEls.pass.autocomplete=up?'new-password':'current-password';
    dlgEls.submit.textContent=up?tr('Crear cuenta','Create account'):tr('Entrar','Sign in');
    dlgError(''); renderRules();
  }
  function openDialog(){
    if(!dlg){
      dlg=el('dialog',{id:'rtw-auth','aria-label':tr('Acceder','Sign in')});
      const close=el('button',{type:'button',class:'rtw-dlg-close','aria-label':tr('Cerrar','Close'),text:'×'});close.addEventListener('click',()=>dlg.close());
      const title=el('h2',{class:'rtw-dlg-title',text:tr('Accede a tu cuenta','Access your account')});
      const sub=el('p',{class:'rtw-dlg-sub',text:tr('Tus wallets se sincronizan entre tus dispositivos. Solo guardamos nombres y direcciones públicas, nunca claves.','Your wallets sync across your devices. We only store names and public addresses, never keys.')});
      const g=el('button',{type:'button',class:'rtw-dlg-google',text:tr('Continuar con Google','Continue with Google')});g.addEventListener('click',loginGoogle);
      const sep=el('div',{class:'rtw-dlg-sep',text:tr('o con correo y contraseña','or with email and password')});
      const tabIn=el('button',{type:'button',role:'tab',text:tr('Entrar','Sign in')}), tabUp=el('button',{type:'button',role:'tab',text:tr('Crear cuenta','Create account')});
      tabIn.addEventListener('click',()=>setMode('signin'));tabUp.addEventListener('click',()=>setMode('signup'));
      const tabs=el('div',{class:'rtw-dlg-tabs',role:'tablist'},[tabIn,tabUp]);
      const mail=el('input',{type:'email',required:'',autocomplete:'email',placeholder:tr('tu@correo.com','you@email.com'),maxlength:'254'});
      const pass=el('input',{type:'password',required:'',autocomplete:'current-password',placeholder:tr('Contraseña','Password'),maxlength:'128'});
      const pass2=el('input',{type:'password',autocomplete:'new-password',placeholder:tr('Repite la contraseña','Repeat password'),maxlength:'128'});
      const show=el('label',{class:'rtw-dlg-show'},[el('input',{type:'checkbox'}),document.createTextNode(' '+tr('Mostrar contraseña','Show password'))]);
      show.firstChild.addEventListener('change',e=>{const t=e.target.checked?'text':'password';pass.type=t;pass2.type=t;});
      const pass2Wrap=el('label',{},[el('span',{text:tr('Repite la contraseña','Repeat password')}),pass2]);
      const rules=el('ul',{class:'rtw-dlg-rules'});
      const forgot=el('button',{type:'button',class:'rtw-dlg-link',text:tr('¿Has olvidado tu contraseña?','Forgot your password?')});forgot.addEventListener('click',()=>resetPassword(mail.value));
      const msg=el('p',{class:'rtw-dlg-msg',role:'status'});
      const submit=el('button',{type:'submit',class:'rtw-dlg-submit'});
      const form=el('form',{novalidate:''},[el('label',{},[el('span',{text:tr('Correo electrónico','Email')}),mail]),el('label',{},[el('span',{text:tr('Contraseña','Password')}),pass]),pass2Wrap,rules,show,msg,submit,forgot]);
      form.addEventListener('submit',e=>{e.preventDefault();loginEmail(dlgMode,mail.value,pass.value,pass2.value);});
      pass.addEventListener('input',renderRules);
      dlg.append(close,title,sub,g,sep,tabs,form);
      dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close();});
      document.body.append(dlg);
      dlgEls={tabIn,tabUp,mail,pass,pass2,pass2Wrap,rules,forgot,msg,submit};
    }
    dlg.querySelector('.rtw-dlg-title').textContent=scope==='guest'&&!readSlots().length?tr('Accede a tu cuenta','Access your account'):tr('Añadir otra cuenta','Add another account');
    setMode('signin'); dlgBusy(false); dlg.showModal(); dlgEls.mail.focus();
  }
  async function logout(){
    if(busy||!auth)return;
    busy=true;paint();if(pending||inflight){const ok=await flush();if(!ok&&!confirm(tr('Hay cambios sin guardar en la nube. Cancela y descarga una copia en Configuración si quieres conservarlos. ¿Cerrar sesión de todos modos?','Some changes are not saved to the cloud. Cancel and download a backup in Settings to keep them. Sign out anyway?'))){busy=false;paint();return;}}
    try{const old=uid;await authAPI.signOut(auth);dropUser(old);removeSlot(slotId);const next=readSlots()[0];setActiveSlot(next?next.id:'guest');if(!locked)reloadClean();}catch(e){busy=false;error=errorText(e);paint();}
  }
  async function syncNow(){if(busy||scope!=='cloud')return;busy=true;paint();const ok=await flush();if(ok&&!pending)reloadClean();else{busy=false;paint();}}
  function begin(){
    mountBar();
    if(!configured||!webOrigin){scope='guest';setStatus('ready');return Promise.resolve(true);}
    return (async()=>{
      try{
        const [appMod,a,f]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
        appApi=appMod;authAPI=a;fs=f;
        const wanted=storedSlot(), guestView=wanted==='guest';
        slotId=guestView||!wanted.startsWith(BASE_SLOT)?BASE_SLOT:wanted;
        auth=authFor(slotId);db=f.initializeFirestore(apps[slotId].app,{localCache:f.memoryLocalCache()});
        await a.setPersistence(auth,a.browserLocalPersistence);
        await auth.authStateReady();
        const u=guestView?null:auth.currentUser;uid=u?.uid||null;
        if(!guestView)a.onAuthStateChanged(auth,user=>{if((user?.uid||null)!==uid&&!locked)reloadClean();});
        if(u){upsertSlot(slotId,u);return loadCloud(u);}
        let note='';
        if(!guestView&&readSlots().some(x=>x.id===slotId)){removeSlot(slotId);note=tr('La sesión de esa cuenta había caducado. Vuelve a entrar con ella.','That account’s session had expired. Sign in again.');}
        if(!guestView&&readSlots().length){const next=readSlots()[0];setActiveSlot(next.id);rootLock();location.reload();return false;}
        scope='guest';guestEnabled=true;setStatus('ready',note);return true;
      }catch(e){
        let last=null;const want=storedSlot();try{last=want==='guest'?null:(localStorage.getItem(prefix+'lastuid:'+want)||(want===BASE_SLOT?localStorage.getItem(prefix+'lastuid'):null));}catch{}if(want!=='guest'&&want.startsWith(BASE_SLOT))slotId=want;
        if(isNetErr(e)&&last&&openOffline(last))return true;
        if(isNetErr(e)){scope='guest';setStatus('ready',tr('Sin conexión: no se puede iniciar sesión ahora.','Offline: you cannot sign in right now.'));return true;}
        scope='blocked';setStatus('load-error',errorText(e));return false;
      }
    })();
  }
  window.addEventListener('beforeunload',event=>{if(!locked&&scope==='cloud'&&(pending||inflight)){event.preventDefault();event.returnValue='';}});
  window.RTWAccount={
    start(){return starting ||= begin();},
    get mode(){return scope;},
    get uid(){return scope==='cloud'||scope==='cloud-offline'?uid:null;},
    getItem(key){if(locked||scope==='boot'||scope==='blocked')return null;if(scope==='guest')return readGuest(key);return mem.get(key)??(fields.includes(key)?null:readUser(key));},
    setItem(key,value){if(locked||scope==='boot'||scope==='blocked')return;if(scope==='guest'){putGuest(key,value);return;}if(scope==='cloud-offline'){if(!fields.includes(key))mem.set(key,value);return;}mem.set(key,value);if(fields.includes(key))schedule();else putUser(key,value);},
    clear(){if(locked||scope==='cloud-offline')return;if(scope==='cloud'){const settings=mem.get('settings');mem.clear();dropUser(uid);if(settings!=null)mem.set('settings',settings);mem.set('wallets','[]');schedule();}else if(scope==='guest'){try{Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k));}catch{}}}
  };
})();
