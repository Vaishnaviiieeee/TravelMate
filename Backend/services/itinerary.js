
// Saved, editable itineraries: one row per planned place plus the route line for each day.
const db=require('../database/pool'),osm=require('./osm');

const shape=r=>({
  id:r.id,
  name:r.name,
  lat:r.lat,
  lng:r.lng,
  cat:r.category,
  addr:r.address,
  paid:!!r.paid,
  fee:r.fee,
  dur:r.duration_hrs===null?null:Number(r.duration_hrs),
  notes:r.notes,
  status:r.status,
  km:Number(r.leg_km),
  min:r.leg_min
});

exports.get=async tripId=>{
  const [items]=await db.execute(
    'SELECT * FROM itinerary_items WHERE trip_id=? ORDER BY day_no,position',
    [tripId]
  );

  if(!items.length)return null;

  const [routes]=await db.execute(
    'SELECT day_no,route_json FROM itinerary_days WHERE trip_id=?',
    [tripId]
  );

  const route=new Map();

  for(const r of routes){
    const saved=JSON.parse(r.route_json||'[]');

    // Old itineraries stored the route as an array.
    // New itineraries store both the route and GPS starting point.
    route.set(r.day_no,{
      route:Array.isArray(saved)?saved:(saved.route||[]),
      start:Array.isArray(saved)?null:(saved.start||null)
    });
  }

  const days=[];

  for(const it of items){
    let d=days.find(x=>x.day===it.day_no);

    if(!d){
      const saved=route.get(it.day_no)||{route:[],start:null};

      d={
        day:it.day_no,
        route:saved.route,
        start:saved.start,
        stops:[]
      };

      days.push(d);
    }

    d.stops.push(shape(it));
  }

  return days;
};

const insertDay=async(c,tripId,dayNo,stops,route,start)=>{
  const saved={
    route:route||[],
    start:start||null
  };

  await c.execute(
    'REPLACE INTO itinerary_days (trip_id,day_no,route_json) VALUES (?,?,?)',
    [tripId,dayNo,JSON.stringify(saved)]
  );

  for(let i=0;i<stops.length;i++){
    const s=stops[i];

    await c.execute(
      `INSERT INTO itinerary_items
      (trip_id,day_no,position,name,lat,lng,category,address,paid,fee,duration_hrs,notes,status,leg_km,leg_min)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        tripId,dayNo,i,String(s.name).slice(0,150),s.lat,s.lng,
        String(s.cat||'Sight').slice(0,40),
        String(s.addr||'').slice(0,150),
        s.paid?1:0,s.fee??null,s.dur??null,
        String(s.notes||'').slice(0,500),
        s.status||'planned',s.km||0,s.min||0
      ]
    );
  }
};

// Replaces the whole itinerary of a trip.
exports.save=async(tripId,days,source)=>{
  const c=await db.getConnection();

  try{
    await c.beginTransaction();

    await c.execute(
      'DELETE FROM itinerary_items WHERE trip_id=?',
      [tripId]
    );

    await c.execute(
      'DELETE FROM itinerary_days WHERE trip_id=?',
      [tripId]
    );

    for(let d=0;d<days.length;d++){
      await insertDay(
        c,
        tripId,
        d+1,
        days[d].stops,
        days[d].route||[],
        days[d].start||null
      );
    }

    await c.execute(
      'UPDATE trips SET itinerary_source=? WHERE id=?',
      [source,tripId]
    );

    await c.commit();
  }catch(e){
    await c.rollback();
    throw e;
  }finally{
    c.release();
  }
};

exports.clear=async tripId=>{
  await db.execute('DELETE FROM itinerary_items WHERE trip_id=?',[tripId]);
  await db.execute('DELETE FROM itinerary_days WHERE trip_id=?',[tripId]);
  await db.execute('UPDATE trips SET itinerary_source=NULL WHERE id=?',[tripId]);
};

// The current-location start saved with a day, if any.
const savedStart=async(tripId,dayNo)=>{
  const [[r]]=await db.execute(
    'SELECT route_json FROM itinerary_days WHERE trip_id=? AND day_no=?',
    [tripId,dayNo]
  );
  return (r&&JSON.parse(r.route_json||'[]').start)||null;
};

// After an edit: tidy positions and recalculate distances and route line.
const rebuildDay=async(tripId,dayNo)=>{
  const [rows]=await db.execute(
    'SELECT * FROM itinerary_items WHERE trip_id=? AND day_no=? ORDER BY position,id',
    [tripId,dayNo]
  );

  if(!rows.length){
    await db.execute(
      'DELETE FROM itinerary_days WHERE trip_id=? AND day_no=?',
      [tripId,dayNo]
    );
    return;
  }

  const start=await savedStart(tripId,dayNo);
  const {route,legs}=await osm.legs(rows,start);

  for(let i=0;i<rows.length;i++){
    await db.execute(
      'UPDATE itinerary_items SET position=?,leg_km=?,leg_min=? WHERE id=?',
      [
        i,
        +legs[i].km.toFixed(1),
        Math.round(legs[i].min),
        rows[i].id
      ]
    );
  }

  await db.execute(
    'REPLACE INTO itinerary_days (trip_id,day_no,route_json) VALUES (?,?,?)',
    [tripId,dayNo,JSON.stringify({route,start})]
  );
};

exports.rebuildDay=rebuildDay;

const touch=tripId=>
  db.execute("UPDATE trips SET itinerary_source='custom' WHERE id=?",[tripId]);

exports.addItem=async(tripId,dayNo,p)=>{
  const [[m]]=await db.execute(
    'SELECT COALESCE(MAX(position),-1)+1 AS pos FROM itinerary_items WHERE trip_id=? AND day_no=?',
    [tripId,dayNo]
  );

  const [r]=await db.execute(
    'INSERT INTO itinerary_items (trip_id,day_no,position,name,lat,lng,category,address,paid,notes) VALUES (?,?,?,?,?,?,?,?,?,?)',
    [tripId,dayNo,m.pos,p.name,p.lat,p.lng,p.cat,p.addr,p.paid?1:0,p.notes||'']
  );

  await rebuildDay(tripId,dayNo);
  await touch(tripId);

  return r.insertId;
};

exports.findItem=async(tripId,id)=>
  (await db.execute(
    'SELECT * FROM itinerary_items WHERE id=? AND trip_id=?',
    [id,tripId]
  ))[0][0];

exports.updateItem=async(tripId,item,ch)=>{
  const sets=[],vals=[];

  if(ch.notes!==undefined){
    sets.push('notes=?');
    vals.push(ch.notes);
  }

  if(ch.status!==undefined){
    sets.push('status=?');
    vals.push(ch.status);
  }

  const moving=ch.day!==undefined&&ch.day!==item.day_no;

  if(moving){
    sets.push('day_no=?','position=?');
    vals.push(ch.day,99999);
  }else if(ch.position!==undefined){
    const [rows]=await db.execute(
      'SELECT id FROM itinerary_items WHERE trip_id=? AND day_no=? AND id<>? ORDER BY position,id',
      [tripId,item.day_no,item.id]
    );

    const ids=rows.map(r=>r.id);
    ids.splice(Math.min(ch.position,ids.length),0,item.id);

    for(let i=0;i<ids.length;i++){
      await db.execute(
        'UPDATE itinerary_items SET position=? WHERE id=?',
        [i,ids[i]]
      );
    }
  }

  if(sets.length){
    await db.execute(
      `UPDATE itinerary_items SET ${sets.join(',')} WHERE id=?`,
      [...vals,item.id]
    );
  }

  if(moving||ch.position!==undefined){
    await rebuildDay(tripId,item.day_no);

    if(moving)await rebuildDay(tripId,ch.day);
  }

  await touch(tripId);
};

exports.removeItem=async(tripId,item)=>{
  await db.execute('DELETE FROM itinerary_items WHERE id=?',[item.id]);
  await rebuildDay(tripId,item.day_no);
  await touch(tripId);
};

exports.optimizeDay=async(tripId,dayNo)=>{
  const [rows]=await db.execute(
    'SELECT * FROM itinerary_items WHERE trip_id=? AND day_no=? ORDER BY position,id',
    [tripId,dayNo]
  );

  const best=await osm.roadOrder(rows,await savedStart(tripId,dayNo));

  for(let i=0;i<best.length;i++){
    await db.execute(
      'UPDATE itinerary_items SET position=? WHERE id=?',
      [i,best[i].id]
    );
  }

  await rebuildDay(tripId,dayNo);
  await touch(tripId);
};
