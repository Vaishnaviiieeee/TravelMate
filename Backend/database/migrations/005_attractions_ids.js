// Attractions get automatic ids so single attractions can be added, edited and deleted without rewriting the whole list.
// Older versions numbered the rows from 0, which an auto-increment column does not allow, so the rows are renumbered from 1 first.
exports.up=async db=>{
  await db.query('UPDATE attractions SET id=id+1000000 ORDER BY id DESC');
  await db.query('SET @n=0');
  await db.query('UPDATE attractions SET id=(@n:=@n+1) ORDER BY id');
  await db.query('ALTER TABLE attractions MODIFY id INT NOT NULL AUTO_INCREMENT');
};
