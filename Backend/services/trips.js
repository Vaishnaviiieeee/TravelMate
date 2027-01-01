const db=require('../database/pool'),{HttpError}=require('../utils/validate');
// The trip a traveler is working on: the one they chose, otherwise the newest.
exports.current=async(userId)=>{
  const [r]=await db.execute(`SELECT t.id,t.destination,DATE_FORMAT(t.start_date,'%Y-%m-%d') AS start,t.days,t.budget,t.status,t.itinerary_source FROM trips t
    WHERE t.user_id=? ORDER BY (t.id=(SELECT active_trip_id FROM users WHERE id=?)) DESC, t.id DESC LIMIT 1`,[userId,userId]);
  return r[0]||null;
};
exports.mustCurrent=async userId=>{const t=await exports.current(userId);if(!t)throw new HttpError(400,'Plan a trip first');return t};
exports.owned=async(userId,id)=>{
  const [r]=await db.execute(`SELECT id,destination,DATE_FORMAT(start_date,'%Y-%m-%d') AS start,days,budget,status,itinerary_source,details FROM trips WHERE id=? AND user_id=?`,[id,userId]);
  if(!r.length)throw new HttpError(404,'Trip not found');return r[0];
};
