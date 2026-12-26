// Read-only email diagnosis. Sends nothing, changes nothing, prints no keys or tokens.
// Run: node --env-file=.env scripts/check-email.js
const readline=require('readline/promises');
const {brevo,db:dbConfig}=require('../config');

const hide=s=>String(s||'').replace(/[^\s@<>]+@[^\s@<>]+/g,'<email>').slice(0,200);
const api=async path=>{
  const r=await fetch('https://api.brevo.com/v3'+path,{headers:{accept:'application/json','api-key':brevo.apiKey},signal:AbortSignal.timeout(15000)});
  return {status:r.status,ok:r.ok,body:await r.json().catch(()=>({}))};
};

(async()=>{
  const rl=readline.createInterface({input:process.stdin,output:process.stdout});
  const mail=(await rl.question('Email address you used on the Forgot password page: ')).trim().toLowerCase();
  rl.close();

  const key=brevo.apiKey;
  console.log('\n1. API key:',!key?'MISSING':key.startsWith('xkeysib-')?'present, API key type':key.startsWith('xsmtpsib-')?'WRONG TYPE (this is an SMTP key, an API key is needed)':'present, unrecognised format');
  console.log('   Sender address:',brevo.senderEmail?'present':'MISSING',/@(gmail|yahoo|outlook|hotmail)\./i.test(brevo.senderEmail)?'(free mail domain: often lands in spam or is rejected)':'');

  const pool=require('../database/pool');
  try{
    const [rows]=await pool.execute('SELECT email_verified FROM users WHERE email=?',[mail]);
    console.log(`2. Account in ${dbConfig.database}:`,!rows.length?'NOT FOUND (no email is sent)':rows[0].email_verified?'found and verified':'found but NOT VERIFIED (no email is sent)');
  }catch(e){console.log('2. Database check failed:',e.code||e.message)}
  await pool.end();

  if(!key)return;
  const account=await api('/account');
  console.log('3. Brevo login:',account.ok?'OK':`FAILED ${account.status} ${hide(account.body.message)}`);
  if(!account.ok)return;

  const senders=await api('/senders');
  if(senders.ok){
    const mine=(senders.body.senders||[]).find(s=>s.email.toLowerCase()===brevo.senderEmail.toLowerCase());
    console.log('4. Sender in Brevo:',!mine?'NOT REGISTERED':mine.active?'verified':'NOT VERIFIED');
  }else console.log('4. Sender check failed:',senders.status);

  const events=await api('/smtp/statistics/events?days=7&limit=15&sort=desc&email='+encodeURIComponent(mail));
  if(!events.ok)return console.log('5. Event log failed:',events.status,hide(events.body.message));
  const list=events.body.events||[];
  console.log('5. Brevo events for this address, last 7 days:',list.length?'':'none');
  for(const e of list)console.log('   ',e.date,e.event,hide(e.reason));
})().catch(e=>{console.log('Check failed:',e.cause?.code||e.message);process.exitCode=1});
