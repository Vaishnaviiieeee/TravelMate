/* Guide profile: saved in MySQL; availability controls which days travelers can book. */
const LANGS=['English','Hindi','Marathi','Konkani','Tamil','Telugu','Kannada','Malayalam','Bengali','Gujarati','French','German','Spanish'];
const SPECS=['Heritage','Food','Beaches','Adventure','Wildlife','Spirituality','Nightlife','Shopping'];
const WEEK=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const chosen={langs:new Set(),specs:new Set(),days:new Set()};
const draw=(id,list,set)=>{el(id).innerHTML=list.map(x=>`<span class="${set.has(x)?'sel':''}" data-v="${x}" style="cursor:pointer">${x}</span>`).join('');
  el(id).querySelectorAll('span').forEach(s=>s.onclick=()=>{set.has(s.dataset.v)?set.delete(s.dataset.v):set.add(s.dataset.v);draw(id,list,set);preview()})};
let who=null;
function preview(){
  const price=Number(el('price').value)||0,langs=[...chosen.langs,...el('langs-other').value.split(',').map(s=>s.trim()).filter(Boolean)];
  el('preview').innerHTML=`<p class="g small" style="font-weight:600">HOW TRAVELERS SEE YOU</p><span class="av" style="width:52px;height:52px;font-size:18px;background:${colorFor(who&&who.id)}">${esc(initials(who&&who.name))}</span>
    <p style="font-size:16px;font-weight:700">${esc(who?who.name:'')}</p><p class="g small" style="white-space:normal">${[el('city').value,[...chosen.specs].join(', ')].filter(Boolean).map(esc).join(' · ')||'Add your city and specialties'}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${langs.map(l=>`<span class="chip">${esc(l)}</span>`).join('')}</div><p><b style="font-size:20px;color:#0f766e">${price?inr(price):'—'}</b> <span class="g small">/ day</span></p>
    <p class="g small" style="white-space:normal">${chosen.days.size?'Available: '+WEEK.filter(d=>chosen.days.has(d)).join(', '):'Available every day'}</p>`;
  fit();
}
for(const id of ['city','price','langs-other'])el(id).oninput=preview;
const fail=m=>{el('form-error').textContent=m;el('form-error').hidden=!m};
el('form').onsubmit=async e=>{
  e.preventDefault();const price=Math.round(Number(el('price').value));
  if(!(price>0))return fail('Enter your price per day.');
  fail('');el('save').disabled=true;
  try{await api.put('/api/profile',{city:el('city').value.trim(),price,years:el('years').value,about:el('about').value.trim(),
      languages:[...chosen.langs,...el('langs-other').value.split(',').map(s=>s.trim()).filter(Boolean)],specialty:[...chosen.specs],availability:WEEK.filter(d=>chosen.days.has(d))});
    showToast('Profile saved')}catch(err){fail(err.message)}
  el('save').disabled=false;
};
(async()=>{
  try{
    const [u,p]=await Promise.all([me(),api.get('/api/profile')]);who=u;
    el('city').value=p.city||'';el('price').value=p.price||'';el('years').value=p.years??'';el('about').value=p.about||'';
    const set=(s,v)=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean).forEach(x=>s.add(x));
    set(chosen.langs,p.languages);set(chosen.specs,p.specialty);set(chosen.days,p.availability);
    const other=[...chosen.langs].filter(l=>!LANGS.includes(l));other.forEach(l=>chosen.langs.delete(l));el('langs-other').value=other.join(', ');
  }catch(e){showError('state',e)}
  draw('langs',LANGS,chosen.langs);draw('specs',SPECS,chosen.specs);draw('days',WEEK,chosen.days);preview();
})();
