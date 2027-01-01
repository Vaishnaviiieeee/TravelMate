// Companion compatibility, 0 to 100, from four visible rules:
//   same destination city 40 points, overlapping dates up to 30, shared interests up to 20, similar budget up to 10.
const city=x=>String(x||'').split(',')[0].trim().toLowerCase();
const chips=t=>{try{return JSON.parse((t&&t.details)||'{}').chips||[]}catch(e){return []}};
const overlapDays=(a,b)=>{const s=Math.max(Date.parse(a.start),Date.parse(b.start)),e=Math.min(Date.parse(a.start)+a.days*864e5,Date.parse(b.start)+b.days*864e5);return Math.max(0,(e-s)/864e5)};
exports.interestsOf=chips;
exports.RULES='Same destination 40, overlapping dates up to 30, shared interests up to 20, similar budget up to 10.';
exports.score=(mine,other)=>{
  if(!mine||!other||!other.destination)return {total:0};
  const a=chips(mine),b=chips(other),both=a.filter(x=>b.includes(x)).length,all=new Set([...a,...b]).size;
  const destination=city(mine.destination)===city(other.destination)?40:0;
  const dates=Math.round(30*overlapDays(mine,other)/Math.min(mine.days,other.days));
  const interests=all?Math.round(20*both/all):0;
  const budget=Math.round(10*(1-Math.abs(mine.budget-other.budget)/Math.max(mine.budget,other.budget,1)));
  return {total:Math.min(100,destination+dates+interests+budget),destination,dates,interests,budget};
};
