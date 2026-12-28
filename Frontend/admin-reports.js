/* Reports: counted from the database for the chosen period and compared with the period before it. */
const METRICS={trips:'Trips planned',users:'New users',bookings:'Guide bookings',revenue:'Booking value'};
const RANGES={'Last 7 days':[7,'day'],'Last 30 days':[4,'week'],'Last 6 months':[6,'month'],'Last 12 months':[12,'month']};
let a=null,metric='trips',range='Last 6 months';
el('range').innerHTML=Object.keys(RANGES).map(r=>`<option ${r===range?'selected':''}>${r}</option>`).join('');
el('metrics').innerHTML=Object.entries(METRICS).map(([k,l])=>`<button data-m="${k}">${l}</button>`).join('');
el('metrics').querySelectorAll('button').forEach(b=>b.onclick=()=>{metric=b.dataset.m;render()});
el('range').onchange=()=>{range=el('range').value;render()};
async function load(){
  el('state').innerHTML='';
  try{a=await api.get('/api/admin/analytics');render()}catch(e){['kpis','chart','dests','guides'].forEach(i=>el(i).innerHTML='');showError('state',e,load);fit()}
}
const DAY=864e5;
function bins(){
  const [n,unit]=RANGES[range],end=new Date();end.setHours(23,59,59,999);
  return Array.from({length:n},(_,i)=>{
    if(unit==='month'){const s=new Date(end.getFullYear(),end.getMonth()-(n-1-i),1),e=new Date(s.getFullYear(),s.getMonth()+1,0,23,59,59,999);return [s,e,MONTHS[s.getMonth()]]}
    const len=unit==='day'?1:7,e=new Date(+end-(n-1-i)*len*DAY),s=new Date(+e-len*DAY+1);return [s,e,unit==='day'?e.toLocaleDateString('en-GB',{weekday:'short'}):'Week '+(i+1)]});
}
const paid=a_=>a_.bookings.filter(b=>b.status==='accepted'||b.status==='completed');
const valuesFor=(m,from,to)=>{
  const inside=d=>{const t=new Date(d);return t>=from&&t<=to};
  return m==='trips'?a.trips.filter(inside).length:m==='users'?a.users.filter(inside).length:m==='bookings'?a.bookings.filter(b=>inside(b.d)).length:paid(a).filter(b=>inside(b.d)).reduce((t,b)=>t+b.amount,0);
};
const show=(m,v)=>m==='revenue'?inr(v):v.toLocaleString('en-IN');
function render(){
  el('metrics').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===metric));
  const B=bins(),span=+B[B.length-1][1]-+B[0][0],prev=[new Date(+B[0][0]-span-1),new Date(+B[0][0]-1)];
  const series=m=>B.map(([s,e])=>valuesFor(m,s,e)),tot=m=>series(m).reduce((x,y)=>x+y,0);
  el('kpis').innerHTML=Object.keys(METRICS).map(m=>{const t=tot(m),p=valuesFor(m,prev[0],prev[1]),d=p?Math.round((t-p)/p*100):null;
    return `<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${METRICS[m]}</p><p style="font-size:28px;font-weight:700">${show(m,t)}</p><p style="font-size:12px;font-weight:500;color:${d===null||d>=0?'#16a34a':'#dc2626'}">${d===null?(t?'New this period':'No change'):(d>=0?'+':'')+d+'% vs previous period'}</p></div>`}).join('');
  const data=series(metric),max=Math.max(1,...data);
  el('chart-title').textContent=`${METRICS[metric]} · ${range.toLowerCase()}`;
  el('chart').innerHTML=data.some(v=>v)?`<div style="display:flex;gap:10px;align-items:flex-end;height:220px">${data.map((v,i)=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;justify-content:flex-end;height:100%"><b class="small">${metric==='revenue'&&v?'₹'+(v>=1000?Math.round(v/1000)+'k':v):v}</b><div style="width:100%;height:${Math.round(v/max*160)}px;min-height:2px;background:#0f766e;border-radius:6px 6px 0 0"></div><span class="g small">${B[i][2]}</span></div>`).join('')}</div>`:emptyHtml('No data in this period.');
  const totalTrips=a.dests.reduce((t,d)=>t+d.n,0);
  el('dests').innerHTML=`<p style="font-size:16px;font-weight:700">Top destinations</p>`+(a.dests.length?a.dests.map((d,i)=>`<div><div class="line small" style="margin-bottom:6px"><b>${esc(d.name)}</b><span>${Math.round(d.n/totalTrips*100)}% · ${d.n}</span></div><div class="bar" style="height:8px"><i style="width:${Math.round(d.n/totalTrips*100)}%;background:${COLORS[i%5]}"></i></div></div>`).join(''):emptyHtml('No trips yet.'));
  el('guides').innerHTML=`<p style="font-size:16px;font-weight:700">Top guides</p>`+(a.guides.length?tableHtml(['Guide','Bookings','Rating','Earned'],a.guides.map(g=>[esc(g.name),g.n,g.rating?'★ '+g.rating:'—',inr(g.revenue)])):emptyHtml('No confirmed bookings yet.'));
  fit();
}
el('export').onclick=()=>{
  if(!a)return;const B=bins();
  const lines=[['Period',range],[],['Label',...Object.values(METRICS)],...B.map(([s,e,l])=>[l,...Object.keys(METRICS).map(m=>valuesFor(m,s,e))])];
  const csv=lines.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='travelmate-report.csv';link.click();
};
load();
