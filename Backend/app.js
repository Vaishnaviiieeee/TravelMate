// Builds the Express application. server.js starts it; the tests start it on a test database.
const express=require('express'),session=require('express-session'),MySQLStore=require('express-mysql-session')(session),path=require('path');
const config=require('./config'),pool=require('./database/pool');
const security=require('./middleware/security'),{loadUser,pageAccess,HOME}=require('./middleware/auth'),errors=require('./middleware/errors');

exports.createApp=()=>{
  const app=express();
  app.disable('x-powered-by');
  if(config.production)app.set('trust proxy',1); // needed behind a hosting proxy so secure cookies and rate limits work
  app.use(security.headers);
  app.use(express.json({limit:'8mb'})); // guide documents arrive as base64 text, up to 3 MB each
  app.use(session({
    name:'tm.sid',secret:config.sessionSecret,resave:false,saveUninitialized:false,rolling:true,
    store:new MySQLStore({clearExpired:true,checkExpirationInterval:15*60*1000,expiration:7*24*3600*1000,createDatabaseTable:true},pool.pool),
    cookie:{httpOnly:true,sameSite:'lax',secure:config.cookieSecure,maxAge:7*24*3600*1000}}));
  app.use(loadUser);

  app.use('/api',security.apiLimiter,security.csrfProtect);
  app.use('/api',require('./routes/auth'));
  app.use('/api/trips',require('./routes/trips'));
  app.use('/api/expenses',require('./routes/expenses'));
  app.use('/api/admin',require('./routes/admin'));
  for(const r of ['itinerary','social','guides','bookings','discovery'])app.use('/api',require('./routes/'+r));
  app.use('/api',errors.notFound);

  app.get('/',(req,res)=>res.redirect(req.user?'/'+HOME[req.user.role]:'/login.html'));
  app.use(pageAccess);
  app.use(express.static(path.join(__dirname,'..','Frontend'),{index:false}));
  app.use(errors.notFound);
  app.use(errors.handler);
  return app;
};
