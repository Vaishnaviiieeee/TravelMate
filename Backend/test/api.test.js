const {test,before,after}=require('node:test'),assert=require('node:assert/strict');

const h=require('./helpers');
let app,fake;const PW='Passw0rd!';
const pdf=Buffer.from('%PDF-1.4 fake').toString('base64'),pdfUrl='data:application/pdf;base64,'+pdf;
before(async()=>{fake=await h.startFakeInternet();app=await h.startApp();await h.createAdmin(app.pool,'admin@test.in','AdminPass1')});
after(async()=>{
  console.log('CLEANUP: Starting app close');

  await app.close();

  console.log('CLEANUP: App close finished');

  await new Promise((resolve) => {
    fake.closeAllConnections();

    fake.close(() => {
  console.log('CLEANUP: Fake server closed');
  console.log('ACTIVE RESOURCES:', process.getActiveResourcesInfo());
  resolve();
   });
  });
});
const client=()=>new h.Client(app.base);
const signup=async(role,name,email)=>{
  const c=client();
  const emails=require('../services/email').testEmails;
  const before=emails.length;

  const r=await c.post('/api/register',{name,email,password:PW,role});

  if(r.status!==200||!r.data.pendingVerification)return {c,r};

  const sent=emails[before];
  if(!sent)throw new Error('Test OTP email was not captured');

  const match=sent.htmlContent.match(/<h1[^>]*>(\d{6})<\/h1>/);
  if(!match)throw new Error('Could not read OTP from test email');

  const verified=await c.post('/api/verify-email',{code:match[1]});
  return {c,r:verified};
};
const login=async(email,pw=PW)=>{const c=client();const r=await c.post('/api/login',{email,password:pw});return {c,r}};
const tripBody=(o={})=>({destination:'Jaipur, India',start:h.future(60),days:3,budget:30000,details:{chips:['Heritage','Food']},...o});

test('security: CSRF, headers and protected routes',async()=>{
  const c=client();
  assert.equal((await c.raw('POST','/api/login',{email:'a@b.in',password:'x'})).status,403,'login without a CSRF token is blocked');
  const home=await c.raw('GET','/login.html');
  assert.ok(home.headers.get('content-security-policy'),'security headers are sent');
  assert.equal(home.headers.get('x-powered-by'),null);
  assert.equal((await c.get('/api/trips')).status,401,'trips need a login');
  assert.equal((await c.get('/api/admin/users')).status,401);
  assert.equal((await c.raw('GET','/dashboard.html')).status,302,'pages redirect to login');
});
test('auth: register, validation, login, logout, profile',async()=>{
  const a=await signup('traveler','Tina Traveler','tina@test.in');
  assert.equal(a.r.status,200);assert.match(a.r.data.next,/dashboard/);
  assert.equal((await a.c.get('/api/me')).data.name,'Tina Traveler','name comes from the session, not a fixed identity');
  assert.equal((await signup('traveler','X','weak@test.in')).r.status,400,'a short name is refused');
  const weak=client();assert.equal((await weak.post('/api/register',{name:'Weak Pw',email:'weak@test.in',password:'short',role:'traveler'})).status,400);
  assert.equal((await signup('traveler','Tina Two','tina@test.in')).r.status,409,'duplicate email');
  assert.equal((await login('tina@test.in','wrongpass1')).r.status,401);
  const l=await login('tina@test.in');assert.equal(l.r.status,200);
  assert.equal((await l.c.put('/api/me',{name:'Tina T.',phone:'+91 99999 11111'})).status,200);
  assert.equal((await l.c.get('/api/me')).data.name,'Tina T.');
  assert.equal((await l.c.put('/api/me',{currentPassword:'bad',newPassword:'NewPass123'})).status,403);
  assert.equal((await l.c.put('/api/me',{currentPassword:PW,newPassword:'NewPass123'})).status,200);
  assert.equal((await login('tina@test.in',PW)).r.status,401,'old password stops working');
  await l.c.post('/api/logout');assert.equal((await l.c.get('/api/me')).status,401,'logout ends the session');
  await app.pool.execute("UPDATE users SET password_hash=(SELECT password_hash FROM (SELECT password_hash FROM users WHERE email='admin@test.in') x) WHERE email='tina@test.in'"); // reset for later tests
  await app.pool.execute("UPDATE users SET password_hash=? WHERE email='tina@test.in'",[await require('bcryptjs').hash(PW,4)]);
});
test('roles: users cannot use other roles APIs',async()=>{
  const t=await login('tina@test.in'),adm=await login('admin@test.in','AdminPass1');
  assert.equal(adm.r.status,200);assert.match(adm.r.data.next,/admin/);
  assert.equal((await t.c.get('/api/admin/users')).status,403);
  assert.equal((await t.c.get('/api/earnings')).status,403);
  assert.equal((await adm.c.get('/api/trips')).status,403);
  assert.equal((await t.c.raw('GET','/admin-dashboard.html')).status,302);
  assert.equal((await adm.c.raw('GET','/admin-dashboard.html')).status,200);
});

let tripA,tripB,bob;
test('trips: create, list, view, edit, activate, ownership, delete',async()=>{
  const t=await login('tina@test.in');
  assert.equal((await t.c.post('/api/trips',tripBody({days:0}))).status,400);
  assert.equal((await t.c.post('/api/trips',tripBody({start:'2030-02-31'}))).status,400,'impossible date');
  const a=await t.c.post('/api/trips',tripBody());assert.equal(a.status,200);tripA=a.data.id;
  const again=await t.c.post('/api/trips',tripBody({budget:45000}));assert.equal(again.data.id,tripA,'same destination and date updates the trip');
  const b=await t.c.post('/api/trips',tripBody({destination:'Goa, India',start:h.future(90),days:2,budget:20000}));tripB=b.data.id;
  let list=(await t.c.get('/api/trips')).data;
  assert.equal(list.length,2);assert.equal(list[0].id,tripB,'newest planned trip is current');assert.equal(list[0].current,true);
  assert.equal(list.find(x=>x.id===tripA).budget,45000,'budget update persisted');
  assert.equal((await t.c.post(`/api/trips/${tripA}/activate`)).status,200);
  assert.equal((await t.c.get('/api/trips')).data[0].id,tripA);
  assert.equal((await t.c.put(`/api/trips/${tripA}`,{budget:50000,status:'ongoing'})).status,200);
  const one=(await t.c.get(`/api/trips/${tripA}`)).data;assert.equal(one.budget,50000);assert.equal(one.status,'ongoing');
  assert.equal((await t.c.put(`/api/trips/${tripA}`,{status:'bogus'})).status,400);
  bob=await signup('traveler','Bob Rover','bob@test.in');
  assert.equal((await bob.c.get(`/api/trips/${tripA}`)).status,404,'another traveler cannot read this trip');
  assert.equal((await bob.c.put(`/api/trips/${tripA}`,{budget:1})).status,404);
  assert.equal((await bob.c.del(`/api/trips/${tripA}`)).status,404);
});
test('itinerary: generated, saved, edited and kept per trip',async()=>{
  const t=await login('tina@test.in');await t.c.post(`/api/trips/${tripA}/activate`);
  const first=(await t.c.get('/api/itinerary')).data;
  assert.ok(first.days.length>=1,'an itinerary is built from the map data');assert.equal(first.trip.id,tripA);
  const stopCount=first.days.reduce((n,d)=>n+d.stops.length,0);
  const second=(await t.c.get('/api/itinerary')).data;
  assert.equal(second.days[0].stops[0].id,first.days[0].stops[0].id,'reloading returns the saved itinerary, not a new one');
  const add=await t.c.post('/api/itinerary/items',{day:1,place:{name:'My Cafe',lat:26.91,lng:75.81,cat:'Food'}});assert.equal(add.status,200);
  let it=(await t.c.get('/api/itinerary')).data;
  assert.equal(it.days.reduce((n,d)=>n+d.stops.length,0),stopCount+1);assert.equal(it.custom,true);
  const item=it.days[0].stops.find(s=>s.name==='My Cafe');
  assert.equal((await t.c.patch(`/api/itinerary/items/${item.id}`,{notes:'Breakfast here',status:'visited'})).status,200);
  assert.equal((await t.c.patch(`/api/itinerary/items/${item.id}`,{status:'bogus'})).status,400);
  assert.equal((await t.c.patch(`/api/itinerary/items/${item.id}`,{day:3})).status,200);
  it=(await t.c.get('/api/itinerary')).data;const moved=it.days.flatMap(d=>d.stops.map(s=>({...s,day:d.day}))).find(s=>s.id===item.id);
  assert.equal(moved.day,3);assert.equal(moved.notes,'Breakfast here');assert.equal(moved.status,'visited');
  assert.equal((await t.c.post('/api/itinerary/days/3/optimize')).status,200);
  assert.equal((await t.c.post('/api/itinerary/items',{day:9,place:{name:'X',lat:1,lng:1}})).status,400,'day outside the trip');
  assert.equal((await bob.c.patch(`/api/itinerary/items/${item.id}`,{notes:'hack'})).status,400,'another traveler has no trip');
  await bob.c.post('/api/trips',tripBody({destination:'Pune, India'}));
  assert.equal((await bob.c.patch(`/api/itinerary/items/${item.id}`,{notes:'hack'})).status,404,'another traveler cannot edit this itinerary');
  assert.equal((await t.c.del(`/api/itinerary/items/${item.id}`)).status,200);
  await t.c.post(`/api/trips/${tripB}/activate`);
  const other=(await t.c.get('/api/itinerary')).data;assert.equal(other.trip.id,tripB);
  assert.ok(!other.days.some(d=>d.stops.some(s=>s.name==='My Cafe')),'trips never show each other\'s itinerary');
  await t.c.post(`/api/trips/${tripA}/activate`);
  const reset=await t.c.put(`/api/trips/${tripA}`,{days:4});assert.equal(reset.data.itineraryReset,true,'changing the days resets the itinerary');
});
test('shortlist and shortest route',async()=>{
  const t=await login('tina@test.in');await t.c.post(`/api/trips/${tripA}/activate`);
  const places=[3,0,5,1,4,2].map(i=>({name:'P'+i,lat:26.9,lng:75.8+i*0.05}));
  assert.equal((await t.c.post('/api/trips/route',{})).status,400,'needs places first');
  await t.c.post('/api/trip/places',{add:places});
  assert.equal((await t.c.get('/api/trip/places')).data.places.length,6);
  await t.c.put(`/api/trips/${tripA}`,{days:1});
  assert.equal((await t.c.post('/api/trips/route',{})).status,200);
  const day=(await t.c.get('/api/itinerary')).data.days[0];
  assert.deepEqual(day.stops.map(s=>s.name),['P0','P1','P2','P3','P4','P5'],'stops are in shortest order along the line');
});
test('expenses: CRUD, trip ownership and budget summary',async()=>{
  const t=await login('tina@test.in');await t.c.post(`/api/trips/${tripA}/activate`);
  const no=await login('bob@test.in');
  assert.equal((await t.c.post('/api/expenses',{date:h.future(61),desc:'Hotel',cat:'Stay',amount:0})).status,400);
  assert.equal((await t.c.post('/api/expenses',{date:h.future(61),desc:'Hotel',cat:'Made up',amount:10})).status,400,'only real categories');
  assert.equal((await t.c.put('/api/expenses/plan',{plan:{Stay:99999999}})).status,400,'plans cannot exceed the trip budget');
  assert.equal((await t.c.put('/api/expenses/plan',{plan:{Stay:20000,Food:10000}})).status,200);
  assert.deepEqual((await t.c.get('/api/expenses/plan')).data.plan,{Stay:20000,Food:10000});
  const e1=await t.c.post('/api/expenses',{date:h.future(61),desc:'Hotel',cat:'Stay',amount:4000});assert.equal(e1.status,200);
  const e2=await t.c.post('/api/expenses',{date:h.future(61),desc:'Lunch',cat:'Food',amount:600});
  assert.equal((await t.c.get('/api/expenses')).data.length,2);
  let s=(await t.c.get('/api/expenses/summary')).data;assert.equal(s.total,4600);assert.equal(s.remaining,s.budget-4600);assert.equal(s.byCategory.find(c=>c.category==='Stay').total,4000);
  assert.equal((await t.c.put(`/api/expenses/${e2.data.id}`,{date:h.future(61),desc:'Dinner',cat:'Food',amount:900})).status,200);
  assert.equal((await t.c.get('/api/expenses/summary')).data.total,4900,'edit updates totals');
  assert.equal((await no.c.put(`/api/expenses/${e1.data.id}`,{date:h.future(61),desc:'x',cat:'Stay',amount:1})).status,404,'not your expense');
  assert.equal((await no.c.del(`/api/expenses/${e1.data.id}`)).status,404);
  await t.c.post(`/api/trips/${tripB}/activate`);assert.equal((await t.c.get('/api/expenses')).data.length,0,'expenses belong to one trip');
  await t.c.post(`/api/trips/${tripA}/activate`);
  assert.equal((await t.c.del(`/api/expenses/${e2.data.id}`)).status,200);
  assert.equal((await t.c.get('/api/expenses')).data.length,1);
});
test('companions: matching rules, duplicates, self, privacy, requests',async()=>{
  const t=await login('tina@test.in'),b=await login('bob@test.in');
  await b.c.post('/api/trips',tripBody({destination:'Jaipur, India',start:h.future(61),days:3,budget:40000,details:{chips:['Heritage']}}));
  const list=(await t.c.get('/api/companions')).data,bobRow=list.find(x=>x.name==='Bob Rover');
  assert.ok(bobRow.match>=40,'same destination scores at least 40');assert.equal(bobRow.breakdown.destination,40);assert.ok(!list.some(x=>x.name.startsWith('Tina')),'never matched with yourself');
  const bobId=bobRow.id,tinaId=(await t.c.get('/api/me')).data.id;
  assert.equal((await t.c.post(`/api/companions/${tinaId}`,{action:'send'})).status,400,'cannot request yourself');
  assert.equal((await t.c.post(`/api/companions/${bobId}`,{action:'send'})).status,200);
  assert.equal((await t.c.post(`/api/companions/${bobId}`,{action:'send'})).status,409,'no duplicate requests');
  assert.equal((await b.c.post(`/api/companions/${tinaId}`,{action:'send'})).status,409,'no reverse duplicate either');
  assert.equal((await t.c.post(`/api/companions/${bobId}`,{action:'accept'})).status,404,'the sender cannot accept their own request');
  assert.equal((await b.c.post(`/api/companions/${tinaId}`,{action:'accept'})).status,200);
  assert.equal((await t.c.get('/api/companions')).data.find(x=>x.id===bobId).status,'accepted');
  const hidden=await signup('traveler','Hidden Hal','hal@test.in');await hidden.c.put('/api/me',{discoverable:false});
  assert.ok(!(await t.c.get('/api/companions')).data.some(x=>x.name==='Hidden Hal'),'privacy setting hides the traveler');
  assert.equal((await t.c.post(`/api/companions/${hidden.r.data?1:1}`,{action:'send'})).status>=400,true);
});
test('messaging: only allowed people, history, timestamps',async()=>{
  const t=await login('tina@test.in'),b=await login('bob@test.in'),stranger=await signup('traveler','Stan Stranger','stan@test.in');
  const bobId=(await b.c.get('/api/me')).data.id;
  assert.equal((await t.c.get('/api/chats')).data.some(c=>c.id===bobId),true,'accepted companions can chat');
  assert.equal((await t.c.post(`/api/chats/${bobId}`,{body:'Hello Bob'})).status,200);
  assert.equal((await t.c.post(`/api/chats/${bobId}`,{body:'   '})).status,400);
  const msgs=(await b.c.get(`/api/chats/${(await t.c.get('/api/me')).data.id}`)).data;
  assert.equal(msgs.length,1);assert.equal(msgs[0].body,'Hello Bob');assert.equal(msgs[0].mine,false);assert.ok(msgs[0].at,'messages have timestamps');
  assert.equal((await stranger.c.get(`/api/chats/${bobId}`)).status,403,'strangers cannot read conversations');
  assert.equal((await stranger.c.post(`/api/chats/${bobId}`,{body:'hi'})).status,403);
});

let guideId,guide;
test('guides: sign-up documents, approval and listing',async()=>{
  const g=await signup('guide','Gita Guide','gita@test.in');assert.equal(g.r.data.pending,true);
  const bad=await g.c.post('/api/signup/guide',{guide:{location:'Jaipur',price:2000,languages:'English',specialties:'Heritage',years:5,about:'Hi'},docs:{id:{name:'id.pdf',data:'data:application/pdf;base64,'+Buffer.from('not a pdf').toString('base64')},license:{name:'l.pdf',data:pdfUrl}}});
  assert.equal(bad.status,400,'a file that only claims to be a PDF is refused');
  const exe=await g.c.post('/api/signup/guide',{guide:{price:2000},docs:{id:{data:'data:application/x-msdownload;base64,AAAA'},license:{data:pdfUrl}}});assert.equal(exe.status,400);
  const ok=await g.c.post('/api/signup/guide',{guide:{location:'Jaipur',price:2000,languages:'English, Hindi',specialties:'Heritage',years:5,about:'Hi',availability:['Mon','Tue','Wed','Thu','Fri']},docs:{id:{name:'id.pdf',data:pdfUrl},license:{name:'l.pdf',data:pdfUrl}}});
  assert.equal(ok.status,200);
  assert.equal((await login('gita@test.in')).r.status,403,'not approved yet');
  const adm=await login('admin@test.in','AdminPass1'),pending=(await adm.c.get('/api/admin/guides')).data.find(x=>x.email==='gita@test.in');guideId=pending.id;
  const users=(await adm.c.get('/api/admin/users')).data,gu=users.find(x=>x.id===guideId);assert.equal(gu.docs.length,2);
  assert.equal((await adm.c.raw('GET','/api/admin/docs/'+gu.docs[0].id)).status,200,'admin can open documents');
  assert.equal((await (await login('tina@test.in')).c.get('/api/admin/docs/'+gu.docs[0].id)).status,403,'travelers cannot');
  assert.equal((await client().get('/api/admin/docs/'+gu.docs[0].id)).status,401,'anonymous cannot');
  assert.equal((await (await login('bob@test.in')).c.get('/api/guides')).data.length,0,'unapproved guides are not listed');
  assert.equal((await adm.c.post('/api/admin/guides/'+guideId,{approve:true})).status,200);
  guide=await login('gita@test.in');assert.equal(guide.r.status,200);
  const listed=(await (await login('bob@test.in')).c.get('/api/guides')).data;assert.equal(listed.length,1);assert.equal(listed[0].price,2000);
  assert.equal((await guide.c.put('/api/profile',{city:'Jaipur',price:2500,languages:'English',specialty:'Food',years:6,about:'Updated',availability:['Mon','Tue','Wed','Thu','Fri']})).status,200);
  assert.equal((await guide.c.get('/api/profile')).data.price,2500);
});
test('bookings: validation, overlap, workflow, re-booking after a completed tour',async()=>{
  const t=await login('tina@test.in'),b=await login('bob@test.in'),g=await login('gita@test.in');
  const nextDow=(dow)=>{let d=new Date(Date.now()+14*864e5);while(d.getUTCDay()!==dow)d=new Date(+d+864e5);return d.toISOString().slice(0,10)};
  const mon=nextDow(1),sat=nextDow(6);
  assert.equal((await t.c.post('/api/bookings',{guideId,start:'2020-01-01',days:1,travelers:1})).status,400,'past dates refused');
  assert.equal((await t.c.post('/api/bookings',{guideId,start:sat,days:1,travelers:1})).status,409,'guide is not available on Saturdays');
  assert.equal((await t.c.post('/api/bookings',{guideId:99999,start:mon,days:1,travelers:1})).status,404);
  const b1=await t.c.post('/api/bookings',{guideId,start:mon,days:2,travelers:2});assert.equal(b1.status,200);
  assert.equal((await t.c.post('/api/bookings',{guideId,start:mon,days:1,travelers:1})).status,409,'duplicate request for the same dates');
  assert.equal((await b.c.post('/api/bookings',{guideId,start:mon,days:1,travelers:1})).status,200,'another traveler may also request (guide decides)');
  const bookings=(await g.c.get('/api/bookings')).data;assert.equal(bookings.length,2);
  const tinaBooking=bookings.find(x=>x.name.startsWith('Tina')),bobBooking=bookings.find(x=>x.name==='Bob Rover');
  assert.equal((await t.c.post(`/api/bookings/${b1.data.id}/status`,{status:'accepted'})).status,409,'travelers cannot accept');
  assert.equal((await g.c.post(`/api/bookings/${tinaBooking.id}`,{accept:true})).status,200);
  const stan=await login('stan@test.in'),taken=await stan.c.post('/api/bookings',{guideId,start:mon,days:1,travelers:1});
  assert.equal(taken.status,409);assert.match(taken.data.error,/already booked/,'dates already confirmed for another traveler cannot be requested');
  assert.equal((await g.c.post(`/api/bookings/${bobBooking.id}`,{accept:true})).status,409,'cannot confirm overlapping tours');
  assert.equal((await g.c.post(`/api/bookings/${bobBooking.id}/status`,{status:'declined'})).status,200);
  assert.equal((await g.c.post(`/api/bookings/${bobBooking.id}/status`,{status:'accepted'})).status,409,'declined is final');
  assert.equal((await g.c.post(`/api/bookings/${tinaBooking.id}/status`,{status:'completed'})).status,409,'not before the last day');
  assert.equal((await (await login('bob@test.in')).c.post(`/api/bookings/${tinaBooking.id}/status`,{status:'cancelled'})).status,404,'not your booking');
  const adm=await login('admin@test.in','AdminPass1');
  assert.equal((await adm.c.post(`/api/admin/bookings/${tinaBooking.id}`,{status:'completed'})).status,200);
  // the old bug: a completed booking used to block this traveler from ever booking the guide again
  const again=await t.c.post('/api/bookings',{guideId,start:new Date(+new Date(mon)+7*864e5).toISOString().slice(0,10),days:1,travelers:1});
  assert.equal(again.status,200,'a traveler can book the same guide again after a completed tour');
  const cancel=await t.c.post(`/api/bookings/${again.data.id}/status`,{status:'cancelled'});assert.equal(cancel.status,200,'traveler can cancel a pending request');
  const earn=(await g.c.get('/api/earnings')).data;assert.equal(earn.length,1);assert.equal(earn[0].state,'completed');assert.equal(earn[0].amount,2500*2);
  assert.equal((await t.c.post('/api/reviews',{bookingId:tinaBooking.id,rating:5,comment:'Great'})).status,200);
  assert.equal((await t.c.post('/api/reviews',{bookingId:tinaBooking.id,rating:9})).status,400);
  assert.equal((await g.c.get('/api/reviews')).data[0].rating,5);
});
test('admin: users, suspension, bookings, analytics, attractions',async()=>{
  const adm=await login('admin@test.in','AdminPass1'),hal=await login('hal@test.in');
  assert.equal(hal.r.status,200);
  assert.equal((await adm.c.post('/api/admin/users/'+(await hal.c.get('/api/me')).data.id,{active:false})).status,200);
  assert.equal((await hal.c.get('/api/trips')).status,401,'a suspended user is logged out immediately');
  assert.equal((await login('hal@test.in')).r.status,403);
  assert.ok((await adm.c.get('/api/admin/bookings')).data.length>=2);
  const an=(await adm.c.get('/api/admin/analytics')).data;assert.ok(an.users.length>=4);assert.ok(an.trips.length>=2);
  const fort={name:'Test Fort',dest:'Jaipur',cat:'Heritage',status:'Active',lat:26.9,lng:75.8,fee:50,dur:2,hours:'9 to 5'};
  assert.equal((await adm.c.post('/api/attractions',{...fort,lat:''})).status,400,'a location is required');
  const made=await adm.c.post('/api/attractions',fort);assert.equal(made.status,200);
  assert.equal((await adm.c.put('/api/attractions/'+made.data.id,{...fort,fee:75})).status,200);
  assert.equal((await adm.c.get('/api/attractions')).data.find(a=>a.id===made.data.id).fee,75,'edit is saved');
  assert.equal((await (await login('tina@test.in')).c.post('/api/attractions',fort)).status,403,'only admins');
  assert.equal((await adm.c.del('/api/attractions/'+made.data.id)).status,200);assert.equal((await adm.c.get('/api/attractions')).data.length,0,'delete is saved');
  assert.equal((await adm.c.post('/api/attractions',fort)).status,200);
  const st=(await adm.c.get('/api/admin/stats')).data;assert.ok(st.trips>=2&&st.users>=4&&st.pendingGuides===0&&st.guides===1);
  assert.ok((await adm.c.get('/api/admin/activity')).data.length>0);
});
test('discovery and weather integrations',async()=>{
  const t=await login('tina@test.in');await t.c.post(`/api/trips/${tripA}/activate`);
  const d=(await t.c.get('/api/destinations')).data;assert.ok(d.list.length>100);assert.deepEqual(d.interests,['Heritage','Food']);
  assert.ok((await t.c.get('/api/explore?name=Jaipur')).data.places.length>0);
  assert.equal((await t.c.get('/api/weather')).data.days.length,3);
  assert.equal((await t.c.post('/api/place-search',{q:'Test'})).data.length,1);
  assert.equal((await t.c.get('/api/notifications')).status,200);
});
test('deleting a trip removes its itinerary and expenses',async()=>{
  const t=await login('tina@test.in');
  assert.equal((await t.c.del(`/api/trips/${tripA}`)).status,200);
  const [[i]]=await app.pool.query('SELECT COUNT(*) n FROM itinerary_items WHERE trip_id=?',[tripA]),[[e]]=await app.pool.query('SELECT COUNT(*) n FROM expenses WHERE trip_id=?',[tripA]);
  assert.equal(i.n+e.n,0);assert.equal((await t.c.get(`/api/trips/${tripA}`)).status,404);
});
