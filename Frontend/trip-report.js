/* Trip report: built from the saved trip, itinerary, expenses, bookings and companions. Nothing is estimated or invented. */
let report=null;
async function load(){
  el('state').innerHTML='';
  try{
    const trips=await api.get('/api/trips?all=1'),trip=trips.find(t=>t.current);
    if(!trip){el('main').hidden=true;el('state').innerHTML=`<div class="card pad">${emptyHtml('You have no trip yet, so there is no report.',['Plan a trip','plan-trip.html'])}</div>`;setTitle(undefined,'No trip selected');fit();return}
    const [itinerary,summary,plan,bookings,people]=await Promise.all([api.get('/api/itinerary?saved=1'),api.get('/api/expenses/summary'),api.get('/api/expenses/plan').then(r=>r.plan),api.get('/api/bookings'),api.get('/api/companions')]);
    report={trip,days:itinerary.days||[],summary,plan,bookings,people};
    el('main').hidden=false;setTitle(undefined,`A summary of your ${trip.destination} trip, ready to export or share.`);
    render();
  }catch(e){el('main').hidden=true;showError('state',e,load);fit()}
}
const km=d=>d.stops.reduce((a,s)=>a+s.km,0),minutes=d=>d.stops.reduce((a,s)=>a+s.min,0);
const hm=m=>m>=60?`${Math.floor(m/60)} h ${m%60} min`:`${m} min`;
function render(){
  const {trip,days,summary,plan,bookings,people}=report;
  const places=days.reduce((a,d)=>a+d.stops.length,0),visited=days.reduce((a,d)=>a+d.stops.filter(s=>s.status==='visited').length,0),dist=days.reduce((a,d)=>a+km(d),0),time=days.reduce((a,d)=>a+minutes(d),0);
  el('r-title').textContent=trip.destination;
  el('r-meta').textContent=`${rangeText(trip.start,trip.days)} · ${trip.days} day${trip.days>1?'s':''} · ${trip.status}${days.length?' · shortest route through '+(places)+' places':''}`;
  const kpi=(l,v,s)=>`<div style="flex:1;background:#f4f7f7;border-radius:12px;padding:16px"><p class="g small">${l}</p><p style="font-size:20px;font-weight:700;color:#0f766e;margin-top:6px;white-space:normal">${v}</p>${s?`<p class="g small" style="white-space:normal;margin-top:4px">${s}</p>`:''}</div>`;
  el('kpis').innerHTML=kpi('Total budget',inr(trip.budget),`${inr(Math.round(trip.budget/trip.days))} per day`)+kpi('Distance',days.length?dist.toFixed(1)+' km':'—',days.length?hm(time)+' of travel':'No itinerary yet')
    +kpi('Places',days.length?`${visited} of ${places}`:'—',days.length?'visited so far':'Build your itinerary')+kpi('Spent',inr(summary.total),summary.remaining>=0?`${inr(summary.remaining)} remaining`:`${inr(-summary.remaining)} over budget`);
  el('table').innerHTML=days.length?`<div style="display:flex;gap:12px;padding:12px 16px;background:#f4f7f7;font-size:12px;color:#64748b;font-weight:600"><span style="width:60px">Day</span><span style="flex:1">Route, in visiting order</span><span style="width:120px;text-align:right">Distance · time</span></div>`
    +days.map(d=>`<div style="display:flex;gap:12px;padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px"><b style="width:60px;color:#0f766e">Day ${d.day}</b><span style="flex:1;white-space:normal;line-height:1.6">${d.stops.map((s,i)=>`${i+1}. ${esc(s.name)}${s.status==='visited'?' ✓':''}`).join(' → ')}</span><span style="width:120px;text-align:right;white-space:normal">${km(d).toFixed(1)} km · ${hm(minutes(d))}</span></div>`).join('')
    +`<div style="display:flex;gap:12px;padding:12px 16px;border-top:1px solid #e2e8f0;font-size:13px;font-weight:700"><span style="width:60px">Total</span><span style="flex:1"></span><span style="width:120px;text-align:right;white-space:normal">${dist.toFixed(1)} km · ${hm(time)}</span></div>`
    :`<div style="padding:16px">${emptyHtml('No itinerary has been saved for this trip yet.',['Build it on Itinerary & Map','itinerary.html'])}</div>`;
  const rows=CATS_LIST.map(n=>({n,spent:(summary.byCategory.find(c=>c.category===n)||{total:0}).total,planned:plan[n]||0})).filter(r=>r.spent||r.planned);
  el('budget').innerHTML=rows.length?rows.map(r=>{const base=r.planned||trip.budget,p=base?Math.min(100,Math.round(r.spent/base*100)):0;
    return `<div><div class="line small" style="margin-bottom:6px"><span>${esc(r.n)}</span><b>${inr(r.spent)}${r.planned?' of '+inr(r.planned):''}</b></div><div class="bar" style="height:8px"><i style="width:${p}%"></i></div></div>`}).join(''):emptyHtml('No expenses recorded for this trip yet.',['Add one','budget.html']);
  /* companions and guides linked to this trip */
  const mates=people.filter(p=>p.status==='accepted');
  el('mate').innerHTML=`<p style="font-size:14px;font-weight:700">Travel companions</p>`+(mates.length?mates.map(m=>`<div class="line"><span class="av" style="background:${colorFor(m.id)}">${esc(initials(m.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(m.name)}</p><p class="g small">${m.destination?esc(m.destination):'No trip yet'} · ${m.match}% match</p></div></div>`).join(''):emptyHtml('No companion connected yet.',['Find one','companions.html']));
  const endIso=addDaysIso(trip.start,trip.days-1),mine=bookings.filter(b=>(b.state==='accepted'||b.state==='completed')&&b.startIso<=endIso&&addDaysIso(b.startIso,b.days-1)>=trip.start);
  el('guide').innerHTML=`<p style="font-size:14px;font-weight:700">Guide bookings</p>`+(mine.length?mine.map(b=>`<div class="line"><span class="av" style="background:${colorFor(b.guideId)}">${esc(initials(b.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(b.name)}</p><p class="g small">${b.days} day${b.days>1?'s':''} from ${esc(b.start)} · ${inr(b.amount)}</p></div><span class="chip ok" style="align-self:center">${b.state==='completed'?'Completed':'Confirmed'}</span></div>`).join(''):emptyHtml('No confirmed guide for these dates.',['Find a guide','tour-guides.html']));
  /* map with a day picker */
  let shown=0;
  const paint=()=>{
    el('day-tabs').innerHTML=days.map((d,i)=>`<button class="${i===shown?'on':''}" data-i="${i}" style="padding:6px 14px;font-size:12px">Day ${d.day}</button>`).join('');
    el('day-tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{shown=+b.dataset.i;paint()});
    if(days.length)drawMap(el('map'),days[shown],200);
  };
  if(days.length)paint();else{el('day-tabs').innerHTML='';el('map').innerHTML='<p class="g">The route appears once you build your itinerary.</p>'}
  fit();
}
const CATS_LIST=['Stay','Guide booking','Food','Transport','Activities','Shopping','Other'];
el('pdf').onclick=()=>window.print();
el('share').onclick=async()=>{
  if(!report)return;const {trip,days,summary}=report;
  const text=[`${trip.destination}, ${rangeText(trip.start,trip.days)}`,`Budget ${inr(trip.budget)}, spent ${inr(summary.total)}`,...days.map(d=>`Day ${d.day}: ${d.stops.map(s=>s.name).join(' → ')}`)].join('\n');
  try{await navigator.clipboard.writeText(text);showToast('Trip summary copied. Paste it anywhere to share.')}catch(e){window.prompt('Copy your trip summary:',text)}
};
load();
