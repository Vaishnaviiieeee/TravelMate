/* Companion matching: real travelers, scored by the rules shown at the bottom of the page. */
let people=[];
const INTEREST_LIST=['Beaches','Heritage','Food','Nightlife','Adventure','Shopping','Wildlife','Spirituality'];
el('f-int').innerHTML+=INTEREST_LIST.map(i=>`<option>${i}</option>`).join('');
async function load(){
  el('state').innerHTML='';
  try{people=await api.get('/api/companions');render()}catch(e){el('matches').innerHTML='';el('requests').innerHTML='';showError('state',e,load);fit()}
}
const bar=(label,v,max)=>`<div class="small" style="display:flex;align-items:center;gap:8px"><span style="width:76px;color:#64748b">${label}</span><div class="bar" style="flex:1"><i style="width:${Math.round(v/max*100)}%"></i></div><b style="width:36px;text-align:right">${v}/${max}</b></div>`;
function render(){
  const q=el('f-dest').value.trim().toLowerCase(),from=el('f-date').value,interest=el('f-int').value;
  const list=people.filter(p=>!p.status&&(!q||(p.destination||'').toLowerCase().includes(q))&&(!from||(p.startIso&&p.startIso>=from))&&(!interest||p.interests.includes(interest)));
  el('matches').innerHTML=list.length?list.map(p=>`<div class="card pad" style="flex:1;min-width:260px;max-width:340px;gap:14px"><div class="line" style="justify-content:flex-start"><span class="av" style="width:52px;height:52px;font-size:20px;background:${colorFor(p.id)}">${esc(initials(p.name))}</span><div><p style="font-size:16px;font-weight:700">${esc(p.name)}</p><p class="g small" style="white-space:normal">${p.destination?esc(p.destination)+' · '+esc(p.start)+' · '+p.days+' day'+(p.days>1?'s':''):'No trip planned yet'}</p></div></div>
      <div class="line" style="justify-content:flex-start;gap:8px"><b style="font-size:28px;color:${p.match>=60?'#16a34a':'#f97316'}">${p.match}%</b><span class="g" style="font-size:13px;font-weight:500">compatibility</span></div>
      ${p.destination?bar('Destination',p.breakdown.destination,40)+bar('Dates',p.breakdown.dates,30)+bar('Interests',p.breakdown.interests,20)+bar('Budget',p.breakdown.budget,10):'<p class="g small" style="white-space:normal">Compatibility is calculated once they plan a trip.</p>'}
      <div style="display:flex;gap:6px;flex-wrap:wrap">${p.interests.map(i=>`<span class="chip">${esc(i)}</span>`).join('')}</div>
      <button class="primary" data-send="${p.id}">Send request</button></div>`).join('')
    :emptyHtml(people.length?'Nobody matches these filters.':'No other travelers to show yet. People appear here once they join and allow matching.');
  el('matches').querySelectorAll('[data-send]').forEach(b=>b.onclick=()=>act(b.dataset.send,'send','Request sent'));
  const incoming=people.filter(p=>p.status==='pending'&&!p.sent),sent=people.filter(p=>p.status==='pending'&&p.sent),linked=people.filter(p=>p.status==='accepted');
  const who=p=>`<div class="line"><span class="av" style="width:36px;height:36px;background:${colorFor(p.id)}">${esc(initials(p.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(p.name)}</p><p class="g small" style="white-space:normal">${p.destination?esc(p.destination)+' · '+p.match+'% match':'No trip yet'}</p></div></div>`;
  const label=t=>`<p class="g" style="font-size:11px;font-weight:600">${t}</p>`;
  el('requests').innerHTML=`<p style="font-size:16px;font-weight:700">Requests</p>`
    +label('INCOMING')+(incoming.length?incoming.map(p=>`<div style="background:#f4f7f7;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px">${who(p)}<div style="display:flex;gap:8px"><button class="primary" data-accept="${p.id}" style="padding:8px 20px">Accept</button><button data-decline="${p.id}" style="padding:8px 20px">Decline</button></div></div>`).join(''):emptyHtml('None waiting.'))
    +label('SENT')+(sent.length?sent.map(p=>who(p)+'<span class="chip warn">Pending</span>').join(''):emptyHtml('None.'))
    +label('CONNECTED')+(linked.length?linked.map(p=>who(p)+`<a href="messages.html?with=${p.id}" class="chip ok" style="text-decoration:none">Open chat</a>`).join(''):emptyHtml('Nobody yet.'));
  el('requests').querySelectorAll('[data-accept]').forEach(b=>b.onclick=()=>act(b.dataset.accept,'accept','Request accepted'));
  el('requests').querySelectorAll('[data-decline]').forEach(b=>b.onclick=()=>act(b.dataset.decline,'decline','Request declined'));
  fit();
}
async function act(id,action,message){try{await api.post('/api/companions/'+id,{action});showToast(message);await load()}catch(e){showToast(e.message)}}
for(const id of ['f-dest','f-date','f-int'])el(id).oninput=render;
el('f-clear').onclick=()=>{el('f-dest').value='';el('f-date').value='';el('f-int').value='';render()};
api.get('/api/companions/rules').then(r=>el('rules').textContent='How matching works: '+r.rules).catch(()=>{});
load();
