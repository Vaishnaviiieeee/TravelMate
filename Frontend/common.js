/* common.js: code shared by every page.
   1) CSRF token handling   2) api helper (talks to the server, reports errors)   3) small utilities
   4) layout: sidebar, header, signed-in user, alerts bell, destination search   5) map helper
   Page-specific code lives in the page's own file (for example budget.js). No application data is stored here. */

/* ---------- 1. CSRF: every changing request to /api sends the token that belongs to the session ---------- */
(()=>{
  const native=window.fetch.bind(window);let token=null,waiting=null;
  const getToken=()=>token?Promise.resolve(token):(waiting=waiting||native('/api/csrf').then(r=>r.json()).then(d=>{token=d.token;waiting=null;return token}));
  window.fetch=async(url,opts={})=>{
    const method=String(opts.method||'GET').toUpperCase();
    if(typeof url!=='string'||!url.startsWith('/api/')||method==='GET')return native(url,opts);
    const send=async()=>native(url,{...opts,credentials:'same-origin',headers:{...(opts.headers||{}),'X-CSRF-Token':await getToken()}});
    let r=await send();
    if(r.status===403){const d=await r.clone().json().catch(()=>({}));if(d.csrf){token=null;r=await send()}}
    if(r.ok&&/^\/api\/(login|register|verify-email)$/.test(url)){const d=await r.clone().json().catch(()=>({}));if(d.csrf)token=d.csrf}
    if(url==='/api/logout')token=null;
    return r;
  };
})();

/* ---------- 2. api helper: returns the data, or throws an ApiError with a readable message ---------- */
class ApiError extends Error{constructor(message,status,data){super(message);this.status=status;this.data=data}}
const api=(()=>{
  const call=async(method,url,body)=>{
    let r;
    try{r=await fetch(url,{method,headers:body!==undefined?{'Content-Type':'application/json'}:{},body:body!==undefined?JSON.stringify(body):undefined})}
    catch(e){throw new ApiError('Cannot reach the server. Is it running?',0)}
    const data=await r.json().catch(()=>null);
    if(r.status===401&&!/^\/api\/(login|register)$/.test(url)&&!/^(login|signup)/.test(PAGE)){location.href='login.html';throw new ApiError('Please log in again',401)}
    if(r.status===401)throw new ApiError((data&&data.error)||'Please log in',401)
    if(!r.ok)throw new ApiError((data&&data.error)||'Something went wrong. Please try again.',r.status,data);
    return data;
  };
  return {get:u=>call('GET',u),post:(u,b={})=>call('POST',u,b),put:(u,b={})=>call('PUT',u,b),patch:(u,b={})=>call('PATCH',u,b),del:u=>call('DELETE',u)};
})();

/* ---------- 3. utilities ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN');
const initials=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
const COLORS=['#0f766e','#f97316','#134e4a','#16a34a','#64748b'];
const colorFor=id=>COLORS[Math.abs(Number(id)||0)%COLORS.length];
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dateOf=iso=>new Date(iso+'T00:00:00');
const fmtDate=iso=>{const d=dateOf(iso);return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`};
const addDaysIso=(iso,n)=>{const d=dateOf(iso);d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const todayIso=()=>addDaysIso(new Date().toISOString().slice(0,10),0);
const rangeText=(start,days)=>days>1?`${fmtDate(start)} to ${fmtDate(addDaysIso(start,days-1))}`:fmtDate(start);
const el=id=>document.getElementById(id);
const toast=el('toast');let toastTimer;
function showToast(msg){if(!toast)return;toast.textContent=msg;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,2600)}
const emptyHtml=(text,link)=>`<p class="g" style="white-space:normal;padding:8px 0">${esc(text)}${link?` <a class="link" href="${link[1]}">${esc(link[0])}</a>`:''}</p>`;
/* An error is shown where the data would be, with a Retry button. Sample data is never shown instead. */
function showError(target,err,retry){
  const box=typeof target==='string'?el(target):target;if(!box)return;
  box.innerHTML=`<div style="background:#fee2e2;color:#b91c1c;border-radius:12px;padding:14px;font-size:13px;white-space:normal"><b>Could not load this.</b> ${esc(err&&err.message||err)}${retry?' <button class="retry" style="margin-left:8px;padding:6px 12px">Retry</button>':''}</div>`;
  if(retry){const b=box.querySelector('.retry');if(b)b.onclick=retry}
}
const tableHtml=(cols,rows)=>`<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px"><thead><tr>${cols.map(h=>`<th style="text-align:left;padding:10px 12px;background:#f4f7f7;color:#64748b;font-weight:600;white-space:nowrap">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td style="padding:12px;border-top:1px solid #e2e8f0;vertical-align:middle">${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const ago=at=>{const m=Math.max(0,Math.round((Date.now()-new Date(at))/6e4));return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const confirmDelete=msg=>window.confirm(msg);

/* ---------- 4. layout ---------- */
const PAGE=location.pathname.split('/').pop()||'login.html';
const ROLE=PAGE.startsWith('guide-')?'guide':PAGE.startsWith('admin-')?'admin':'traveler';
const MENU={
  traveler:{'Dashboard':'dashboard.html','Plan a Trip':'plan-trip.html','Companions':'companions.html','Messages':'messages.html','Tour Guides':'tour-guides.html','Itinerary & Map':'itinerary.html','Budget Tracker':'budget.html','Trip Reports':'trip-report.html'},
  guide:{'Dashboard':'guide-dashboard.html','Booking Requests':'guide-bookings.html','My Profile':'guide-profile.html','Messages':'guide-messages.html','Earnings':'guide-earnings.html','Reviews':'guide-reviews.html'},
  admin:{'Dashboard':'admin-dashboard.html','Users':'admin-approvals.html?tab=users','Guide Approvals':'admin-approvals.html','Tourism Database':'admin-tourism.html','Bookings':'admin-bookings.html','Reports':'admin-reports.html'}};
const ACCOUNT={traveler:'profile.html',guide:'guide-account.html',admin:'admin-account.html'};
const ROLE_LABEL={traveler:'Traveler',guide:'Tour Guide',admin:'Administrator'};
const EXTRA={'Sign up':'signup.html','Log in':'login.html'};
function go(name){const url=MENU[ROLE][name]||EXTRA[name];if(url)location.href=url}
const bindGo=(root=document)=>root.querySelectorAll('[data-go]').forEach(e=>e.onclick=()=>go(e.dataset.go));

/* The signed-in person, loaded once. Pages use `await me()` for the name; nothing is typed into the code. */
let mePromise=null;
const me=()=>mePromise=mePromise||api.get('/api/me');

function buildNav(){
  const nav=el('nav');if(!nav)return;
  const links=Object.keys(MENU[ROLE]).map(n=>`<a ${n===nav.dataset.active?'class="on"':''} data-go="${esc(n)}">${esc(n)}</a>`).join('');
  nav.innerHTML=`<p style="font:700 20px Inter;color:#134e4a;padding:0 0 24px 6px">TravelMate</p>${links}
  <div style="margin-top:auto;display:flex;gap:10px;align-items:center;background:#f4f7f7;border-radius:12px;padding:12px"><span class="av me-av" style="width:36px;height:36px;background:${colorFor(1)}">…</span><div><a class="me-name" href="${ACCOUNT[ROLE]}" title="My account" style="font-weight:600;font-size:13px;display:block;color:inherit;text-decoration:none">Loading…</a><p class="g" style="font-size:12px">${ROLE_LABEL[ROLE]} · <span id="logout" class="link" style="cursor:pointer">Log out</span></p></div></div>`;
  me().then(u=>{nav.querySelector('.me-av').textContent=initials(u.name);nav.querySelector('.me-av').style.background=colorFor(u.id);nav.querySelector('.me-name').textContent=u.name}).catch(()=>{nav.querySelector('.me-name').textContent='Not signed in'});
  el('logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'}).catch(()=>{});location.href='login.html'};
}
function buildTop(){
  const top=el('top');if(!top)return;
  top.className='line';
  top.innerHTML=`<div><p id="top-title" style="font-size:28px;font-weight:700;margin-bottom:4px">${esc(top.dataset.title)}</p><p id="top-sub" class="g">${esc(top.dataset.sub||'')}</p></div>
  <div class="line" style="position:relative"><input id="search" placeholder="Search destinations…" autocomplete="off" style="width:280px;padding:10px 14px;font-size:13px"><button id="bell" style="position:relative;width:56px;height:40px;padding:0;border-radius:8px;font-size:12px;color:#0f1729">Alerts</button></div>`;
}
const setTitle=(title,sub)=>{if(title!==undefined&&el('top-title'))el('top-title').textContent=title;if(sub!==undefined&&el('top-sub'))el('top-sub').textContent=sub};

function fit(){
  const root=el('page')||el('dash');if(!root)return;
  const s=document.documentElement.clientWidth/1440;root.style.transform=`scale(${s})`;document.body.style.height=root.offsetHeight*s+'px';
}
addEventListener('resize',fit);

/* Alerts bell: waiting requests and replies for the signed-in person */
async function buildBell(){
  const bell=el('bell');if(!bell)return;
  bell.style.position='relative';
  const box=document.createElement('div');box.hidden=true;
  box.style.cssText='position:absolute;right:0;top:48px;width:300px;z-index:50;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:10px;box-shadow:0 8px 24px rgba(0,0,0,.12);text-align:left;font-weight:400;white-space:normal';
  bell.append(box);
  try{
    const list=await api.get('/api/notifications');
    if(list.length)bell.insertAdjacentHTML('beforeend',`<span style="position:absolute;top:-6px;right:-6px;background:#f97316;color:#fff;border-radius:9px;font-size:11px;padding:1px 6px">${list.length}</span>`);
    box.innerHTML=list.length?list.map(n=>`<a href="${n.href}" style="display:block;padding:10px;border-radius:8px;color:#0f172a;text-decoration:none;font-size:13px;white-space:normal">${esc(n.text)}</a>`).join(''):'<p style="padding:10px;color:#64748b;font-size:13px;white-space:normal">No new alerts</p>';
  }catch(e){box.innerHTML=`<p style="padding:10px;color:#b91c1c;font-size:13px;white-space:normal">${esc(e.message)}</p>`}
  bell.onclick=e=>{if(!e.target.closest('a'))box.hidden=!box.hidden};
  document.addEventListener('click',e=>{if(!bell.contains(e.target))box.hidden=true});
}

/* Destination search: our featured destinations (by name, region, interest or famous attraction) then any city worldwide */
function buildSearch(){
  const input=el('search');if(!input)return;
  const base=ROLE==='guide'?'guide-explore.html':ROLE==='admin'?'admin-explore.html':'explore.html';
  const match=(d,q)=>[d.name,d.region,...d.tags,...d.sights].some(x=>x.toLowerCase().includes(q));
  let featured=null;const box=document.createElement('div');box.hidden=true;
  box.style.cssText='position:absolute;z-index:60;width:340px;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.12);text-align:left;white-space:normal;top:46px;left:0';
  input.parentElement.append(box);
  const find=q=>(featured||[]).filter(d=>match(d,q.toLowerCase()));
  const show=async()=>{
    if(!featured){try{featured=(await api.get('/api/destinations')).list}catch(e){featured=[]}}
    const q=input.value.trim();if(!q){box.hidden=true;return}
    const hits=find(q).slice(0,6),world=q.length>=2?await api.get('/api/places?q='+encodeURIComponent(q)).catch(()=>[]):[],known=new Set(hits.map(d=>d.name.toLowerCase())),more=world.filter(p=>!known.has(p.name.toLowerCase())).slice(0,5);
    const row=(href,main,sub)=>`<a href="${href}" style="display:block;padding:9px 10px;border-radius:8px;color:#0f172a;text-decoration:none;font-size:13px"><b>${esc(main)}</b> <span style="color:#64748b">${esc(sub)}</span></a>`;
    box.innerHTML=hits.map(d=>{const s=d.sights.find(x=>x.toLowerCase().includes(q.toLowerCase()));return row(`${base}?d=${encodeURIComponent(d.name)}`,d.name,'· '+d.region+(s?' · '+s:''))}).join('')
      +(more.length?'<p style="padding:6px 10px 2px;font-size:11px;color:#64748b">Worldwide</p>':'')+more.map(p=>row(`${base}?d=${encodeURIComponent(p.name)}&c=${encodeURIComponent(p.country)}&lat=${p.lat}&lng=${p.lng}&pop=${p.pop}`,p.name,'· '+p.country)).join('')
      +`<a href="${base}?q=${encodeURIComponent(q)}" style="display:block;padding:9px 10px;color:#0f766e;font-weight:600;font-size:13px;text-decoration:none">${hits.length||more.length?'See all results':'No match. Look up “'+esc(q)+'”'}</a>`;
    box.hidden=false;
  };
  input.oninput=show;input.onfocus=show;
  input.onkeydown=e=>{if(e.key!=='Enter'||!input.value.trim())return;const q=input.value.trim(),hits=find(q);
    location.href=hits.length===1?`${base}?d=${encodeURIComponent(hits[0].name)}`:hits.length?`${base}?q=${encodeURIComponent(q)}`:`${base}?d=${encodeURIComponent(q)}`};
  document.addEventListener('click',e=>{if(!box.contains(e.target)&&e.target!==input)box.hidden=true});
}

/* ---------- 5. map helper (OpenStreetMap tiles through Leaflet) ---------- */
const leafletReady=()=>window.L?Promise.resolve():new Promise((ok,no)=>{
  document.head.insertAdjacentHTML('beforeend','<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">');
  const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';s.onload=ok;s.onerror=()=>no(new Error('The map could not be loaded'));document.head.append(s)});
const maps=new WeakMap();
/* True when the line for this day follows real roads (older saved days may hold straight lines between the stops). */
function hasRoadRoute(day){
  const points=[...(day.start?[day.start]:[]),...day.stops],route=day.route||[];
  if(points.length<2)return true;
  if(route.length<2)return false;
  return !(route.length===points.length&&points.every((p,i)=>Math.abs(route[i][0]-p.lat)<1e-7&&Math.abs(route[i][1]-p.lng)<1e-7));
}
/* Draws numbered stops joined by the route line. `day` = {route:[[lat,lng]...], stops:[{name,lat,lng}]} */
async function drawMap(box,day,height){
  try{
    await leafletReady();
    if(maps.has(box))maps.get(box).remove();
    const road=hasRoadRoute(day);
    box.innerHTML=`<div style="width:100%"><div style="height:${height}px;border-radius:12px"></div>${road?'':'<p class="g small" style="padding:8px;white-space:normal">Road route unavailable. Only the places are shown.</p>'}</div>`;
    const map=L.map(box.firstChild.firstChild);maps.set(box,map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin',attribution:'© OpenStreetMap contributors'}).addTo(map);
    if(road&&day.route&&day.route.length>1)L.polyline(day.route,{color:'#0f766e',weight:4}).addTo(map);
    day.stops.forEach((s,i)=>L.marker([s.lat,s.lng],{icon:L.divIcon({className:'',html:`<div style="background:#f97316;color:#fff;border:2px solid #fff;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font:700 12px Inter">${i+1}</div>`,iconSize:[26,26]})}).bindTooltip(esc(s.name)).addTo(map));
    if(day.start)L.circleMarker([day.start.lat,day.start.lng],{radius:9,color:'#fff',weight:3,fillColor:'#2563eb',fillOpacity:1}).bindTooltip('Your current location').addTo(map);
    const points=[...day.stops.map(s=>[s.lat,s.lng]),...(day.start?[[day.start.lat,day.start.lng]]:[]),...(road?day.route||[]:[])];
    map.fitBounds(L.latLngBounds(points).pad(0.1),{maxZoom:16});
  }catch(e){box.innerHTML=`<p class="g" style="padding:16px;white-space:normal">${esc(e.message)}. The list of stops is still correct.</p>`}
}

if(!/^(login|signup)/.test(PAGE)){buildNav();buildTop();bindGo();buildBell();buildSearch()}
