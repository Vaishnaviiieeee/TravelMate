/* Tourism database: attractions saved one by one in MySQL. Traveler itineraries use the Active ones. */
let rows=[],tab='Attractions',editing=null,categories=[];
const TABS=['Attractions','Destinations','Categories'];
async function load(){
  el('state').innerHTML='';
  try{
    [rows,categories]=await Promise.all([api.get('/api/attractions'),api.get('/api/attractions/categories')]);
    el('f-cat').innerHTML=categories.map(c=>`<option>${c}</option>`).join('');
    const feat=await api.get('/api/destinations').catch(()=>({list:[]}));
    el('dest-list').innerHTML=[...new Set([...feat.list.map(d=>d.name),...rows.map(r=>r.dest)])].sort().map(d=>`<option value="${esc(d)}">`).join('');
    render();
  }catch(e){el('table').innerHTML='';showError('state',e,load);fit()}
}
function render(){
  el('tabs').innerHTML=TABS.map(t=>`<button class="${t===tab?'on':''}" data-t="${t}">${t}</button>`).join('');
  el('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render()});
  const q=el('q').value.trim().toLowerCase();
  el('add').hidden=tab!=='Attractions';
  if(tab==='Attractions'){
    const list=rows.filter(r=>!q||[r.name,r.dest,r.cat].some(x=>x.toLowerCase().includes(q)));
    el('table').innerHTML=list.length?tableHtml(['Attraction','Destination','Category','Entry fee','Visit time','Status','Actions'],list.map(r=>[`<b>${esc(r.name)}</b>`,esc(r.dest),esc(r.cat),r.fee?inr(r.fee):'Free',r.dur+' hrs',`<span class="chip ${r.status==='Active'?'ok':'warn'}">${r.status}</span>`,
      `<button data-edit="${r.id}" style="padding:4px 10px">Edit</button> <button data-toggle="${r.id}" style="padding:4px 10px">${r.status==='Active'?'Make draft':'Activate'}</button> <button data-del="${r.id}" style="padding:4px 10px;color:#dc2626">Delete</button>`])):emptyHtml(rows.length?'Nothing matches.':'No attractions yet. Add the first one with the button above.');
  }else{
    const key=tab==='Destinations'?'dest':'cat',groups=new Map();
    for(const r of rows)groups.set(r[key],[...(groups.get(r[key])||[]),r]);
    el('table').innerHTML=groups.size?tableHtml([tab==='Destinations'?'Destination':'Category','Attractions','Active'],[...groups].filter(([k])=>!q||k.toLowerCase().includes(q)).map(([k,l])=>[`<b>${esc(k)}</b>`,l.length,l.filter(r=>r.status==='Active').length])):emptyHtml('Add attractions to see them grouped here.');
  }
  el('table').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openForm(rows.find(r=>r.id==b.dataset.edit)));
  el('table').querySelectorAll('[data-toggle]').forEach(b=>b.onclick=async()=>{const r=rows.find(x=>x.id==b.dataset.toggle);
    try{await api.put('/api/attractions/'+r.id,{...r,status:r.status==='Active'?'Draft':'Active'});showToast('Status updated');await load()}catch(e){showToast(e.message)}});
  el('table').querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{if(!confirmDelete('Delete this attraction? It will no longer appear in traveler itineraries.'))return;
    try{await api.del('/api/attractions/'+b.dataset.del);showToast('Attraction deleted');await load()}catch(e){showToast(e.message)}});
  fit();
}
function openForm(r){
  editing=r||null;el('formcard').hidden=false;el('ftitle').textContent=r?'Edit attraction':'Add attraction';el('ferr').hidden=true;
  const v=r||{name:'',dest:'',cat:categories[0],fee:0,lat:'',lng:'',hours:'',dur:2,status:'Active'};
  el('f-name').value=v.name;el('f-dest').value=v.dest;el('f-cat').value=v.cat;el('f-fee').value=v.fee;el('f-lat').value=v.lat;el('f-lng').value=v.lng;el('f-hours').value=v.hours||'';el('f-dur').value=v.dur;el('f-status').value=v.status;
  el('formcard').scrollIntoView({behavior:'smooth'});fit();
}
el('add').onclick=()=>openForm(null);
el('clear').onclick=()=>{el('formcard').hidden=true;editing=null;fit()};
el('save').onclick=async()=>{
  const body={name:el('f-name').value.trim(),dest:el('f-dest').value.trim(),cat:el('f-cat').value,fee:el('f-fee').value,lat:el('f-lat').value,lng:el('f-lng').value,hours:el('f-hours').value.trim(),dur:el('f-dur').value,status:el('f-status').value};
  try{editing?await api.put('/api/attractions/'+editing.id,body):await api.post('/api/attractions',body);el('formcard').hidden=true;editing=null;showToast('Attraction saved');await load()}
  catch(e){el('ferr').textContent=e.message;el('ferr').hidden=false}
};
el('q').oninput=render;
load();
