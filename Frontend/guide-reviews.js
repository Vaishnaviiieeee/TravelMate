/* Reviews: the ratings travelers gave you, from the reviews table. */
async function load(){
  el('state').innerHTML='';
  try{
    const list=await api.get('/api/reviews'),avg=list.length?list.reduce((a,r)=>a+r.rating,0)/list.length:0;
    el('summary').innerHTML=`<p style="font-size:36px;font-weight:700">${list.length?avg.toFixed(1):'—'}</p><p style="color:#f97316">${list.length?'★'.repeat(Math.round(avg)):''}</p><p class="g small">${list.length} review${list.length===1?'':'s'}</p>`
      +[5,4,3,2,1].map(n=>{const c=list.filter(r=>r.rating===n).length;return `<div class="small" style="display:flex;gap:8px;align-items:center"><span style="width:24px">${n} ★</span><div class="bar" style="flex:1"><i style="width:${list.length?Math.round(c/list.length*100):0}%;background:#f97316"></i></div><span style="width:20px;text-align:right">${c}</span></div>`}).join('');
    el('list').innerHTML=`<p style="font-size:16px;font-weight:700">Traveler reviews</p>`+(list.length?list.slice().reverse().map(r=>`<div style="background:#f4f7f7;border-radius:12px;padding:14px"><p><b>${esc(r.name)}</b> <span style="color:#f97316">${'★'.repeat(r.rating)}</span></p><p class="g" style="white-space:normal;margin-top:4px">${esc(r.comment)||'No comment'}</p></div>`).join(''):emptyHtml('No reviews yet. Travelers can rate you after a confirmed booking.'));
    fit();
  }catch(e){showError('state',e,load);fit()}
}
load();
