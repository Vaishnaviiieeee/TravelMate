// Booking rules. Every change runs inside a transaction that locks the guide, so two travelers cannot take the same dates.
const db=require('../database/pool'),{HttpError,addDays}=require('../utils/validate');
const SERVICE_FEE=150; // added to every booking
exports.SERVICE_FEE=SERVICE_FEE;
const DAY=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],today=()=>new Date().toISOString().slice(0,10);
const endSql="DATE_ADD(start_date,INTERVAL days-1 DAY)";

// Tours that have finished are marked completed automatically.
exports.autoComplete=()=>db.execute(`UPDATE bookings SET status='completed' WHERE status='accepted' AND ${endSql}<CURDATE()`);

exports.create=async(travelerId,{guideId,start,days,travelers})=>{
  const c=await db.getConnection();
  try{await c.beginTransaction();
    const [g]=await c.execute(`SELECT u.id,COALESCE(p.price,1800) AS price,p.availability FROM users u LEFT JOIN guide_profiles p ON p.user_id=u.id
      WHERE u.id=? AND u.role='guide' AND u.status='verified' FOR UPDATE`,[guideId]);
    if(!g.length)throw new HttpError(404,'This guide is not available');
    if(start<today())throw new HttpError(400,'Choose a start date that is today or later');
    const end=addDays(start,days-1);
    if(g[0].availability){const ok=g[0].availability.split(',').map(s=>s.trim());
      for(let i=0;i<days;i++){const d=DAY[new Date(addDays(start,i)+'T00:00:00Z').getUTCDay()];if(!ok.includes(d))throw new HttpError(409,`The guide is not available on ${d}. Available days: ${g[0].availability}.`)}}
    const [busy]=await c.execute(`SELECT id FROM bookings WHERE guide_id=? AND status IN ('accepted','completed') AND start_date<=? AND ${endSql}>=? LIMIT 1`,[guideId,end,start]);
    if(busy.length)throw new HttpError(409,'The guide is already booked for some of these dates');
    const [dup]=await c.execute(`SELECT id FROM bookings WHERE traveler_id=? AND guide_id=? AND status IN ('pending','accepted') AND start_date<=? AND ${endSql}>=? LIMIT 1`,[travelerId,guideId,end,start]);
    if(dup.length)throw new HttpError(409,'You already have a request with this guide for these dates');
    const [r]=await c.execute('INSERT INTO bookings (traveler_id,guide_id,start_date,days,travelers,amount) VALUES (?,?,?,?,?,?)',[travelerId,guideId,start,days,travelers,days*g[0].price+SERVICE_FEE]);
    await c.commit();return r.insertId;
  }catch(e){await c.rollback();throw e}finally{c.release()}
};

// Who may move a booking to which status. Finished states (declined, cancelled, completed) cannot change again.
const RULES={pending:{accepted:['guide','admin'],declined:['guide','admin'],cancelled:['traveler','admin']},
  accepted:{completed:['guide','admin'],cancelled:['traveler','guide','admin']}};
exports.transition=async(bookingId,actor,to)=>{
  const c=await db.getConnection();
  try{await c.beginTransaction();
    const [[b]]=await c.execute("SELECT *,DATE_FORMAT(start_date,'%Y-%m-%d') AS startIso FROM bookings WHERE id=? FOR UPDATE",[bookingId]);
    const mine=b&&(actor.role==='admin'||(actor.role==='guide'&&b.guide_id===actor.id)||(actor.role==='traveler'&&b.traveler_id===actor.id));
    if(!mine)throw new HttpError(404,'Booking not found');
    const who=RULES[b.status]&&RULES[b.status][to];
    if(!who||!who.includes(actor.role))throw new HttpError(409,`A ${b.status} booking cannot be changed to ${to} by you`);
    const end=addDays(b.startIso,b.days-1);
    if(to==='completed'&&actor.role!=='admin'&&end>=today())throw new HttpError(409,'You can mark a tour completed after its last day');
    if(to==='accepted'){
      await c.execute('SELECT id FROM users WHERE id=? FOR UPDATE',[b.guide_id]);
      const [busy]=await c.execute(`SELECT id FROM bookings WHERE guide_id=? AND id<>? AND status IN ('accepted','completed') AND start_date<=? AND ${endSql}>=? LIMIT 1`,[b.guide_id,b.id,end,b.startIso]);
      if(busy.length)throw new HttpError(409,'You already have a confirmed tour on some of these dates');
    }
    await c.execute('UPDATE bookings SET status=? WHERE id=?',[to,b.id]);
    await c.commit();
  }catch(e){await c.rollback();throw e}finally{c.release()}
};
