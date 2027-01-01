/* Budget tracker: the budget, planned amounts and expenses of the current trip, all stored in MySQL. */
const CATS=[['Stay','#0f766e'],['Guide booking','#f97316'],['Food','#16a34a'],['Transport','#134e4a'],['Activities','#64748b'],['Shopping','#8b5cf6'],['Other','#94a3b8']];
const colorOfCat=n=>(CATS.find(c=>c[0]===n)||[0,'#94a3b8'])[1];
let trip=null,expenses=[],summary=null,plan={},showAllExpenses=false;
el('modal').hidden=true;

async function load(){
  el('state').innerHTML='';
  try{
    const trips=await api.get('/api/trips?all=1');trip=trips.find(t=>t.current);
    if(!trip){el('main').hidden=true;el('add').hidden=el('export').hidden=true;el('state').innerHTML=`<div class="card pad">${emptyHtml('You have no trip yet, so there is no budget to track.',['Plan a trip','plan-trip.html'])}</div>`;setTitle(undefined,'No trip selected');fit();return}
    [expenses,summary,plan]=await Promise.all([api.get('/api/expenses'),api.get('/api/expenses/summary'),api.get('/api/expenses/plan').then(r=>r.plan)]);
    el('main').hidden=false;el('add').hidden=el('export').hidden=false;
    setTitle(undefined,`${trip.destination} · ${rangeText(trip.start,trip.days)} · planned vs actual spending`);
    render();
  }catch(e){el('main').hidden=true;showError('state',e,load);fit()}
}
const plannedTotal=()=>Object.values(plan).reduce((a,b)=>a+b,0);
function daysLeftText(){
  const end=addDaysIso(trip.start,trip.days-1),today=todayIso(),left=summary.remaining;
  if(today>end)return 'Trip has ended';
  const d=today<trip.start?trip.days:Math.round((dateOf(end)-dateOf(today))/864e5)+1;
  return left>=0?`${inr(Math.round(left/d))} per day for ${d} day${d>1?'s':''}`:'Over budget';
}
function render(){
  const spent=summary.total,pct=trip.budget?Math.round(spent/trip.budget*100):0,assigned=plannedTotal();
  el('stats').innerHTML=[['Total budget',inr(trip.budget),`Set for ${trip.days} day${trip.days>1?'s':''}`,'#0f766e'],
    ['Planned by category',inr(assigned),assigned?`${Math.round(assigned/trip.budget*100)}% of the budget assigned`:'No category plan yet','#f97316'],
    ['Spent so far',inr(spent),`${pct}% of the budget`,pct>100?'#dc2626':'#0f766e'],
    ['Remaining',inr(summary.remaining),daysLeftText(),summary.remaining<0?'#dc2626':'#16a34a']]
    .map(([l,v,s,c])=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${l}</p><p style="font-size:28px;font-weight:700">${v}</p><p style="font-size:12px;font-weight:500;color:${c};white-space:normal">${s}</p></div>`).join('');
  renderCategories();renderDonut();renderInsights();renderRecent();fit();
}
const spentIn=n=>(summary.byCategory.find(c=>c.category===n)||{total:0}).total;
function renderCategories(){
  const rows=CATS.map(([n,c])=>({n,c,spent:spentIn(n),planned:plan[n]||0})).filter(r=>r.spent||r.planned);
  el('cats').innerHTML=`<div class="line"><p style="font-size:16px;font-weight:700">Spending by category</p><span class="link" id="edit-plan" style="font-size:13px">Edit budget</span></div>`
    +(rows.length?rows.map(r=>{
      const base=r.planned||trip.budget,p=base?Math.round(r.spent/base*100):0,state=!r.planned?['of budget','']:p>100?['Over','warn']:p>=80?['Near limit','warn']:['On track','ok'];
      return `<div style="display:flex;flex-direction:column;gap:6px"><div class="line"><div><p style="font-weight:600">${esc(r.n)}</p><p class="g small">${inr(r.spent)}${r.planned?' of '+inr(r.planned):' spent · no planned amount'}</p></div>
        <div style="display:flex;gap:10px;align-items:center">${r.planned?`<span class="chip ${state[1]}">${state[0]}</span>`:''}<b>${p}%</b></div></div><div class="bar" style="height:8px"><i style="width:${Math.min(p,100)}%;background:${r.c}"></i></div></div>`}).join('')
      :emptyHtml('No expenses or planned amounts yet. Add an expense, or use Edit budget to plan each category.'));
  el('edit-plan').onclick=openPlan;
}
function renderDonut(){
  const total=summary.total,r=62,C=2*Math.PI*r;let offset=0;
  const parts=CATS.map(([n,c])=>({n,c,v:spentIn(n)})).filter(p=>p.v);
  el('donut').innerHTML=`<p style="font-size:16px;font-weight:700">Where the money went</p>`+(total?`<div style="display:flex;justify-content:center;position:relative"><svg width="170" height="170" viewBox="0 0 170 170"><circle cx="85" cy="85" r="${r}" fill="none" stroke="#f4f7f7" stroke-width="24"/>`
    +parts.map(p=>{const len=p.v/total*C,seg=`<circle cx="85" cy="85" r="${r}" fill="none" stroke="${p.c}" stroke-width="24" stroke-dasharray="${len} ${C-len}" stroke-dashoffset="${-offset}" transform="rotate(-90 85 85)"/>`;offset+=len;return seg}).join('')
    +`</svg><div style="position:absolute;top:62px;text-align:center"><b style="font-size:16px">${inr(total)}</b><p class="g small">spent</p></div></div>`
    +parts.map(p=>`<div class="line small"><span style="display:flex;gap:8px;align-items:center"><i style="width:9px;height:9px;border-radius:50%;background:${p.c};display:inline-block"></i>${esc(p.n)}</span><b>${Math.round(p.v/total*100)}%</b></div>`).join('')
    :emptyHtml('No expenses yet.'));
}
function renderInsights(){
  const notes=[],total=summary.total;
  if(total){const top=[...summary.byCategory].sort((a,b)=>b.total-a.total)[0];notes.push(`${top.category} is your biggest spend: ${Math.round(top.total/total*100)}% of what you have spent.`)}
  for(const [n] of CATS)if(plan[n]&&spentIn(n)>plan[n])notes.push(`${n} is over its planned amount by ${inr(spentIn(n)-plan[n])}.`);
  if(summary.remaining<0)notes.push(`You are ${inr(-summary.remaining)} over the trip budget.`);
  else if(total)notes.push(`${inr(summary.remaining)} of the budget is left (${daysLeftText().toLowerCase()}).`);
  const un=trip.budget-plannedTotal();if(plannedTotal()&&un>0)notes.push(`${inr(un)} of the budget is not assigned to any category.`);
  el('insights').innerHTML=`<p style="font-size:14px;font-weight:700;color:#f97316">Insights from your numbers</p>`+(notes.length?notes.map(n=>`<p style="font-size:13px;white-space:normal;line-height:1.5">${esc(n)}</p>`).join(''):'<p style="font-size:13px;white-space:normal">Add expenses to see insights.</p>');
}
function renderRecent(){
  const sorted=[...expenses].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id),shown=showAllExpenses?sorted:sorted.slice(0,8);
  el('recent').innerHTML=`<div class="line"><p style="font-size:16px;font-weight:700">Recent expenses</p>${sorted.length>8?`<span class="link" id="view-all" style="font-size:13px">${showAllExpenses?'Show fewer':'View all ('+sorted.length+')'}</span>`:''}</div>`
    +(shown.length?shown.map(e=>`<div class="line" style="padding:10px 0;border-bottom:1px solid #f1f5f9;gap:10px"><span class="g small" style="width:62px">${fmtDate(e.date).slice(0,-5)}</span><span style="flex:1;white-space:normal">${esc(e.desc)}</span><span class="chip" style="background:${colorOfCat(e.cat)}22;color:${colorOfCat(e.cat)}">${esc(e.cat)}</span><b style="width:80px;text-align:right">${inr(e.amount)}</b>
      <button data-edit="${e.id}" style="padding:4px 10px">Edit</button><button data-del="${e.id}" style="padding:4px 10px;color:#dc2626">Delete</button></div>`).join(''):emptyHtml('No expenses yet. Add your first one with the button above.'));
  if(el('view-all'))el('view-all').onclick=()=>{showAllExpenses=!showAllExpenses;renderRecent();fit()};
  el('recent').querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openExpense(expenses.find(e=>e.id==b.dataset.edit)));
  el('recent').querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{
    if(!confirmDelete('Delete this expense?'))return;
    try{await api.del('/api/expenses/'+b.dataset.del);showToast('Expense deleted');await load()}catch(e){showToast(e.message)}});
}

/* ---------- dialogs ---------- */
const closeModal=()=>el('modal').hidden=true;
function openModal(html){el('modal-box').innerHTML=html;el('modal').hidden=false}
el('modal').onclick=e=>{if(e.target===el('modal'))closeModal()};
function openExpense(e){
  const edit=!!e,v=e||{date:todayIso(),desc:'',cat:'Food',amount:''};
  openModal(`<p style="font-size:18px;font-weight:700">${edit?'Edit expense':'Add expense'}</p>
    <label class="fld">Date<input id="x-date" type="date" value="${v.date}"></label>
    <label class="fld">Description<input id="x-desc" maxlength="200" value="${esc(v.desc)}" placeholder="For example: Hotel for 2 nights"></label>
    <label class="fld">Category<select id="x-cat" style="padding:12px;border-radius:10px;border:1px solid #e2e8f0">${CATS.map(([n])=>`<option ${n===v.cat?'selected':''}>${n}</option>`).join('')}</select></label>
    <label class="fld">Amount (₹)<input id="x-amount" type="number" min="1" step="1" value="${v.amount}"></label>
    <p id="x-err" style="color:#b91c1c;font-size:13px" hidden></p>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button id="x-cancel">Cancel</button><button class="primary" id="x-save">${edit?'Save changes':'Add expense'}</button></div>`);
  el('x-cancel').onclick=closeModal;
  el('x-save').onclick=async()=>{
    const body={date:el('x-date').value,desc:el('x-desc').value.trim(),cat:el('x-cat').value,amount:Math.round(Number(el('x-amount').value))};
    if(!body.date||!body.desc||!(body.amount>0)){el('x-err').textContent='Enter a date, a description and an amount above zero.';el('x-err').hidden=false;return}
    try{edit?await api.put('/api/expenses/'+e.id,body):await api.post('/api/expenses',body);closeModal();showToast(edit?'Expense updated':'Expense added');await load()}
    catch(err){el('x-err').textContent=err.message;el('x-err').hidden=false}};
}
function openPlan(){
  openModal(`<p style="font-size:18px;font-weight:700">Plan your budget</p><p class="g" style="white-space:normal">Set how much to spend in each category. The total can be up to your trip budget of ${inr(trip.budget)}.</p>
    ${CATS.map(([n])=>`<label class="fld" style="flex-direction:row;align-items:center;justify-content:space-between">${n}<input data-cat="${n}" type="number" min="0" step="100" value="${plan[n]||0}" style="width:160px"></label>`).join('')}
    <p id="p-sum" class="g small"></p><p id="p-err" style="color:#b91c1c;font-size:13px" hidden></p>
    <div style="display:flex;gap:10px;justify-content:flex-end"><button id="p-cancel">Cancel</button><button class="primary" id="p-save">Save</button></div>`);
  const sum=()=>[...el('modal-box').querySelectorAll('[data-cat]')].reduce((a,i)=>a+Math.max(0,Math.round(Number(i.value)||0)),0);
  const upd=()=>{el('p-sum').textContent=`Planned in total: ${inr(sum())} of ${inr(trip.budget)}`};
  el('modal-box').querySelectorAll('[data-cat]').forEach(i=>i.oninput=upd);upd();
  el('p-cancel').onclick=closeModal;
  el('p-save').onclick=async()=>{
    const body={};el('modal-box').querySelectorAll('[data-cat]').forEach(i=>body[i.dataset.cat]=Math.max(0,Math.round(Number(i.value)||0)));
    try{await api.put('/api/expenses/plan',{plan:body});closeModal();showToast('Budget plan saved');await load()}catch(err){el('p-err').textContent=err.message;el('p-err').hidden=false}};
}
el('add').onclick=()=>openExpense();
el('export').onclick=()=>{
  const csv=[['Date','Description','Category','Amount (INR)'],...[...expenses].sort((a,b)=>a.date.localeCompare(b.date)).map(e=>[e.date,e.desc,e.cat,e.amount])].map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=`expenses-${trip.destination.split(',')[0].replace(/\W+/g,'-')}.csv`;a.click();
};
load();
