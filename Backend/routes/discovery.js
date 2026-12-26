// Destinations, worldwide place search, attractions, weather, notifications.
const router=require('express').Router(),db=require('../database/pool'),osm=require('../services/osm'),DEST=require('../services/destinations'),weather=require('../services/weather'),trips=require('../services/trips'),itin=require('../services/itinerary');
const {wrap,int,text,HttpError}=require('../utils/validate'),{only,anyUser}=require('../middleware/auth'),{external,userAgent}=require('../config');

const countryName=cc=>{try{return new Intl.DisplayNames(['en'],{type:'region'}).of(cc)}catch(e){return cc}};
const chips=t=>{try{return JSON.parse(t||'{}').chips||[]}catch(e){return []}};
const INTEREST={Beach:'Beaches',Heritage:'Heritage',Museum:'Heritage',Nature:'Wildlife',Viewpoint:'Adventure',Worship:'Spirituality'};

router.get('/destinations',anyUser,wrap(async(req,res)=>{
  const t=await trips.current(req.user.id);let mine=[];
  if(t)mine=chips((await db.execute('SELECT details FROM trips WHERE id=?',[t.id]))[0][0].details);
  if(!mine.length){const [pr]=await db.execute('SELECT data FROM user_prefs WHERE user_id=?',[req.user.id]);try{mine=pr[0]?JSON.parse(pr[0].data).interests||[]:[]}catch(e){}}
  const photos=await DEST.photos(db);
  res.json({interests:mine,list:DEST.list.map(d=>{const matched=d.tags.filter(x=>mine.includes(x)),p=photos.get(d.name)||{};
    return {...d,photo:p.photo||'',blurb:p.blurb||'',matched,score:mine.length?Math.round(matched.length/mine.length*100):0}}).sort((a,b)=>b.score-a.score||a.rank-b.rank)});
}));
router.get('/places',anyUser,wrap(async(req,res)=>{
  const q=String(req.query.q||'').trim().slice(0,60).replace(/[%_\\]/g,'');if(q.length<2)return res.json([]);
  const [r]=await db.execute('SELECT name,country,lat,lng,population FROM places WHERE ascii LIKE ? OR name LIKE ? ORDER BY population DESC LIMIT 8',[q+'%',q+'%']);
  res.json(r.map(p=>({name:p.name,country:countryName(p.country),lat:p.lat,lng:p.lng,pop:p.population})));
}));
router.get('/place-info',anyUser,wrap(async(req,res)=>{
  const name=String(req.query.name||'').slice(0,100),country=String(req.query.country||'').slice(0,60),key=(name+'|'+country).slice(0,100);
  const [c]=await db.execute('SELECT photo,blurb FROM dest_photos WHERE name=?',[key]);if(c.length)return res.json(c[0]);
  for(const title of [name+',_'+country,name]){
    const r=await fetch(external.wiki+encodeURIComponent(title.replace(/ /g,'_')),{headers:{'User-Agent':userAgent},signal:AbortSignal.timeout(8000)}).catch(()=>null);
    if(!r||!r.ok){console.error('Wikipedia:',title,r?r.status:'no connection');continue}
    const j=await r.json();if(j.type==='disambiguation')continue;
    const info={photo:(j.thumbnail&&j.thumbnail.source||'').replace(/\/\d+px-/,'/640px-'),blurb:(j.extract||'').split('. ').slice(0,2).join('. ').slice(0,260)};
    await db.execute('REPLACE INTO dest_photos VALUES (?,?,?)',[key,info.photo,info.blurb]);return res.json(info);
  }
  res.json({photo:'',blurb:''});
}));
router.get('/explore',anyUser,wrap(async(req,res)=>{
  const name=String(req.query.name||'').trim().slice(0,100),lat=Number(req.query.lat),lng=Number(req.query.lng);if(!name)return res.json({places:[],tags:[]});
  const pt=req.query.lat&&Number.isFinite(lat)&&Number.isFinite(lng)?{lat,lng}:null;
  const found=await osm.attractions(pt?name+' '+lat.toFixed(2)+','+lng.toFixed(2):name.includes(',')?name:name+', India',pt).catch(e=>{console.error('OpenStreetMap:',e.message);return null});
  if(!found)throw new HttpError(502,'Could not reach OpenStreetMap');
  const tags=[...new Set(found.slice(0,25).map(p=>INTEREST[p.cat]).filter(Boolean))],limit=req.query.all?40:12;
  res.json({places:found.slice(0,limit).map(({name,cat,addr,paid,lat,lng})=>({name,cat,addr,paid,lat,lng})),tags});
}));
router.post('/geocode',only('traveler'),wrap(async(req,res)=>{
  const p=await osm.geocode(String((req.body||{}).q||'').slice(0,150)).catch(()=>null);if(!p)throw new HttpError(404,'Place not found on OpenStreetMap');res.json(p);
}));
router.post('/place-search',only('traveler'),wrap(async(req,res)=>{
  const q=String((req.body||{}).q||'').trim().slice(0,100),near=String((req.body||{}).near||'').slice(0,100);if(q.length<2)return res.json([]);
  let r=await osm.search(near?q+', '+near:q).catch(()=>null);if(!r||!r.length)r=await osm.search(q).catch(()=>null);
  if(!r)throw new HttpError(502,'Could not reach OpenStreetMap');res.json(r);
}));
router.get('/weather',only('traveler'),wrap(async(req,res)=>{
  const t=await trips.current(req.user.id);if(!t)return res.json({});
  const days=await itin.get(t.id),first=days&&days[0]&&days[0].stops[0];
  const pt=first?{lat:first.lat,lng:first.lng}:await osm.geocode(t.destination).catch(()=>null);
  if(!pt)throw new HttpError(502,'Could not find the place for the weather');
  const data=await weather.forTrip(t,pt);if(!data)throw new HttpError(502,'Could not reach the weather service');res.json(data);
}));
/* Tourism database (admin). Each attraction is one row, so edits and deletes change only that row. */
const CATEGORIES=['Heritage','Beach','Nature','Spiritual','Shopping','Food','Museum','Viewpoint','Adventure'];
const cleanAttraction=b=>{
  const name=text(b.name,2,120),dest=text(b.dest,2,100),cat=CATEGORIES.includes(b.cat)?b.cat:null,lat=Number(b.lat),lng=Number(b.lng);
  const fee=int(typeof b.fee==='number'?Math.round(b.fee):(b.fee===''||b.fee==null?0:b.fee),0,1000000),dur=Number(b.dur);
  if(!name||!dest||!cat)throw new HttpError(400,'Enter a name, a destination and a category');
  if(!(Math.abs(lat)<=90&&Math.abs(lng)<=180)||b.lat===''||b.lng===''||b.lat==null||b.lng==null)throw new HttpError(400,'Enter a valid latitude and longitude');
  if(fee===null)throw new HttpError(400,'Entry fee must be zero or more');
  if(!(dur>0&&dur<=24))throw new HttpError(400,'Enter the visit time in hours (up to 24)');
  return {name,dest,cat,fee,dur,hours:String(b.hours||'').slice(0,80),status:b.status==='Draft'?'Draft':'Active',lat,lng};
};
router.get('/attractions',anyUser,wrap(async(req,res)=>res.json((await db.execute('SELECT id,data FROM attractions ORDER BY id'))[0].map(x=>({...JSON.parse(x.data),id:x.id})))));
router.get('/attractions/categories',anyUser,(req,res)=>res.json(CATEGORIES));
router.post('/attractions',only('admin'),wrap(async(req,res)=>{const a=cleanAttraction(req.body||{});
  const [r]=await db.execute('INSERT INTO attractions (data) VALUES (?)',[JSON.stringify(a)]);res.json({ok:true,id:r.insertId})}));
router.put('/attractions/:id(\\d+)',only('admin'),wrap(async(req,res)=>{const a=cleanAttraction(req.body||{});
  const [r]=await db.execute('UPDATE attractions SET data=? WHERE id=?',[JSON.stringify(a),req.params.id]);if(!r.affectedRows)throw new HttpError(404,'Attraction not found');res.json({ok:true})}));
router.delete('/attractions/:id(\\d+)',only('admin'),wrap(async(req,res)=>{
  const [r]=await db.execute('DELETE FROM attractions WHERE id=?',[req.params.id]);if(!r.affectedRows)throw new HttpError(404,'Attraction not found');res.json({ok:true})}));
router.get('/notifications',anyUser,wrap(async(req,res)=>{
  const u=req.user,out=[];
  if(u.role==='traveler'){
    const [b]=await db.execute("SELECT x.name,b.status FROM bookings b JOIN users x ON x.id=b.guide_id WHERE b.traveler_id=? AND b.status IN ('accepted','declined','cancelled') ORDER BY b.id DESC LIMIT 5",[u.id]);
    b.forEach(r=>out.push({text:`${r.name} ${r.status==='accepted'?'accepted':r.status==='declined'?'declined':'cancelled'} your booking`,href:'tour-guides.html'}));
    const [c]=await db.execute("SELECT x.name FROM companions c JOIN users x ON x.id=c.from_id WHERE c.to_id=? AND c.status='pending'",[u.id]);
    c.forEach(r=>out.push({text:`${r.name} sent you a companion request`,href:'companions.html'}));
  }else if(u.role==='guide'){
    const [b]=await db.execute("SELECT x.name FROM bookings b JOIN users x ON x.id=b.traveler_id WHERE b.guide_id=? AND b.status='pending'",[u.id]);
    b.forEach(r=>out.push({text:`${r.name} requested a booking`,href:'guide-bookings.html'}));
  }else{
    const [g]=await db.execute("SELECT name FROM users WHERE role='guide' AND status='pending'");
    g.forEach(r=>out.push({text:`${r.name} is waiting for guide approval`,href:'admin-approvals.html'}));
  }
  res.json(out);
}));
module.exports=router;
