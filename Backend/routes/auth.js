
const router=require('express').Router();
const bcrypt=require('bcryptjs');
const crypto=require('crypto');
const db=require('../database/pool');
const {brevo}=require('../config');
const config=require('../config');
const emailService=require('../services/email');
const {wrap,text,email,password,HttpError}=require('../utils/validate');
const {HOME,anyUser}=require('../middleware/auth');
const {csrfToken,authLimiter}=require('../middleware/security');

const otpHash=code=>crypto.createHmac('sha256',config.sessionSecret).update(code).digest('hex');

const sendOtp=async(userId,to,name)=>{
  const code=String(crypto.randomInt(100000,1000000));
  await db.execute(`
    INSERT INTO email_verifications (user_id,otp_hash,expires_at,attempts,last_sent_at)
    VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 10 MINUTE),0,UTC_TIMESTAMP())
    ON DUPLICATE KEY UPDATE
      otp_hash=VALUES(otp_hash),
      expires_at=VALUES(expires_at),
      attempts=0,
      last_sent_at=UTC_TIMESTAMP()
  `,[userId,otpHash(code)]);

  await emailService.sendEmail(
    to,
    'Verify your TravelMate email',
    `<div style="font-family:Arial,sans-serif">
      <h2>Welcome to TravelMate, ${String(name).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}!</h2>
      <p>Your email verification code is:</p>
      <h1 style="letter-spacing:6px">${code}</h1>
      <p>This code expires in 10 minutes. Do not share it with anyone.</p>
    </div>`
  );
};

const signIn=(req,res,user)=>req.session.regenerate(err=>{
  if(err)return res.status(500).json({error:'Please try again'});
  req.session.user={id:user.id,role:user.role};
  req.session.csrf=crypto.randomBytes(24).toString('hex');
  res.json({next:HOME[user.role],csrf:req.session.csrf});
});

router.get('/csrf',csrfToken);
router.get('/version',(req,res)=>res.json({version:'v4 - email verification'}));

router.post('/register',authLimiter,wrap(async(req,res)=>{
  const b=req.body||{};
  const name=text(b.name,2,100),mail=email(b.email),pw=password(b.password),role=b.role;

  if(!name||!mail||!pw||!['traveler','guide'].includes(role)){
    throw new HttpError(400,'Please enter a name, a valid email and a password of at least 8 characters with a letter and a number');
  }

  const phone=String(b.phone||'').replace(/[^\d+\-\s()]/g,'').slice(0,30);
  let userId;

  try{
    const [r]=await db.execute(
      'INSERT INTO users (name,email,phone,password_hash,role,status,email_verified) VALUES (?,?,?,?,?,?,0)',
      [name,mail,phone,await bcrypt.hash(pw,12),role,role==='guide'?'pending':'verified']
    );

    userId=r.insertId;

        try{
      await sendOtp(userId,mail,name);
    }catch(e){
      throw new HttpError(503,'Could not send verification email. Please try again.');
    }
    req.session.regenerate(err=>{
      if(err)return res.status(500).json({error:'Please try again'});
      req.session.pendingVerificationUserId=userId;
      req.session.csrf=crypto.randomBytes(24).toString('hex');
      res.json({pendingVerification:true,csrf:req.session.csrf});
    });
  }catch(e){
    if(e.code==='ER_DUP_ENTRY')throw new HttpError(409,'This email already has an account');
    throw e;
  }
}));

router.post('/verify-email',authLimiter,wrap(async(req,res)=>{
  const id=req.session.pendingVerificationUserId;
  const code=String((req.body||{}).code||'').trim();

  if(!id)throw new HttpError(401,'Please start the sign-up again');
  if(!/^\d{6}$/.test(code))throw new HttpError(400,'Enter the 6-digit verification code');

  const [[record]]=await db.execute(
    'SELECT otp_hash,expires_at,attempts,(expires_at>UTC_TIMESTAMP()) AS valid FROM email_verifications WHERE user_id=?',
    [id]
  );

  if(!record)throw new HttpError(400,'No active verification code. Please request another one.');
  if(!record.valid)throw new HttpError(400,'Your code has expired. Please request a new one.');
  if(record.attempts>=5)throw new HttpError(429,'Too many incorrect attempts. Please request a new code.');

  const supplied=Buffer.from(otpHash(code),'hex');
  const expected=Buffer.from(record.otp_hash,'hex');

  if(!crypto.timingSafeEqual(supplied,expected)){
    await db.execute('UPDATE email_verifications SET attempts=attempts+1 WHERE user_id=?',[id]);
    throw new HttpError(400,'Incorrect verification code');
  }

  const [[user]]=await db.execute(
    'SELECT id,role,status FROM users WHERE id=? AND email_verified=0',
    [id]
  );

  if(!user)throw new HttpError(400,'This account cannot be verified');

  await db.execute('UPDATE users SET email_verified=1 WHERE id=?',[id]);
  await db.execute('DELETE FROM email_verifications WHERE user_id=?',[id]);

  if(user.role==='guide'){
    return req.session.regenerate(err=>{
      if(err)return res.status(500).json({error:'Please try again'});
      req.session.pendingGuide=user.id;
      req.session.csrf=crypto.randomBytes(24).toString('hex');
      res.json({pending:true,csrf:req.session.csrf});
    });
  }

  signIn(req,res,user);
}));

router.post('/resend-verification',authLimiter,wrap(async(req,res)=>{
  const id=req.session.pendingVerificationUserId;
  if(!id)throw new HttpError(401,'Please start the sign-up again');

  const [[user]]=await db.execute(
    'SELECT id,email,name,email_verified FROM users WHERE id=?',
    [id]
  );

  if(!user||user.email_verified)throw new HttpError(400,'This account does not need verification');

  const [[old]]=await db.execute(
    'SELECT TIMESTAMPDIFF(SECOND,last_sent_at,UTC_TIMESTAMP()) AS elapsed FROM email_verifications WHERE user_id=?',
    [id]
  );

  if(old&&old.elapsed<60)throw new HttpError(429,'Please wait before requesting another code');

  try{
    await sendOtp(id,user.email,user.name);
  }catch(e){
    throw new HttpError(503,'Could not send a new verification email. Please try again.');
  }

  res.json({ok:true,message:'A new verification code has been sent'});
}));


// Request a password reset
router.post('/forgot-password',authLimiter,wrap(async(req,res)=>{
  const genericMessage='If an account with that email exists, a password reset link will be sent.';

  const mail=email((req.body||{}).email);

  if(!mail){
    return res.json({message:genericMessage});
  }

  const [[user]]=await db.execute(
    'SELECT id,email,name FROM users WHERE email=? AND email_verified=1',
    [mail]
  );

  if(!user){
    console.log('Password reset: no email sent (no verified account has that address).');
  }else{
    const token=crypto.randomBytes(32).toString('hex');
    const tokenHash=crypto.createHash('sha256').update(token).digest('hex');

    await db.execute('DELETE FROM password_resets WHERE user_id=?',[user.id]);

    await db.execute(
      'INSERT INTO password_resets (user_id,token_hash,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(),INTERVAL 15 MINUTE))',
      [user.id,tokenHash]
    );

    const baseUrl=(process.env.APP_URL||'http://localhost:3000').replace(/\/+$/,'');
    const resetUrl=baseUrl+'/reset-password.html?token='+encodeURIComponent(token);

    const safeName=String(user.name).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

    try{
      await emailService.sendEmail(
        user.email,
        'Reset your TravelMate password',
        `<div style="font-family:Arial,sans-serif">
          <h2>Password reset</h2>
          <p>Hello ${safeName},</p>
          <p>Click below to reset your TravelMate password:</p>
          <p><a href="${resetUrl}">Reset Password</a></p>
          <p>This link expires in 15 minutes and can only be used once.</p>
          <p>If you did not request this, ignore this email.</p>
        </div>`
      );
        }catch(e){
      console.error('Password reset email failed:',e.message);
      await db.execute('DELETE FROM password_resets WHERE user_id=?',[user.id]);
    }
  }

  res.json({message:genericMessage});
}));

// Set a new password using a valid reset token
router.post('/reset-password',authLimiter,wrap(async(req,res)=>{
  const b=req.body||{};
  const token=String(b.token||'');
  const pw=password(b.password);

  if(!pw){
    throw new HttpError(400,'Password must have at least 8 characters, including a letter and a number');
  }

  if(!/^[a-f0-9]{64}$/i.test(token)){
    throw new HttpError(400,'This reset link is invalid or expired. Please request another one.');
  }

  const tokenHash=crypto.createHash('sha256').update(token).digest('hex');
  const connection=await db.getConnection();

  try{
    await connection.beginTransaction();

    const [[record]]=await connection.execute(
      'SELECT user_id FROM password_resets WHERE token_hash=? AND expires_at>UTC_TIMESTAMP() FOR UPDATE',
      [tokenHash]
    );

    if(!record){
      throw new HttpError(400,'This reset link is invalid or expired. Please request another one.');
    }

    const passwordHash=await bcrypt.hash(pw,12);

    await connection.execute(
      'UPDATE users SET password_hash=? WHERE id=?',
      [passwordHash,record.user_id]
    );

    await connection.execute(
      'DELETE FROM password_resets WHERE user_id=?',
      [record.user_id]
    );

    await connection.commit();
    res.json({ok:true,message:'Your password has been reset. You can now log in.'});
  }catch(e){
    await connection.rollback();
    throw e;
  }finally{
    connection.release();
  }
}));

router.post('/login',authLimiter,wrap(async(req,res)=>{
  const mail=email((req.body||{}).email);
  const pw=String((req.body||{}).password||'');
  const [rows]=mail?await db.execute('SELECT * FROM users WHERE email=?',[mail]):[[]];
  const u=rows[0];

  const ok=await bcrypt.compare(
    pw,
    u?u.password_hash:'$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv'
  );

  if(!u||!ok)throw new HttpError(401,'Wrong email or password');
  if(!u.email_verified)throw new HttpError(403,'Please verify your email before logging in');
  if(u.role==='traveler'&&u.status==='rejected')throw new HttpError(403,'Your account is suspended');
  if(u.role==='guide'&&u.status!=='verified')throw new HttpError(403,u.status==='rejected'?'Your guide application was rejected':'Your guide account is waiting for admin approval');

  signIn(req,res,u);
}));

router.post('/logout',(req,res)=>req.session.destroy(()=>{
  res.clearCookie('tm.sid');
  res.json({ok:true});
}));

router.get('/me',anyUser,wrap(async(req,res)=>{
  const [r]=await db.execute(
    'SELECT id,name,email,phone,role,discoverable FROM users WHERE id=?',
    [req.user.id]
  );
  res.json({...r[0],discoverable:!!r[0].discoverable});
}));

router.put('/me',anyUser,wrap(async(req,res)=>{
  const b=req.body||{},sets=[],vals=[];

  if(b.name!==undefined){
    const n=text(b.name,2,100);
    if(!n)throw new HttpError(400,'Enter your name');
    sets.push('name=?');vals.push(n);
  }

  if(b.phone!==undefined){
    sets.push('phone=?');
    vals.push(String(b.phone).replace(/[^\d+\-\s()]/g,'').slice(0,30));
  }

  if(b.discoverable!==undefined){
    sets.push('discoverable=?');vals.push(b.discoverable?1:0);
  }

  if(b.newPassword!==undefined){
    const [[u]]=await db.execute('SELECT password_hash FROM users WHERE id=?',[req.user.id]);
    if(!await bcrypt.compare(String(b.currentPassword||''),u.password_hash)){
      throw new HttpError(403,'Your current password is not correct');
    }
    const pw=password(b.newPassword);
    if(!pw)throw new HttpError(400,'The new password needs at least 8 characters with a letter and a number');
    sets.push('password_hash=?');vals.push(await bcrypt.hash(pw,12));
  }

  if(!sets.length)throw new HttpError(400,'Nothing to change');

  await db.execute(`UPDATE users SET ${sets.join(',')} WHERE id=?`,[...vals,req.user.id]);
  res.json({ok:true});
}));

module.exports=router;
