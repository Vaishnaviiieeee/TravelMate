/* Tour guides: only approved guides are listed. Bookings are checked and saved by the server. */
let guides=[],selected=null,trip=null,mine=[];
el('modal').hidden=true;
const closeModal=()=>el('modal').hidden=true;el('modal').onclick=e=>{if(e.target===el('modal'))closeModal()};
const langsOf=g=>String(g.languages||'').split(',').map(s=>s.trim()).filter(Boolean);
const specsOf=g=>String(g.specialty||'').split(',').map(s=>s.trim()).filter(Boolean);

async function load(){
  el('state').innerHTML='';
  try{
    [guides,mine]=await Promise.all([api.get('/api/guides'),api.get('/api/bookings')]);
    trip=(await api.get('/api/trips?all=1').catch(()=>[])).find(t=>t.current)||null;
    const opts=(sel,list)=>{const keep=el(sel).value;el(sel).innerHTML=el(sel).options[0].outerHTML+[...new Set(list)].sort().map(x=>`<option ${x===keep?'selected':''}>${esc(x)}</option>`).join('')};
    opts('f-lang',guides.flatMap(langsOf));opts('f-spec',guides.flatMap(specsOf));
    if(selected)selected=guides.find(g=>g.id===selected.id)||null;
    renderGuides();renderBooking();renderMine();
  }catch(e){el('guides').innerHTML='';showError('state',e,load);fit()}
}
function renderGuides(){
  const city=el('f-city').value.trim().toLowerCase(),lang=el('f-lang').value,spec=el('f-spec').value,max=Number(el('f-price').value)||0;
  const list=guides.filter(g=>(!city||String(g.city||'').toLowerCase().includes(city))&&(!lang||langsOf(g).includes(lang))&&(!spec||specsOf(g).includes(spec))&&(!max||(g.price||1800)<=max));
  el('guides').innerHTML=list.length?list.map(g=>`<div class="card" data-id="${g.id}" style="width:calc(50% - 10px);min-width:230px;${selected&&selected.id===g.id?'border-color:#0f766e;box-shadow:0 0 0 2px #0f766e':''}"><div style="height:56px;background:${colorFor(g.id)}"></div>
    <div style="padding:0 18px 18px;display:flex;flex-direction:column;gap:8px"><span class="av" style="width:52px;height:52px;font-size:18px;margin-top:-26px;border:3px solid #fff;background:${colorFor(g.id)}">${esc(initials(g.name))}</span>
    <p style="font-size:16px;font-weight:700;white-space:normal">${esc(g.name)}</p><p class="g small" style="white-space:normal">${[g.city,g.specialty].filter(Boolean).map(esc).join(' · ')||'Local guide'}</p>
    <p class="small">${g.reviews?`★ ${g.rating} <span class="g">(${g.reviews} review${g.reviews>1?'s':''})</span>`:'<span class="g">No reviews yet</span>'}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${langsOf(g).map(l=>`<span class="chip">${esc(l)}</span>`).join('')}</div>
    <p><b style="font-size:20px;color:#0f766e">${inr(g.price||1800)}</b> <span class="g small">/ day</span></p>${g.availability?`<p class="g small" style="white-space:normal">Available: ${esc(g.availability)}</p>`:''}
    <button class="primary" data-book="${g.id}">Book now</button><a href="messages.html?with=${g.id}"><button style="width:100%">Message</button></a></div></div>`).join('')
    :emptyHtml(guides.length?'No guides match these filters.':'No approved guides are available yet.');
  el('guides').querySelectorAll('[data-book]').forEach(b=>b.onclick=()=>{selected=guides.find(g=>g.id==b.dataset.book);renderGuides();renderBooking()});
  fit();
}
const activeWith=g=>mine.find(b=>b.guideId===g.id&&b.active);
function renderBooking(){
  const box=el('booking');
  if(!selected){box.innerHTML=emptyHtml('Choose “Book now” on a guide to set your dates.');return}
  const g=selected,price=g.price||1800,startDefault=trip&&trip.start>=todayIso()?trip.start:addDaysIso(todayIso(),1),act=activeWith(g);
  box.innerHTML=`<p style="font-size:16px;font-weight:700">Book ${esc(g.name)}</p>
    <label class="fld">Start date<input id="b-start" type="date" min="${todayIso()}" value="${startDefault}"></label>
    <div style="display:flex;gap:12px"><label class="fld" style="flex:1">Days<input id="b-days" type="number" min="1" max="60" value="${trip?Math.min(trip.days,60):1}"></label><label class="fld" style="flex:1">Travelers<input id="b-trav" type="number" min="1" max="50" value="1"></label></div>
    <div id="b-price" class="col" style="gap:8px"></div>
    <p id="b-err" style="color:#b91c1c;font-size:13px;white-space:normal" hidden></p>
    <button class="primary" id="b-confirm" ${act?'disabled':''}>${act?(act.state==='pending'?'Request sent · waiting for the guide':'Booked ✓'):'Confirm booking'}</button>
    <p class="g small" style="white-space:normal">The guide must accept your request before the booking is confirmed. You can cancel from “Your bookings”.</p>`;
  const price$=()=>{const d=Math.max(1,Math.round(Number(el('b-days').value)||1)),fee=g.serviceFee||0;
    el('b-price').innerHTML=`<div class="line small"><span class="g">${d} day${d>1?'s':''} × ${inr(price)}</span><b>${inr(d*price)}</b></div><div class="line small"><span class="g">Service fee</span><b>${inr(fee)}</b></div><div class="line" style="border-top:1px solid #e2e8f0;padding-top:8px"><b>Total</b><b style="font-size:18px;color:#0f766e">${inr(d*price+fee)}</b></div>`};
  price$();el('b-days').oninput=price$;
  el('b-confirm').onclick=async()=>{
    el('b-err').hidden=true;el('b-confirm').disabled=true;
    try{await api.post('/api/bookings',{guideId:g.id,start:el('b-start').value,days:Number(el('b-days').value),travelers:Number(el('b-trav').value)});showToast('Booking request sent');await load()}
    catch(e){el('b-err').textContent=e.message;el('b-err').hidden=false;el('b-confirm').disabled=false}};
}
const CHIP={pending:'warn',accepted:'ok',completed:'ok',declined:'',cancelled:''};
function renderMine(){
  el('mine').innerHTML=`<p style="font-size:16px;font-weight:700">Your bookings</p>`+(mine.length?mine.map(b=>`<div style="background:#f4f7f7;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px"><div class="line"><b>${esc(b.name)}</b><span class="chip ${CHIP[b.state]}" style="text-transform:capitalize">${esc(b.state)}</span></div>
    <p class="g small" style="white-space:normal">${esc(b.start)} · ${b.days} day${b.days>1?'s':''} · ${b.travelers} traveler${b.travelers>1?'s':''} · ${inr(b.amount)}</p>
    <div style="display:flex;gap:8px">${b.active?`<button data-cancel="${b.id}" style="padding:6px 12px;color:#dc2626">Cancel booking</button>`:''}${(b.state==='accepted'||b.state==='completed')?(b.myRating?`<span class="small">Your rating: ${'★'.repeat(b.myRating)}</span>`:`<button data-rate="${b.id}" style="padding:6px 12px">Rate guide</button>`):''}</div></div>`).join(''):emptyHtml('You have not booked a guide yet.'));
  el('mine').querySelectorAll('[data-cancel]').forEach(b=>b.onclick=async()=>{
    if(!confirmDelete('Cancel this booking request?'))return;
    try{await api.post(`/api/bookings/${b.dataset.cancel}/status`,{status:'cancelled'});showToast('Booking cancelled');await load()}catch(e){showToast(e.message)}});
  el('mine').querySelectorAll('[data-rate]').forEach(b=>b.onclick=()=>openRating(+b.dataset.rate));
}
function openRating(id){
  el('modal-box').innerHTML=`<p style="font-size:18px;font-weight:700">Rate your guide</p><label class="fld">Stars<select id="r-stars" style="padding:12px;border-radius:10px;border:1px solid #e2e8f0">${[5,4,3,2,1].map(n=>`<option value="${n}">${'★'.repeat(n)} (${n})</option>`).join('')}</select></label>
    <label class="fld">Your review<input id="r-text" maxlength="500" placeholder="What was it like?"></label><p id="r-err" style="color:#b91c1c;font-size:13px" hidden></p>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button id="r-cancel">Cancel</button><button class="primary" id="r-save">Submit</button></div>`;
  el('modal').hidden=false;el('r-cancel').onclick=closeModal;
  el('r-save').onclick=async()=>{try{await api.post('/api/reviews',{bookingId:id,rating:Number(el('r-stars').value),comment:el('r-text').value.trim()});closeModal();showToast('Thanks for your review');await load()}catch(e){el('r-err').textContent=e.message;el('r-err').hidden=false}};
}
for(const id of ['f-city','f-lang','f-spec','f-price'])el(id).oninput=renderGuides;
el('f-clear').onclick=()=>{for(const id of ['f-city','f-lang','f-spec','f-price'])el(id).value='';renderGuides()};
load();
