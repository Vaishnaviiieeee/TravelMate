const router=require('express').Router(),db=require('../database/pool');
const {wrap,int,isoDate,text,HttpError}=require('../utils/validate'),{only}=require('../middleware/auth'),trips=require('../services/trips');
router.use(only('traveler'));
const CATS=['Stay','Food','Transport','Guide booking','Activities','Shopping','Other'];
const tripFor=async(req)=>req.query.tripId||(req.body&&req.body.tripId)?trips.owned(req.user.id,int(req.query.tripId||req.body.tripId,1,2147483647)||0):trips.current(req.user.id);
const check=b=>{
  const date=isoDate(b.date),desc=text(b.desc,1,200),cat=CATS.includes(b.cat)?b.cat:null,amount=int(typeof b.amount==='number'?Math.round(b.amount):b.amount,1,100000000);
  if(!date||!desc||!cat||!amount)throw new HttpError(400,'Enter a date, a description, a category and an amount above zero');
  return {date,desc,cat,amount};
};
const shape=r=>({id:r.id,date:r.date,desc:r.description,cat:r.category,amount:r.amount});
const SEL="SELECT id,DATE_FORMAT(spent_on,'%Y-%m-%d') AS date,description,category,amount FROM expenses";
router.get('/',wrap(async(req,res)=>{const t=await tripFor(req);if(!t)return res.json([]);
  res.json((await db.execute(`${SEL} WHERE user_id=? AND trip_id=? ORDER BY spent_on,id`,[req.user.id,t.id]))[0].map(shape))}));
// Budget numbers for one trip, calculated from the saved expenses.
router.get('/summary',wrap(async(req,res)=>{const t=await tripFor(req);if(!t)return res.json({budget:0,total:0,remaining:0,byCategory:[]});
  const [rows]=await db.execute('SELECT category,SUM(amount) AS total,COUNT(*) AS n FROM expenses WHERE user_id=? AND trip_id=? GROUP BY category ORDER BY total DESC',[req.user.id,t.id]);
  const total=rows.reduce((a,r)=>a+Number(r.total),0);
  res.json({tripId:t.id,budget:t.budget,total,remaining:t.budget-total,byCategory:rows.map(r=>({category:r.category,total:Number(r.total),count:r.n}))})}));
// Planned amount per category for the trip. Categories without a plan are simply not planned.
router.get('/plan',wrap(async(req,res)=>{const t=await tripFor(req);if(!t)return res.json({tripId:null,budget:0,plan:{}});
  const [r]=await db.execute('SELECT category,planned FROM budget_plans WHERE trip_id=?',[t.id]);
  res.json({tripId:t.id,budget:t.budget,plan:Object.fromEntries(r.map(x=>[x.category,x.planned]))})}));
router.put('/plan',wrap(async(req,res)=>{
  const t=await tripFor(req);if(!t)throw new HttpError(400,'Plan a trip first');
  const plan=(req.body||{}).plan;if(!plan||typeof plan!=='object')throw new HttpError(400,'Send the planned amount for each category');
  const rows=Object.entries(plan).map(([k,v])=>[k,int(typeof v==='number'?Math.round(v):v,0,100000000)]);
  if(rows.some(([k,v])=>!CATS.includes(k)||v===null))throw new HttpError(400,'Planned amounts must be whole numbers, zero or more');
  if(rows.reduce((a,[,v])=>a+v,0)>t.budget)throw new HttpError(400,'The planned amounts add up to more than your trip budget of ₹'+t.budget.toLocaleString('en-IN'));
  const c=await db.getConnection();
  try{await c.beginTransaction();await c.execute('DELETE FROM budget_plans WHERE trip_id=?',[t.id]);
    for(const [k,v] of rows)if(v>0)await c.execute('INSERT INTO budget_plans (trip_id,category,planned) VALUES (?,?,?)',[t.id,k,v]);
    await c.commit()}catch(e){await c.rollback();throw e}finally{c.release()}
  res.json({ok:true});
}));
router.post('/',wrap(async(req,res)=>{
  const t=await tripFor(req);if(!t)throw new HttpError(400,'Plan a trip first, then add expenses to it');
  const e=check(req.body||{});
  const [r]=await db.execute('INSERT INTO expenses (user_id,trip_id,spent_on,description,category,amount) VALUES (?,?,?,?,?,?)',[req.user.id,t.id,e.date,e.desc,e.cat,e.amount]);
  res.json({ok:true,id:r.insertId});
}));
router.put('/:id(\\d+)',wrap(async(req,res)=>{
  const e=check(req.body||{}),[r]=await db.execute('UPDATE expenses SET spent_on=?,description=?,category=?,amount=? WHERE id=? AND user_id=?',[e.date,e.desc,e.cat,e.amount,req.params.id,req.user.id]);
  if(!r.affectedRows)throw new HttpError(404,'Expense not found');res.json({ok:true});
}));
router.delete('/:id(\\d+)',wrap(async(req,res)=>{
  const [r]=await db.execute('DELETE FROM expenses WHERE id=? AND user_id=?',[req.params.id,req.user.id]);
  if(!r.affectedRows)throw new HttpError(404,'Expense not found');res.json({ok:true});
}));
module.exports=router;
