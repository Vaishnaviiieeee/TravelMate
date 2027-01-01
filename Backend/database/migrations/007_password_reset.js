const h=require('../helpers');

exports.up=async db=>{
  await db.query(`
    CREATE TABLE IF NOT EXISTS password_resets (
      user_id INT NOT NULL PRIMARY KEY,
      token_hash CHAR(64) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_password_resets_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON DELETE CASCADE
    )
  `);
};