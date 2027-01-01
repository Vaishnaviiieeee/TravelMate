/* Itinerary: the saved itinerary of the current trip. Every change is saved in MySQL straight away. */
let data=null,day=1,weather=null,busy=false;
const mins=m=>m>=60?`${Math.floor(m/60)} hr ${m%60} min`:`${m} min`;

async function load(keepDay){
  el('timeline').innerHTML='<p class="g">Loading your itinerary… the first time this can take up to a minute.</p>';
  el('state').innerHTML='';
  try{
    data=await api.get('/api/itinerary');
    if(!data.trip){el('main').hidden=true;el('state').innerHTML=`<div class="card pad">${emptyHtml('You have no trip yet.',['Plan a trip','plan-trip.html'])}</div>`;setTitle(undefined,'No trip selected');fit();return}
    el('main').hidden=false;
    if(!keepDay||day>data.trip.days)day=1;
    setTitle(undefined,`${data.trip.destination} · ${rangeText(data.trip.start,data.trip.days)} · ${data.custom?'your chosen places':'suggested places'}, distances from OpenStreetMap`);
    render();
    if(!weather)api.get('/api/weather').then(w=>{weather=w;renderStats()}).catch(()=>{weather={none:true};renderStats()});
  }catch(e){el('main').hidden=true;showError('state',e,()=>load(keepDay));fit()}
}

const dayData=n=>(data.days.find(d=>d.day===n))||{day:n,route:[],stops:[]};

function render(){
  const t=data.trip,d=dayData(day);
  el('days').innerHTML=Array.from({length:Math.min(t.days,14)},(_,i)=>`<button class="${i+1===day?'on':''}" data-day="${i+1}">Day ${i+1}</button>`).join('');
  el('days').querySelectorAll('button').forEach(b=>b.onclick=()=>{day=+b.dataset.day;render()});

  const options=n=>Array.from({length:Math.min(t.days,14)},(_,i)=>`<option value="${i+1}" ${i+1===n?'selected':''}>Day ${i+1}</option>`).join('');

  const road=hasRoadRoute(d),legs=d.stops.length+(d.start?1:0)>1;

  el('timeline').innerHTML=`<div class="line" style="padding-bottom:14px"><p style="font-size:16px;font-weight:700">Day ${day} · ${fmtDate(addDaysIso(t.start,day-1))}</p><span class="chip">${d.stops.length} stop${d.stops.length===1?'':'s'}</span></div>`
    +(road||!d.stops.length?'':'<p class="small" style="color:#b91c1c;padding-bottom:10px;white-space:normal">Road route unavailable, so distances and times are not shown. Try “Optimize this day” or move a stop to retry.</p>')
    +(d.stops.length?d.stops.map((s,i)=>`
    ${road&&i===0&&d.start?`<div class="small" style="padding:0 0 8px 38px;color:#0f766e;font-weight:500">${mins(s.min)} · ${s.km} km from your current location</div>`:''}
    ${road&&i>0?`<div class="small" style="padding:8px 0 8px 38px;color:#0f766e;font-weight:500">${mins(s.min)} · ${s.km} km from the previous stop</div>`:''}
    <div style="display:flex;gap:12px;align-items:flex-start"><span class="av" style="width:26px;height:26px;background:#f97316;font-size:12px;flex:none">${i+1}</span>
      <div style="flex:1;min-width:0;background:${s.status==='visited'?'#dcfce7':'#f4f7f7'};border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px">
        <p style="font-size:14px;font-weight:600;white-space:normal">${esc(s.name)}</p>
        <p class="g small" style="white-space:normal">${[s.cat,s.addr,s.dur?s.dur+' hrs':'',s.fee!==null&&s.fee!==undefined?(s.fee?inr(s.fee)+' entry':'Free'):(s.paid?'Entry fee':'')].filter(Boolean).map(esc).join(' · ')}</p>
        <input data-notes="${s.id}" value="${esc(s.notes)}" placeholder="Add a note" maxlength="500" style="padding:8px 10px;font-size:12px">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <label class="small" style="display:flex;gap:4px;align-items:center;cursor:pointer"><input type="checkbox" data-visit="${s.id}" ${s.status==='visited'?'checked':''} style="width:16px;height:16px;padding:0">Visited</label>
          <button data-up="${s.id}" ${i===0?'disabled':''} style="padding:4px 10px" title="Move up">↑</button><button data-down="${s.id}" ${i===d.stops.length-1?'disabled':''} style="padding:4px 10px" title="Move down">↓</button>
          <select data-day-of="${s.id}" style="padding:4px;border-radius:8px;border:1px solid #e2e8f0">${options(day)}</select>
          <button data-rm="${s.id}" style="padding:4px 10px;color:#dc2626">Remove</button></div></div></div>`).join('')
      :emptyHtml('Nothing planned for this day yet. Add places below.'));

  const run=(fn,msg)=>async()=>{if(busy)return;busy=true;try{await fn();if(msg)showToast(msg);await load(true)}catch(e){showToast(e.message)}busy=false};
  const T=el('timeline');

  T.querySelectorAll('[data-visit]').forEach(c=>c.onchange=run(()=>api.patch(`/api/itinerary/items/${c.dataset.visit}`,{status:c.checked?'visited':'planned'})));
  T.querySelectorAll('[data-notes]').forEach(i=>i.onchange=run(()=>api.patch(`/api/itinerary/items/${i.dataset.notes}`,{notes:i.value.trim()}),'Note saved'));
  T.querySelectorAll('[data-up]').forEach(b=>b.onclick=run(()=>api.patch(`/api/itinerary/items/${b.dataset.up}`,{position:d.stops.findIndex(s=>s.id==b.dataset.up)-1})));
  T.querySelectorAll('[data-down]').forEach(b=>b.onclick=run(()=>api.patch(`/api/itinerary/items/${b.dataset.down}`,{position:d.stops.findIndex(s=>s.id==b.dataset.down)+1})));
  T.querySelectorAll('[data-day-of]').forEach(s=>s.onchange=run(()=>api.patch(`/api/itinerary/items/${s.dataset.dayOf}`,{day:+s.value}),'Moved to day '+s.value));
  T.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{if(confirmDelete('Remove this place from your itinerary?'))run(()=>api.del(`/api/itinerary/items/${b.dataset.rm}`),'Removed')()});

  const km=d.stops.reduce((a,s)=>a+s.km,0);
  el('saved').textContent=road&&legs?`${km.toFixed(1)} km`:'';el('saved').hidden=!(road&&legs);

  if(d.stops.length)drawMap(el('map'),d,340);
  else el('map').innerHTML='<p class="g" style="padding:16px">The map appears when this day has places.</p>';

  renderStats();renderPicker();fit();
}

function renderStats(){
  if(!data||!data.trip)return;
  const d=dayData(day),km=d.stops.reduce((a,s)=>a+s.km,0),min=d.stops.reduce((a,s)=>a+s.min,0),known=d.stops.filter(s=>s.fee!==null&&s.fee!==undefined),fees=known.reduce((a,s)=>a+s.fee,0);
  const w=weather&&weather.days&&weather.days[day-1],wText=!weather?'Loading…':w?`${w.max}°C · ${w.label}${weather.mode==='typical'?' (typical)':''}`:'Not available';
  el('stats').innerHTML=[['Total distance',hasRoadRoute(d)?km.toFixed(1)+' km':'Unavailable'],['Travel time',hasRoadRoute(d)?mins(min):'Unavailable'],['Known entry fees',known.length?inr(fees):'—'],['Weather',wText]]
    .map(([l,v])=>`<div class="card pad" style="flex:1;padding:14px 16px;gap:2px"><p class="g small">${l}</p><p style="font-size:14px;font-weight:700;white-space:normal">${v}</p></div>`).join('');
}

el('reopt').onclick=async()=>{
  const d=dayData(day);if(d.stops.length<3)return showToast('A day needs at least 3 places to reorder');
  const before=d.stops.reduce((a,s)=>a+s.km,0);
  try{
    await api.post(`/api/itinerary/days/${day}/optimize`);
    await load(true);
    const after=dayData(day).stops.reduce((a,s)=>a+s.km,0);
    showToast(before-after>0.05?`Shorter route found, saves ${(before-after).toFixed(1)} km`:'This day was already in the shortest order');
  }catch(e){showToast(e.message)}
};

/* ---------- choose places: search, tick any number, add to a day or to your list, then find the shortest route ---------- */

const picker={list:[],found:[],picked:new Set(),status:'',trip:null,loaded:false};
const keyOf=p=>p.name+'|'+Number(p.lat).toFixed(3)+'|'+Number(p.lng).toFixed(3);

async function loadPicker(){
  try{
    const r=await api.get('/api/trip/places');
    picker.list=r.places;picker.trip=r.trip;picker.loaded=true;
    if(picker.trip&&!picker.found.length)api.get('/api/explore?all=1&name='+encodeURIComponent(picker.trip.destination)).then(d=>{picker.found=d.places;renderPicker()}).catch(()=>{});
  }catch(e){picker.status=e.message}
  renderPicker();
}

function renderPicker(){
  const box=el('picker');
  if(!picker.loaded&&!picker.status){box.innerHTML='<p class="g">Loading…</p>';return}
  if(!picker.trip){box.innerHTML=emptyHtml('Plan a trip first, then choose the places you want to visit.',['Plan a trip','plan-trip.html']);return}

  const have=new Set(picker.list.map(keyOf)),results=picker.found.filter(p=>!have.has(keyOf(p)));
  const row=(p,lead,trail='')=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:10px 12px;gap:12px;justify-content:flex-start">${lead}<div style="flex:1;min-width:0"><p style="font-weight:600;white-space:normal">${esc(p.name)}</p><p class="g small" style="white-space:normal">${[p.cat,p.addr].filter(Boolean).map(esc).join(' · ')}</p></div>${trail}</div>`;

  box.innerHTML=`<p style="font-size:18px;font-weight:700">Choose places for your route · ${esc(picker.trip.destination)}</p>
    <p class="g" style="white-space:normal">Search for any place, tick as many as you like, then add them to Day ${day} or to your list. With 2 or more places in your list, “Find shortest route” plans every day for you.</p>
    <div class="line"><input id="pk-q" placeholder="Search a place or attraction, for example: City Palace" style="flex:1;padding:12px"><button id="pk-search">Search</button></div>
    ${picker.status?`<p style="color:#0f766e;font-size:13px;white-space:normal">${esc(picker.status)}</p>`:''}
    ${results.length?`<div style="display:flex;flex-direction:column;gap:8px"><div class="line"><b>Results · tick to choose</b><div style="display:flex;gap:10px"><button id="pk-day" ${picker.picked.size?'':'disabled'}>Add to Day ${day} (${picker.picked.size})</button><button class="primary" id="pk-list" ${picker.picked.size?'':'disabled'}>Add to my list (${picker.picked.size})</button></div></div>
      ${results.map(p=>row(p,`<input type="checkbox" data-k="${esc(keyOf(p))}" ${picker.picked.has(keyOf(p))?'checked':''} style="width:18px;height:18px;padding:0;flex:none">`)).join('')}</div>`:''}
    <div style="display:flex;flex-direction:column;gap:8px"><div class="line"><b>My list (${picker.list.length})</b><div style="display:flex;gap:10px"><button id="pk-clear" ${picker.list.length?'':'disabled'}>Clear list</button><button class="primary" id="pk-go" ${picker.list.length>1?'':'disabled'}>Find shortest route</button></div></div>
      ${picker.list.map((p,i)=>row(p,`<b style="color:#0f766e;width:22px">${i+1}</b>`,`<button data-rm-list="${i}" style="padding:6px 12px">Remove</button>`)).join('')||emptyHtml('Your list is empty. Search above to add places.')}</div>
    <p class="g small">Map data © OpenStreetMap contributors. “Find shortest route” replaces the current itinerary with your list.</p>`;

  const act=async(fn,status)=>{
    try{const r=await fn();picker.status=status||'';return r}
    catch(e){picker.status=e.message}
    renderPicker();
  };

  box.querySelectorAll('[data-k]').forEach(b=>b.onchange=()=>{b.checked?picker.picked.add(b.dataset.k):picker.picked.delete(b.dataset.k);renderPicker()});
  el('pk-search').onclick=search;
  el('pk-q').onkeydown=e=>{if(e.key==='Enter')search()};

  const chosen=()=>picker.found.filter(p=>picker.picked.has(keyOf(p)));

  if(el('pk-list'))el('pk-list').onclick=async()=>{
    const r=await act(()=>api.post('/api/trip/places',{add:chosen()}),'Added to your list.');
    if(r){picker.list=r.places;picker.picked=new Set()}
    renderPicker();
  };

  if(el('pk-day'))el('pk-day').onclick=async()=>{
    try{
      for(const p of chosen())await api.post('/api/itinerary/items',{day,place:p});
      picker.picked=new Set();picker.status='Added to Day '+day+'.';
      await load(true);
    }catch(e){picker.status=e.message;renderPicker()}
  };

  box.querySelectorAll('[data-rm-list]').forEach(b=>b.onclick=async()=>{
    const r=await act(()=>api.post('/api/trip/places',{remove:[+b.dataset.rmList]}));
    if(r)picker.list=r.places;
    renderPicker();
  });

  el('pk-clear').onclick=async()=>{
    if(!confirmDelete('Clear your list of places?'))return;
    const r=await act(()=>api.post('/api/trip/places',{clear:true}),'List cleared.');
    if(r)picker.list=[];
    renderPicker();
  };

  /* Get the user's real GPS location only after clicking Find shortest route. */
  el('pk-go').onclick=async()=>{
    if(!confirmDelete('Replace the current itinerary with the shortest route from your current location?'))return;

    if(!navigator.geolocation){
      picker.status='GPS is not supported by this browser.';
      renderPicker();
      return;
    }

    const button=el('pk-go');
    button.disabled=true;
    button.textContent='Getting your location...';

    navigator.geolocation.getCurrentPosition(async position=>{
      const start={
        lat:position.coords.latitude,
        lng:position.coords.longitude
      };

      button.textContent='Finding the shortest route...';

      try{
        await api.post('/api/trips/route',{start});
        picker.status=`Route starts at your current location (accuracy about ${Math.round(position.coords.accuracy)} m). Stop order is exact for up to 8 stops per day and approximate above that.`;
        await load();
        showToast(picker.status);
        window.scrollTo(0,0);
      }catch(e){
        picker.status=e.message;
        renderPicker();
      }
    },error=>{
      const messages={
        1:'Location permission denied. Allow location access and try again.',
        2:'Your current location could not be determined. Please try again.',
        3:'Location request timed out. Please try again.'
      };
      picker.status=messages[error.code]||'Unable to get your current location.';
      renderPicker();
    },{
      enableHighAccuracy:true,
      timeout:15000,
      maximumAge:0
    });
  };
}

async function search(){
  const q=el('pk-q').value.trim();
  if(q.length<2)return;
  picker.status='Searching…';
  renderPicker();
  try{
    const r=await api.post('/api/place-search',{q,near:picker.trip?picker.trip.destination:''});
    picker.found=r;
    picker.status=r.length?'':'No places found. Try another name.';
  }catch(e){picker.status=e.message}
  renderPicker();
  el('pk-q').value=q;
}

el('add').onclick=()=>el('picker').scrollIntoView({behavior:'smooth'});
load();
loadPicker();
