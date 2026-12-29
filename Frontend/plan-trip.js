/* Plan a Trip: creates a trip, or edits one when the address has ?trip=ID. Saved in MySQL through /api/trips. */
const INTERESTS=['Beaches','Heritage','Food','Nightlife','Adventure','Shopping','Wildlife','Spirituality'];
const STYLES=['Budget','Balanced','Luxury'],GROUPS=['Solo','Friends','Couple','Family'];
const query=new URLSearchParams(location.search),editId=query.get('trip');
const state={interests:new Set(),style:'Balanced',group:'Friends'};

function drawChoices(){
  el('interests').innerHTML=INTERESTS.map(i=>`<span class="${state.interests.has(i)?'sel':''}" data-i="${i}" style="cursor:pointer">${i}</span>`).join('');
  el('interests').querySelectorAll('span').forEach(s=>s.onclick=()=>{state.interests.has(s.dataset.i)?state.interests.delete(s.dataset.i):state.interests.add(s.dataset.i);drawChoices();drawSummary()});
  for(const [id,list,key] of [['style',STYLES,'style'],['group',GROUPS,'group']]){
    el(id).innerHTML=list.map(x=>`<button type="button" class="${state[key]===x?'':'off'}">${x}</button>`).join('');
    el(id).querySelectorAll('button').forEach((b,n)=>b.onclick=()=>{state[key]=list[n];drawChoices();drawSummary()});
  }
}
const num=id=>Math.max(0,Math.round(Number(el(id).value)||0));
function drawSummary(){
  const days=num('days'),budget=num('budget'),start=el('start').value;
  const row=(a,b)=>`<div class="line" style="font-size:13px"><span class="g">${a}</span><b style="font-weight:600;text-align:right;white-space:normal">${b}</b></div>`;
  el('budget-text').textContent=inr(budget);
  el('summary').innerHTML=row('Destination',esc(el('dest').value.trim()||'—'))+row('Dates',start&&days?rangeText(start,days):'—')+row('Budget',inr(budget))+row('Per day',days?inr(Math.round(budget/days)):'—')
    +row('Style',`${state.style} · ${state.group}`)+row('Interests',state.interests.size?[...state.interests].join(', '):'None chosen');
  fit();
}
function setBudget(v){el('budget').value=v;el('budget-range').value=Math.min(v,500000);drawSummary()}
el('budget-range').oninput=()=>setBudget(Number(el('budget-range').value));
el('budget').oninput=()=>{el('budget-range').value=Math.min(num('budget'),500000);drawSummary()};
for(const id of ['dest','start','days'])el(id).oninput=drawSummary;

const fail=msg=>{el('form-error').textContent=msg;el('form-error').hidden=!msg};
function readForm(){
  const destination=el('dest').value.trim(),start=el('start').value,days=num('days'),budget=num('budget');
  if(destination.length<2)return fail('Enter a destination.'),null;
  if(!start)return fail('Choose a start date.'),null;
  if(!editId&&start<todayIso())return fail('Choose a start date that is today or later.'),null;
  if(!(days>=1&&days<=60))return fail('Days must be between 1 and 60.'),null;
  if(!(budget>0))return fail('Enter a budget above zero.'),null;
  fail('');
  return {destination,start,days,budget,details:{chips:[...state.interests],style:state.style,group:state.group}};
}
async function save(thenGo){
  const trip=readForm();if(!trip)return;
  el('save').disabled=true;
  try{
    if(editId){const r=await api.put(`/api/trips/${editId}`,trip);showToast(r.itineraryReset?'Saved. Your places no longer fit the new dates or destination, so the itinerary was reset.':'Trip saved')}
    else await api.post('/api/trips',trip);
    location.href=thenGo;
  }catch(e){fail(e.message);el('save').disabled=false}
}
el('save').onclick=()=>save('itinerary.html');
el('companions').onclick=()=>save('companions.html');
el('cancel').onclick=()=>history.length>1?history.back():location.href='dashboard.html';
el('form').onsubmit=e=>{e.preventDefault();save('itinerary.html')};

(async()=>{
  el('start').min=todayIso();
  el('save').textContent=editId?'Save changes':'Generate itinerary';
  if(editId){setTitle('Edit trip','Change the destination, dates, budget or interests.');el('sum-title').textContent='Editing this trip';el('cancel').hidden=false;el('start').removeAttribute('min')}
  setBudget(25000);el('days').value=3;
  if(editId){
    try{const t=await api.get(`/api/trips/${editId}`);
      el('dest').value=t.destination;el('start').value=t.start;el('days').value=t.days;setBudget(t.budget);
      state.interests=new Set(t.details.chips||[]);if(STYLES.includes(t.details.style))state.style=t.details.style;if(GROUPS.includes(t.details.group))state.group=t.details.group;
    }catch(e){fail(e.message);el('save').disabled=true}
  }else{
    if(query.get('dest'))el('dest').value=query.get('dest');
    (query.get('tags')||'').split(',').filter(t=>INTERESTS.includes(t)).forEach(t=>state.interests.add(t));
  }
  drawChoices();drawSummary();
})();
