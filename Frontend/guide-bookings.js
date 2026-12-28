/* Booking requests: accept, decline, complete or cancel. The server checks every status change. */
let all=[],tab='pending';
const TABS=[['pending','Pending',b=>b.state==='pending'],['accepted','Confirmed',b=>b.state==='accepted'],['completed','Completed',b=>b.state==='completed'],['closed','Declined or cancelled',b=>b.state==='declined'||b.state==='cancelled']];
async function load(){
  el('state').innerHTML='';
  try{all=await api.get('/api/bookings');render()}catch(e){el('list').innerHTML='';showError('state',e,load);fit()}
}
function render(){
  el('tabs').innerHTML=TABS.map(([k,l,f])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l} (${all.filter(f).length})</button>`).join('');
  el('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render()});
  const list=all.filter(TABS.find(t=>t[0]===tab)[2]);
  el('list').innerHTML=list.length?list.map(b=>`<div class="card pad" style="padding:18px"><div class="line"><div style="display:flex;gap:12px;align-items:center"><span class="av" style="background:${colorFor(b.travelerId)}">${esc(initials(b.name))}</span><div><p style="font-weight:700">${esc(b.name)}</p><p class="g small">${rangeText(b.startIso,b.days)}</p></div></div><b style="font-size:18px">${inr(b.amount)}</b></div>
    <p class="g small">${b.days} day${b.days>1?'s':''} · ${b.travelers} traveler${b.travelers>1?'s':''} · status <b style="text-transform:capitalize">${esc(b.state)}</b></p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">${b.state==='pending'?`<button class="primary" data-act="accepted" data-id="${b.id}">Accept</button><button data-act="declined" data-id="${b.id}">Decline</button>`:''}
    ${b.state==='accepted'?`<button class="primary" data-act="completed" data-id="${b.id}" ${addDaysIso(b.startIso,b.days-1)>=todayIso()?'disabled title="Available after the last day of the tour"':''}>Mark completed</button><button data-act="cancelled" data-id="${b.id}" style="color:#dc2626">Cancel tour</button>`:''}
    <a href="guide-messages.html?with=${b.travelerId}"><button>Message traveler</button></a></div></div>`).join(''):`<div class="card pad">${emptyHtml('Nothing here.')}</div>`;
  el('list').querySelectorAll('[data-act]').forEach(b=>b.onclick=async()=>{
    if(b.dataset.act==='cancelled'&&!confirmDelete('Cancel this confirmed tour? The traveler will see it as cancelled.'))return;
    try{await api.post(`/api/bookings/${b.dataset.id}/status`,{status:b.dataset.act});showToast('Booking updated');await load()}catch(e){showToast(e.message)}});
  fit();
}
load();
