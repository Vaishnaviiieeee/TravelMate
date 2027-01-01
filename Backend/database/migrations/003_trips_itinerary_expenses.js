// Trip status and active trip, saved editable itinerary, expenses linked to trips, guide availability, cancelled bookings.
const h=require('../helpers');
exports.up=async db=>{
  await h.addColumn(db,'users','active_trip_id','INT NULL');
  await h.addColumn(db,'users','discoverable','TINYINT(1) NOT NULL DEFAULT 1');
  await h.addColumn(db,'trips','status',"ENUM('planned','ongoing','completed','cancelled') NOT NULL DEFAULT 'planned'");
  await h.addColumn(db,'trips','itinerary_source',"ENUM('auto','custom') NULL");
  await h.addColumn(db,'guide_profiles','availability','VARCHAR(60) NULL');
  await db.query("ALTER TABLE bookings MODIFY status ENUM('pending','accepted','declined','completed','cancelled') NOT NULL DEFAULT 'pending'");

  await db.query(`CREATE TABLE IF NOT EXISTS itinerary_days (trip_id INT NOT NULL, day_no INT NOT NULL, route_json MEDIUMTEXT, PRIMARY KEY (trip_id,day_no),
    CONSTRAINT fk_idays_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE)`);
  await db.query(`CREATE TABLE IF NOT EXISTS itinerary_items (id INT AUTO_INCREMENT PRIMARY KEY, trip_id INT NOT NULL, day_no INT NOT NULL, position INT NOT NULL,
    name VARCHAR(150) NOT NULL, lat DOUBLE NOT NULL, lng DOUBLE NOT NULL, category VARCHAR(40) NOT NULL DEFAULT 'Sight', address VARCHAR(150) NOT NULL DEFAULT '',
    paid TINYINT(1) NOT NULL DEFAULT 0, fee INT NULL, duration_hrs DECIMAL(3,1) NULL, notes VARCHAR(500) NOT NULL DEFAULT '',
    status ENUM('planned','visited','skipped') NOT NULL DEFAULT 'planned', leg_km DECIMAL(7,1) NOT NULL DEFAULT 0, leg_min INT NOT NULL DEFAULT 0,
    KEY idx_items_trip_day (trip_id,day_no,position),
    CONSTRAINT fk_items_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE)`);

  // Keep each traveler's "current trip" the way it behaved before: the newest one.
  await db.query("UPDATE users u SET active_trip_id=(SELECT MAX(id) FROM trips t WHERE t.user_id=u.id) WHERE u.role='traveler' AND u.active_trip_id IS NULL");
  await h.addForeignKey(db,'users','fk_users_active_trip','active_trip_id','trips','id','SET NULL');

  // Expenses belong to a trip. Old expenses are attached to the owner's newest trip so nothing is lost.
  await h.addColumn(db,'expenses','trip_id','INT NULL');
  await db.query('UPDATE expenses e SET trip_id=(SELECT MAX(t.id) FROM trips t WHERE t.user_id=e.user_id) WHERE e.trip_id IS NULL');
  await h.addForeignKey(db,'expenses','fk_expenses_trip','trip_id','trips','id','CASCADE');
  await h.addIndex(db,'expenses','idx_expenses_trip','trip_id');

  // Move itineraries saved by the older version (trip_plans, one JSON text per trip) into real rows.
  const [plans]=await db.query('SELECT trip_id,data FROM trip_plans');
  for(const p of plans){
    let days;try{days=JSON.parse(p.data)}catch(e){continue}
    const [[have]]=await db.execute('SELECT COUNT(*) AS n FROM itinerary_items WHERE trip_id=?',[p.trip_id]);if(have.n)continue;
    for(let d=0;d<days.length;d++){
      await db.execute('REPLACE INTO itinerary_days (trip_id,day_no,route_json) VALUES (?,?,?)',[p.trip_id,d+1,JSON.stringify(days[d].route||[])]);
      for(let i=0;i<days[d].stops.length;i++){const s=days[d].stops[i];
        await db.execute('INSERT INTO itinerary_items (trip_id,day_no,position,name,lat,lng,category,address,paid,leg_km,leg_min) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
          [p.trip_id,d+1,i,String(s.name).slice(0,150),s.lat,s.lng,String(s.cat||'Sight').slice(0,40),String(s.addr||'').slice(0,150),s.paid?1:0,s.km||0,s.min||0]);}
    }
    await db.execute("UPDATE trips SET itinerary_source='custom' WHERE id=?",[p.trip_id]);
  }
};
