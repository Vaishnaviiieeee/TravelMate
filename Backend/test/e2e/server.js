// Starts TravelMate on port 3300 against the TEST database with fake map, weather and Wikipedia services, plus an admin account.
// Used by the browser workflow tests:  node test/e2e/server.js   (then run test/e2e/workflows.py)
const h=require('../helpers');
(async()=>{
  await h.startFakeInternet();
  const app=await h.startApp(3300);
  await h.createAdmin(app.pool,'admin@test.in','AdminPass1');
  // sign-up now needs an emailed code, so the browser tests use ready-made verified accounts
  const hash=await require('bcryptjs').hash('abcd123!',4);
  for(const [name,email,role] of [['Sweep Traveler','traveler@test.in','traveler'],['Sweep Guide','guide@test.in','guide']])
    await app.pool.execute("INSERT INTO users (name,email,password_hash,role,status) VALUES (?,?,?,?,'verified')",[name,email,hash,role]);
  console.log('READY http://127.0.0.1:3300');
})().catch(e=>{console.error(e);process.exit(1)});
