const mysql=require('mysql2/promise');
const {db}=require('../config');
module.exports=mysql.createPool({host:db.host,user:db.user,password:db.password,database:db.database,connectionLimit:10,dateStrings:false});
