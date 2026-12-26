
const h=require('../helpers');

exports.up=async db=>{
  // Existing accounts remain verified. New registrations will explicitly use 0.
  await h.addColumn(db,'users','email_verified','TINYINT(1) NOT NULL DEFAULT 1');

  // Stores only the OTP hash, never the original OTP.
  await db.query(`
    CREATE TABLE IF NOT EXISTS email_verifications (
      user_id INT NOT NULL PRIMARY KEY,
      otp_hash CHAR(64) NOT NULL,
      expires_at DATETIME NOT NULL,
      attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
      last_sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await h.addForeignKey(
    db,
    'email_verifications',
    'fk_email_verifications_user',
    'user_id',
    'users',
    'id',
    'CASCADE'
  );
};
