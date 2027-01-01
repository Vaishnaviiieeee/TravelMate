// Companion matching and messaging.
const router=require('express').Router(),db=require('../database/pool');
const {wrap,int,HttpError}=require('../utils/validate'),{only,anyUser}=require('../middleware/auth'),matching=require('../services/matching'),trips=require('../services/trips');

router.get('/companions',only('traveler'),wrap(async(req,res)=>{
  const me=req.user.id,mine=await trips.current(me);
  const [r]=await db.execute(`SELECT u.id,u.name,t.destination,t.budget,t.details,DATE_FORMAT(t.start_date,'%Y-%m-%d') AS start,t.days,c.status,c.from_id=? AS sent
    FROM users u LEFT JOIN trips t ON t.id=COALESCE((SELECT active_trip_id FROM users WHERE id=u.id),(SELECT MAX(id) FROM trips WHERE user_id=u.id))
    LEFT JOIN companions c ON (c.from_id=u.id AND c.to_id=?) OR (c.to_id=u.id AND c.from_id=?)
    WHERE u.role='traveler' AND u.status<>'rejected' AND u.id<>? AND (u.discoverable=1 OR c.status IS NOT NULL)`,[me,me,me,me]);
  const mineRow=mine?{...mine,details:(await db.execute('SELECT details FROM trips WHERE id=?',[mine.id]))[0][0].details}:null;
  res.json(r.map(p=>{const s=matching.score(mineRow,p);
    return {id:p.id,name:p.name,destination:p.destination,startIso:p.start,start:p.start?new Date(p.start+'T00:00:00Z').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}):null,days:p.days,budget:p.budget,interests:matching.interestsOf(p),status:p.status,sent:!!p.sent,match:s.total,breakdown:s}})
    .sort((a,b)=>b.match-a.match));
}));
router.get('/companions/rules',(req,res)=>res.json({rules:matching.RULES}));
router.post('/companions/:id(\\d+)',only('traveler'),wrap(async(req,res)=>{
  const me=req.user.id,other=Number(req.params.id),action=(req.body||{}).action;
  if(other===me)throw new HttpError(400,'You cannot send a request to yourself');
  if(action==='send'){
    const [u]=await db.execute("SELECT id FROM users WHERE id=? AND role='traveler' AND status<>'rejected' AND discoverable=1",[other]);
    if(!u.length)throw new HttpError(404,'This traveler is not available');
    const [c]=await db.execute('SELECT 1 FROM companions WHERE (from_id=? AND to_id=?) OR (from_id=? AND to_id=?)',[me,other,other,me]);
    if(c.length)throw new HttpError(409,'A request between you two already exists');
    await db.execute('INSERT INTO companions (from_id,to_id) VALUES (?,?)',[me,other]);
  }else if(action==='accept'||action==='decline'){
    const [r]=await db.execute("UPDATE companions SET status=? WHERE from_id=? AND to_id=? AND status='pending'",[action==='accept'?'accepted':'declined',other,me]);
    if(!r.affectedRows)throw new HttpError(404,'No pending request from this traveler');
  }else throw new HttpError(400,'Unknown action');
  res.json({ok:true});
}));

// Messaging: travelers can write to approved guides and accepted companions; guides to travelers who booked or wrote to them.
const contacts=async u=>(await (u.role==='traveler'
  ?db.execute("SELECT id,name FROM users WHERE (role='guide' AND status='verified') OR id IN (SELECT IF(from_id=?,to_id,from_id) FROM companions WHERE status='accepted' AND ? IN (from_id,to_id)) ORDER BY name",[u.id,u.id])
  :db.execute("SELECT id,name FROM users WHERE id IN (SELECT traveler_id FROM bookings WHERE guide_id=?) OR id IN (SELECT sender_id FROM messages WHERE receiver_id=?) ORDER BY name",[u.id,u.id])))[0];
router.get('/chats',anyUser,wrap(async(req,res)=>{
  if(req.user.role==='admin')throw new HttpError(403,'Messaging is for travelers and guides');
  const list=await contacts(req.user);
  const [last]=await db.execute(`SELECT IF(sender_id=?,receiver_id,sender_id) AS other,MAX(sent_at) AS at FROM messages WHERE ? IN (sender_id,receiver_id) GROUP BY other`,[req.user.id,req.user.id]);
  const at=new Map(last.map(l=>[l.other,l.at]));
  res.json(list.map(c=>({...c,lastAt:at.get(c.id)||null})).sort((a,b)=>(b.lastAt?+new Date(b.lastAt):0)-(a.lastAt?+new Date(a.lastAt):0)));
}));
const withContact=async(req)=>{
  if(req.user.role==='admin')throw new HttpError(403,'Messaging is for travelers and guides');
  const other=int(req.params.id,1,2147483647);
  if(!other||!(await contacts(req.user)).some(c=>c.id===other))throw new HttpError(403,'You cannot message this person');return other};
router.get('/chats/:id(\\d+)',anyUser,wrap(async(req,res)=>{
  const other=await withContact(req),me=req.user.id;
  const [m]=await db.execute('SELECT id,body,sender_id=? AS mine,sent_at AS at FROM messages WHERE (sender_id=? AND receiver_id=?) OR (sender_id=? AND receiver_id=?) ORDER BY id',[me,me,other,other,me]);
  res.json(m.map(x=>({...x,mine:!!x.mine})));
}));
router.post('/chats/:id(\\d+)',anyUser,wrap(async(req,res)=>{
  const other=await withContact(req),body=String((req.body||{}).body||'').trim();
  if(!body||body.length>1000)throw new HttpError(400,'Write a message of up to 1000 characters');
  await db.execute('INSERT INTO messages (sender_id,receiver_id,body) VALUES (?,?,?)',[req.user.id,other,body]);res.json({ok:true});
}));
module.exports=router;
