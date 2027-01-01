
const {brevo}=require('../config');

// Keep sent emails in memory during automated tests only.
if(process.env.NODE_ENV==='test'){
  exports.testEmails=[];

  exports.sendEmail=async(to,subject,htmlContent)=>{
    exports.testEmails.push({to,subject,htmlContent});
    return true;
  };
}else{
  exports.sendEmail=async(to,subject,htmlContent)=>{
    if(!brevo.apiKey||!brevo.senderEmail){
      throw new Error('Email service is not configured');
    }

    const response=await fetch('https://api.brevo.com/v3/smtp/email',{
      method:'POST',
      headers:{
        'accept':'application/json',
        'api-key':brevo.apiKey,
        'content-type':'application/json'
      },
      body:JSON.stringify({
        sender:{
          name:brevo.senderName,
          email:brevo.senderEmail
        },
        to:[{email:to}],
        subject,
        htmlContent
      }),
      signal:AbortSignal.timeout(15000)
    });

    if(!response.ok){
      const error=await response.text();
      console.error('Brevo email request failed:',response.status,error.slice(0,500));
      throw new Error('Could not send email. Please try again.');
    }

    // "Accepted" is not "delivered": the message id lets you look it up in Brevo's logs.
    const {messageId}=await response.json().catch(()=>({}));
    console.log('Brevo accepted an email (not yet proof of delivery). messageId:',messageId||'none');
    return true;
  };
}
