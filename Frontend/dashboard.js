/* Dashboard: everything comes from the server. Each block loads on its own, so one failure never hides the rest. */
const safe=url=>api.get(url).catch(error=>({__error:error}));
const failed=x=>x&&x.__error;
const statCard=([label,value,sub,color])=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px;font-weight:500">${label}</p><p style="font-size:28px;font-weight:700">${value}</p><p style="font-size:12px;font-weight:500;color:${color};white-space:normal">${sub}</p></div>`;
const daysUntil=iso=>Math.round((dateOf(iso)-dateOf(todayIso()))/864e5);
const STATUS_LABEL={planned:'Planned',ongoing:'Ongoing',completed:'Completed',cancelled:'Cancelled'};
let showAll=false,destinations=null;

async function load(){
  const [trips,summary,people,bookings,itinerary]=await Promise.all([safe('/api/trips'),safe('/api/expenses/summary'),safe('/api/companions'),safe('/api/bookings'),safe('/api/itinerary?saved=1')]);
  renderStats(trips,summary,people,bookings);
  renderTripCard(trips,summary,itinerary);
  renderTrips(trips);
  renderPeople(people);
  renderChecklist(trips,summary,people,bookings);
  fit();
}

function renderStats(trips,summary,people,bookings){
  const cards=[];
  if(failed(trips))cards.push(['Upcoming trips','—','Could not load trips','#b91c1c']);
  else{const cur=trips[0];cards.push(['Upcoming trips',trips.length,cur?`Current: ${esc(cur.destination)} ${daysUntil(cur.start)>0?'in '+daysUntil(cur.start)+' days':'· in progress or starts today'}`:'No trips yet','#0f766e'])}
  if(failed(summary))cards.push(['Budget','—','Could not load the budget','#b91c1c']);
  else cards.push(['Trip budget',inr(summary.budget),summary.budget?`${inr(summary.total)} spent · ${Math.round(summary.total/summary.budget*100)}% used`:'Plan a trip to set a budget','#f97316']);
  if(failed(people))cards.push(['Companion requests','—','Could not load requests','#b91c1c']);
  else{const waiting=people.filter(p=>p.status==='pending'&&!p.sent).length,joined=people.filter(p=>p.status==='accepted').length;cards.push(['Companion requests',waiting,`${joined} connected`,'#0f766e'])}
  if(failed(bookings))cards.push(['Guide bookings','—','Could not load bookings','#b91c1c']);
  else{const active=bookings.filter(b=>b.active),last=bookings[0];cards.push(['Guide bookings',active.length,last?`Latest: ${esc(last.state)}`:'No bookings yet','#16a34a'])}
  el('stats').innerHTML=cards.map(statCard).join('');
}

function renderTripCard(trips,summary,itinerary){
  const box=el('trip-card');
  if(failed(trips)){showError(box,trips.__error,load);return}
  const t=trips[0];
  if(!t){box.innerHTML=`<div style="flex:1;padding:28px;display:flex;flex-direction:column;gap:12px"><p style="font-size:20px;font-weight:700">No trip planned yet</p><p class="g" style="white-space:normal">Choose a destination, dates and a budget and TravelMate will build your itinerary.</p><div><a href="plan-trip.html"><button class="primary">Plan a trip</button></a></div></div>`;return}
  const spent=failed(summary)?0:summary.total,pct=t.budget?Math.min(100,Math.round(spent/t.budget*100)):0;
  box.innerHTML=`<div style="flex:1;padding:28px;display:flex;flex-direction:column;gap:14px"><span class="chip" style="background:#ffedd5;color:#f97316">Current trip</span>
    <p style="font-size:26px;font-weight:700;white-space:normal">${esc(t.destination)}</p><p class="g" style="white-space:normal">${rangeText(t.start,t.days)} · ${t.days} day${t.days>1?'s':''} · ${STATUS_LABEL[t.status]}</p>
    <div style="width:300px;font-size:13px"><div class="line" style="margin-bottom:8px"><b style="font-weight:500">Budget used</b><b style="color:#0f766e;font-weight:600">${inr(spent)} / ${inr(t.budget)}</b></div><div class="bar" style="height:8px"><i style="width:${pct}%"></i></div></div>
    <div style="display:flex;gap:12px"><a href="itinerary.html"><button class="primary">View itinerary</button></a><a href="plan-trip.html?trip=${t.id}"><button>Edit plan</button></a></div></div>
    <div id="trip-map" style="width:340px;flex:none;background:#f4f7f7;display:flex;align-items:center;justify-content:center;text-align:center;padding:16px"></div>`;
  const map=el('trip-map');
  if(failed(itinerary))map.innerHTML=`<p class="g" style="white-space:normal">${esc(itinerary.__error.message)}</p>`;
  else if(!itinerary.days||!itinerary.days.length)map.innerHTML='<p class="g" style="white-space:normal">Open Itinerary &amp; Map to build your route and see it here.</p>';
  else{map.style.padding='0';drawMap(map,itinerary.days[0],250)}
}

function renderTrips(trips){
  const box=el('trips');
  if(failed(trips)){showError(box,trips.__error,load);return}
  box.innerHTML=`<p style="font-size:16px;font-weight:700">My trips</p>`+(trips.length?trips.map(t=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:12px;gap:12px;flex-wrap:wrap"><div style="flex:1;min-width:180px"><p style="font-weight:600;white-space:normal">${esc(t.destination)}${t.current?' <span class="chip ok" style="margin-left:6px">Current</span>':''}</p><p class="g small" style="white-space:normal">${rangeText(t.start,t.days)} · ${inr(t.budget)}</p></div>
    <select data-status="${t.id}" style="padding:8px;border-radius:8px;border:1px solid #e2e8f0">${Object.entries(STATUS_LABEL).map(([k,v])=>`<option value="${k}" ${t.status===k?'selected':''}>${v}</option>`).join('')}</select>
    ${t.current?'':`<button data-open="${t.id}" style="padding:8px 14px">Open</button>`}<a href="plan-trip.html?trip=${t.id}"><button style="padding:8px 14px">Edit</button></a><button data-del="${t.id}" style="padding:8px 14px;color:#dc2626">Delete</button></div>`).join(''):emptyHtml('You have no upcoming trips.',['Plan one','plan-trip.html']));
  box.querySelectorAll('[data-status]').forEach(s=>s.onchange=()=>change(()=>api.put(`/api/trips/${s.dataset.status}`,{status:s.value}),'Trip status updated'));
  box.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>change(()=>api.post(`/api/trips/${b.dataset.open}/activate`),'Trip opened'));
  box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
    if(confirmDelete('Delete this trip? Its itinerary, saved places and expenses will be deleted too. This cannot be undone.'))change(()=>api.del(`/api/trips/${b.dataset.del}`),'Trip deleted')});
}
async function change(action,message){try{await action();showToast(message);await load()}catch(e){showToast(e.message)}}

function renderPeople(people){
  const box=el('people');
  if(failed(people)){showError(box,people.__error,load);return}
  const top=people.filter(p=>p.status!=='declined').slice(0,3);
  box.innerHTML=top.length?top.map(p=>`<div class="line" style="cursor:pointer" onclick="location.href='companions.html'"><span class="av" style="background:${colorFor(p.id)}">${esc(initials(p.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(p.name)}</p><p class="g" style="font-size:12px;white-space:normal">${p.destination?esc(p.destination)+' · '+esc(p.start):'No trip planned yet'}</p></div>${p.match?`<span class="chip" style="background:#dcfce7;color:#16a34a;align-self:center">${p.match}% match</span>`:''}</div>`).join(''):emptyHtml('No other travelers to show yet.');
}

function renderChecklist(trips,summary,people,bookings){
  const box=el('checks');
  if(failed(trips)||failed(summary)||failed(people)||failed(bookings)){showError(box,'Some information could not be loaded.',load);return}
  const incoming=people.filter(p=>p.status==='pending'&&!p.sent),linked=people.some(p=>p.status==='accepted');
  const guide=bookings.find(b=>b.state==='accepted'||b.state==='completed'),waiting=bookings.some(b=>b.state==='pending');
  const items=[
    [trips.length>0,trips.length?'Trip planned':'Plan your trip','plan-trip.html'],
    [!!guide,guide?`Guide confirmed: ${guide.name}`:waiting?'Waiting for your guide to reply':'Book a local guide','tour-guides.html'],
    [!incoming.length&&linked,incoming.length?`Reply to ${incoming.length} companion request(s)`:linked?'Connected with a companion':'Find a travel companion','companions.html'],
    [summary.total>0,summary.total>0?'Spending is being tracked':'Add your first expense','budget.html']];
  box.innerHTML=items.map(([done,text,href])=>`<div style="display:flex;gap:10px;align-items:center;cursor:pointer" onclick="location.href='${href}'"><span style="width:20px;height:20px;border-radius:6px;flex:none;border:1px solid ${done?'#0f766e':'#e2e8f0'};background:${done?'#0f766e':'#fff'};color:#fff;font-size:13px;text-align:center;line-height:18px">${done?'✓':''}</span><p class="${done?'':'g'}" style="white-space:normal">${esc(text)}</p></div>`).join('');
}

/* Destination suggestions with photos, ranked by the traveler's interests */
function renderRecs(){
  const box=el('recs');
  if(!destinations){return}
  const list=showAll?destinations.list:destinations.list.slice(0,3);
  box.innerHTML=list.map((d,i)=>{
    const why=d.matched.length?'Matches your interest in '+d.matched.map(esc).join(', '):'Popular with travelers';
    const link='plan-trip.html?dest='+encodeURIComponent(d.name+', '+d.country)+'&tags='+encodeURIComponent(d.matched.join(','));
    return `<div class="card" style="flex:1;min-width:200px;max-width:${showAll?'31%':'none'}"><div style="height:130px;background:${COLORS[i%5]}">${d.photo?`<img src="${esc(d.photo)}" alt="${esc(d.name)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="width:100%;height:130px;object-fit:cover;display:block" onerror="this.remove()">`:''}</div>
      <div style="padding:14px;display:flex;flex-direction:column;gap:6px;white-space:normal"><p style="font-size:15px;font-weight:700;white-space:normal">${esc(d.name)} <span class="g" style="font-weight:400;font-size:12px">· ${esc(d.region)}</span></p>
      <p class="g" style="font-size:12px;white-space:normal;line-height:1.5">${esc(d.blurb||d.sights.join(', '))}</p><p style="font-size:12px;color:#0f766e;font-weight:600;white-space:normal">${why} · Best: ${esc(d.best)}</p>
      <p class="g" style="font-size:12px;white-space:normal">Famous for: ${d.sights.map(esc).join(', ')}</p>
      <div style="display:flex;gap:14px"><a href="${link}" class="link" style="font-size:13px;text-decoration:none">Plan a trip →</a><a href="explore.html?d=${encodeURIComponent(d.name)}" class="link" style="font-size:13px;text-decoration:none">Explore</a></div></div></div>`}).join('');
  fit();
}
async function loadRecs(tries=0){
  try{destinations=await api.get('/api/destinations');renderRecs();
    if(destinations.pending&&tries<8)setTimeout(()=>loadRecs(tries+1),4000); // photos still arriving
  }catch(e){showError('recs',e,()=>loadRecs())}
}
el('see-all').onclick=()=>{showAll=!showAll;el('see-all').textContent=showAll?'Show less':'See all';renderRecs()};

me().then(u=>{const h=new Date().getHours();setTitle(`${h<12?'Good morning':h<17?'Good afternoon':'Good evening'}, ${u.name.split(' ')[0]}`)}).catch(()=>setTitle('Dashboard'));
load();loadRecs();
