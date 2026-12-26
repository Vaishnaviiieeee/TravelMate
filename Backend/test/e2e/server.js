// Starts TravelMate on port 3300 against the TEST database with fake map, weather and Wikipedia services, plus an admin account.
// Used by the browser workflow tests:  node test/e2e/server.js   (then run test/e2e/workflows.py)
const h=require('../helpers');
(async()=>{
  await h.startFakeInternet();
  const app=await h.startApp(3300);
  await h.createAdmin(app.pool,'admin@test.in','AdminPass1');
  console.log('READY http://127.0.0.1:3300');
})().catch(e=>{console.error(e);process.exit(1)});
