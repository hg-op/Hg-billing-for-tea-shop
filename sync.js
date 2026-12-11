import{initializeApp,getApps}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,getDoc,setDoc,updateDoc,deleteDoc,collection,onSnapshot,query,orderBy,limit,where,addDoc,writeBatch,runTransaction,getDocs,getDocFromServer,getDocsFromServer}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import{cfg}from'./firebase-config.js';
// Speed test switches (open the app once with ?dbg=1 and/or ?lp=1 ; turn off with ?dbg=0 / ?lp=0). Saved on this phone.
try{const qp=new URLSearchParams(location.search);['dbg','lp'].forEach(k=>{if(qp.has(k))localStorage.setItem('hg_'+k,qp.get(k))})}catch(x){}
const flag=k=>{try{return localStorage.getItem('hg_'+k)=='1'}catch(x){return false}},DBG=flag('dbg');let T0=0,TB=0;
const app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{ignoreUndefinedProperties:true,...(flag('lp')?{experimentalForceLongPolling:true}:{experimentalAutoDetectLongPolling:true}),localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const em=u=>u+'@hgbilling.app',ss=o=>JSON.stringify(o,(k,v)=>v&&typeof v=='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);
const COLS={ps:'products',bw:'borrowers',sl:'sales',lg:'ledger',vd:'voided',us:'staff'},DEFPS=S.ps.slice(),TPL=S.tpl,UN=/^[a-z0-9._]{3,}$/;
let CUT=0,OLD0=Infinity,OLDBUSY=0,SH,READY,FRESH,REGING,LSUB,unsubs=[],prev={},prevCfg='',STRAY=[],HAVE=new Set();
const blank=()=>({b:null,us:[],cats:[],ps:[],sl:[],bw:[],lg:[],vd:[],ac:[],tpl:TPL});
const fail=x=>toast('Not saved: '+(x.code||x.message));
const ren=()=>{clearTimeout(ren.t);ren.t=setTimeout(()=>{if(U&&!M&&!document.activeElement?.matches('input,textarea,select'))render()},150)};
const cmp=k=>(a,b)=>k=='ps'?(a.o||0)-(b.o||0)||a.id-b.id:k=='us'?(a.role=='owner'?-1:1):a.id-b.id;
const stop=()=>{if(window.FB)FB.err=0;CUT=0;OLD0=Infinity;OLDBUSY=0;BN=0;STRAY=[];HAVE=new Set();try{S.old=[]}catch(x){}unsubs.forEach(f=>f());unsubs=[];prev={};prevCfg='';SH=null;READY=0;LSUB=0};
function doPush(){if(!SH||!READY)return;const t0=Date.now();const c=ss({b:S.b,cats:S.cats,tpl:S.tpl});
if(c!==prevCfg){prevCfg=c;updateDoc(doc(db,'shops',SH),{b:S.b,cats:S.cats,tpl:S.tpl}).catch(fail)}
const ed=!!U&&can('edit');
for(const k in COLS){const cur=S[k]||[],pm=prev[k]||(prev[k]=new Map),ids=new Set(),fast=k=='sl';
const put=(id,x)=>setDoc(doc(db,'shops',SH,COLS[k],id),x).then(()=>{if(DBG&&k=='sl')toast('Bill reached server in '+(Date.now()-t0)+' ms')}).catch(fail);
cur.forEach((x,i)=>{if(k=='ps'&&ed)x.o=i;const id=String(x.id);ids.add(id);
if(fast){if(!pm.has(id)){pm.set(id,1);put(id,x)}return}   // a sale never changes after it is saved: a quick "known?" check instead of re-reading every sale
const t=ss(x);if(pm.get(id)!==t){pm.set(id,t);put(id,x)}});
[...pm.keys()].forEach(id=>{if(!ids.has(id)){pm.delete(id);deleteDoc(doc(db,'shops',SH,COLS[k],id)).catch(fail)}})}}
function push(){clearTimeout(push.t);push.t=setTimeout(doPush,40)}
push.flush=()=>{clearTimeout(push.t);doPush()};
addEventListener('pagehide',()=>push.flush());document.addEventListener('visibilitychange',()=>{if(document.visibilityState=='hidden')push.flush()});
const slog=x=>{if(SH)addDoc(collection(db,'shops',SH,'logs'),x).catch(()=>{})};
const last=()=>S.sl.concat(S.vd||[]).reduce((m,x)=>{const g=/^(?:HG|VY)\d{6}-(\d+)$/.exec(String(x.bill));return g&&+g[1]>m?+g[1]:m},0); // only plain numbers count (offline numbers like HG241209-K7Q2-0003 must not push the counter up)
let BN=0,OFFN=0;
// Bill numbers: the NEXT number is worked out on the phone at once (shared counter kept live by a listener + the newest bill we know),
// so billing never waits for the internet. The shared counter is moved forward in the background. If the phone is really offline,
// a device code + own counter (e.g. HG241209-K7Q2-0003) is used, which cannot clash with the other phone.
const DEV=(()=>{try{let d=localStorage.getItem('hg_dev');if(!d){d=[...crypto.getRandomValues(new Uint8Array(4))].map(b=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%32]).join('');localStorage.setItem('hg_dev',d)}return d}catch(x){return'D'+Math.random().toString(36).slice(2,5).toUpperCase()}})();
let CB=0;const bump=()=>{if(CB||!SH)return;CB=1;const n=BN;runTransaction(db,async t=>{const r=doc(db,'shops',SH,'meta','counter'),c=await t.get(r);t.set(r,{bn:Math.max(c.exists()?(c.data().bn||0):0,n)})}).catch(()=>{}).finally(()=>{CB=0;if(BN>n)bump()})};
window.nextBill=()=>{if(SH&&navigator.onLine&&!window.NETDOWN){const n=Math.max(S.bnc||0,last(),BN)+1;BN=n;bump();return n}
try{OFFN=+localStorage.getItem('hg_offn')||0}catch(z){}OFFN++;try{localStorage.setItem('hg_offn',String(OFFN))}catch(z){}return DEV+'-'+String(OFFN).padStart(4,'0')};
// Older sales (before the 60-day window) are loaded only when a History/Reports range needs them (max 400 days back).
async function need(from){if(!SH||!READY||!CUT||from>=CUT||OLDBUSY||FB.err)return;from=Math.max(from,Date.now()-400*864e5);if(from>=OLD0)return;
const sh=SH;OLDBUSY=1;FB.loading=1;
try{const s=await getDocsFromServer(query(collection(db,'shops',SH,'sales'),where('d','>=',from),where('d','<',OLD0<Infinity?OLD0:CUT))),have=new Set((S.old||[]).map(x=>String(x.id)));if(sh!==SH)return;S.old=(S.old||[]).concat(s.docs.map(d=>d.data()).filter(x=>!have.has(String(x.id))));OLD0=from}catch(x){FB.err=1}
OLDBUSY=0;FB.loading=0;ren()}
window.FB={ready:f=>!CUT||f>=CUT||Math.max(f,Date.now()-400*864e5)>=OLD0,push,log:slog,flush:push.flush,need,loading:0,delSale:id=>deleteDoc(doc(db,'shops',SH,'sales',String(id))).catch(fail)};
function activate(){const sid=Math.random().toString(36).slice(2);try{localStorage.setItem('hg_sid',sid)}catch(x){}if(U.role!='owner')return;const f=S.b.act?{sess:sid}:{'b.act':Date.now(),sess:sid};if(!S.b.act)S.b.act=f['b.act'];updateDoc(doc(db,'shops',SH),f).catch(fail)}
function fixProducts(){if(!SH||!U||U.role!='owner'||!STRAY.length)return;const w=writeBatch(db),moved=new Set();STRAY.forEach(z=>{const nid_=z.x.id==null?'':String(z.x.id);if(nid_&&!HAVE.has(nid_)&&!moved.has(nid_)){w.set(doc(db,'shops',SH,'products',nid_),z.x);moved.add(nid_)}w.delete(doc(db,'shops',SH,'products',z.doc))});STRAY=[];w.commit().catch(()=>{})}
async function boot(u){TB=Date.now();stop();let mp=null;try{mp=JSON.parse(localStorage.getItem('hg_map_'+u.uid))}catch(x){}
if(!mp){const[ad,um]=await Promise.all([getDoc(doc(db,'admins',u.uid)).catch(()=>null),getDoc(doc(db,'users',u.uid)).catch(()=>null)]);mp=ad&&ad.exists()?{a:1}:um&&um.exists()?{s:um.data().shop}:null;if(mp)try{localStorage.setItem('hg_map_'+u.uid,JSON.stringify(mp))}catch(x){}}
if(!mp){toast('Account not found – call '+PH);return signOut(auth)}
if(mp.a){S=blank();S.al=[];S.as=[];unsubs.push(onSnapshot(collection(db,'licences'),s=>{S.al=s.docs.map(d=>d.data());ren()}),onSnapshot(collection(db,'shops'),s=>{S.as=s.docs.map(d=>d.data());ren()}));U={role:'admin',id:u.uid,n:'Admin',pm:[]};M=0;return render()}
SH=mp.s;S=blank();let got=0,go;const all=new Promise(r=>go=r),seen={};
const sub=(key,ref,fn)=>unsubs.push(onSnapshot(ref,s=>{fn(s);if((key=='shop'||key=='us')&&!seen[key]){seen[key]=1;if(++got==2)go()}if(READY)ren()},err=>{if(err&&err.code=='permission-denied'){try{localStorage.removeItem('hg_map_'+u.uid)}catch(x){}toast('Access denied – call '+PH);signOut(auth)}}));
sub('shop',doc(db,'shops',SH),s=>{if(!s.exists())return;const d=s.data();S.b=d.b;if(d.b&&d.b.lic&&!LSUB){LSUB=1;unsubs.push(onSnapshot(doc(db,'licences',d.b.lic),x=>{S.L=x.exists()?x.data():null;if(READY)ren()},()=>{}))}S.cats=d.cats||[];S.tpl=d.tpl||TPL;prevCfg=ss({b:S.b,cats:S.cats,tpl:S.tpl});
if(U&&U.role=='owner'&&d.sess&&localStorage.getItem('hg_sid')!=d.sess){toast('Logged out – admin signed in on another device');signOut(auth)}});
unsubs.push(onSnapshot(doc(db,'shops',SH,'meta','counter'),s=>{S.bnc=s.exists()?s.data().bn:0},()=>{}));
CUT=Date.now()-7*864e5;   // only the last 7 days load at login; older sales load on demand (History / Reports / Cancel) via need()
for(const k in COLS)sub(k,k=='sl'?query(collection(db,'shops',SH,'sales'),where('d','>=',CUT)):collection(db,'shops',SH,COLS[k]),s=>{S[k]=s.docs.map(d=>d.data()).sort(cmp(k));prev[k]=new Map(S[k].map(x=>[String(x.id),k=='sl'?1:ss(x)]));
if(k=='ps'){HAVE=new Set(s.docs.map(d=>d.id));STRAY=s.docs.filter(d=>String(d.data().id)!==d.id).map(d=>({doc:d.id,x:d.data()}))}
if(k=='us'&&U){const n=S.us.find(x=>x.id==U.id);if(!n||!n.on){signOut(auth);return}U=n}});
sub('ac',query(collection(db,'shops',SH,'logs'),orderBy('d','desc'),limit(30)),s=>{S.ac=s.docs.map(d=>d.data())});
await all;U=S.us.find(x=>x.id==u.uid);if(!U||!U.on){toast('Account disabled – call '+PH);return signOut(auth)}
if(U.role=='owner'&&!S.b.act){const t0=Date.now();S.b.act=t0;updateDoc(doc(db,'shops',SH),{'b.act':t0}).catch(x=>alert('Could not save the licence start date: '+(x.code||x.message)+'\nCheck that firestore.rules is published in Firebase.'))}
if(FRESH){FRESH=0;activate()}V=can('bill')?'pos':'set';READY=1;fixProducts();render();if(DBG)toast('Login '+(Date.now()-(T0||TB))+' ms (data load '+(Date.now()-TB)+' ms)'+(flag('lp')?' · long-polling':''))}
onAuthStateChanged(auth,u=>{if(REGING)return;if(!u){window.BOOT=0;PWM='';RCK='';stop();U=null;S=blank();M=0;cart={};dsc=0;render();return}boot(u)});
/* ================= Usernames, recovery key, passwords ================= */
// Each person has ONE Firebase login. Password-reset-by-key works like this (no server needed):
//   unames/{username}  (public "get") = {uid, s:shop, e:login-email, wr: AES(password, recoveryKey)}
//   users/{uid}.rce (owner only, private) = AES(recoveryKey, password)
// Knowing the recovery key lets you open "wr", log in once, set a new password and re-wrap it.
const TE=new TextEncoder(),TD=new TextDecoder(),b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))),ub=t=>Uint8Array.from(atob(t),c=>c.charCodeAt(0));
const aesKey=async(secret,salt)=>crypto.subtle.deriveKey({name:'PBKDF2',salt:TE.encode('hg1:'+salt),iterations:150000,hash:'SHA-256'},await crypto.subtle.importKey('raw',TE.encode(secret),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
const seal=async(t,secret,salt)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+'.'+b64(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesKey(secret,salt),TE.encode(t)))};
const unseal=async(blob,secret,salt)=>{const[i,c]=String(blob).split('.');return TD.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:ub(i)},await aesKey(secret,salt),ub(c)))};
const RCA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>RCA[b%32]).join('');
const newRC=()=>rnd(20).match(/.{5}/g).join('-'),nrc=k=>String(k||'').toUpperCase().replace(/[^A-Z0-9]/g,''),pretty=k=>k.match(/.{5}/g).join('-');
const nem=u=>u+'-'+rnd(6).toLowerCase()+'@hgbilling.app',secApp=()=>getApps().find(a=>a.name=='sec')||initializeApp(cfg,'sec');
let PWM='',RCK=''; // password / recovery key of the logged-in owner, memory only
const netErr=x=>x&&(x.code=='auth/network-request-failed'||x.code=='unavailable'||/offline|network|unavailable/i.test(x.message||''));
// Runs a button action one at a time: a second tap while the first is still working is ignored (stops double staff, double password change, several recovery keys)
const once=fn=>{let busy=0;return async(...a)=>{if(busy)return toast('⏳ Please wait…');busy=1;try{return await fn(...a)}finally{busy=0}}};
const rcModal=(rc,first)=>`<h3>🔑 Your Recovery Key</h3><p style="text-align:center;font-size:20px;font-weight:800;letter-spacing:1px;word-break:break-all">${rc}</p><p><b>Save it now</b> – take a screenshot or send it to yourself on WhatsApp. If you forget your password, this key is the only way to set a new one. This is your only key – you can see the same key again any time in Settings → Security → Show.</p><a class="bt" style="display:block;text-align:center;text-decoration:none" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Vyro recovery key: '+rc)}">Send to my WhatsApp</a><button class="bt s" onclick="navigator.clipboard&&navigator.clipboard.writeText('${rc}');toast('Copied')">Copy</button><button class="bt" onclick="cl()">${first?'I have saved it':'Done'}</button>`;
function askPw(msg){return new Promise(res=>{window.pwDone=v=>{M=0;render();res(v)};M=`<h3>🔒 ${msg}</h3><input id="apw" type="password" placeholder="Your password" autocomplete="current-password"><button class="bt" onclick="pwDone($('#apw').value)">Continue</button><button class="bt s" onclick="pwDone('')">Cancel</button>`;render()})}
async function needRC(){if(RCK)return RCK;if(!SH||!U||U.role!='owner')return'';const p=PWM||await askPw('Enter your password to continue');if(!p)return'';
try{const cu=auth.currentUser,x=(await getDocFromServer(doc(db,'users',cu.uid))).data()||{};if(!x.rce){toast('Set up your recovery key first: Settings → Security → Show');return''}RCK=await unseal(x.rce,p,cu.uid);PWM=p;return RCK}catch(z){toast(netErr(z)?'No internet – try again when online':'Wrong password');return''}}

// Look up the username as soon as it is typed, so Login does not have to wait for it
const EMS={},findEm=u=>EMS[u]||(EMS[u]=(async()=>{try{const d=await getDoc(doc(db,'unames',u)),m=d.exists()&&d.data().e;if(m)return m}catch(x){}delete EMS[u]})());
document.addEventListener('change',ev=>{const u=ev.target.id=='lu'&&ev.target.value.trim().toLowerCase();if(u&&UN.test(u))findEm(u)});
window.login=async()=>{T0=Date.now();const u=$('#lu').value.trim().toLowerCase(),p=$('#lp').value;window.LUV=u;if(!u||!p)return toast('Enter username and password');FRESH=1;const bt=document.querySelector('#app .bt');if(bt){bt.textContent='⏳ Logging in…';bt.disabled=true}
const list=[];if(u.includes('@'))list.push(u);else{const m=await findEm(u);if(m)list.push(m);list.push(em(u))} // em(u) = accounts made before this update
let err;for(const m of [...new Set(list)]){try{await signInWithEmailAndPassword(auth,m,p);PWM=p;delete EMS[u];return}catch(x){err=x;if(netErr(x)||x.code=='auth/too-many-requests')break}}
delete EMS[u];if(UN.test(u))findEm(u);FRESH=0;render();toast(netErr(err)?'📴 No internet – check your connection and try again':err&&err.code=='auth/too-many-requests'?'Too many tries. Wait a few minutes, or use Forgot password':'Wrong username or password')};
window.lo=()=>{push.flush();PWM='';RCK='';return signOut(auth)};

window.reg=async()=>{let made=0;const g=i=>{const x=$('#'+i).value;return i.startsWith('pw')?x:x.trim()},un=g('un').toLowerCase(),key=g('lk').toUpperCase();
if(!/^HG-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(key)||!g('bn')||!g('on')||!/^\d{10}$/.test(g('mb'))||!UN.test(un)||g('pw').length<6||g('pw')!=g('pw2'))return toast('Fill all * fields: 10-digit mobile, username (letters/numbers, 3+), password 6+ and matching');
const bt=document.querySelector('#app .bt');if(bt){bt.textContent='⏳ Registering…';bt.disabled=true}
try{const nd=await getDoc(doc(db,'unames',un));if(nd.exists()){render();return toast('Username already taken – choose another')}}catch(x){if(netErr(x)){render();return toast('📴 No internet – registration needs internet')}}
REGING=1;FRESH=1;try{const E=nem(un),pw=g('pw'),c=await createUserWithEmailAndPassword(auth,E,pw),id=c.user.uid;
const lk=await getDoc(doc(db,'licences',key)).catch(()=>null);if(!lk||!lk.exists()||lk.data().shop||lk.data().status!='unused'){await c.user.delete().catch(()=>{});REGING=0;FRESH=0;render();return toast('Invalid or already used licence key – call '+PH)}
const RC=newRC(),n=nrc(RC),[wr,rce]=await Promise.all([seal(pw,n,id),seal(n,pw,id)]);
const b={name:g('bn'),owner:g('on'),mobile:g('mb'),email:g('em'),type:g('bt'),addr:g('ad'),gst:'',upi:'',ft:'',act:null,lic:key};
const w=writeBatch(db);w.update(doc(db,'licences',key),{shop:id,status:'used',name:b.name,owner:b.owner,mobile:b.mobile});w.set(doc(db,'users',id),{shop:id,role:'owner',rce});w.set(doc(db,'shops',id),{b,cats:['Tea','Coffee','Snacks'],tpl:TPL,sess:''});w.set(doc(db,'shops',id,'staff',id),{id,uid:id,u:un,n:g('on'),role:'owner',on:true,pm:[]});w.set(doc(db,'unames',un),{uid:id,s:id,e:E,wr});await w.commit();made=1;
const w2=writeBatch(db),base=nid();DEFPS.forEach((p,i)=>w2.set(doc(db,'shops',id,'products',String(base+i)),{...p,id:base+i,o:i}));await w2.commit();made=1;
PWM=pw;RCK=n;AM='in';REGING=0;await boot(c.user);M=rcModal(RC,1);render()}catch(x){REGING=0;FRESH=0;if(!made)try{await auth.currentUser?.delete()}catch(y){}try{await signOut(auth)}catch(y){}render();toast(netErr(x)?'📴 No internet – try again when online':'Registration failed: '+(x.code||x.message))}};

// Forgot password (login page): username + recovery key + new password
window.fpw=async()=>{const u=$('#fu').value.trim().toLowerCase(),rc=nrc($('#fk').value),p=$('#fp').value;window.FPV={u,k:$('#fk').value};
if(!UN.test(u)||rc.length<20||p.length<6||p!=$('#fp2').value)return toast('Enter username, recovery key (20 letters/numbers) and a new password (6+, same twice)');
const bt=document.querySelector('#app .bt');if(bt){bt.textContent='⏳ Please wait…';bt.disabled=true}
REGING=1;const done=m=>{REGING=0;render();toast(m)};
try{const d=await getDoc(doc(db,'unames',u));if(!d.exists())return done('Recovery is not set up for this username. Call '+PH);const x=d.data();
let old;try{old=await unseal(x.wr,rc,x.s)}catch(z){return done('❌ Wrong recovery key')}
await signInWithEmailAndPassword(auth,x.e,old);const uid=auth.currentUser.uid,wr=await seal(p,rc,x.s);const ud=(await getDocFromServer(doc(db,'users',uid))).data()||{},rce=ud.rce?await seal(rc,p,uid):null;await updatePassword(auth.currentUser,p);
const w=writeBatch(db);w.update(doc(db,'unames',u),{wr});if(rce)w.update(doc(db,'users',uid),{rce});await w.commit();
await signOut(auth);AM='in';window.LUV=u;window.FPV=null;done('✅ Password changed. Login with your new password.')}
catch(x){try{await signOut(auth)}catch(y){}done(netErr(x)?'📴 No internet – try again when online':'Could not reset the password. Call '+PH+' ('+(x.code||x.message)+')')}};

// Settings > Security
window.cpw=once(async()=>{if(U.role!='owner')return toast('Ask the owner to reset your password (Settings → Employees)');const cur=$('#cp0').value,np=$('#cp1').value;if(!cur||np.length<6||np!=$('#cp2').value)return toast('Enter your current password and a new password (6+, same twice)');
try{const cu=auth.currentUser;await reauthenticateWithCredential(cu,EmailAuthProvider.credential(cu.email,cur));const ud=(await getDocFromServer(doc(db,'users',cu.uid))).data()||{};
let rc='',wr='',rce='';if(ud.rce){rc=await unseal(ud.rce,cur,cu.uid);wr=await seal(np,rc,SH);rce=await seal(rc,np,cu.uid)}
await updatePassword(cu,np);PWM=np;
if(rc){RCK=rc;const w=writeBatch(db);w.update(doc(db,'unames',U.u),{wr});w.update(doc(db,'users',cu.uid),{rce});w.commit().catch(fail)}  // both together, so the recovery key always matches the new password
['#cp0','#cp1','#cp2'].forEach(k=>{const i=$(k);if(i)i.value=''});log('Password changed');toast(rc?'✅ Password changed':'✅ Password changed. Now make your recovery key below.')}
catch(x){toast(x.code=='auth/invalid-credential'||x.code=='auth/wrong-password'?'Current password is wrong':netErr(x)?'📴 No internet':'Could not change: '+(x.code||x.message))}});
// ONE recovery key per shop. It is created only if none exists yet, inside a transaction (so even two phones tapping together make one key).
// "Show" always shows that same key. The password is checked first, so the key can never be locked with a wrong password.
async function rcCreate(p){const cu=auth.currentUser,uid=cu.uid;
await reauthenticateWithCredential(cu,EmailAuthProvider.credential(cu.email,p));
const RC=newRC(),n=nrc(RC),wr=await seal(p,n,SH),rce=await seal(n,p,uid);let made=true;
await runTransaction(db,async t=>{made=true;const us=await t.get(doc(db,'users',uid));if(us.exists()&&us.data().rce){made=false;return}
const un=await t.get(doc(db,'unames',U.u));if(un.exists()&&un.data().uid!=uid)throw new Error('This username is used by another account');
t.update(doc(db,'users',uid),{rce});if(un.exists())t.update(doc(db,'unames',U.u),{wr});else t.set(doc(db,'unames',U.u),{uid,s:SH,e:cu.email,wr})});
if(!made){const ud=(await getDocFromServer(doc(db,'users',uid))).data()||{};RCK=await unseal(ud.rce,p,uid);PWM=p;M=rcModal(pretty(RCK));return render()}
PWM=p;RCK=n;log('Recovery key created');M=rcModal(RC);render()}
window.rcShow=once(async()=>{if(U.role!='owner')return;
if(RCK){M=rcModal(pretty(RCK));return render()}                       // already unlocked in this session: show it, never make another
const p=PWM||await askPw('Enter your password to see the key');if(!p)return;toast('⏳ Please wait…');
try{const cu=auth.currentUser,ud=(await getDocFromServer(doc(db,'users',cu.uid))).data()||{};   // always ask the server: a stale phone copy must never look like "no key yet"
if(ud.rce){RCK=await unseal(ud.rce,p,cu.uid);PWM=p;M=rcModal(pretty(RCK));return render()}
await rcCreate(p)}
catch(x){if(!netErr(x))PWM='';toast(x.code=='auth/invalid-credential'||x.code=='auth/wrong-password'||x.name=='OperationError'?'Wrong password':netErr(x)?'📴 No internet – try again when online':'Could not save: '+(x.code||x.message))}});

// Owner resets a staff member's password
window.rsp=id=>{const st=S.us.find(x=>x.id==id);if(!st)return;M=`<h3>Reset password – ${e(st.n)}</h3><input id="rn" type="password" placeholder="New password for staff (6+)"><input id="rm" type="password" placeholder="Your own password (owner)"><button class="bt" onclick="rsp2('${id}')">Reset password</button><button class="bt s" onclick="cl()">Cancel</button>`;render()};
window.rsp2=once(async id=>{const st=S.us.find(x=>x.id==id),np=$('#rn').value,op=$('#rm').value;if(np.length<6||!op)return toast('Enter new password (6+) and your own password');
try{const cu=auth.currentUser,ud=(await getDoc(doc(db,'users',cu.uid))).data()||{};if(!ud.rce)return toast('Set up your recovery key first: Settings → Security → Show');let rc;try{rc=await unseal(ud.rce,op,cu.uid)}catch(z){return toast('Your password is wrong')}
const sd=await getDoc(doc(db,'unames',st.u));if(!sd.exists()||sd.data().s!=SH)return toast('This staff account was made before the update. Remove it and add again.');
const sx=sd.data(),old=await unseal(sx.wr,rc,SH),sa=getAuth(secApp());await signInWithEmailAndPassword(sa,sx.e,old);await updatePassword(sa.currentUser,np);await signOut(sa);
await updateDoc(doc(db,'unames',st.u),{wr:await seal(np,rc,SH)});PWM=op;RCK=rc;M=0;render();log('Staff password reset '+st.n);toast('✅ Password reset for '+st.n)}
catch(x){toast(netErr(x)?'📴 No internet':'Could not reset: '+(x.code||x.message))}});

// Add staff: unique login e-mail + username registry (so removing staff frees the username)
window.ea=once(async()=>{const n=$('#en').value.trim(),u=$('#eu').value.trim().toLowerCase(),p=$('#ep').value;if(S.us.length>1)return toast('Only one staff account is allowed');
if(!n||!UN.test(u)||p.length<6)return toast('Enter name, username (3+ letters/numbers) and a 6+ character password');
try{if((await getDoc(doc(db,'unames',u))).exists())return toast('Username already taken');const rc=await needRC();if(!rc)return;
const E=nem(u),sa=getAuth(secApp()),c=await createUserWithEmailAndPassword(sa,E,p);await signOut(sa);const uid=c.user.uid,w=writeBatch(db);
w.set(doc(db,'users',uid),{shop:SH,role:'staff'});w.set(doc(db,'shops',SH,'staff',uid),{id:uid,uid,u,n,role:'staff',on:true,pm:['bill']});w.set(doc(db,'unames',u),{uid,s:SH,e:E,wr:await seal(p,rc,SH)});await w.commit();log('Staff added '+n);toast('✅ Staff added')}
catch(x){toast(netErr(x)?'📴 No internet':'Could not add staff: '+(x.code||x.message))}});
// Remove staff: revoke access (users doc) and free the username; their old login can no longer open any data.
const rmStaff=id=>{const u=S.us.find(x=>x.id==id);if(!u)return;cl();deleteDoc(doc(db,'users',id)).catch(()=>{});deleteDoc(doc(db,'unames',u.u)).catch(()=>{});S.us=S.us.filter(x=>x.id!=id);log('Staff removed '+u.n);save();toast('Staff removed. The username can be used again.')};
window.rs2=once(async()=>{const d=RD;let all;cl();toast('Checking old data…');try{all=await FB.exportAll()}catch(x){return toast('Restore needs internet')}
const gone=new Set(all.vd.map(x=>String(x.id)));['ps','bw','sl','lg','vd'].forEach(k=>{const have=new Set(all[k].map(x=>String(x.id)));(d[k]||[]).forEach(x=>{const i=String(x.id);if(!have.has(i)&&!(k=='sl'&&gone.has(i)))S[k].push(x)})});S.cats=[...new Set([...S.cats,...(d.cats||[])])];save();render();toast('Old data imported')});
window.nk=async()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',r=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>A[b%A.length]).join(''),key='HG-'+r(4)+'-'+r(4);await setDoc(doc(db,'licences',key),{key,status:'unused',ext:0,shop:null,created:Date.now()}).catch(fail);toast('Key created: '+key)};
window.ar=async(k,a)=>{const l=(S.al||[]).find(x=>x.key==k);if(!l)return;await updateDoc(doc(db,'licences',k),a=='renew'?{ext:(l.ext||0)+365}:{status:l.status=='suspended'?'used':'suspended'}).catch(fail)};
window.FB.rmStaff=rmStaff;

/* ---- Internet warning banner + install support ---- */
const nb=document.getElementById('net');let slow=false;window.NETDOWN=false;
function netUI(){if(!nb)return;const off=!navigator.onLine||window.NETDOWN,c=navigator.connection||{},sl=!off&&(slow||/(^|-)2g$/.test(c.effectiveType||'')||c.rtt>1500);
nb.className=off?'':'slow';nb.style.display=off||sl?'block':'none';nb.textContent=off?'📴 No internet – bills are saved on this phone and upload automatically when you are online again':sl?'🐢 Slow internet – saving and loading may take longer':''}
async function ping(){if(!navigator.onLine){netUI();return}const t=Date.now();try{await fetch('sw.js?ping='+t,{cache:'no-store',method:'HEAD'});const d=Date.now()-t;window.NETDOWN=false;slow=d>2000}catch(x){window.NETDOWN=true}netUI()}
addEventListener('online',ping);addEventListener('offline',netUI);setInterval(ping,15000);ping();
// Install: the browser's install event is caught by a tiny script at the top of index.html (window.__ip) so it is never missed while this file is still loading.
window.inst=async()=>{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)return toast('App is already installed');
const ip=window.__ip;if(ip){window.__ip=null;try{ip.prompt();const c=await ip.userChoice;if(c&&c.outcome=='accepted')toast('Installing…')}catch(x){}return}
const ua=navigator.userAgent;
toast(/FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)/i.test(ua)?'Open this link in Chrome first (⋮ → Open in browser), then tap Install':/iphone|ipad|ipod/i.test(ua)?(/CriOS|FxiOS|EdgiOS/i.test(ua)?'iPhone: open this page in Safari, then tap Share → Add to Home Screen':'iPhone: tap Share → Add to Home Screen'):!isSecureContext?'Install needs a secure (https) web address':'Open the browser menu ⋮ and tap Install app / Add to Home screen')};
// Full backup: ALL sales from the server (the screen only keeps the last 31 days in memory).
window.FB.exportAll=async()=>{const sales=(await getDocsFromServer(collection(db,'shops',SH,'sales'))).docs.map(d=>d.data());  // fails when offline, so a backup is never silently incomplete
return{v:2,at:Date.now(),b:S.b,cats:S.cats,tpl:S.tpl,us:S.us,ps:S.ps,bw:S.bw,lg:S.lg,vd:S.vd||[],sl:sales.sort((a,b)=>a.d-b.d)}};
