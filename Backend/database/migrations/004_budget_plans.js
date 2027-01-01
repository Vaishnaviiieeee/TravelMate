// Planned amount per spending category for each trip (the budget tracker used to use fixed numbers).
exports.up=async db=>{
  await db.query(`CREATE TABLE IF NOT EXISTS budget_plans (trip_id INT NOT NULL, category VARCHAR(40) NOT NULL, planned INT NOT NULL DEFAULT 0, PRIMARY KEY (trip_id,category),
    CONSTRAINT fk_bplans_trip FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE)`);
  // Older versions stored category keys such as 'stay'; use the readable names everywhere.
  for(const [old,name] of [['stay','Stay'],['guide','Guide booking'],['food','Food'],['transport','Transport'],['activities','Activities'],['shopping','Shopping'],['other','Other']])
    await db.execute('UPDATE expenses SET category=? WHERE LOWER(category)=?',[name,old]);
};
