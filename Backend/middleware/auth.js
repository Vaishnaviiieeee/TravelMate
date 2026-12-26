const db=require('../database/pool');
const HOME={traveler:'dashboard.html',guide:'guide-dashboard.html',admin:'admin-dashboard.html'};
exports.HOME=HOME;
// Re-checks the account on each request so a suspended user is logged out immediately.
exports.loadUser=async(req,res,next)=>{
  const s=req.session&&req.session.user;if(!s)return next();
  try{const [r]=await db.execute('SELECT id,role,status FROM users WHERE id=?',[s.id]);
    if(!r.length||(r[0].role!=='admin'&&r[0].status==='rejected')){return req.session.destroy(()=>{res.clearCookie('tm.sid');next()})}
    req.user=r[0];next()}catch(e){next(e)}
};
exports.anyUser=(req,res,next)=>req.user?next():res.status(401).json({error:'Please log in'});
exports.only=role=>(req,res,next)=>!req.user?res.status(401).json({error:'Please log in'}):req.user.role===role?next():res.status(403).json({error:'You do not have access to this'});
// Page access: each role only opens its own pages. Public pages are the login and sign-up screens.
exports.pageAccess=(req,res,next)=>{
  const page=decodeURIComponent(req.path).slice(1).toLowerCase()||'login.html';
  if(!page.endsWith('.html'))return next();
  if(
  page==='login.html'||
  page==='forgot-password.html'||
  page==='reset-password.html'||
  (page.startsWith('signup')&&page!=='signup-welcome.html')
)return next();
  const need=page.startsWith('admin-')?'admin':page.startsWith('guide-')?'guide':'traveler';
  if(!req.user||req.user.role!==need)return res.redirect('/login.html');
  next();
};
