const helmet=require('helmet'),{rateLimit}=require('express-rate-limit'),crypto=require('crypto');
const config=require('../config');

// Security headers. The pages still contain inline scripts, so 'unsafe-inline' is allowed for scripts until they are moved out.
exports.headers=helmet({
  contentSecurityPolicy:{directives:{
    defaultSrc:["'self'"],
    scriptSrc:["'self'","'unsafe-inline'",'https://cdnjs.cloudflare.com'],
    scriptSrcAttr:["'unsafe-inline'"],
    styleSrc:["'self'","'unsafe-inline'",'https://fonts.googleapis.com','https://cdnjs.cloudflare.com'],
    fontSrc:["'self'",'https://fonts.gstatic.com'],
    imgSrc:["'self'",'data:','https://upload.wikimedia.org','https://thumb.wikimedia.org','https://*.tile.openstreetmap.org','https://tile.openstreetmap.org'],
    connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],baseUri:["'self'"],formAction:["'self'"],
    upgradeInsecureRequests:config.cookieSecure?[]:null}},
  crossOriginEmbedderPolicy:false
});

// Slows down password guessing and mass sign-ups.
exports.authLimiter=rateLimit({windowMs:15*60*1000,limit:config.production?20:200,standardHeaders:true,legacyHeaders:false,message:{error:'Too many attempts. Please wait a few minutes and try again.'}});
exports.apiLimiter=rateLimit({windowMs:60*1000,limit:config.production?300:3000,standardHeaders:true,legacyHeaders:false,message:{error:'Too many requests. Please slow down.'}});

// CSRF: every state-changing API call must carry the token that belongs to the session (header X-CSRF-Token),
// and must come from this same site. No CORS headers are sent, so other websites cannot call the API from a browser.
exports.csrfToken=(req,res)=>{if(!req.session.csrf)req.session.csrf=crypto.randomBytes(24).toString('hex');res.json({token:req.session.csrf})};
exports.csrfProtect=(req,res,next)=>{
  if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
  const origin=req.get('origin');
  if(origin){try{if(new URL(origin).host!==req.get('host'))return res.status(403).json({error:'Request blocked',csrf:true})}catch(e){return res.status(403).json({error:'Request blocked',csrf:true})}}
  const sent=req.get('x-csrf-token')||'',want=req.session.csrf||'';
  if(!want||sent.length!==want.length||!crypto.timingSafeEqual(Buffer.from(sent),Buffer.from(want)))return res.status(403).json({error:'Please reload the page and try again.',csrf:true});
  next();
};
