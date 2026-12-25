/* Bookings: all guide bookings. Status changes follow the same rules as the guides and travelers (the server checks them). */
let rows=[],tab='all';
const NAMES={pending:'Pending',accepted:'Confirmed',completed:'Completed',declined:'Declined',cancelled:'Cancelled'},CHIP={pending:'warn',accepted:'ok',completed:'ok',declined:'',cancelled:''};
const TABS=[['all','All',()=>true],['pending','Pending',b=>b.status==='pending'],['accepted','Confirmed',b=>b.status==='accepted'],['completed','Completed',b=>b.status==='completed'],['closed','Declined or cancelled',b=>b.status==='declined'||b.status==='cancelled']];
async function load(){
  el('state').innerHTML='';
  try{rows=await api.get('/api/admin/bookings');render()}catch(e){el('table').innerHTML='';el('stats').innerHTML='';showError('state',e,load);fit()}
}
const code=b=>'TM-'+(1000+b.id);
function render(){
  const live=rows.filter(b=>b.status!=='declined'&&b.status!=='cancelled');
  el('stats').innerHTML=[['Total bookings',rows.length,'On the platform'],['Confirmed',rows.filter(b=>b.status==='accepted').length,'Upcoming tours'],['Pending',rows.filter(b=>b.status==='pending').length,'Waiting for the guide'],['Booking value',inr(live.reduce((a,b)=>a+b.amount,0)),'Excluding declined and cancelled']]
    .map(([l,v,s])=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${l}</p><p style="font-size:28px;font-weight:700">${v}</p><p class="g small">${s}</p></div>`).join('');
  el('tabs').innerHTML=TABS.map(([k,l,f])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l} (${rows.filter(f).length})</button>`).join('');
  el('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render()});
  const q=el('q').value.trim().toLowerCase(),list=rows.filter(TABS.find(t=>t[0]===tab)[2]).filter(b=>!q||[b.traveler,b.guide,code(b)].some(x=>x.toLowerCase().includes(q)));
  el('table').innerHTML=list.length?tableHtml(['Booking','Traveler','Guide','Dates','Amount','Status','Actions'],list.map(b=>[`<b style="color:#0f766e">${code(b)}</b>`,esc(b.traveler),esc(b.guide),rangeText(b.start,b.days),inr(b.amount),`<span class="chip ${CHIP[b.status]}">${NAMES[b.status]}</span>`,
    `<button data-view="${b.id}" style="padding:4px 10px">View</button>`+(b.status==='pending'?` <button data-do="accepted" data-id="${b.id}" style="padding:4px 10px">Confirm</button> <button data-do="declined" data-id="${b.id}" style="padding:4px 10px;color:#dc2626">Decline</button>`:'')
      +(b.status==='accepted'?` <button data-do="completed" data-id="${b.id}" style="padding:4px 10px">Mark completed</button> <button data-do="declined" data-id="${b.id}" style="padding:4px 10px;color:#dc2626">Cancel</button>`:'')])):emptyHtml(rows.length?'No bookings match.':'No bookings have been made yet.');
  el('foot').textContent=`Showing ${list.length} of ${rows.length} booking${rows.length===1?'':'s'}`;
  el('table').querySelectorAll('[data-do]').forEach(b=>b.onclick=async()=>{
    if(b.dataset.do==='declined'&&!confirmDelete('Cancel or decline this booking?'))return;
    try{await api.post('/api/admin/bookings/'+b.dataset.id,{status:b.dataset.do});showToast('Booking updated');await load()}catch(e){showToast(e.message)}});
  el('table').querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{const x=rows.find(r=>r.id==b.dataset.view);
    el('modal-box').innerHTML=`<p style="font-size:18px;font-weight:700">Booking ${code(x)}</p>`+[['Traveler',x.traveler],['Guide',x.guide],['Dates',rangeText(x.start,x.days)],['Travelers',x.travelers],['Amount',inr(x.amount)],['Status',NAMES[x.status]]].map(([k,v])=>`<div class="line small"><span class="g">${k}</span><b>${esc(v)}</b></div>`).join('')+'<div style="text-align:right"><button id="m-close">Close</button></div>';
    el('modal').hidden=false;el('m-close').onclick=()=>el('modal').hidden=true});
  fit();
}
el('modal').hidden=true;el('modal').onclick=e=>{if(e.target===el('modal'))el('modal').hidden=true};el('q').oninput=render;
load();
