/* Guide dashboard: bookings, earnings and reviews come from the server. */
let month=new Date(new Date().getFullYear(),new Date().getMonth(),1),data=null;
const safe2=u=>api.get(u).catch(error=>({__error:error}));
const bad=x=>x&&x.__error;
async function load(){
  const [bookings,earnings,reviews,profile]=await Promise.all([safe2('/api/bookings'),safe2('/api/earnings'),safe2('/api/reviews'),safe2('/api/profile')]);
  data={bookings,earnings,reviews,profile};render();
}
function render(){
  const {bookings,earnings,reviews,profile}=data;
  el('banner').innerHTML=!bad(profile)&&!profile.price?`<div class="card pad" style="background:#ffedd5;border-color:#ffedd5;margin-bottom:4px"><p style="white-space:normal"><b>Finish your profile.</b> Add your price, languages and available days so travelers can book you. <a class="link" href="guide-profile.html">Open My Profile</a></p></div>`:'';
  const card=(l,v,s,c)=>`<div class="card" style="flex:1;padding:20px;display:flex;flex-direction:column;gap:10px"><p class="g" style="font-size:13px">${l}</p><p style="font-size:28px;font-weight:700">${v}</p><p style="font-size:12px;font-weight:500;color:${c};white-space:normal">${s}</p></div>`;
  const cards=[];
  if(bad(bookings))cards.push(card('New requests','—','Could not load','#b91c1c'),card('Upcoming tours','—','Could not load','#b91c1c'));
  else{const pending=bookings.filter(b=>b.state==='pending'),up=bookings.filter(b=>b.state==='accepted').sort((a,b)=>a.startIso.localeCompare(b.startIso));
    cards.push(card('New requests',pending.length,pending.length?`${pending.length} awaiting your reply`:'All caught up','#f97316'),card('Upcoming tours',up.length,up[0]?'Next: '+esc(up[0].start):'None booked yet','#0f766e'))}
  if(bad(earnings))cards.push(card('This month','—','Could not load','#b91c1c'));
  else{const m=earnings.filter(r=>r.thisMonth&&r.state==='completed').reduce((a,r)=>a+Number(r.amount),0);cards.push(card('Earned this month',inr(m),'From completed tours','#16a34a'))}
  if(bad(reviews))cards.push(card('Rating','—','Could not load','#b91c1c'));
  else{const avg=reviews.length?(reviews.reduce((a,r)=>a+r.rating,0)/reviews.length).toFixed(1):'—';cards.push(card('Rating',avg,reviews.length?`${reviews.length} review${reviews.length>1?'s':''}`:'No reviews yet','#f97316'))}
  el('stats').innerHTML=cards.join('');
  renderRequests(bookings);renderUpcoming(bookings);renderCalendar(bookings);renderReviews(reviews);fit();
}
function renderRequests(bookings){
  const box=el('requests');
  if(bad(bookings)){showError(box,bookings.__error,load);return}
  const list=bookings.filter(b=>b.state==='pending');
  box.innerHTML=`<div class="line"><p style="font-size:16px;font-weight:700">Booking requests</p><a class="link" href="guide-bookings.html" style="font-size:13px;text-decoration:none">See all</a></div>`
    +(list.length?list.map(b=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:12px;gap:12px"><span class="av" style="background:${colorFor(b.travelerId)}">${esc(initials(b.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(b.name)}</p><p class="g small" style="white-space:normal">${esc(b.start)} · ${b.days} day${b.days>1?'s':''} · ${b.travelers} traveler${b.travelers>1?'s':''}</p></div><b>${inr(b.amount)}</b>
      <button class="primary" data-yes="${b.id}" style="padding:8px 16px">Accept</button><button data-no="${b.id}" style="padding:8px 16px">Decline</button></div>`).join(''):emptyHtml('No new requests.'));
  box.querySelectorAll('[data-yes]').forEach(b=>b.onclick=()=>decide(b.dataset.yes,'accepted','Booking accepted'));
  box.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>decide(b.dataset.no,'declined','Booking declined'));
}
async function decide(id,status,msg){try{await api.post(`/api/bookings/${id}/status`,{status});showToast(msg);await load()}catch(e){showToast(e.message)}}
function renderUpcoming(bookings){
  const box=el('upcoming');
  if(bad(bookings)){showError(box,bookings.__error,load);return}
  const list=bookings.filter(b=>b.state==='accepted').sort((a,b)=>a.startIso.localeCompare(b.startIso));
  box.innerHTML=`<p style="font-size:16px;font-weight:700">Upcoming tours</p>`+(list.length?list.map(b=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:12px"><div><p style="font-weight:600">${esc(b.name)}</p><p class="g small">${rangeText(b.startIso,b.days)} · ${b.travelers} traveler${b.travelers>1?'s':''}</p></div><b>${inr(b.amount)}</b></div>`).join(''):emptyHtml('No confirmed tours yet.'));
}
function renderCalendar(bookings){
  const box=el('calendar');
  if(bad(bookings)){showError(box,bookings.__error,load);return}
  const y=month.getFullYear(),m=month.getMonth(),first=new Date(y,m,1).getDay(),count=new Date(y,m+1,0).getDate(),busy=new Map();
  for(const b of bookings.filter(b=>b.state==='accepted'||b.state==='completed'))for(let i=0;i<b.days;i++){const iso=addDaysIso(b.startIso,i);busy.set(iso,b.state)}
  const cells=[...Array(first).fill('<span></span>'),...Array.from({length:count},(_,i)=>{const iso=`${y}-${String(m+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`,s=busy.get(iso);
    return `<span title="${s?'Booked':''}" style="text-align:center;padding:6px 0;border-radius:8px;font-size:12px;${s?'background:#0f766e;color:#fff;font-weight:600':iso===todayIso()?'border:1px solid #0f766e':''}">${i+1}</span>`})];
  box.innerHTML=`<div class="line"><button id="prev" style="padding:4px 10px">‹</button><p style="font-weight:700">${MONTHS[m]} ${y}</p><button id="next" style="padding:4px 10px">›</button></div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px">${['S','M','T','W','T','F','S'].map(d=>`<span class="g small" style="text-align:center">${d}</span>`).join('')}${cells.join('')}</div><p class="g small">Filled days have a confirmed or completed booking.</p>`;
  el('prev').onclick=()=>{month=new Date(y,m-1,1);renderCalendar(bookings);fit()};el('next').onclick=()=>{month=new Date(y,m+1,1);renderCalendar(bookings);fit()};
}
function renderReviews(reviews){
  const box=el('reviews');
  if(bad(reviews)){showError(box,reviews.__error,load);return}
  box.innerHTML=`<div class="line"><p style="font-size:16px;font-weight:700">Recent reviews</p><a class="link" href="guide-reviews.html" style="font-size:13px;text-decoration:none">See all</a></div>`+(reviews.length?reviews.slice(-3).reverse().map(r=>`<div style="background:#f4f7f7;border-radius:12px;padding:12px"><p><b>${esc(r.name)}</b> <span style="color:#f97316">${'★'.repeat(r.rating)}</span></p><p class="g small" style="white-space:normal">${esc(r.comment)||'No comment'}</p></div>`).join(''):emptyHtml('No reviews yet.'));
}
load();
