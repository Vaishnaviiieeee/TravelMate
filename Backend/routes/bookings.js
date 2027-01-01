const router=require('express').Router(),db=require('../database/pool'),bookings=require('../services/bookings');
const {wrap,int,isoDate,HttpError}=require('../utils/validate'),{only,anyUser}=require('../middleware/auth');

router.post('/bookings',only('traveler'),wrap(async(req,res)=>{
  const b=req.body||{},guideId=int(b.guideId,1,2147483647),start=isoDate(b.start),days=int(b.days,1,60),travelers=int(b.travelers,1,50);
  if(!guideId||!start||!days||!travelers)throw new HttpError(400,'Check the guide, the start date, the number of days and travelers');
  res.json({ok:true,id:await bookings.create(req.user.id,{guideId,start,days,travelers})});
}));
router.get('/bookings',anyUser,wrap(async(req,res)=>{
  const u=req.user;if(u.role==='admin')throw new HttpError(403,'Admins manage bookings from the admin pages');
  await bookings.autoComplete();
  const [mine,other]=u.role==='guide'?['guide_id','traveler_id']:['traveler_id','guide_id'];
  const [r]=await db.execute(`SELECT b.id,b.guide_id AS guideId,b.traveler_id AS travelerId,rv.rating AS myRating,b.days,b.travelers,b.amount,b.status AS state,
      DATE_FORMAT(b.start_date,'%d %b %Y') AS start,DATE_FORMAT(b.start_date,'%Y-%m-%d') AS startIso,x.name
    FROM bookings b JOIN users x ON x.id=b.${other} LEFT JOIN reviews rv ON rv.booking_id=b.id WHERE b.${mine}=? ORDER BY b.id DESC`,[u.id]);
  // "status" keeps the older meaning (completed shows as accepted); "state" is the real status; "active" means it still blocks a new request.
  res.json(r.map(b=>({...b,status:b.state==='completed'?'accepted':b.state,active:b.state==='pending'||b.state==='accepted'})));
}));
const change=to=>wrap(async(req,res)=>{await bookings.transition(int(req.params.id,1,2147483647)||0,req.user,to(req));res.json({ok:true})});
router.post('/bookings/:id(\\d+)',only('guide'),change(req=>req.body.accept===true?'accepted':'declined')); // older call used by the guide pages
router.post('/bookings/:id(\\d+)/status',anyUser,wrap(async(req,res)=>{
  const to=(req.body||{}).status;if(!['accepted','declined','cancelled','completed'].includes(to))throw new HttpError(400,'Unknown status');
  await bookings.transition(int(req.params.id,1,2147483647)||0,req.user,to);res.json({ok:true});
}));

router.get('/earnings',only('guide'),wrap(async(req,res)=>{
  await bookings.autoComplete();
  const [r]=await db.execute(`SELECT x.name,DATE_FORMAT(b.start_date,'%d %b %Y') AS date,b.amount-${bookings.SERVICE_FEE} AS amount,b.status AS state,b.start_date>=CURDATE() AS upcoming,
    DATE_FORMAT(b.start_date,'%Y-%m')=DATE_FORMAT(CURDATE(),'%Y-%m') AS thisMonth FROM bookings b JOIN users x ON x.id=b.traveler_id
    WHERE b.guide_id=? AND b.status IN ('accepted','completed') ORDER BY b.start_date DESC`,[req.user.id]);
  res.json(r);
}));
router.post('/reviews',only('traveler'),wrap(async(req,res)=>{
  const {bookingId,rating,comment}=req.body||{},stars=int(rating,1,5),id=int(bookingId,1,2147483647);
  const [b]=await db.execute("SELECT guide_id FROM bookings WHERE id=? AND traveler_id=? AND status IN ('accepted','completed')",[id||0,req.user.id]);
  if(!b.length||!stars)throw new HttpError(400,'Give 1 to 5 stars for a confirmed booking');
  await db.execute('REPLACE INTO reviews VALUES (?,?,?,?,?)',[id,b[0].guide_id,req.user.id,stars,String(comment||'').slice(0,500)]);res.json({ok:true});
}));
router.get('/reviews',only('guide'),wrap(async(req,res)=>{
  const [r]=await db.execute('SELECT u.name,r.rating,r.comment FROM reviews r JOIN users u ON u.id=r.traveler_id WHERE r.guide_id=? ORDER BY r.booking_id',[req.user.id]);res.json(r)}));
module.exports=router;
