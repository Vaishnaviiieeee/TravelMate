/* My account: edit your details, privacy and password. Saved in MySQL; the name shown everywhere comes from here. */
const say=(id,text,ok)=>{const p=el(id);p.textContent=text;p.style.color=ok?'#16a34a':'#b91c1c';p.hidden=!text};
(async()=>{
  try{
    const u=await me();el('name').value=u.name;el('email').value=u.email;el('phone').value=u.phone||'';
    if(u.role==='traveler'){el('privacy').style.display='flex';el('discoverable').checked=u.discoverable}
  }catch(e){showError('state',e)}
})();
el('profile').onsubmit=async e=>{
  e.preventDefault();say('p-msg','');
  const body={name:el('name').value.trim(),phone:el('phone').value.trim()};if(ROLE==='traveler')body.discoverable=el('discoverable').checked;
  if(body.name.length<2)return say('p-msg','Enter your name.');
  try{await api.put('/api/me',body);mePromise=null;say('p-msg','Saved.',true);const u=await me();document.querySelectorAll('.me-name').forEach(n=>n.textContent=u.name);document.querySelectorAll('.me-av').forEach(n=>n.textContent=initials(u.name))}
  catch(err){say('p-msg',err.message)}
};
el('password').onsubmit=async e=>{
  e.preventDefault();say('w-msg','');
  try{await api.put('/api/me',{currentPassword:el('current').value,newPassword:el('new').value});el('current').value=el('new').value='';say('w-msg','Password changed.',true)}
  catch(err){say('w-msg',err.message)}
};
