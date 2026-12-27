const form=document.getElementById('forgotForm');
const message=document.getElementById('message');
const button=document.getElementById('submit');

form.onsubmit=async e=>{
  e.preventDefault();

  message.hidden=true;

  const email=document.getElementById('email').value.trim();

  if(!email){
    message.textContent='Please enter your email address.';
    message.hidden=false;
    return;
  }

  button.disabled=true;

  try{
    const result=await api.post('/api/forgot-password',{email});
    message.textContent=result.message;
    message.hidden=false;
  }catch(err){
    message.textContent=err.message||'Something went wrong. Please try again.';
    message.hidden=false;
  }

  button.disabled=false;
};

fit();