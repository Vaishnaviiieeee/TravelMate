const router=require('express').Router(),db=require('../database/pool');
const {wrap,int,isoDate,text,HttpError}=require('../utils/validate'),{only}=require('../middleware/auth'),trips=require('../services/trips'),itinerary=require('../services/itinerary');
router.use(only('traveler'));
const STATUS=['planned','ongoing','completed','cancelled'];
const parse=(b,partial)=>{
  const out={};
  if(!partial||b.destination!==undefined){out.destination=text(b.destination,2,150);if(!out.destination)throw new HttpError(400,'Enter a destination')}
  if(!partial||b.start!==undefined){out.start=isoDate(b.start);if(!out.start)throw new HttpError(400,'Enter a valid start date')}
  if(!partial||b.days!==undefined){out.days=int(b.days,1,60);if(!out.days)throw new HttpError(400,'Days must be between 1 and 60')}
  if(!partial||b.budget!==undefined){out.budget=int(b.budget,0,100000000);if(out.budget===null)throw new HttpError(400,'Enter a valid budget')}
  if(b.details!==undefined)out.details=JSON.stringify(typeof b.details==='object'&&b.details?b.details:{});
  if(b.status!==undefined){if(!STATUS.includes(b.status))throw new HttpError(400,'Unknown trip status');out.status=b.status}
  return out;
};
const list=async(uid,all)=>{
  const cur=await trips.current(uid);
  const [rows]=await db.execute(`SELECT id,destination,DATE_FORMAT(start_date,'%Y-%m-%d') AS start,days,budget,status,details FROM trips WHERE user_id=?
    ${all?'':"AND DATE_ADD(start_date,INTERVAL days-1 DAY)>=CURDATE() AND status<>'cancelled'"} ORDER BY id DESC`,[uid]);
  return rows.sort((a,b)=>(b.id===cur?.id)-(a.id===cur?.id)).map(t=>({...t,current:t.id===cur?.id})); // the current trip always comes first
};
router.get('/',wrap(async(req,res)=>res.json(await list(req.user.id,req.query.all==='1'))));

// Planning the same destination and start date again updates that trip instead of creating a copy.
router.post('/',wrap(async(req,res)=>{
  const t=parse(req.body||{},false),json=t.details||'{}';
  const [old]=await db.execute('SELECT id,days,destination FROM trips WHERE user_id=? AND LOWER(destination)=LOWER(?) AND start_date=?',[req.user.id,t.destination,t.start]);
  let id;
  if(old.length){id=old[0].id;await db.execute('UPDATE trips SET days=?,budget=?,details=? WHERE id=?',[t.days,t.budget,json,id]);
    if(old[0].days!==t.days)await itinerary.clear(id)}
  else id=(await db.execute('INSERT INTO trips (user_id,destination,start_date,days,budget,details) VALUES (?,?,?,?,?,?)',[req.user.id,t.destination,t.start,t.days,t.budget,json]))[0].insertId;
  await db.execute('UPDATE users SET active_trip_id=? WHERE id=?',[id,req.user.id]);
  res.json({ok:true,id});
}));

router.get('/:id(\\d+)',wrap(async(req,res)=>{const t=await trips.owned(req.user.id,req.params.id);res.json({...t,details:JSON.parse(t.details||'{}')})}));
router.put('/:id(\\d+)',wrap(async(req,res)=>{
  const old=await trips.owned(req.user.id,req.params.id),ch=parse(req.body||{},true);
  if(!Object.keys(ch).length)throw new HttpError(400,'Nothing to change');
  const map={destination:'destination',start:'start_date',days:'days',budget:'budget',details:'details',status:'status'},sets=[],vals=[];
  for(const k of Object.keys(ch)){sets.push(map[k]+'=?');vals.push(ch[k])}
  await db.execute(`UPDATE trips SET ${sets.join(',')} WHERE id=?`,[...vals,old.id]);
  const reset=(ch.days!==undefined&&ch.days!==old.days)||(ch.destination!==undefined&&ch.destination.toLowerCase()!==old.destination.toLowerCase());
  if(reset)await itinerary.clear(old.id); // the saved places no longer fit the trip
  res.json({ok:true,itineraryReset:reset});
}));
router.delete('/:id(\\d+)',wrap(async(req,res)=>{
  const t=await trips.owned(req.user.id,req.params.id);
  await db.execute('DELETE FROM trips WHERE id=?',[t.id]); // cascades to the itinerary, saved places, plans and expenses of this trip
  res.json({ok:true});
}));
router.post('/:id(\\d+)/activate',wrap(async(req,res)=>{const t=await trips.owned(req.user.id,req.params.id);await db.execute('UPDATE users SET active_trip_id=? WHERE id=?',[t.id,req.user.id]);res.json({ok:true})}));
module.exports=router;
