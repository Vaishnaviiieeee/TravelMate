/* Login: the server decides the role from the account, so there is nothing to choose here. */
const form=document.getElementById('form'),errorBox=document.getElementById('error');
const fail=m=>{errorBox.textContent=m;errorBox.hidden=!m};
form.onsubmit=async e=>{
  e.preventDefault();fail('');
  const email=document.getElementById('email').value.trim(),password=document.getElementById('password').value;
  if(!email||!password)return fail('Enter your email and password.');
  const button=document.getElementById('login');button.disabled=true;
  try{const d=await api.post('/api/login',{email,password});location.href=d.next}
  catch(err){fail(err.message);button.disabled=false}
};
/* If someone is already signed in, offer to continue or log out instead of silently logging them out. */
me().then(u=>{
  const box=document.getElementById('already');box.hidden=false;
  box.innerHTML=`You are signed in as <b>${esc(u.name)}</b>. <a class="link" href="${{traveler:'dashboard.html',guide:'guide-dashboard.html',admin:'admin-dashboard.html'}[u.role]}">Continue</a> or <span class="link" id="out" style="cursor:pointer">log out</span>.`;
  document.getElementById('out').onclick=async()=>{await fetch('/api/logout',{method:'POST'});location.reload()};
}).catch(()=>{});
bindGo();fit();
// Show or hide the password
const passwordInput=document.getElementById('password');
const togglePassword=document.getElementById('togglePassword');

togglePassword.onclick=()=>{
  if(passwordInput.type==='password'){
    passwordInput.type='text';
    togglePassword.textContent='Hide';
  }else{
    passwordInput.type='password';
    togglePassword.textContent='Show';
  }
};
