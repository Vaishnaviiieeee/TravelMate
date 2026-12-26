// Loads the free GeoNames list of world cities (CC BY 4.0) into MySQL for worldwide search.
// Usage:  npm run import-places                 (downloads cities15000, about 25,000 cities)
//         npm run import-places -- cities5000    (about 50,000 cities)
//         npm run import-places -- --file C:\path\cities15000.zip   (if you downloaded it yourself)
const AdmZip=require('adm-zip'),fs=require('fs'),db=require('./db');
(async()=>{
  const args=process.argv.slice(2),fi=args.indexOf('--file'),set=fi>=0?null:(args[0]||'cities15000');
  let buf;
  if(fi>=0)buf=fs.readFileSync(args[fi+1]);
  else{console.log('Downloading '+set+'.zip from GeoNames…');
    const r=await fetch(`https://download.geonames.org/export/dump/${set}.zip`);if(!r.ok)throw new Error('Download failed ('+r.status+'). Download the zip in your browser and use --file');
    buf=Buffer.from(await r.arrayBuffer())}
  const zip=new AdmZip(buf),entry=zip.getEntries().find(e=>/cities\d+\.txt$/.test(e.entryName));
  if(!entry)throw new Error('No cities file found inside the zip');
  await db.execute('CREATE TABLE IF NOT EXISTS places (id INT PRIMARY KEY, name VARCHAR(150) NOT NULL, ascii VARCHAR(150) NOT NULL, country CHAR(2) NOT NULL, lat DOUBLE NOT NULL, lng DOUBLE NOT NULL, population INT NOT NULL, KEY (ascii), KEY (name), KEY (population))');
  await db.execute('DELETE FROM places');
  const rows=zip.readAsText(entry).split('\n').filter(Boolean).map(l=>l.split('\t')).map(f=>[+f[0],f[1],f[2],f[8],+f[4],+f[5],+f[14]||0]);
  for(let i=0;i<rows.length;i+=500){const part=rows.slice(i,i+500);
    await db.query('INSERT INTO places (id,name,ascii,country,lat,lng,population) VALUES ?',[part])}
  console.log('Imported '+rows.length+' places');await db.end();
})().catch(e=>{console.error(e.message);process.exit(1)});
