/* Explore: featured destinations and any city worldwide, with popular places from OpenStreetMap. */
const params=new URLSearchParams(location.search),name=params.get('d'),text=params.get('q');
const base=PAGE,traveler=ROLE==='traveler',x=el('x');
const photo=(d,i,h)=>`<div style="height:${h}px;background:${COLORS[i%5]}">${d.photo?`<img src="${esc(d.photo)}" alt="${esc(d.name)}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" style="width:100%;height:${h}px;object-fit:cover;display:block" onerror="this.remove()">`:''}</div>`;
const grid=list=>`<div style="display:flex;flex-wrap:wrap;gap:20px">${list.map((d,i)=>`<a href="${base}?d=${encodeURIComponent(d.name)}" class="card" style="width:calc(33.3% - 14px);text-decoration:none;color:inherit">${photo(d,i,120)}<div style="padding:14px;white-space:normal"><p style="font-weight:700;white-space:normal">${esc(d.name)} <span class="g" style="font-weight:400;font-size:12px">· ${esc(d.region)}</span></p><p class="g small" style="white-space:normal">${d.sights.map(esc).join(' · ')}</p></div></a>`).join('')}</div>`;
const matches=(d,q)=>[d.name,d.region,...d.tags,...d.sights].some(v=>v.toLowerCase().includes(q.toLowerCase()));

async function main(tries=0){
  let data;
  try{data=await api.get('/api/destinations')}catch(e){showError(x,e,()=>main());return}
  if(!name){
    const list=text?data.list.filter(d=>matches(d,text)):data.list;
    x.innerHTML=`<p style="font-size:18px;font-weight:700">${text?`Results for “${esc(text)}”`:'All destinations'} (${list.length})</p>`+(list.length?grid(list):`<p class="g">Nothing matches. <a class="link" href="${base}?d=${encodeURIComponent(text)}">Look up “${esc(text)}” on OpenStreetMap</a></p>`);
    fit();
    if(data.pending&&tries<8)setTimeout(()=>main(tries+1),4000); // photos still arriving
    return;
  }
  const i=data.list.findIndex(d=>d.name.toLowerCase()===name.toLowerCase()),country=params.get('c')||'',lat=params.get('lat'),lng=params.get('lng'),pop=Number(params.get('pop'));
  let d=i>=0?data.list[i]:{name,region:country,country,tags:[],sights:[],best:'',photo:'',blurb:''};
  x.innerHTML='<p class="g">Loading…</p>';
  if(!d.photo){const info=await api.get(`/api/place-info?name=${encodeURIComponent(name)}&country=${encodeURIComponent(country)}`).catch(()=>({}));d={...d,photo:info.photo||'',blurb:d.blurb||info.blurb||''}}
  let found=null,problem=null;
  try{found=await api.get(`/api/explore?${traveler?'all=1&':''}name=${encodeURIComponent(d.name)}${lat?`&lat=${lat}&lng=${lng}`:''}`)}catch(e){problem=e}
  if(i<0&&found)d.tags=found.tags;
  const about=d.blurb||(d.sights.length?`${d.name}${d.region?' ('+d.region+')':''} is known for ${d.sights.join(', ')}.`:`${d.name} is a city in ${d.country||'the world'}${pop?' with about '+pop.toLocaleString('en-IN')+' people':''}. The places below come from OpenStreetMap.`);
  const link='plan-trip.html?dest='+encodeURIComponent(d.name+(d.country?', '+d.country:''))+'&tags='+encodeURIComponent(d.tags.join(','));
  x.innerHTML=`<div class="card">${d.photo?photo(d,Math.max(i,0),280):''}<div style="padding:24px;display:flex;flex-direction:column;gap:12px;white-space:normal">
    <p style="font-size:28px;font-weight:700;white-space:normal">${esc(d.name)} <span class="g" style="font-size:14px;font-weight:400">${esc(d.region)}</span></p><p class="g" style="white-space:normal;line-height:1.6">${esc(about)}</p>
    <div style="display:flex;gap:6px;flex-wrap:wrap">${d.tags.map(t=>`<span class="chip">${esc(t)}</span>`).join('')}</div>
    ${d.best?`<p style="font-weight:600;color:#0f766e">Best time to visit: ${esc(d.best)}</p>`:''}${d.sights.length?`<p style="white-space:normal"><b>Famous for:</b> ${d.sights.map(esc).join(' · ')}</p>`:''}
    ${traveler?`<div><a href="${link}"><button class="primary">Plan a trip to ${esc(d.name)}</button></a></div>`:''}</div></div>
    <div class="card pad"><p style="font-size:16px;font-weight:700">Popular places in ${esc(d.name)} <span class="g small" style="font-weight:400">from OpenStreetMap</span></p><div id="places"></div></div>
    <p class="g small">Place data: GeoNames (CC BY 4.0) · Map data © OpenStreetMap contributors · Text and photos: Wikipedia</p>`;
  const box=el('places');
  if(problem){showError(box,problem,()=>main());fit();return}
  const list=found.places;
  if(!list.length){box.innerHTML=emptyHtml('No places found for this name.');fit();return}
  box.innerHTML=(traveler?`<div class="line" style="margin-bottom:10px"><span class="g small" style="white-space:normal">Tick the places you want, then add them to your trip.</span><button class="primary" id="addsel" disabled>Add selected to my trip (0)</button></div>`:'')
    +list.map((p,k)=>`<div class="line" style="background:#f4f7f7;border-radius:12px;padding:12px;margin-bottom:8px;justify-content:flex-start;gap:12px">${traveler?`<input type="checkbox" data-k="${k}" style="width:18px;height:18px;padding:0;flex:none">`:''}<div style="flex:1"><p style="font-weight:600;white-space:normal">${esc(p.name)}</p><p class="g small" style="white-space:normal">${[p.cat,p.addr].filter(Boolean).map(esc).join(' · ')}</p></div>${p.paid?'<span class="chip">Entry fee</span>':''}</div>`).join('');
  if(traveler){
    const count=()=>{const n=box.querySelectorAll('input:checked').length;el('addsel').textContent=`Add selected to my trip (${n})`;el('addsel').disabled=!n};
    box.querySelectorAll('input').forEach(b=>b.onchange=count);
    el('addsel').onclick=async()=>{
      try{const r=await api.post('/api/trip/places',{add:[...box.querySelectorAll('input:checked')].map(b=>list[+b.dataset.k])});
        el('addsel').outerHTML=`<span style="color:#16a34a;font-size:13px;white-space:normal">Added. You now have ${r.places.length} place(s) in your list. <a class="link" href="itinerary.html">Open Itinerary &amp; Map</a> to find the shortest route.</span>`}
      catch(e){showToast(e.message)}};
  }
  fit();
}
main();
