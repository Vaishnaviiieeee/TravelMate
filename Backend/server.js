// Starts TravelMate: checks the database (creating or upgrading tables), then listens.
const config=require('./config'),pool=require('./database/pool'),migrate=require('./database/migrate'),{createApp}=require('./app');
(async()=>{
  await migrate(pool);
  createApp().listen(config.port,()=>console.log('Open http://localhost:'+config.port));
})().catch(e=>{console.error('Could not start TravelMate:',e.message);process.exit(1)});
