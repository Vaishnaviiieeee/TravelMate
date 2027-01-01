/* Earnings: counted from real bookings. A tour counts as earned once it is completed; confirmed tours are payouts still to come. */
async function load(){
  el('state').innerHTML='';
  try{
    const rows=await api.get('/api/earnings');
    const sum=f=>rows.filter(f).reduce((a,r)=>a+Number(r.amount),0);
    const card=(l,v,s)=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${l}</p><p style="font-size:28px;font-weight:700">${v}</p><p class="g small" style="white-space:normal">${s}</p></div>`;
    el('stats').innerHTML=card('Earned this month',inr(sum(r=>r.state==='completed'&&r.thisMonth)),'Completed tours')+card('Pending payout',inr(sum(r=>r.state==='accepted')),`${rows.filter(r=>r.state==='accepted').length} confirmed tour(s) still to happen`)+card('Total earned',inr(sum(r=>r.state==='completed')),`${rows.filter(r=>r.state==='completed').length} completed tour(s)`);
    el('history').innerHTML=`<p style="font-size:16px;font-weight:700">Payment history</p>`+(rows.length?rows.map(r=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:12px"><div><p style="font-weight:600">${esc(r.name)}</p><p class="g small">${esc(r.date)}</p></div><div style="text-align:right"><b style="color:${r.state==='completed'?'#16a34a':'#f97316'}">${inr(r.amount)}</b><p class="g small">${r.state==='completed'?'Completed':'Upcoming'}</p></div></div>`).join('')
      :emptyHtml('You have no confirmed or completed tours yet.'))+'<p class="g small" style="white-space:normal">Amounts are the tour price without the TravelMate service fee.</p>';
    fit();
  }catch(e){showError('state',e,load);fit()}
}
load();
