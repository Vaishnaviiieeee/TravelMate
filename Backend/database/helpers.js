// Small helpers so migrations can run safely on a fresh database AND on a database created by an older version.
const one=async(db,sql,p)=>(await db.execute(sql,p))[0][0];
exports.tableExists=async(db,t)=>!!await one(db,'SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?',[t]);
exports.columnExists=async(db,t,c)=>!!await one(db,'SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name=? AND column_name=?',[t,c]);
exports.indexExists=async(db,t,i)=>!!await one(db,'SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name=? AND index_name=?',[t,i]);
exports.fkExists=async(db,t,n)=>!!await one(db,"SELECT 1 FROM information_schema.table_constraints WHERE table_schema=DATABASE() AND table_name=? AND constraint_name=? AND constraint_type='FOREIGN KEY'",[t,n]);
exports.addColumn=async(db,t,c,def)=>{if(!await exports.columnExists(db,t,c))await db.query(`ALTER TABLE \`${t}\` ADD COLUMN \`${c}\` ${def}`)};
exports.addIndex=async(db,t,name,cols,unique=false)=>{if(!await exports.indexExists(db,t,name))await db.query(`ALTER TABLE \`${t}\` ADD ${unique?'UNIQUE ':''}INDEX \`${name}\` (${cols})`)};
// Adds a foreign key only if no existing row would break it. User data is never deleted here; the key is skipped with a warning instead.
exports.addForeignKey=async(db,t,name,col,ref,refCol='id',onDelete='CASCADE',cleanOrphans=false)=>{
  if(await exports.fkExists(db,t,name))return;
  const orphan=`FROM \`${t}\` x LEFT JOIN \`${ref}\` r ON r.\`${refCol}\`=x.\`${col}\` WHERE x.\`${col}\` IS NOT NULL AND r.\`${refCol}\` IS NULL`;
  const [[{n}]]=await db.query(`SELECT COUNT(*) AS n ${orphan}`);
  if(n&&cleanOrphans)await db.query(`DELETE x ${orphan}`);
  else if(n){console.warn(`Skipped foreign key ${name}: ${n} row(s) in ${t} point to a missing ${ref}. Fix the data, then restart.`);return}
  await db.query(`ALTER TABLE \`${t}\` ADD CONSTRAINT \`${name}\` FOREIGN KEY (\`${col}\`) REFERENCES \`${ref}\`(\`${refCol}\`) ON DELETE ${onDelete}`);
};
