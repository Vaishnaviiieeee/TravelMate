// Test helpers: refuses to run on a real database, starts fake external services, and gives a small browser-like client with cookies and CSRF.
const http=require('http'),bcrypt=require('bcryptjs');
if(!/test/i.test(process.env.DB_NAME||''))throw new Error('Tests only run on a database whose name contains "test" (set DB_NAME=travelmate_test).');
process.env.NODE_ENV='test'; // emails are kept in memory, never really sent
process.env.SESSION_SECRET=process.env.SESSION_SECRET||'test-secret-test-secret';

// Stand-ins for OpenStreetMap (Nominatim, Overpass, OSRM), Open-Meteo and Wikipedia so the tests do not depend on the internet.
exports.startFakeInternet=()=>new Promise(ok=>{
  const s=http.createServer((q,r)=>{
    const u=q.url;let d;r.setHeader('content-type','application/json');
    if(u.startsWith('/nominatim'))d=[{lat:'26.9',lon:'75.8',display_name:'Test Place, Test City, Test Country'}];
    else if(u.startsWith('/overpass'))d={elements:Array.from({length:12},(_,i)=>({lat:26.9+(i%4)/50,lon:75.8+Math.floor(i/4)/30,tags:{name:'Sight '+i,historic:'fort',wikidata:'Q'+i}}))};
    else if(u.startsWith('/osrm')){
  if(u.includes('annotations=distance')){
    const path=u.split('?')[0].replace(/^\/osrm\/(?:table\/)?/,'');
    const points=path.split(';').map(p=>p.split(',').map(Number));
    const distances=points.map(a=>points.map(b=>{
      const x=(a[0]-b[0])*111000*Math.cos(a[1]*Math.PI/180);
      const y=(a[1]-b[1])*111000;
      return Math.round(Math.hypot(x,y)*1.25);
    }));
    d={code:'Ok',distances,durations:distances.map(row=>row.map(v=>v/8))};
  }else{
    const n=(u.match(/;/g)||[]).length+1;
    d={code:'Ok',routes:[{geometry:{coordinates:[[75.8,26.9],[75.85,26.95]]},legs:Array.from({length:n-1},()=>({distance:2000,duration:300}))}]};
  }
}

    else if(u.startsWith('/weather'))d={daily:{time:['2030-01-01','2030-01-02','2030-01-03'],weather_code:[0,2,61],temperature_2m_max:[29.4,30,27],temperature_2m_min:[18,19,20],precipitation_sum:[0,0,5],precipitation_probability_max:[0,10,70]}};
    else if(u.startsWith('/wiki'))d={extract:'A test city. It is nice.',thumbnail:{source:'https://upload.wikimedia.org/x/320px-a.jpg'}};
    else{r.statusCode=404;d={}}
    r.end(JSON.stringify(d));
  }).listen(0,'127.0.0.1',()=>{
    const b='http://127.0.0.1:'+s.address().port;
    Object.assign(process.env,{NOMINATIM_URL:b+'/nominatim',OVERPASS_URL:b+'/overpass',OSRM_URL:b+'/osrm/',WEATHER_URL:b+'/weather',ARCHIVE_URL:b+'/weather',WIKI_URL:b+'/wiki/'});
    ok(s)});
});

exports.startApp=async(port=0)=>{
  const pool=require('../database/pool'),migrate=require('../database/migrate');
  await migrate(pool);
  await pool.query('SET FOREIGN_KEY_CHECKS=0');
  for(const [t] of (await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name NOT IN ('schema_migrations','sessions','places')"))[0].map(r=>Object.values(r)))await pool.query('TRUNCATE TABLE `'+t+'`');
  await pool.query('SET FOREIGN_KEY_CHECKS=1');
  const server=await new Promise(ok=>{const s=require('../app').createApp().listen(port,'127.0.0.1',()=>ok(s))}),base='http://127.0.0.1:'+server.address().port;
  return {
  pool,
  base,
  close: () => new Promise((resolve, reject) => {
    server.close(async (err) => {
       console.log('CLEANUP: App server closed');
      try {
        await pool.end();
        console.log('CLEANUP: Database pool closed');
        if (err) reject(err);
        else resolve();
      } catch (error) {
        reject(error);
      }
    });
    server.closeAllConnections();
  })
};
};
exports.createAdmin=async(pool,email,password)=>pool.execute("INSERT INTO users (name,email,password_hash,role,status) VALUES ('Admin',?,?,'admin','verified')",[email,await bcrypt.hash(password,4)]);

class Client{
  constructor(base){this.base=base;this.jar={};this.csrf=''}
  headers(extra){return {cookie:Object.entries(this.jar).map(([k,v])=>k+'='+v).join('; '),...(this.csrf?{'x-csrf-token':this.csrf}:{}),...extra}}
  async raw(method,path,body,extra={}){
    const r=await fetch(this.base+path,{method,redirect:'manual',headers:this.headers(body!==undefined?{'content-type':'application/json',...extra}:extra),body:body!==undefined?JSON.stringify(body):undefined});
    for(const c of r.headers.getSetCookie())this.jar[c.split('=')[0]]=c.split(';')[0].slice(c.indexOf('=')+1);
    const ct=r.headers.get('content-type')||'';let data=null;
    if(ct.includes('json'))data=await r.json().catch(()=>null);else if(r.status<300||r.status>=400)data=Buffer.from(await r.arrayBuffer());
    return {status:r.status,data,headers:r.headers};
  }
  async refresh(){this.csrf=(await this.raw('GET','/api/csrf')).data.token}
  async call(method,path,body,extra){
    if(method!=='GET'&&!this.csrf)await this.refresh();
    let r=await this.raw(method,path,body,extra);
    if(r.status===403&&r.data&&r.data.csrf){await this.refresh();r=await this.raw(method,path,body,extra)}
    if(r.data&&r.data.csrf&&typeof r.data.csrf==='string')this.csrf=r.data.csrf; // a new session brings a new token
    return r;
  }
  get(p){return this.call('GET',p)}post(p,b={}){return this.call('POST',p,b)}put(p,b={}){return this.call('PUT',p,b)}patch(p,b={}){return this.call('PATCH',p,b)}del(p){return this.call('DELETE',p)}
}
exports.Client=Client;
exports.future=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
