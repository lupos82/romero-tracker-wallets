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
  let bar, label, detail, primary, secondary, retry;
  let guestEnabled = false;
  const lang = () => document.documentElement.lang === 'en' ? 'en' : 'es';
  const tr = (es, en) => lang() === 'en' ? en : es;
  const readGuest = key => { try { return localStorage.getItem(prefix + key); } catch { return null; } };
  const putGuest = (key, val) => { try { localStorage.setItem(prefix + key, val); } catch {} };
  const parse = (s, fallback) => s == null ? fallback : JSON.parse(s);
  const config = window.RTW_FIREBASE_CONFIG || {};
  const configured = ['apiKey','authDomain','projectId','appId'].every(k => typeof config[k] === 'string' && config[k].trim());
  const webOrigin = location.protocol === 'https:' || (location.protocol === 'http:' && ['localhost','127.0.0.1'].includes(location.hostname));
  const chains = new Set(['ethereum','polygon','bsc','arbitrum','optimism','base','avalanche','bitcoin','tron','solana']);
  function canonicalWallets(value) {
    if (!Array.isArray(value) || value.length > 200) throw Error('wallet-limit');
    let addresses = 0; const ids = new Set();
    return value.map(w => {
      if (!w || typeof w.id !== 'string' || !w.id || w.id.length > 100 || ids.has(w.id) || typeof w.name !== 'string' || w.name.length > 100 || !Array.isArray(w.addresses) || !w.addresses.length) throw Error('wallet-invalid');
      ids.add(w.id);
      if (!['ledger','trezor','metamask','trust','phantom','exchange','other'].includes(w.kind)) throw Error('wallet-invalid');
      return {id:w.id,name:w.name,kind:w.kind,addresses:w.addresses.map(a => {
        if (++addresses > 500 || !a || typeof a.address !== 'string' || !Array.isArray(a.chains) || !a.chains.length || a.chains.length > 10 || !a.chains.every(c => chains.has(c))) throw Error('wallet-invalid');
        const expected = a.family==='evm' ? ['ethereum','polygon','bsc','arbitrum','optimism','base','avalanche'] : a.family==='btc' ? ['bitcoin'] : a.family==='tron' ? ['tron'] : a.family==='sol' ? ['solana'] : [];
        if (!a.chains.every(c => expected.includes(c))) throw Error('wallet-invalid');
        const valid = a.family === 'evm' ? /^0x[0-9a-fA-F]{40}$/.test(a.address) : a.family === 'tron' ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a.address) : a.family === 'btc' ? /^(?:[13][1-9A-HJ-NP-Za-km-z]{25,34}|bc1[0-9a-zA-Z]{11,87})$/.test(a.address) : a.family === 'sol' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a.address) : false;
        if (!valid) throw Error('wallet-invalid');
        return {address:a.address,family:a.family,chains:[...a.chains]};
      }),createdAt:Number.isFinite(w.createdAt)?w.createdAt:0};
    });
  }
  function canonicalSettings(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return {};
    const o={};
    for (const [k,v] of Object.entries({theme:['light','dark'],currency:['EUR','USD'],lang:['es','en'],hideSmall:[true,false],hideSpam:[true,false],notice:[true,false]})) if (v.includes(s[k])) o[k]=s[k];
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
    return tr('No se pudo conectar o sincronizar. Reintenta sin borrar tus datos.','Connection or sync failed. Retry without deleting your data.');
  };
  function paint() {
    if(!bar)return;
    primary.hidden=secondary.hidden=retry.hidden=true;
    if(status==='boot'){ label.textContent=tr('Comprobando sesión…','Checking session…'); detail.textContent=''; return; }
    if(scope==='cloud'){
      label.textContent=email || tr('Cuenta de Google','Google account');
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
      if(guestEnabled){ primary.hidden=false; primary.textContent=tr('Acceder con Google','Sign in with Google'); }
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
    primary=document.createElement('button');secondary=document.createElement('button');retry=document.createElement('button');
    for(const b of [primary,secondary,retry]){b.type='button';actions.append(b);}
    primary.className='rtw-account-primary';primary.addEventListener('click',()=>scope==='cloud'?logout():login());secondary.addEventListener('click',syncNow);retry.addEventListener('click',()=>{if(conflict){if(confirm(tr('¿Recargar? Los cambios locales no sincronizados se perderán. Descarga primero una copia en Configuración.','Reload? Unsynced changes will be lost. Download a backup in Settings first.')))reloadClean();}else if(status==='load-error'||scope!=='cloud')location.reload();else flush();});
    bar.append(msg,actions);document.body.prepend(bar);document.body.classList.add('rtw-account-layout');
    new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});paint();
  }
  async function loadCloud(user){
    scope='cloud';uid=user.uid;email=user.email||'';ref=fs.doc(db,'portfolios',uid);setStatus('loading');
    try{
      const snap=await fs.getDocFromServer(ref);
      if(locked||auth.currentUser?.uid!==uid)return false;
      const data=snap.exists()?snap.data():{wallets:'[]',settings:'{}',revision:0};
      if(!Number.isInteger(data.revision)||data.revision<0||typeof data.wallets!=='string'||typeof data.settings!=='string')throw Error('wallet-invalid');
      baseline=payload(JSON.parse(data.wallets),JSON.parse(data.settings));revision=data.revision;
      mem.clear();mem.set('wallets',baseline.wallets);mem.set('settings',baseline.settings);
      setStatus('ready');return true;
    }catch(e){setStatus('load-error',errorText(e));return false;}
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
        baseline=p;revision=expected+1;pending=!same(desired(),baseline);error='';return true;
      }catch(e){pending=true;if(e?.message==='revision-conflict'){conflict=true;error='';}else error=errorText(e);return false;}
    })();paint();const ok=await inflight;inflight=null;paint();if(ok&&pending&&!locked) return flush();return ok;
  }
  async function login(){
    if(busy||!guestEnabled||!auth)return;
    let guestCount=0;try{guestCount=parse(readGuest('wallets'),[]).length||0;}catch{}
    if(guestCount&&!confirm(tr('Las wallets de invitado se mantienen separadas. Para llevarlas a tu cuenta, descarga una copia desde Configuración e impórtala después de iniciar sesión. ¿Continuar?','Guest wallets stay separate. To move them, download a backup in Settings and import it after signing in. Continue?')))return;
    busy=true;error='';paint();try{const p=new authAPI.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});await authAPI.signInWithPopup(auth,p);if(!locked)reloadClean();}catch(e){busy=false;setStatus('ready',errorText(e));}
  }
  async function logout(){
    if(busy||!auth)return;
    busy=true;paint();if(pending||inflight){const ok=await flush();if(!ok&&!confirm(tr('Hay cambios sin guardar en la nube. Cancela y descarga una copia en Configuración si quieres conservarlos. ¿Cerrar sesión de todos modos?','Some changes are not saved to the cloud. Cancel and download a backup in Settings to keep them. Sign out anyway?'))){busy=false;paint();return;}}
    try{await authAPI.signOut(auth);if(!locked)reloadClean();}catch(e){busy=false;error=errorText(e);paint();}
  }
  async function syncNow(){if(busy||scope!=='cloud')return;busy=true;paint();const ok=await flush();if(ok&&!pending)reloadClean();else{busy=false;paint();}}
  function begin(){
    mountBar();
    if(!configured||!webOrigin){scope='guest';setStatus('ready');return Promise.resolve(true);}
    return (async()=>{
      try{
        const [appApi,a,f]=await Promise.all([import(SDK+'firebase-app.js'),import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]);
        const app=appApi.initializeApp(config,'romero-tracker-wallets');authAPI=a;fs=f;auth=a.getAuth(app);db=f.initializeFirestore(app,{localCache:f.memoryLocalCache()});
        await a.setPersistence(auth,a.browserLocalPersistence);
        await auth.authStateReady();
        const u=auth.currentUser;uid=u?.uid||null;
        a.onAuthStateChanged(auth,user=>{if((user?.uid||null)!==uid&&!locked)reloadClean();});
        if(u)return loadCloud(u);
        scope='guest';guestEnabled=true;setStatus('ready');return true;
      }catch(e){scope='blocked';setStatus('load-error',errorText(e));return false;}
    })();
  }
  window.addEventListener('beforeunload',event=>{if(!locked&&scope==='cloud'&&(pending||inflight)){event.preventDefault();event.returnValue='';}});
  window.RTWAccount={
    start(){return starting ||= begin();},
    get mode(){return scope;},
    getItem(key){if(locked||scope==='boot'||scope==='blocked')return null;return scope==='cloud'?(mem.get(key)??null):readGuest(key);},
    setItem(key,value){if(locked||scope==='boot'||scope==='blocked')return;if(scope==='guest'){putGuest(key,value);return;}mem.set(key,value);if(fields.includes(key))schedule();},
    clear(){if(locked)return;if(scope==='cloud'){const settings=mem.get('settings');mem.clear();if(settings!=null)mem.set('settings',settings);mem.set('wallets','[]');schedule();}else if(scope==='guest'){try{Object.keys(localStorage).filter(k=>k.startsWith(prefix)).forEach(k=>localStorage.removeItem(k));}catch{}}}
  };
})();
