/* wizard.js – shared by all sign-up pages.
   Builds the dark left panel (with progress steps) and puts the page's own form on the right.
   The answers are kept in "state" (browser storage) between pages. */

const FLOWS={
  generic :['Choose role','Create account','Verify email','Set up profile','Finish'],
  traveler:['Choose role','Create account','Verify email','Travel preferences','All set'],
  guide   :['Choose role','Create account','Verify email','Guide profile','Verification','Submitted']
};

/* --- remember answers between pages (falls back to window.name if storage is blocked) --- */
function getState(){
  try{return JSON.parse(sessionStorage.getItem('tm_signup')||'{}')}catch(e){}
  try{return JSON.parse(window.name||'{}')}catch(e){return {}}
}
function setState(patch){
  const s=Object.assign(getState(),patch), j=JSON.stringify(s);
  try{sessionStorage.setItem('tm_signup',j)}catch(e){window.name=j}
  return s;
}
function clearState(){try{sessionStorage.removeItem('tm_signup')}catch(e){} window.name=''}

function buildWizard(step,allDone,flow){
  const st=getState(), steps=FLOWS[flow||st.role||'generic'], page=document.getElementById('page'), content=document.getElementById('wiz');
  const items=steps.map((s,i)=>{const n=i+1,cls=(allDone||n<step)?'done':(n===step?'cur':'');
    return `<li class="${cls}"><span class="dot">${(allDone||n<step)?'&#10003;':n}</span>${s}</li>`}).join('');
  page.classList.add('wiz'); page.style.height='auto'; page.style.minHeight='900px';
  page.innerHTML=`<section class="brand"><div class="logo">TravelMate</div>
    <div><h2>Create your<br>TravelMate account</h2><ol class="stepper">${items}</ol></div>
    <div class="brand-foot">Need help? support@travelmate.app</div></section>
    <main class="panel"><div class="wform" id="slot">${allDone?'':`<p class="eyebrow">Step ${step} of ${steps.length}</p>`}</div></main>`;
  document.getElementById('slot').appendChild(content);
  content.style.display='contents';
  return st;
}

/* small form helpers */
const $=id=>document.getElementById(id);
function setErr(input,msg){
  const f=input.closest('.fld')||input.parentNode; input.classList.toggle('bad',!!msg);
  let e=f.querySelector('.err'); if(!e){e=document.createElement('div');e.className='err';f.appendChild(e)}
  e.textContent=msg||'';
}
function showAlert(msg){let a=$('warn');if(a){a.textContent=msg;a.hidden=!msg}}
/* click-to-select chips: single = only one can be selected */
function chips(container,single){
  const spans=[...container.querySelectorAll('span')];
  spans.forEach(c=>{c.style.cursor='pointer';c.onclick=()=>{
    if(single)spans.forEach(x=>x.classList.toggle('sel',x===c));else c.classList.toggle('sel');}});
}
const picked=container=>[...container.querySelectorAll('span.sel')].map(s=>s.dataset.v||s.textContent);
/* segmented control (Budget | Balanced | Luxury) */
function seg(container,onPick){
  const b=[...container.querySelectorAll('button')];
  b.forEach(x=>x.onclick=()=>{b.forEach(y=>y.classList.toggle('off',y!==x));onPick&&onPick(x.textContent)});
}
const segValue=container=>container.querySelector('button:not(.off)').textContent;

/* go to another page (one place, so it is easy to test and to change later) */
function navigate(url){location.href=url}
