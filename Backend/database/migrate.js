// Runs every file in database/migrations once, in name order, and remembers what ran in the schema_migrations table.
const fs=require('fs'),path=require('path');
module.exports=async db=>{
  await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  const done=new Set((await db.query('SELECT name FROM schema_migrations'))[0].map(r=>r.name));
  const dir=path.join(__dirname,'migrations'),files=fs.readdirSync(dir).filter(f=>f.endsWith('.js')).sort();
  for(const f of files){
    const name=f.replace(/\.js$/,'');if(done.has(name))continue;
    console.log('Applying database migration',name);
    await require(path.join(dir,f)).up(db);
    await db.execute('INSERT INTO schema_migrations (name) VALUES (?)',[name]);
  }
};
