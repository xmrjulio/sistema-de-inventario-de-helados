const FL=['Fresa','Ron pasa','Dulce de leche','Chocolate'];
const TABS=[['inicio','Inicio','Resumen del negocio','dash'],['vender','Vender','Registra una venta','cone'],['inv','Inventario','Tarros y vasos disponibles','box'],['fiados','Fiados','Quién te debe','receipt'],['gastos','Gastos','Compras y gastos','tdn'],['info','Informes','Genera el PDF','file'],['nube','Nube','Respaldo y sincronización','cloud']];
const S={sales:[],exp:[],pays:[],yld:{Fresa:20,'Ron pasa':20,'Dulce de leche':20,Chocolate:20}};
const U={tab:'inicio',fl:0,price:30,qty:1,per:'todo',date:'',pday:''};
const $=s=>document.querySelector(s),sum=a=>a.reduce((x,y)=>x+y,0);
const fm=n=>'RD$ '+Number(n).toLocaleString('es-DO');
const id=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2200)}
/* Base de datos local (IndexedDB) + sincronización con Supabase */
const CFG=window.HELADOS_CONFIG||{};const CLOUD=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY);
const NAMES=['sales','exp','pays','cfg'];
var IDBOK=true;let DB=null;
try{DB=new Promise((ok,no)=>{const r=indexedDB.open('helados',1);r.onupgradeneeded=()=>NAMES.forEach(n=>r.result.createObjectStore(n,{keyPath:'id'}));r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}catch(e){}
if(DB)DB.catch(()=>{IDBOK=false});else IDBOK=false;
async function tx(n,m,f){if(!DB)return[];const d=await DB;return new Promise((ok,no)=>{const t=d.transaction(n,m),q=f(t.objectStore(n));t.oncomplete=()=>ok(q&&q.result);t.onerror=()=>no(t.error)})}
const raw=(n,o)=>tx(n,'readwrite',s=>s.put(o)).catch(()=>toast('No se pudo guardar en el navegador'));
const put=(n,o)=>{o.u=Date.now();o.dirty=1;const p=raw(n,o);sched();return p};
const del=async(n,i)=>{const o=await tx(n,'readonly',s=>s.get(i));if(o&&o.id){o.del=1;await put(n,o)}};
async function loadAll(){try{const g=async n=>(await tx(n,'readonly',s=>s.getAll()))||[];const L=await Promise.all(NAMES.map(g));
 L.forEach((l,i)=>l.forEach(o=>{if(!o.u){o.u=o.t||Date.now();o.dirty=1;raw(NAMES[i],o)}}));
 PEND=L.reduce((a,l)=>a+l.filter(o=>o.dirty).length,0);S.sales=L[0].filter(o=>!o.del);S.exp=L[1].filter(o=>!o.del);S.pays=L[2].filter(o=>!o.del);const y=L[3].find(o=>o.id==='yld');if(y&&!y.del)S.yld=y.v}catch(e){}}
/* Nube (Supabase) */
const SK='helados-sync';let SY={};try{SY=JSON.parse(localStorage.getItem(SK))||{}}catch(e){}
const saveSY=()=>{try{localStorage.setItem(SK,JSON.stringify(SY))}catch(e){}};
const H=t=>({apikey:CFG.SUPABASE_ANON_KEY,Authorization:'Bearer '+(t||CFG.SUPABASE_ANON_KEY),'Content-Type':'application/json'});
async function auth(body,grant){const r=await fetch(CFG.SUPABASE_URL+'/auth/v1/token?grant_type='+grant,{method:'POST',headers:H(),body:JSON.stringify(body)});const j=await r.json();
 if(!r.ok)throw new Error(j.error_description||j.msg||'Error de acceso');SY.tok=j.access_token;SY.ref=j.refresh_token;SY.exp=Date.now()+j.expires_in*1000-60000;if(body.email)SY.mail=body.email;saveSY()}
async function token(){if(!SY.ref)throw new Error('Inicia sesión');if(Date.now()>SY.exp)await auth({refresh_token:SY.ref},'refresh_token');return SY.tok}
function setSt(s){const e=$('#st');if(!e)return;const c=(ic,t)=>I(ic,16)+' '+t;e.innerHTML=!CLOUD?'':!SY.ref?c('cloud','Sin conectar'):s==='sync'?c('sync','Sincronizando…'):s==='pend'?c('cloud','Pendiente'):s==='offline'?c('cloud','Sin internet'):s==='err'?c('alert','Error de nube'):c('cloud','Sincronizado')}
let busy=0,tm=null,ERR='',PEND=0,TEST=null;
function sched(){if(!CLOUD||!SY.ref)return;clearTimeout(tm);tm=setTimeout(()=>sync(),1500);setSt('pend')}
async function sync(manual){if(!CLOUD||!SY.ref||busy)return;if(!navigator.onLine){setSt('offline');if(manual)toast('Sin internet. Se sincronizará al volver');return}
 busy=1;setSt('sync');
 try{const t=await token(),base=CFG.SUPABASE_URL+'/rest/v1/h_';
  for(const n of NAMES){const all=(await tx(n,'readonly',s=>s.getAll()))||[],dirty=all.filter(o=>o.dirty);
   for(let i=0;i<dirty.length;i+=200){const ch=dirty.slice(i,i+200),rows=ch.map(o=>{const{id,u,del,dirty,...data}=o;return{id,u,del:!!del,data}});
    const r=await fetch(base+n+'?on_conflict=id',{method:'POST',headers:{...H(t),Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(rows)});if(!r.ok)throw new Error(await r.text());
    for(const o of ch){const cur=await tx(n,'readonly',s=>s.get(o.id));if(cur&&cur.u===o.u){delete cur.dirty;await raw(n,cur)}}}}
  const cc={};
  for(const n of NAMES){cc[n]=0;for(let off=0;;off+=1000){const r=await fetch(base+n+'?select=*&order=id.asc&limit=1000&offset='+off,{headers:H(t)});if(!r.ok)throw new Error(await r.text());const rows=await r.json();
   for(const w of rows){if(!w.del)cc[n]++;const cur=await tx(n,'readonly',s=>s.get(w.id));if(!cur||!cur.id||cur.u<w.u)await raw(n,{...w.data,id:w.id,u:w.u,del:w.del?1:0})}
   if(rows.length<1000)break}}
  SY.cc=cc;SY.when=Date.now();saveSY();ERR='';await loadAll();render();setSt('ok');if(manual)toast('Sincronizado')}
 catch(e){const m=String(e.message||e);if(/refresh|invalid.*token|JWT|Inicia/i.test(m)){SY.ref='';saveSY()}ERR=/42501|permission denied/i.test(m)?'Faltan permisos en las tablas de Supabase. Ejecuta en el SQL Editor el bloque de permisos (grant) que está al final de supabase.sql.':m.slice(0,300);render();setSt('err');if(manual)toast('No se pudo sincronizar. Mira el detalle en Nube')}
 finally{busy=0}}
async function selfTest(){TEST=[];const add=(n,v)=>{TEST.push([n,v]);render()};render();const rid='test-'+Date.now();
 try{await tx('cfg','readwrite',s=>s.put({id:rid,v:1,u:Date.now()}));const g=await tx('cfg','readonly',s=>s.get(rid));add('Guardar y leer en este dispositivo',g&&g.id===rid?'ok':'Falló: no se pudo leer lo guardado');await tx('cfg','readwrite',s=>s.delete(rid))}catch(e){add('Guardar y leer en este dispositivo','Falló: '+(e.message||e))}
 if(!CLOUD||!SY.ref){add('Nube','Falta iniciar sesión');return}
 try{const t=await token(),b=CFG.SUPABASE_URL+'/rest/v1/h_cfg';
  let r=await fetch(b+'?on_conflict=id',{method:'POST',headers:{...H(t),Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify([{id:rid,u:Date.now(),del:false,data:{test:1}}])});
  add('Subir un registro a la nube',r.ok?'ok':'Falló: '+(await r.text()).slice(0,200));
  r=await fetch(b+'?id=eq.'+rid+'&select=id',{headers:H(t)});const j=r.ok?await r.json():[];
  add('Leer ese registro desde la nube',j.length?'ok':'Falló: '+(r.ok?'no aparece (revisa permisos)':(await r.text()).slice(0,200)));
  await fetch(b+'?id=eq.'+rid,{method:'DELETE',headers:H(t)})}catch(e){add('Nube','Falló: '+(e.message||e))}}
async function login(){const em=$('#em').value.trim(),pw=$('#pw').value;if(!em||!pw){toast('Escribe tu correo y contraseña');return}
 try{SY={};await auth({email:em,password:pw},'password');toast('Conectado');render();await sync(true)}catch(e){toast('No se pudo iniciar sesión: '+e.message)}}
/* Fechas */
const dkey=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const today=()=>dkey(Date.now());
const dstart=k=>{const[y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d).getTime()};
const stampFor=k=>k===today()?Date.now():dstart(k)+12*36e5;
const fdate=(k,o)=>new Date(dstart(k)).toLocaleDateString('es-DO',o||{weekday:'long',day:'numeric',month:'long'});
U.date=U.date||today();U.pday=U.pday||today();
function rng(p){if(p==='todo')return[0,Infinity];if(p==='dia'){const a=dstart(U.pday);return[a,a+864e5]}const d=new Date(dstart(today()));if(p==='semana')d.setDate(d.getDate()-((d.getDay()+6)%7));if(p==='mes')d.setDate(1);return[d.getTime(),Infinity]}
const inP=(t,p)=>{const[a,b]=rng(p);return t>=a&&t<b};
const PL=p=>p==='dia'?fdate(U.pday):p==='todo'?'en total':p==='hoy'?'hoy':p==='semana'?'esta semana':'este mes';
/* Cálculos */
function debts(){const m={};S.sales.filter(s=>!s.paid).forEach(s=>{const k=s.client.toLowerCase();(m[k]=m[k]||{name:s.client,b:0}).b+=s.price*s.qty});S.pays.forEach(p=>{const k=p.client.toLowerCase();if(m[k])m[k].b-=p.amt});return Object.values(m).filter(d=>d.b>0).sort((a,b)=>b.b-a.b)}
function stats(p){const vs=S.sales.filter(s=>inP(s.t,p)),cont=sum(vs.filter(s=>s.paid).map(s=>s.price*s.qty)),ab=sum(S.pays.filter(x=>inP(x.t,p)).map(x=>x.amt)),ga=sum(S.exp.filter(e=>inP(e.t,p)).map(e=>e.amt));
 return{vs,vend:sum(vs.map(s=>s.price*s.qty)),ent:cont+ab,ga,gan:cont+ab-ga,vasos:sum(vs.map(s=>s.qty)),fi:sum(vs.filter(s=>!s.paid).map(s=>s.price*s.qty))}}
function inv(f){const tarros=sum(S.exp.filter(e=>e.flavor===f).map(e=>e.tarros||0)),y=S.yld[f]||20,sold=sum(S.sales.filter(s=>s.flavor===f).map(s=>s.qty));return{tarros,y,sold,disp:tarros*y-sold}}
const hm=t=>new Date(t).toLocaleTimeString('es-DO',{hour:'numeric',minute:'2-digit'});
/* Iconos (SVG) */
const IC={dash:'<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
cone:'<path d="M7 11h10l-5 11z"/><path d="M6.5 11a5.5 5.5 0 1 1 11 0"/>',box:'<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',tdn:'<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>',tup:'<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',cloud:'<path d="M7 18a4 4 0 0 1-.5-7.97A6 6 0 0 1 18 9.5a4.25 4.25 0 0 1-.5 8.5z"/>',
cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',plus:'<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
dl:'<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',sync:'<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8"/><path d="M18 2v4h-4M6 22v-4h4"/>',alert:'<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',bag:'<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
aup:'<path d="M12 19V5M5 12l7-7 7 7"/>',adn:'<path d="M12 5v14M5 12l7 7 7-7"/>',out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'};
const I=(n,s=20)=>`<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;
/* Vistas */
const kpi=(ic,l,v,c)=>`<div class="card stat ${c}"><span class="ico">${I(ic,22)}</span><small>${l}</small><b>${v}</b></div>`;
function kpis(s){const g=s.gan>=0;return `<div class="grid">${kpi('bag','Vendido',fm(s.vend),'n')}${kpi('aup','Dinero entrado',fm(s.ent),'g')}${kpi('adn','Gastos',fm(s.ga),'r')}${kpi(g?'tup':'tdn',g?'Ganancia':'Pérdida',fm(Math.abs(s.gan)),g?'g':'r')}</div>`}
function perChips(){return `<div class="chips">${[['todo','Todo'],['hoy','Hoy'],['semana','Semana'],['mes','Mes']].map(([k,t])=>`<button class="chip ${U.per===k?'on':''}" data-a="per" data-v="${k}">${t}</button>`).join('')}</div><div class="row dayrow"><span class="lbl">${I('cal',18)} Ver un día</span><input type="date" id="pd" value="${U.pday}" max="${today()}" class="${U.per==='dia'?'act':''}"></div>`}
const xbtn=(a,v,l)=>`<button class="x" data-a="${a}" data-v="${v}" aria-label="${l}">${I('x',18)}</button>`;
const V={
inicio(){const s=stats(U.per);let x='';
 if(!s.vs.length&&S.sales.length){const lk=dkey(Math.max(...S.sales.map(q=>q.t)));x=`<div class="card" style="margin-top:12px"><p style="margin:0 0 10px">No hay ventas ${PL(U.per)}, pero tienes ${S.sales.length} en otros días. La última fue el ${fdate(lk,{day:'numeric',month:'long'})}.</p><button class="chip" data-a="goday" data-v="${lk}">${I('cal',18)} Ver ese día</button></div>`}
 const bd={};s.vs.forEach(q=>{const k=dkey(q.t);(bd[k]=bd[k]||{q:0,m:0});bd[k].q+=q.qty;bd[k].m+=q.price*q.qty});const ks=Object.keys(bd).sort().reverse();
 const pd=(U.per==='dia'||!ks.length)?'':`<h2>Ventas por día</h2><div class="card"><table><tr><th>Día</th><th>Vasos</th><th>Monto</th></tr>${ks.map(k=>`<tr><td>${fdate(k,{weekday:'short',day:'numeric',month:'short'})}</td><td>${bd[k].q}</td><td>${fm(bd[k].m)}</td></tr>`).join('')}</table></div>`;
 return perChips()+kpis(s)+x+pd+`<h2>Vasos por sabor · ${PL(U.per)}</h2><div class="card"><table><tr><th>Sabor</th><th>Vasos</th><th>Monto</th></tr>${FL.map(f=>{const v=s.vs.filter(x=>x.flavor===f);return `<tr><td>${f}</td><td>${sum(v.map(x=>x.qty))}</td><td>${fm(sum(v.map(x=>x.price*x.qty)))}</td></tr>`}).join('')}</table></div><div class="card stat r"><span class="ico">${I('receipt',22)}</span><small>Total por cobrar</small><b>${fm(sum(debts().map(d=>d.b)))}</b></div>`},
vender(){const k=U.date,isT=k===today(),day=S.sales.filter(s=>dkey(s.t)===k),dl=debts().map(d=>`<option value="${esc(d.name)}">`).join('');
 return `<div class="card"><label style="margin-top:0">Sabor</label><div class="chips fl">${FL.map((f,i)=>`<button class="chip ${U.fl===i?'on':''}" data-a="fl" data-v="${i}">${I('cone',18)} ${f}</button>`).join('')}</div>
 <label>Precio del vaso</label><div class="chips">${[30,50,25,100].map(p=>`<button class="chip ${U.price===p?'on':''}" data-a="pr" data-v="${p}">${p}</button>`).join('')}</div><input id="otro" type="number" inputmode="numeric" min="1" placeholder="Otro precio" style="margin-top:8px">
 <label>Cantidad</label><div class="step"><button data-a="q" data-v="-1" aria-label="Menos">−</button><b>${U.qty}</b><button data-a="q" data-v="1" aria-label="Más">+</button></div>
 <label>Fecha de la venta</label><input id="fd" type="date" value="${k}" max="${today()}">${isT?'':`<p class="note">${I('alert',16)} Esta venta se guardará el ${fdate(k,{day:'numeric',month:'long'})}, no hoy.</p>`}
 <label>Cliente (solo si fía)</label><input id="cli" list="cl" placeholder="Nombre" autocomplete="off"><datalist id="cl">${dl}</datalist>
 <div class="total">${fm(U.price*U.qty)}</div><div class="row"><button class="btn g" data-a="cobrar">${I('cash')} Cobrar</button><button class="btn r" data-a="fiar">${I('receipt')} Fiar</button></div></div>
 <h2>${isT?'Ventas de hoy':'Ventas del '+fdate(k,{day:'numeric',month:'long'})} · ${fm(sum(day.map(s=>s.price*s.qty)))}</h2><div class="card"><ul class="list">${day.length?day.slice().reverse().map(s=>`<li><span>${s.qty} × ${esc(s.flavor)} a ${s.price}<small>${isT?hm(s.t)+(s.paid?'':' · '):''}${s.paid?'':'Fiado a '+esc(s.client)}</small></span><span class="row"><span class="amt ${s.paid?'ok':'bad'}">${I(s.paid?'aup':'clock',16)}${fm(s.price*s.qty)}</span>${xbtn('dels',s.id,'Borrar venta')}</span></li>`).join(''):'<li class="empty">No hay ventas en este día. Elige un sabor y toca Cobrar.</li>'}</ul></div>`},
inv(){return `<div class="card"><table><tr><th>Sabor</th><th>Tarros</th><th>Vendidos</th><th>Quedan</th></tr>${FL.map(f=>{const i=inv(f),low=i.disp<=5;return `<tr><td>${f}</td><td>${i.tarros}</td><td>${i.sold}</td><td><b class="amt ${low?'bad':'ok'}">${low?I('alert',16):''}${i.disp}</b></td></tr>`}).join('')}</table></div>
 <h2>Vasos que rinde cada tarro</h2><div class="card">${FL.map(f=>`<label>${f}</label><input data-y="${f}" type="number" inputmode="numeric" min="1" value="${S.yld[f]||20}">`).join('')}</div>
 <p class="empty">Los tarros se suman al anotar un gasto de compra en Gastos.</p>`},
fiados(){const d=debts();return `<div class="card stat r"><span class="ico">${I('receipt',22)}</span><small>Total por cobrar</small><b>${fm(sum(d.map(x=>x.b)))}</b></div><div class="card" style="margin-top:12px"><ul class="list">${d.length?d.map((x,i)=>`<li style="flex-wrap:wrap"><span><b>${esc(x.name)}</b><small class="bad">Debe ${fm(x.b)}</small></span><span class="row"><input id="ab${i}" type="number" inputmode="numeric" min="1" placeholder="Abono" style="width:100px"><button class="btn sm g" data-a="abono" data-v="${i}">${I('plus',18)} Abonar</button></span></li>`).join(''):'<li class="empty">Nadie te debe. Las ventas fiadas aparecen aquí.</li>'}</ul></div>`},
gastos(){const g=S.exp.slice().sort((a,b)=>b.t-a.t).slice(0,40);return `<div class="card"><label style="margin-top:0">¿Qué compraste?</label><input id="gd" placeholder="Tarro de fresa" autocomplete="off"><label>Monto</label><input id="gm" type="number" inputmode="numeric" min="1" placeholder="RD$">
 <label>Fecha</label><input id="gdt" type="date" value="${today()}" max="${today()}">
 <label>Si son tarros, ¿de qué sabor?</label><select id="gf"><option value="">No son tarros</option>${FL.map(f=>`<option>${f}</option>`).join('')}</select><label>Cantidad de tarros</label><input id="gt" type="number" inputmode="numeric" min="1" value="1">
 <div class="row" style="margin-top:14px"><button class="btn" data-a="gasto">${I('adn')} Guardar gasto</button></div></div><h2>Gastos recientes</h2><div class="card"><ul class="list">${g.length?g.map(e=>`<li><span>${esc(e.desc)}<small>${fdate(dkey(e.t),{day:'numeric',month:'short'})}${e.flavor?' · '+e.tarros+' tarro(s) de '+esc(e.flavor):''}</small></span><span class="row"><span class="amt bad">${I('adn',16)}${fm(e.amt)}</span>${xbtn('dele',e.id,'Borrar gasto')}</span></li>`).join(''):'<li class="empty">Aún no hay gastos. Anota cada compra de tarros e insumos.</li>'}</ul></div>`},
info(){const s=stats(U.per);return perChips()+kpis(s)+`<div class="card" style="margin-top:12px"><p style="margin:0 0 12px">El informe en PDF (${PL(U.per)}) incluye fecha, ventas por día, dinero entrado, gastos, ganancia, inventario y fiados.</p><div class="row"><button class="btn" data-a="pdf">${I('dl')} Descargar PDF</button></div></div>`},
nube(){const f=SY.when?new Date(SY.when).toLocaleString('es-DO'):'todavía no';const cc=SY.cc||{};
 const dg=`<h2>Diagnóstico</h2><div class="card"><table><tr><th></th><th>Aquí</th><th>Nube</th></tr><tr><td>Ventas</td><td>${S.sales.length}</td><td>${cc.sales??'-'}</td></tr><tr><td>Gastos</td><td>${S.exp.length}</td><td>${cc.exp??'-'}</td></tr><tr><td>Abonos</td><td>${S.pays.length}</td><td>${cc.pays??'-'}</td></tr></table><small style="margin-top:8px">Pendientes de subir: ${PEND} · Guardado en este dispositivo: ${IDBOK?'activo':'NO disponible'}</small></div>`;
const tst=`<div class="card"><p style="margin:0 0 12px">Prueba rápida: guarda un registro de prueba aquí y en la nube, y lo vuelve a leer.</p><div class="row"><button class="btn alt" data-a="test">Probar guardado</button></div>${TEST?`<ul class="list" style="margin-top:8px">${TEST.map(x=>`<li><span>${x[0]}</span><b class="${x[1]==='ok'?'ok':'bad'}" style="text-align:right;overflow-wrap:anywhere">${x[1]==='ok'?'Correcto':esc(x[1])}</b></li>`).join('')}</ul>`:''}</div>`;
 if(!CLOUD)return `<div class="card"><p style="margin:0">La nube no está configurada. Abre <b>config.js</b>, pega la URL y la clave anon de tu proyecto de Supabase y recarga la página. Los pasos están en <b>LEEME.txt</b>.</p></div>`;
 if(!SY.ref)return `<div class="card"><label style="margin-top:0">Correo</label><input id="em" type="email" autocomplete="username"><label>Contraseña</label><input id="pw" type="password" autocomplete="current-password"><div class="row" style="margin-top:14px"><button class="btn" data-a="login">${I('cloud')} Iniciar sesión</button></div></div>`;
 return (ERR?`<div class="card" style="border-color:var(--bad)"><p class="bad" style="margin:0;overflow-wrap:anywhere"><b>No se pudo sincronizar.</b> ${esc(ERR)}</p></div>`:'')+`<div class="card stat g"><span class="ico">${I('cloud',22)}</span><small>Conectado</small><b style="font-size:18px;overflow-wrap:anywhere">${esc(SY.mail||'')}</b><small>Última sincronización: ${f}</small></div><div class="card" style="margin-top:12px"><p style="margin:0 0 12px">Todo se guarda primero en este dispositivo y se sube solo cuando hay internet.</p><div class="row"><button class="btn" data-a="sync">${I('sync')} Sincronizar ahora</button><button class="btn alt" data-a="logout">${I('out')} Salir</button></div></div>`+tst+dg}};
function render(){const t=TABS.find(x=>x[0]===U.tab);$('#ttl').innerHTML=I(t[3],28)+' '+t[1];$('#sub').textContent=t[2];$('#app').innerHTML=(IDBOK?'':'<div class="card" style="border-color:var(--bad)"><p class="bad" style="margin:0"><b>Este navegador no permite guardar datos.</b> Quizá estás en modo privado: lo que anotes se perderá al cerrar. Abre el sistema en una pestaña normal.</p></div>')+V[U.tab]();
 $('#menu').innerHTML=`<div class="brand">${I('cone',24)} Helados</div>`+TABS.map(x=>`<button class="${U.tab===x[0]?'on':''}" data-a="tab" data-v="${x[0]}">${I(x[3],22)}<span>${x[1]}</span></button>`).join('')}
const menu=o=>{$('#menu').classList.toggle('on',o);$('#sc').classList.toggle('on',o)};
$('#bg').onclick=()=>menu(true);$('#sc').onclick=()=>menu(false);
function sell(paid){const o=parseFloat($('#otro').value),pr=o>0?o:U.price,cl=$('#cli').value.trim();
 if(!paid&&!cl){toast('Escribe el nombre del cliente para fiar');$('#cli').focus();return}
 const r={id:id(),t:stampFor(U.date),flavor:FL[U.fl],price:pr,qty:U.qty,paid,client:paid?'':cl};S.sales.push(r);put('sales',r);toast((paid?'Cobrado '+fm(pr*U.qty):'Fiado a '+cl)+(U.date===today()?'':' · '+fdate(U.date,{day:'numeric',month:'short'})));U.qty=1;render()}
async function pdf(){
 if(!window.jspdf){toast('No cargó el generador de PDF');return}
 const p=U.per,s=stats(p),d=new window.jspdf.jsPDF(),hoy=new Date().toLocaleDateString('es-DO',{day:'numeric',month:'long',year:'numeric'});
 d.setFont('helvetica','bold');d.setFontSize(20);d.text('HELADOS - Informe de '+PL(p),14,18);d.setFont('helvetica','normal');d.setFontSize(11);d.text('Generado: '+hoy+'   Moneda: RD$',14,25);
 const T=(head,body)=>d.autoTable({startY:(d.lastAutoTable?d.lastAutoTable.finalY:28)+8,head:[head],body,theme:'grid',headStyles:{fillColor:[27,37,64]},styles:{fontSize:10}});
 T(['Concepto','Monto'],[['Total vendido',fm(s.vend)],['Dinero entrado (cobrado + abonos)',fm(s.ent)],['Vendido a fiado',fm(s.fi)],['Gastos',fm(s.ga)],[s.gan<0?'Pérdida':'Ganancia',fm(Math.abs(s.gan))],['Vasos vendidos',String(s.vasos)]]);
 const bd={};s.vs.forEach(x=>{const k=dkey(x.t);(bd[k]=bd[k]||{q:0,m:0});bd[k].q+=x.qty;bd[k].m+=x.price*x.qty});const ks=Object.keys(bd).sort();
 T(['Día','Vasos','Vendido'],ks.length?ks.map(k=>[k.split('-').reverse().join('/'),String(bd[k].q),fm(bd[k].m)]):[['Sin ventas en el período','','']]);
 T(['Sabor','Vasos','Monto'],FL.map(f=>{const v=s.vs.filter(x=>x.flavor===f);return[f,String(sum(v.map(x=>x.qty))),fm(sum(v.map(x=>x.price*x.qty)))]}));
 T(['Inventario','Tarros comprados','Vasos vendidos (total)','Vasos disponibles'],FL.map(f=>{const i=inv(f);return[f,String(i.tarros),String(i.sold),String(i.disp)]}));
 const db=debts();T(['Cliente con deuda','Debe'],db.length?db.map(x=>[x.name,fm(x.b)]):[['Sin fiados pendientes','']]);
 const ge=S.exp.filter(e=>inP(e.t,p));T(['Gasto','Fecha','Monto'],ge.length?ge.map(e=>[e.desc,new Date(e.t).toLocaleDateString('es-DO'),fm(e.amt)]):[['Sin gastos en el período','','']]);
 try{d.save('informe-helados-'+(p==='dia'?U.pday:p)+'-'+today()+'.pdf');toast('PDF guardado')}catch(e){toast('No se pudo guardar el PDF')}}
document.addEventListener('change',e=>{const t=e.target;
 if(t.dataset.y){S.yld[t.dataset.y]=Math.max(1,parseInt(t.value)||20);put('cfg',{id:'yld',v:S.yld});render();toast('Rendimiento guardado')}
 else if(t.id==='pd'&&t.value){U.per='dia';U.pday=t.value;render()}
 else if(t.id==='fd'&&t.value){const o=$('#otro').value,c=$('#cli').value;U.date=t.value;render();$('#otro').value=o;$('#cli').value=c}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a,v=b.dataset.v;
 if(a==='tab'){U.tab=v;menu(false);scrollTo(0,0);if(v==='nube')loadAll().then(render)}else if(a==='fl')U.fl=+v;else if(a==='pr')U.price=+v;else if(a==='q')U.qty=Math.max(1,U.qty+ +v);else if(a==='per')U.per=v;else if(a==='goday'){U.per='dia';U.pday=v}
 else if(a==='cobrar')return sell(true);else if(a==='fiar')return sell(false);else if(a==='pdf')return pdf();
 else if(a==='login')return login();else if(a==='sync')return sync(true);else if(a==='test')return selfTest();else if(a==='logout'){SY={};saveSY()}
 else if(a==='dels'){S.sales=S.sales.filter(s=>s.id!==v);del('sales',v)}else if(a==='dele'){S.exp=S.exp.filter(x=>x.id!==v);del('exp',v)}
 else if(a==='gasto'){const ds=$('#gd').value.trim(),m=parseFloat($('#gm').value),f=$('#gf').value,t=parseInt($('#gt').value)||0,dt=$('#gdt').value||today();if(!ds||!(m>0)){toast('Escribe qué compraste y el monto');return}
  const r={id:id(),t:stampFor(dt),desc:ds,amt:m};if(f&&t>0){r.flavor=f;r.tarros=t}S.exp.push(r);put('exp',r);toast('Gasto guardado')}
 else if(a==='abono'){const x=debts()[+v],m=parseFloat($('#ab'+v).value);if(!(m>0)){toast('Escribe el monto del abono');return}const r={id:id(),t:Date.now(),client:x.name,amt:Math.min(m,x.b)};S.pays.push(r);put('pays',r);toast('Abono de '+fm(r.amt)+' registrado')}
 render()});
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
render();setSt();loadAll().then(()=>{render();sync()});addEventListener('online',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(sync,60000);
