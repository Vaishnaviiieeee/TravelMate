const form=document.getElementById('resetForm');
const message=document.getElementById('message');
const button=document.getElementById('submit');

const token=new URLSearchParams(location.search).get('token');

form.onsubmit=async e=>{
  e.preventDefault();

  message.hidden=true;

  const password=document.getElementById('password').value;
  const confirmPassword=document.getElementById('confirmPassword').value;

  if(!token){
    message.textContent='Invalid reset link. Please request a new one.';
    message.hidden=false;
    return;
  }

  if(password!==confirmPassword){
    message.textContent='Passwords do not match.';
    message.hidden=false;
    return;
  }

  if(password.length<8||!/[A-Za-z]/.test(password)||!/[0-9]/.test(password)){
    message.textContent='Password must have at least 8 characters, including a letter and a number.';
    message.hidden=false;
    return;
  }

  button.disabled=true;

  try{
    const result=await api.post('/api/reset-password',{token,password});
    message.style.color='#15803d';
    message.textContent=result.message;
    message.hidden=false;
    form.reset();

    setTimeout(()=>location.href='login.html',2500);
  }catch(err){
    message.style.color='#b91c1c';
    message.textContent=err.message||'Unable to reset password. Please try again.';
    message.hidden=false;
    button.disabled=false;
  }
};

fit();