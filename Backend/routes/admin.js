const router=require('express').Router(),db=require('../database/pool'),bookings=require('../services/bookings');
const {wrap,int,HttpError}=require('../utils/validate'),{only}=require('../middleware/auth');
router.use(only('admin'));

router.get('/guides',wrap(async(req,res)=>res.json((await db.execute("SELECT id,name,email,status,DATE_FORMAT(created_at,'%d %b') AS date FROM users WHERE role='guide' ORDER BY id DESC"))[0])));
router.post('/guides/:id(\\d+)',wrap(async(req,res)=>{
  const [r]=await db.execute("UPDATE users SET status=? WHERE id=? AND role='guide'",[req.body.approve===true?'verified':'rejected',req.params.id]);
  if(!r.affectedRows)throw new HttpError(404,'Guide not found');res.json({ok:true});
}));
router.get('/users',wrap(async(req,res)=>{
  const [r]=await db.execute("SELECT id,name,email,role,status,DATE_FORMAT(created_at,'%d %b') AS date FROM users WHERE role<>'admin' ORDER BY id DESC");
  const [d]=await db.execute('SELECT id,user_id,kind FROM guide_docs ORDER BY id');
  res.json(r.map(u=>({...u,docs:d.filter(x=>x.user_id===u.id)})));
}));
router.post('/users/:id(\\d+)',wrap(async(req,res)=>{
  const [r]=await db.execute("UPDATE users SET status=? WHERE id=? AND role<>'admin'",[req.body.active===true?'verified':'rejected',req.params.id]);
  if(!r.affectedRows)throw new HttpError(404,'User not found');res.json({ok:true});
}));
router.get('/bookings',wrap(async(req,res)=>{
  await bookings.autoComplete();
  res.json((await db.execute(`SELECT b.id,t.name AS traveler,g.name AS guide,DATE_FORMAT(b.start_date,'%Y-%m-%d') AS start,b.days,b.travelers,b.amount,b.status
    FROM bookings b JOIN users t ON t.id=b.traveler_id JOIN users g ON g.id=b.guide_id ORDER BY b.id DESC`))[0]);
}));
router.post('/bookings/:id(\\d+)',wrap(async(req,res)=>{
  const id=int(req.params.id,1,2147483647);let to=(req.body||{}).status;
  const [[b]]=await db.execute('SELECT status FROM bookings WHERE id=?',[id]);if(!b)throw new HttpError(404,'Booking not found');
  if(to==='declined'&&b.status==='accepted')to='cancelled'; // cancelling a confirmed booking
  if(!['accepted','declined','cancelled','completed'].includes(to))throw new HttpError(400,'Unknown status');
  await bookings.transition(id,req.user,to);res.json({ok:true});
}));
router.get('/stats',wrap(async(req,res)=>{
  const one=async q=>(await db.execute(q))[0][0].n;
  res.json({trips:await one('SELECT COUNT(*) n FROM trips'),users:await one("SELECT COUNT(*) n FROM users WHERE role<>'admin'"),travelers:await one("SELECT COUNT(*) n FROM users WHERE role='traveler'"),
    guides:await one("SELECT COUNT(*) n FROM users WHERE role='guide' AND status='verified'"),pendingGuides:await one("SELECT COUNT(*) n FROM users WHERE role='guide' AND status='pending'"),
    bookings:await one('SELECT COUNT(*) n FROM bookings')});
}));
// Latest things that happened on the platform, newest first.
router.get('/activity',wrap(async(req,res)=>{
  const [r]=await db.execute(`(SELECT created_at AS at,CONCAT('New ',role,' registered: ',name) AS text FROM users WHERE role<>'admin')
    UNION ALL (SELECT t.created_at,CONCAT(u.name,' planned a trip to ',t.destination) FROM trips t JOIN users u ON u.id=t.user_id)
    UNION ALL (SELECT b.created_at,CONCAT(t.name,' requested a booking with ',g.name) FROM bookings b JOIN users t ON t.id=b.traveler_id JOIN users g ON g.id=b.guide_id)
    ORDER BY at DESC LIMIT 8`);
  res.json(r);
}));
router.get('/analytics',wrap(async(req,res)=>{
  const dates=async q=>(await db.execute(q))[0].map(r=>r.d);
  const [bk]=await db.execute('SELECT created_at AS d,amount,status FROM bookings');
  const [g]=await db.execute(`SELECT u.name,COUNT(b.id) AS n,COALESCE(SUM(b.amount-${bookings.SERVICE_FEE}),0) AS revenue,(SELECT ROUND(AVG(rating),1) FROM reviews WHERE guide_id=u.id) AS rating
    FROM users u JOIN bookings b ON b.guide_id=u.id AND b.status IN ('accepted','completed') GROUP BY u.id ORDER BY n DESC LIMIT 5`);
  const [d]=await db.execute('SELECT SUBSTRING_INDEX(destination,",",1) AS name,COUNT(*) AS n FROM trips GROUP BY name ORDER BY n DESC LIMIT 4');
  res.json({trips:await dates('SELECT created_at AS d FROM trips'),users:await dates("SELECT created_at AS d FROM users WHERE role<>'admin'"),bookings:bk,guides:g,dests:d});
}));
router.get('/docs/:id(\\d+)',wrap(async(req,res)=>{
  const [r]=await db.execute('SELECT mime,filename,data FROM guide_docs WHERE id=?',[req.params.id]);if(!r.length)throw new HttpError(404,'Document not found');
  res.set({'Content-Type':r[0].mime,'X-Content-Type-Options':'nosniff','Content-Disposition':`inline; filename="${r[0].filename.replace(/[^\w.\- ]/g,'')||'document'}"`,'Content-Security-Policy':"default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",'Cache-Control':'private, no-store'}).send(r[0].data);
}));
module.exports=router;
