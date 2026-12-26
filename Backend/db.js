// Kept so the helper scripts (create-admin.js, import-places.js) keep working. Settings come from the environment.
const mysql=require('mysql2/promise');
module.exports=mysql.createPool({host:process.env.DB_HOST,user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME});
