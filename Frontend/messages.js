/* Messages for travelers and guides: only people you are allowed to message appear. Refreshes every few seconds. */
let contacts=[],open=null,bookings=[],people=[],timer=null;
const isGuide=ROLE==='guide';
async function loadContacts(){
  try{contacts=await api.get('/api/chats')}catch(e){showError('list',e,loadContacts);return}
  if(!open){const want=Number(new URLSearchParams(location.search).get('with'));open=contacts.find(c=>c.id===want)||contacts[0]||null}
  drawList();selectChat();
}
function drawList(){
  const q=el('chat-search').value.trim().toLowerCase(),list=contacts.filter(c=>c.name.toLowerCase().includes(q));
  el('list').innerHTML=list.length?list.map(c=>`<div data-id="${c.id}" class="line" style="justify-content:flex-start;gap:10px;padding:12px;border-radius:12px;cursor:pointer;background:${open&&open.id===c.id?'#ccfbf1':'transparent'}"><span class="av" style="background:${colorFor(c.id)}">${esc(initials(c.name))}</span><div><p style="font-weight:600">${esc(c.name)}</p><p class="g small">${c.lastAt?new Date(c.lastAt).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'No messages yet'}</p></div></div>`).join('')
    :emptyHtml(contacts.length?'No chats match your search.':isGuide?'Travelers who book you or write to you appear here.':'Guides and connected companions appear here. Book a guide or connect with a companion to start chatting.');
  el('list').querySelectorAll('[data-id]').forEach(d=>d.onclick=()=>{open=contacts.find(c=>c.id==d.dataset.id);drawList();selectChat()});
}
async function selectChat(){
  const on=!!open;el('msg').disabled=el('send').disabled=!on;
  el('chat-head').textContent=open?open.name:'Select a chat';
  if(!on){el('msgs').innerHTML=emptyHtml('You have no conversations yet.');el('ctx').innerHTML='';return}
  await drawMessages(true);drawContext();
}
async function drawMessages(scroll){
  if(!open)return;const id=open.id;
  try{
    const list=await api.get('/api/chats/'+id);if(!open||open.id!==id)return;
    const box=el('msgs'),atBottom=box.scrollHeight-box.scrollTop-box.clientHeight<60;
    box.innerHTML=list.length?list.map(m=>`<div style="align-self:flex-${m.mine?'end':'start'};max-width:70%"><div style="padding:10px 14px;border-radius:14px;background:${m.mine?'#0f766e':'#fff'};color:${m.mine?'#fff':'#0f172a'};border:1px solid #e2e8f0;white-space:pre-wrap;word-break:break-word;line-height:1.4">${esc(m.body)}</div><p class="g small" style="text-align:${m.mine?'right':'left'};margin-top:3px">${new Date(m.at).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</p></div>`).join(''):emptyHtml('No messages yet. Say hello below.');
    if(scroll||atBottom)box.scrollTop=box.scrollHeight;
  }catch(e){showError('msgs',e,()=>drawMessages(true))}
}
/* The right panel shows what you share with this person: bookings and, for travelers, their trip */
async function drawContext(){
  if(!open)return;
  try{
    [bookings,people]=await Promise.all([api.get('/api/bookings'),isGuide?Promise.resolve([]):api.get('/api/companions')]);
    const mine=bookings.filter(b=>(isGuide?b.travelerId:b.guideId)===open.id),mate=people.find(p=>p.id===open.id&&p.status==='accepted');
    el('ctx').innerHTML=`<p style="font-size:16px;font-weight:700">About ${esc(open.name)}</p>`
      +(mate?`<div style="background:#f4f7f7;border-radius:12px;padding:12px"><p class="g small">Travel companion</p><p style="font-weight:600;white-space:normal">${mate.destination?esc(mate.destination):'No trip yet'}</p><p class="g small">${mate.destination?esc(mate.start)+' · '+mate.days+' day(s) · '+mate.match+'% match':''}</p></div>`:'')
      +(mine.length?`<p class="g small" style="font-weight:600">BOOKINGS</p>`+mine.map(b=>`<div style="background:#f4f7f7;border-radius:12px;padding:12px"><p style="font-weight:600">${esc(b.start)} · ${b.days} day${b.days>1?'s':''}</p><p class="g small">${b.travelers} traveler${b.travelers>1?'s':''} · ${inr(b.amount)} · <b style="text-transform:capitalize">${esc(b.state)}</b></p></div>`).join(''):(mate?'':emptyHtml('No bookings with this person.')));
  }catch(e){showError('ctx',e)}
}
async function send(){
  const body=el('msg').value.trim();if(!open||!body)return;
  el('send').disabled=true;
  try{await api.post('/api/chats/'+open.id,{body});el('msg').value='';await drawMessages(true);loadContactsQuiet()}catch(e){showToast(e.message)}
  el('send').disabled=false;el('msg').focus();
}
async function loadContactsQuiet(){try{contacts=await api.get('/api/chats');drawList()}catch(e){}}
el('send').onclick=send;el('msg').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};el('chat-search').oninput=drawList;
loadContacts();
timer=setInterval(()=>{if(!document.hidden){drawMessages(false);loadContactsQuiet()}},5000);
