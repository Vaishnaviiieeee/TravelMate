/* Users and guide approvals: every action is saved in MySQL; suspended people are signed out on their next request. */
let users=[],tab=new URLSearchParams(location.search).get('tab')==='users'?'all':'pending';
const TABS=[['pending','Pending guides',u=>u.role==='guide'&&u.status==='pending'],['all','All users',()=>true],['travelers','Travelers',u=>u.role==='traveler'],['guides','Guides',u=>u.role==='guide'],['suspended','Suspended or rejected',u=>u.status==='rejected']];
async function load(){
  el('state').innerHTML='';
  try{users=await api.get('/api/admin/users');render()}catch(e){el('table').innerHTML='';showError('state',e,load);fit()}
}
const label=u=>u.status==='rejected'?['Suspended','']:u.role==='guide'?(u.status==='verified'?['Verified','ok']:['Pending','warn']):['Active','ok'];
function render(){
  const pending=users.filter(TABS[0][2]).length;
  el('banner').innerHTML=pending?`<div class="line" style="background:#ffedd5;border-radius:14px;padding:16px 20px"><p style="white-space:normal"><b>${pending} guide application${pending>1?'s are':' is'} waiting for approval.</b> Open the documents before you decide.</p></div>`:'';
  el('tabs').innerHTML=TABS.map(([k,l,f])=>`<button class="${k===tab?'on':''}" data-t="${k}">${l} (${users.filter(f).length})</button>`).join('');
  el('tabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;render()});
  const q=el('q').value.trim().toLowerCase(),list=users.filter(TABS.find(t=>t[0]===tab)[2]).filter(u=>!q||u.name.toLowerCase().includes(q)||u.email.toLowerCase().includes(q));
  el('table').innerHTML=list.length?tableHtml(['User','Role','Joined','Documents','Status','Actions'],list.map(u=>{
    const [l,c]=label(u);
    const docs=u.role==='guide'?(u.docs.length?u.docs.map(d=>`<a class="link" target="_blank" rel="noopener" href="/api/admin/docs/${d.id}" style="font-weight:600">${d.kind==='id'?'ID':'Licence'}</a>`).join(' · '):'<span class="g">None uploaded</span>'):'<span class="g">—</span>';
    let act='';
    if(u.role==='guide'&&u.status==='pending')act=`<button class="primary" data-ok="${u.id}" style="padding:6px 14px">Approve</button> <button data-no="${u.id}" style="padding:6px 14px">Reject</button>`;
    else if(u.status==='rejected')act=`<button data-restore="${u.id}" style="padding:6px 14px">${u.role==='guide'?'Approve':'Restore'}</button>`;
    else act=`<button data-suspend="${u.id}" style="padding:6px 14px;color:#dc2626">Suspend</button>`;
    return [`<div style="display:flex;gap:10px;align-items:center"><span class="av" style="width:34px;height:34px;background:${colorFor(u.id)}">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b><p class="g small">${esc(u.email)}</p></div></div>`,u.role==='guide'?'Guide':'Traveler',esc(u.date),docs,`<span class="chip ${c}">${l}</span>`,act]})):emptyHtml(users.length?'No users match.':'No users have registered yet.');
  el('foot').textContent=`Showing ${list.length} of ${users.length} user${users.length===1?'':'s'}`;
  const act=(sel,fn,msg,ask)=>el('table').querySelectorAll(sel).forEach(b=>b.onclick=async()=>{if(ask&&!confirmDelete(ask))return;try{await fn(b.dataset[Object.keys(b.dataset)[0]]);showToast(msg);await load()}catch(e){showToast(e.message)}});
  act('[data-ok]',id=>api.post('/api/admin/guides/'+id,{approve:true}),'Guide approved');
  act('[data-no]',id=>api.post('/api/admin/guides/'+id,{approve:false}),'Guide rejected','Reject this guide application?');
  act('[data-restore]',id=>api.post('/api/admin/users/'+id,{active:true}),'Account restored');
  act('[data-suspend]',id=>api.post('/api/admin/users/'+id,{active:false}),'Account suspended','Suspend this account? They will be signed out and cannot log in.');
  fit();
}
el('q').oninput=render;
load();
