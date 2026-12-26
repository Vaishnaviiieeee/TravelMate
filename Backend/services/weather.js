// Weather from Open-Meteo (free, no key). Trips within two weeks get a forecast; later trips show the same dates last year, clearly labelled.
const {external}=require('../config');
const WMO=c=>c===0?'Sunny':c<=2?'Partly cloudy':c===3?'Cloudy':c<=48?'Foggy':c<=57?'Drizzle':c<=67?'Rain':c<=77?'Snow':c<=82?'Showers':'Thunderstorm';
const DAY=864e5,iso=d=>d.toISOString().slice(0,10),cache=new Map();
exports.forTrip=async(trip,pt)=>{
  const key=`${trip.id}:${trip.start}:${trip.days}:${pt.lat.toFixed(2)},${pt.lng.toFixed(2)}`;
  if(cache.has(key)&&cache.get(key).until>Date.now())return cache.get(key).data;
  const start=new Date(trip.start+'T00:00:00Z'),end=new Date(+start+(trip.days-1)*DAY);
  const soon=start-Date.now()<=14*DAY&&end>=new Date(iso(new Date())+'T00:00:00Z');
  let from=start,to=end;
  if(!soon){from=new Date(Date.UTC(start.getUTCFullYear()-1,start.getUTCMonth(),start.getUTCDate()));to=new Date(+from+(trip.days-1)*DAY)}
  const url=`${soon?external.forecast:external.archive}?latitude=${pt.lat}&longitude=${pt.lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,${soon?'precipitation_probability_max':'precipitation_sum'}&timezone=auto&start_date=${iso(from)}&end_date=${iso(to)}`;
  const r=await fetch(url,{signal:AbortSignal.timeout(20000)}).catch(()=>null);
  if(!r||!r.ok)return null;
  const j=(await r.json()).daily;
  const data={mode:soon?'forecast':'typical',days:j.time.map((d,i)=>({max:Math.round(j.temperature_2m_max[i]),min:Math.round(j.temperature_2m_min[i]),label:WMO(j.weather_code[i]),rain:soon?j.precipitation_probability_max[i]:(j.precipitation_sum[i]>1?100:0)}))};
  cache.set(key,{data,until:Date.now()+3*3600e3});return data;
};
