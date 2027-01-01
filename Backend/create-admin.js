
const bcrypt = require('bcryptjs');
const db = require('./db');

(async () => {
  const [email, password] = process.argv.slice(2);

  if (!email || !password || password.length < 8) {
    throw new Error('Provide an email and password of at least 8 characters');
  }

  const [existing] = await db.execute(
    'SELECT id FROM users WHERE email = ?',
    [email.toLowerCase()]
  );

  if (existing.length > 0) {
    throw new Error('This email already exists. No account was changed.');
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  await db.execute(
    `INSERT INTO users
    (name, email, password_hash, role, status, email_verified)
    VALUES (?, ?, ?, 'admin', 'verified', 1)`,
    ['Admin', email.toLowerCase(), hashedPassword]
  );

  console.log('Admin account created successfully.');
})()
.catch(error => {
  console.error(error.message);
  process.exitCode = 1;
})
.finally(async () => {
  await db.end();
});
