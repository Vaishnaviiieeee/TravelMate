// Guide listing, guide profile, sign-up data (traveler preferences, guide profile and documents).
const router=require('express').Router(),db=require('../database/pool');
const {wrap,int,text,HttpError}=require('../utils/validate'),{only}=require('../middleware/auth'),bookings=require('../services/bookings');
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

router.get('/guides',only('traveler'),wrap(async(req,res)=>{
  const q=String(req.query.q||'').trim().toLowerCase(),city=String(req.query.city||'').trim().toLowerCase(),maxPrice=int(req.query.maxPrice,1,1000000);
  const [r]=await db.execute(`SELECT u.id,u.name,p.city,p.price,p.languages,p.specialty,p.availability,p.years,p.about,
    (SELECT ROUND(AVG(rating),1) FROM reviews WHERE guide_id=u.id) AS rating,(SELECT COUNT(*) FROM reviews WHERE guide_id=u.id) AS reviews
    FROM users u LEFT JOIN guide_profiles p ON p.user_id=u.id WHERE u.role='guide' AND u.status='verified' ORDER BY u.name`);
  res.json(r.map(x=>({...x,serviceFee:bookings.SERVICE_FEE})).filter(g=>(!q||[g.name,g.city,g.specialty,g.languages].some(x=>String(x||'').toLowerCase().includes(q)))
    &&(!city||String(g.city||'').toLowerCase().includes(city))&&(!maxPrice||(g.price||1800)<=maxPrice)));
}));
router.get('/guides/:id(\\d+)',only('traveler'),wrap(async(req,res)=>{
  const [r]=await db.execute(`SELECT u.id,u.name,p.city,p.price,p.languages,p.specialty,p.availability,p.years,p.about,
    (SELECT ROUND(AVG(rating),1) FROM reviews WHERE guide_id=u.id) AS rating FROM users u LEFT JOIN guide_profiles p ON p.user_id=u.id
    WHERE u.id=? AND u.role='guide' AND u.status='verified'`,[req.params.id]);
  if(!r.length)throw new HttpError(404,'Guide not found');
  const [rev]=await db.execute('SELECT t.name,r.rating,r.comment FROM reviews r JOIN users t ON t.id=r.traveler_id WHERE r.guide_id=? ORDER BY r.booking_id DESC LIMIT 20',[req.params.id]);
  res.json({...r[0],reviews:rev});
}));

const profileFields=b=>{
  const price=int(typeof b.price==='number'?Math.round(b.price):b.price,1,1000000);if(!price)throw new HttpError(400,'Enter a valid price per day');
  const list=v=>(Array.isArray(v)?v:String(v||'').split(',')).map(s=>String(s).trim()).filter(Boolean);
  const avail=list(b.availability).filter(d=>DAYS.includes(d));
  return {city:String(b.city||b.location||'').slice(0,100),price,languages:list(b.languages).join(', ').slice(0,255),specialty:list(b.specialty||b.specialties).join(', ').slice(0,255),
    years:Math.min(Math.max(parseInt(b.years,10)||0,0),80),about:String(b.about||'').slice(0,2000),availability:avail.join(', ')};
};
const saveProfile=async(id,p)=>db.execute(`INSERT INTO guide_profiles (user_id,city,price,languages,specialty,years,about,availability) VALUES (?,?,?,?,?,?,?,?)
  ON DUPLICATE KEY UPDATE city=VALUES(city),price=VALUES(price),languages=VALUES(languages),specialty=VALUES(specialty),years=VALUES(years),about=VALUES(about),availability=VALUES(availability)`,
  [id,p.city,p.price,p.languages,p.specialty,p.years,p.about,p.availability]);
router.get('/profile',only('guide'),wrap(async(req,res)=>{const [r]=await db.execute('SELECT * FROM guide_profiles WHERE user_id=?',[req.user.id]);res.json(r[0]||{})}));
const update=wrap(async(req,res)=>{await saveProfile(req.user.id,profileFields(req.body||{}));res.json({ok:true})});
router.post('/profile',only('guide'),update);router.put('/profile',only('guide'),update);

router.post('/signup/preferences',only('traveler'),wrap(async(req,res)=>{
  const list=v=>Array.isArray(v)?v.map(x=>String(x).slice(0,40)).slice(0,20):[],b=req.body||{};
  await db.execute('REPLACE INTO user_prefs VALUES (?,?)',[req.user.id,JSON.stringify({interests:list(b.interests),transport:list(b.transport),style:String(b.style||'').slice(0,40),group:String(b.group||'').slice(0,40),budget:String(b.budget||'').slice(0,40)})]);
  res.json({ok:true});
}));

// Uploaded documents are checked by size, declared type AND the real file signature, and are only served to admins.
const SIGNATURE={'application/pdf':b=>b.subarray(0,5).toString('latin1')==='%PDF-','image/jpeg':b=>b[0]===0xFF&&b[1]===0xD8&&b[2]===0xFF,'image/png':b=>b.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]))};
router.post('/signup/guide',wrap(async(req,res)=>{
  const id=req.session.pendingGuide||(req.user&&req.user.role==='guide'?req.user.id:0);
  if(!id)throw new HttpError(401,'Please start the sign-up again');
  const {guide,docs}=req.body||{};if(!guide||!docs||!docs.id||!docs.license)throw new HttpError(400,'Please complete your profile and upload both documents');
  const profile=profileFields(guide),files=[];
  for(const kind of ['id','license']){
    const m=/^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(docs[kind].data||''));
    if(!m||!SIGNATURE[m[1]])throw new HttpError(400,'Only PDF, JPG or PNG files are allowed');
    const buf=Buffer.from(m[2],'base64');
    if(!buf.length||buf.length>3*1024*1024)throw new HttpError(400,'Each file must be under 3 MB');
    if(!SIGNATURE[m[1]](buf))throw new HttpError(400,'One of the files is not a real '+m[1].split('/')[1].toUpperCase()+' file');
    files.push([kind,String(docs[kind].name||kind).replace(/[^\w.\- ]/g,'').slice(0,200),m[1],buf]);
  }
  const c=await db.getConnection();
  try{await c.beginTransaction();
    await c.execute(`INSERT INTO guide_profiles (user_id,city,price,languages,specialty,years,about,availability) VALUES (?,?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE city=VALUES(city),price=VALUES(price),languages=VALUES(languages),specialty=VALUES(specialty),years=VALUES(years),about=VALUES(about),availability=VALUES(availability)`,
      [id,profile.city,profile.price,profile.languages,profile.specialty,profile.years,profile.about,profile.availability]);
    await c.execute('DELETE FROM guide_docs WHERE user_id=?',[id]);
    for(const [k,n,m,b] of files)await c.execute('INSERT INTO guide_docs (user_id,kind,filename,mime,data) VALUES (?,?,?,?,?)',[id,k,n,m,b]);
    await c.commit()}catch(e){await c.rollback();throw e}finally{c.release()}
  res.json({ok:true});
}));
module.exports=router;
