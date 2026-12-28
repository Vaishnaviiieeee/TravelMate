/* Admin dashboard: counts and charts are database queries. */
const sf=u=>api.get(u).catch(error=>({__error:error})),isBad=x=>x&&x.__error;
async function load(){
  const [stats,analytics,users,activity]=await Promise.all([sf('/api/admin/stats'),sf('/api/admin/analytics'),sf('/api/admin/users'),sf('/api/admin/activity')]);
  const card=(l,v,s,c)=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${l}</p><p style="font-size:28px;font-weight:700">${v}</p><p style="font-size:12px;font-weight:500;color:${c};white-space:normal">${s}</p></div>`;
  el('stats').innerHTML=isBad(stats)?card('Platform','—',esc(stats.__error.message),'#b91c1c'):[card('Total users',stats.users,`${stats.travelers} travelers, ${stats.users-stats.travelers} guides`,'#0f766e'),card('Active guides',stats.guides,'Verified and bookable','#16a34a'),
    card('Pending approvals',stats.pendingGuides,stats.pendingGuides?'Waiting for review':'All reviewed','#f97316'),card('Trips planned',stats.trips,`${stats.bookings} guide booking${stats.bookings===1?'':'s'}`,'#0f766e')].join('');
  renderChart(analytics);renderDests(analytics);renderPending(users);renderActivity(activity);fit();
}
function renderChart(a){
  const box=el('chart');if(isBad(a)){showError(box,a.__error,load);return}
  const now=new Date(),months=Array.from({length:6},(_,i)=>{const s=new Date(now.getFullYear(),now.getMonth()-(5-i),1),e=new Date(s.getFullYear(),s.getMonth()+1,1);
    return {label:MONTHS[s.getMonth()],n:a.trips.filter(x=>{const d=new Date(x);return d>=s&&d<e}).length}}),max=Math.max(1,...months.map(m=>m.n));
  box.innerHTML=months.some(m=>m.n)?`<div style="display:flex;gap:14px;align-items:flex-end;height:200px">${months.map(m=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;justify-content:flex-end;height:100%"><b class="small">${m.n}</b><div style="width:100%;height:${Math.round(m.n/max*150)}px;min-height:2px;background:#0f766e;border-radius:6px 6px 0 0"></div><span class="g small">${m.label}</span></div>`).join('')}</div>`:emptyHtml('No trips have been planned in the last 6 months.');
}
function renderDests(a){
  const box=el('dests');if(isBad(a)){showError(box,a.__error,load);return}
  const total=a.dests.reduce((t,d)=>t+d.n,0);
  box.innerHTML=`<p style="font-size:16px;font-weight:700">Top destinations</p>`+(a.dests.length?a.dests.map((d,i)=>`<div><div class="line small" style="margin-bottom:6px"><b>${esc(d.name)}</b><span>${d.n} trip${d.n>1?'s':''} · ${Math.round(d.n/total*100)}%</span></div><div class="bar" style="height:8px"><i style="width:${Math.round(d.n/total*100)}%;background:${COLORS[i%5]}"></i></div></div>`).join(''):emptyHtml('No trips yet.'));
}
function renderPending(users){
  const box=el('pending');if(isBad(users)){showError(box,users.__error,load);return}
  const list=users.filter(u=>u.role==='guide'&&u.status==='pending');
  box.innerHTML=`<div class="line"><p style="font-size:16px;font-weight:700">Pending guide approvals</p><a class="link" href="admin-approvals.html" style="font-size:13px;text-decoration:none">Review all</a></div>`
    +(list.length?list.slice(0,4).map(u=>`<div style="background:#f4f7f7;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px"><div class="line"><b>${esc(u.name)}</b><span class="g small">${esc(u.date)}</span></div><p class="g small">${esc(u.email)} · ${u.docs.length} document${u.docs.length===1?'':'s'}</p>
      <div style="display:flex;gap:8px"><button class="primary" data-yes="${u.id}" style="padding:6px 16px">Approve</button><button data-no="${u.id}" style="padding:6px 16px">Reject</button></div></div>`).join(''):emptyHtml('No guide applications are waiting.'));
  box.querySelectorAll('[data-yes]').forEach(b=>b.onclick=()=>decide(b.dataset.yes,true));box.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>decide(b.dataset.no,false));
}
async function decide(id,approve){try{await api.post('/api/admin/guides/'+id,{approve});showToast(approve?'Guide approved':'Guide rejected');await load()}catch(e){showToast(e.message)}}
function renderActivity(list){
  const box=el('activity');if(isBad(list)){showError(box,list.__error,load);return}
  box.innerHTML=`<p style="font-size:16px;font-weight:700">Recent activity</p>`+(list.length?list.map(a=>`<div style="display:flex;gap:10px;align-items:flex-start"><i style="width:8px;height:8px;border-radius:50%;background:#0f766e;margin-top:6px;flex:none"></i><div><p style="font-size:13px;white-space:normal">${esc(a.text)}</p><p class="g small">${ago(a.at)}</p></div></div>`).join(''):emptyHtml('Nothing has happened yet.'));
}
load();
