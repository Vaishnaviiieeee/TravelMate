// Creates every table the application had before migrations existed. Safe on an empty database and on an existing one.
const h=require('../helpers');
exports.up=async db=>{
  const T=[
  `CREATE TABLE IF NOT EXISTS users (id INT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(100) NOT NULL, email VARCHAR(190) NOT NULL UNIQUE, phone VARCHAR(30),
     password_hash VARCHAR(100) NOT NULL, role ENUM('traveler','guide','admin') NOT NULL, status ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS trips (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, destination VARCHAR(150) NOT NULL, start_date DATE NOT NULL,
     days INT NOT NULL, budget INT NOT NULL, details TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS bookings (id INT AUTO_INCREMENT PRIMARY KEY, traveler_id INT NOT NULL, guide_id INT NOT NULL, start_date DATE NOT NULL,
     days INT NOT NULL, travelers INT NOT NULL, amount INT NOT NULL, status ENUM('pending','accepted','declined','completed') NOT NULL DEFAULT 'pending',
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS expenses (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, spent_on DATE NOT NULL, description VARCHAR(200) NOT NULL,
     category VARCHAR(40) NOT NULL, amount INT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guide_profiles (user_id INT PRIMARY KEY, city VARCHAR(100), price INT NOT NULL, languages VARCHAR(255), specialty VARCHAR(255), years INT, about TEXT)`,
  `CREATE TABLE IF NOT EXISTS messages (id INT AUTO_INCREMENT PRIMARY KEY, sender_id INT NOT NULL, receiver_id INT NOT NULL, body VARCHAR(1000) NOT NULL, sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS companions (from_id INT NOT NULL, to_id INT NOT NULL, status ENUM('pending','accepted','declined') NOT NULL DEFAULT 'pending', PRIMARY KEY (from_id,to_id))`,
  `CREATE TABLE IF NOT EXISTS reviews (booking_id INT PRIMARY KEY, guide_id INT NOT NULL, traveler_id INT NOT NULL, rating INT NOT NULL, comment VARCHAR(500))`,
  `CREATE TABLE IF NOT EXISTS attractions (id INT PRIMARY KEY, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS user_prefs (user_id INT PRIMARY KEY, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guide_docs (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, kind VARCHAR(20) NOT NULL, filename VARCHAR(200), mime VARCHAR(60) NOT NULL, data MEDIUMBLOB NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS places (id INT PRIMARY KEY, name VARCHAR(150) NOT NULL, ascii VARCHAR(150) NOT NULL, country CHAR(2) NOT NULL, lat DOUBLE NOT NULL, lng DOUBLE NOT NULL, population INT NOT NULL, KEY (ascii), KEY (name), KEY (population))`,
  `CREATE TABLE IF NOT EXISTS trip_plans (trip_id INT PRIMARY KEY, data MEDIUMTEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS trip_places (trip_id INT PRIMARY KEY, data MEDIUMTEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS osm_cache (place VARCHAR(190) PRIMARY KEY, data MEDIUMTEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS dest_photos (name VARCHAR(100) PRIMARY KEY, photo VARCHAR(500), blurb TEXT)`];
  for(const sql of T)await db.query(sql);
  // columns that older versions added later
  await h.addColumn(db,'users','status',"ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending'");
  await h.addColumn(db,'bookings','created_at','TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
  await db.query("ALTER TABLE bookings MODIFY status ENUM('pending','accepted','declined','completed') NOT NULL DEFAULT 'pending'");
};
