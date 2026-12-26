const router=require('express').Router(),db=require('../database/pool'),osm=require('../services/osm'),itin=require('../services/itinerary'),trips=require('../services/trips');
const {wrap,int,text,HttpError}=require('../utils/validate'),{only}=require('../middleware/auth');
router.use(['/itinerary','/trip','/trips'],only('traveler')); // only these paths; this router is mounted at /api

const cleanPlace=p=>{const x={name:String(p&&p.name||'').trim().slice(0,120),lat:Number(p&&p.lat),lng:Number(p&&p.lng),cat:String(p&&p.cat||'Sight').slice(0,30),addr:String(p&&p.addr||'').slice(0,120),paid:!!(p&&p.paid)};
  return x.name&&Number.isFinite(x.lat)&&Number.isFinite(x.lng)&&Math.abs(x.lat)<=90&&Math.abs(x.lng)<=180?x:null};
const summary=t=>({id:t.id,destination:t.destination,start:t.start,days:t.days,budget:t.budget});

// Routing failures: log the reason, tell the user nothing was changed.
const roads=p=>p.catch(e=>{console.error('Routing:',e.message);throw new HttpError(502,'Could not get road distances from the routing service. Your itinerary was not changed. Please try again.')});

// The saved itinerary of the current trip. The first time it is opened, a suggested one is built from OpenStreetMap and saved.
router.get('/itinerary',wrap(async(req,res)=>{
  const t=await trips.current(req.user.id);if(!t)return res.json({});
  let days=await itin.get(t.id);
  if(!days&&req.query.saved==='1')return res.json({trip:summary(t),days:[],custom:false,none:true}); // read-only view: do not build one now
  if(!days){
    const city=t.destination.split(',')[0].trim().toLowerCase();
    const [rows]=await db.execute('SELECT data FROM attractions ORDER BY id');
    const own=rows.map(r=>JSON.parse(r.data)).filter(a=>a.status==='Active'&&String(a.dest).toLowerCase()===city);
    let found=[];
    try{found=await osm.attractions(t.destination)}catch(e){console.error('OpenStreetMap:',e.message);if(!own.length)throw new HttpError(502,'Could not reach OpenStreetMap. Check your internet and try again in a minute.')}
    const names=new Set(own.map(a=>a.name.toLowerCase())),pool=[...own,...found.filter(a=>!names.has(a.name.toLowerCase()))];
    if(!pool.length)return res.json({trip:summary(t),days:[],custom:false,empty:true});
    const plan=await osm.plan(pool,Math.min(t.days,14));
    // Building takes a while; do not overwrite a route the traveler saved in the meantime.
    if(!await itin.get(t.id))await itin.save(t.id,plan.map(d=>({route:d.route,stops:d.stops})),'auto');
    days=await itin.get(t.id);
  }
  res.json({trip:summary(t),days,custom:t.itinerary_source==='custom'});
}));

// Shortlist of places the traveler wants to visit (any number, up to 100).
const shortlist=async id=>{const [r]=await db.execute('SELECT data FROM trip_places WHERE trip_id=?',[id]);return r.length?JSON.parse(r[0].data):[]};
router.get('/trip/places',wrap(async(req,res)=>{const t=await trips.current(req.user.id);
  res.json(t?{trip:{destination:t.destination,days:t.days},places:await shortlist(t.id)}:{trip:null,places:[]})}));
router.post('/trip/places',wrap(async(req,res)=>{
  const t=await trips.mustCurrent(req.user.id),b=req.body||{};let list=b.clear?[]:await shortlist(t.id);
  if(Array.isArray(b.remove))list=list.filter((_,i)=>!b.remove.includes(i));
  const key=p=>p.name.toLowerCase()+'|'+p.lat.toFixed(3)+'|'+p.lng.toFixed(3),have=new Set(list.map(key));
  for(const raw of Array.isArray(b.add)?b.add:[]){const p=cleanPlace(raw);if(p&&!have.has(key(p))&&list.length<100){list.push(p);have.add(key(p))}}
  await db.execute('REPLACE INTO trip_places VALUES (?,?)',[t.id,JSON.stringify(list)]);
  res.json({places:list});
}));
// Builds the shortest route through the shortlist (or a list sent in the request) and saves it as the trip's itinerary.
router.post('/trips/route',wrap(async(req,res)=>{
  const t=await trips.mustCurrent(req.user.id);
  const b=req.body||{};

  const stops=(Array.isArray(b.stops)?b.stops.map(cleanPlace):await shortlist(t.id)).filter(Boolean);

  if(stops.length<2)throw new HttpError(400,'Add at least 2 places to your trip first');
  if(stops.length>100)throw new HttpError(400,'Up to 100 places are supported');

  let start=null;

  if(b.start!==undefined&&b.start!==null){
    const lat=Number(b.start.lat),lng=Number(b.start.lng);

    if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180){
      throw new HttpError(400,'Invalid current location');
    }

    start={lat,lng};
  }

  const days=Math.min(t.days,14,stops.length);
  if(Math.ceil(stops.length/days)+(start?1:0)>25)throw new HttpError(400,'Too many places per day for road routing. Add trip days or remove some places.');

  const plan=await roads(osm.planSelected(stops,days,start));

  await itin.save(t.id,plan,'custom');
  res.json({ok:true,days:plan.length,places:stops.length});
}));
router.delete('/trips/route',wrap(async(req,res)=>{const t=await trips.current(req.user.id);if(t)await itin.clear(t.id);res.json({ok:true})}));

// Editing the saved itinerary.
const mustItem=async(req)=>{const t=await trips.mustCurrent(req.user.id),it=await itin.findItem(t.id,int(req.params.id,1,2147483647)||0);if(!it)throw new HttpError(404,'That place is not in your itinerary');return {t,it}};
router.post('/itinerary/items',wrap(async(req,res)=>{
  const t=await trips.mustCurrent(req.user.id),day=int(req.body.day,1,Math.min(t.days,14)),p=cleanPlace(req.body.place);
  if(!day||!p)throw new HttpError(400,`Choose a day from 1 to ${t.days} and a place with a location`);
  const id=await itin.addItem(t.id,day,{...p,notes:text(req.body.notes,0,500)||''});res.json({ok:true,id});
}));
router.patch('/itinerary/items/:id',wrap(async(req,res)=>{
  const {t,it}=await mustItem(req),b=req.body||{},ch={};
  if(b.day!==undefined){ch.day=int(b.day,1,Math.min(t.days,14));if(!ch.day)throw new HttpError(400,'Invalid day')}
  if(b.position!==undefined){ch.position=int(b.position,0,200);if(ch.position===null)throw new HttpError(400,'Invalid position')}
  if(b.notes!==undefined){ch.notes=text(b.notes,0,500);if(ch.notes===null)throw new HttpError(400,'Notes can be up to 500 characters')}
  if(b.status!==undefined){if(!['planned','visited','skipped'].includes(b.status))throw new HttpError(400,'Invalid status');ch.status=b.status}
  if(!Object.keys(ch).length)throw new HttpError(400,'Nothing to change');
  await itin.updateItem(t.id,it,ch);res.json({ok:true});
}));
router.delete('/itinerary/items/:id',wrap(async(req,res)=>{const {t,it}=await mustItem(req);await itin.removeItem(t.id,it);res.json({ok:true})}));
router.post('/itinerary/days/:day/optimize',wrap(async(req,res)=>{
  const t=await trips.mustCurrent(req.user.id),day=int(req.params.day,1,14);if(!day)throw new HttpError(400,'Invalid day');
  await roads(itin.optimizeDay(t.id,day));res.json({ok:true});
}));
module.exports=router;
