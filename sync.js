import{initializeApp,getApps}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,doc,getDoc,setDoc,updateDoc,deleteDoc,collection,onSnapshot,query,orderBy,limit,addDoc,writeBatch,runTransaction}from'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import{cfg}from'./firebase-config.js';
const app=initializeApp(cfg),auth=getAuth(app),db=initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
const em=u=>u+'@hgbilling.app',ss=o=>JSON.stringify(o,(k,v)=>v&&typeof v=='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);
const COLS={ps:'products',bw:'borrowers',sl:'sales',lg:'ledger',vd:'voided',us:'staff'},DEFPS=S.ps.slice(),TPL=S.tpl,UN=/^[a-z0-9._]{3,}$/;
let SH,READY,FRESH,REGING,unsubs=[],prev={},prevCfg='';
const blank=()=>({b:null,us:[],cats:[],ps:[],sl:[],bw:[],lg:[],vd:[],ac:[],tpl:TPL});
const fail=x=>toast('Not saved: '+(x.code||x.message));
const ren=()=>{if(U&&!M&&!document.activeElement?.matches('input,textarea,select'))render()};
const cmp=k=>(a,b)=>k=='ps'?(a.o||0)-(b.o||0)||a.id-b.id:k=='us'?(a.role=='owner'?-1:1):a.id-b.id;
const stop=()=>{unsubs.forEach(f=>f());unsubs=[];prev={};prevCfg='';SH=null;READY=0};
function push(){if(!SH||!READY)return;const c=ss({b:S.b,cats:S.cats,tpl:S.tpl});
if(c!==prevCfg){prevCfg=c;updateDoc(doc(db,'shops',SH),{b:S.b,cats:S.cats,tpl:S.tpl}).catch(fail)}
for(const k in COLS){const cur=S[k]||[],pm=prev[k]||(prev[k]=new Map),ids=new Set();
cur.forEach((x,i)=>{if(k=='ps')x.o=i;const id=String(x.id);ids.add(id);const t=ss(x);if(pm.get(id)!==t){pm.set(id,t);setDoc(doc(db,'shops',SH,COLS[k],id),x).catch(fail)}});
[...pm.keys()].forEach(id=>{if(!ids.has(id)){pm.delete(id);deleteDoc(doc(db,'shops',SH,COLS[k],id)).catch(fail)}})}}
const slog=x=>{if(SH)addDoc(collection(db,'shops',SH,'logs'),x).catch(()=>{})};
const last=()=>Math.max(0,...S.sl.concat(S.vd||[]).map(x=>+String(x.bill).slice(-4)||0));
window.nextBill=async()=>{try{return await runTransaction(db,async t=>{const r=doc(db,'shops',SH,'meta','counter'),s=await t.get(r),n=Math.max(s.exists()?s.data().bn:0,last())+1;t.set(r,{bn:n});return n})}catch(x){return last()+1}};
window.FB={push,log:slog};
async function activate(){const sid=Math.random().toString(36).slice(2);localStorage.setItem('hg_sid',sid);if(U.role!='owner')return;await updateDoc(doc(db,'shops',SH),S.b.act?{sess:sid}:{'b.act':Date.now(),sess:sid}).catch(fail)}
async function boot(u){stop();const m=await getDoc(doc(db,'users',u.uid)).catch(()=>null);if(!m||!m.exists()){toast('Account not found – call '+PH);return signOut(auth)}
SH=m.data().shop;let got=0,go;const all=new Promise(r=>go=r),seen={};
const sub=(key,ref,fn)=>unsubs.push(onSnapshot(ref,s=>{fn(s);if((key=='shop'||key=='us')&&!seen[key]){seen[key]=1;if(++got==2)go()}if(READY)ren()},()=>{toast('Access denied – call '+PH);signOut(auth)}));
sub('shop',doc(db,'shops',SH),s=>{if(!s.exists())return;const d=s.data();S.b=d.b;S.cats=d.cats||[];S.tpl=d.tpl||TPL;prevCfg=ss({b:S.b,cats:S.cats,tpl:S.tpl});
if(U&&U.role=='owner'&&d.sess&&localStorage.getItem('hg_sid')!=d.sess){toast('Logged out – admin signed in on another device');signOut(auth)}});
for(const k in COLS)sub(k,collection(db,'shops',SH,COLS[k]),s=>{S[k]=s.docs.map(d=>d.data()).sort(cmp(k));prev[k]=new Map(S[k].map(x=>[String(x.id),ss(x)]));
if(k=='us'&&U){const n=S.us.find(x=>x.id==U.id);if(!n||!n.on){signOut(auth);return}U=n}});
sub('ac',query(collection(db,'shops',SH,'logs'),orderBy('d','desc'),limit(60)),s=>{S.ac=s.docs.map(d=>d.data())});
await all;U=S.us.find(x=>x.id==u.uid);if(!U||!U.on){toast('Account disabled – call '+PH);return signOut(auth)}
if(U.role=='owner'&&!S.b.act)await updateDoc(doc(db,'shops',SH),{'b.act':Date.now()}).catch(x=>alert('Could not save the licence start date: '+(x.code||x.message)+'\nCheck that firestore.rules is published in Firebase.'));
if(FRESH){FRESH=0;await activate()}V=can('bill')?'pos':'set';READY=1;render()}
onAuthStateChanged(auth,u=>{if(REGING)return;if(!u){stop();U=null;S=blank();M=0;cart={};render();return}boot(u)});
window.login=async()=>{const u=$('#lu').value.trim().toLowerCase();FRESH=1;try{await signInWithEmailAndPassword(auth,em(u),$('#lp').value)}catch(x){FRESH=0;toast('Wrong username or password')}};
window.lo=()=>signOut(auth);
window.reg=async()=>{const g=i=>$('#'+i).value.trim(),un=g('un').toLowerCase();
if(!g('bn')||!g('on')||!/^\d{10}$/.test(g('mb'))||!UN.test(un)||g('pw').length<6||g('pw')!=g('pw2'))return toast('Fill all * fields: 10-digit mobile, username (letters/numbers, 3+), password 6+ and matching');
REGING=1;FRESH=1;try{const c=await createUserWithEmailAndPassword(auth,em(un),g('pw')),id=c.user.uid;
const b={name:g('bn'),owner:g('on'),mobile:g('mb'),email:g('em'),type:g('bt'),addr:g('ad'),gst:'',upi:'',ft:'',act:null,lic:'HG-'+Math.random().toString(36).slice(2,8).toUpperCase()+Date.now().toString(36).slice(-3).toUpperCase()};
const w=writeBatch(db);w.set(doc(db,'users',id),{shop:id,role:'owner'});w.set(doc(db,'shops',id),{b,cats:['Tea','Coffee','Snacks'],tpl:TPL,sess:''});w.set(doc(db,'shops',id,'staff',id),{id,uid:id,u:un,n:g('on'),role:'owner',on:true,pm:[]});await w.commit();
const w2=writeBatch(db);DEFPS.forEach((p,i)=>w2.set(doc(db,'shops',id,'products',String(nid()+i)),{...p,id:nid()+i,o:i}));await w2.commit();
REGING=0;await boot(c.user)}catch(x){REGING=0;FRESH=0;toast(x.code=='auth/email-already-in-use'?'Username already taken':'Registration failed: '+(x.code||x.message))}};
window.ea=async()=>{const n=$('#en').value.trim(),u=$('#eu').value.trim().toLowerCase(),p=$('#ep').value;if(S.us.length>1)return toast('Only one staff account is allowed');
if(!n||!UN.test(u)||p.length<6)return toast('Enter name, username (3+ letters/numbers) and a 6+ character password');
try{const sec=getApps().find(a=>a.name=='sec')||initializeApp(cfg,'sec'),sa=getAuth(sec),c=await createUserWithEmailAndPassword(sa,em(u),p);await signOut(sa);
await setDoc(doc(db,'users',c.user.uid),{shop:SH,role:'staff'});await setDoc(doc(db,'shops',SH,'staff',c.user.uid),{id:c.user.uid,uid:c.user.uid,u,n,role:'staff',on:true,pm:['bill']});log('Staff added '+n)}
catch(x){toast(x.code=='auth/email-already-in-use'?'Username already taken':'Could not add staff: '+(x.code||x.message))}};
window.rs2=()=>{const d=RD;['ps','bw','sl','lg','vd'].forEach(k=>{const have=new Set(S[k].map(x=>String(x.id)));(d[k]||[]).forEach(x=>{if(!have.has(String(x.id)))S[k].push(x)})});S.cats=[...new Set([...S.cats,...(d.cats||[])])];save();cl();toast('Old data imported')};
