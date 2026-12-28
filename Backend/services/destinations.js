// Travel destinations with interest tags (same names as the chips on Plan a Trip). Photos and short text come from Wikipedia and are cached.
const {external,userAgent}=require('../config'),WIKI=external.wiki;
const D=(name,region,tags,wiki,best,sights,country='India')=>({name,region,tags,wiki,best,sights,country});
const list=[
  D('Goa','Goa',['Beaches', 'Nightlife', 'Food', 'Heritage'],'Goa','Nov – Feb',['Baga Beach', 'Basilica of Bom Jesus', 'Fort Aguada']),
  D('Jaipur','Rajasthan',['Heritage', 'Shopping', 'Food'],'Jaipur','Oct – Mar',['Amber Fort', 'Hawa Mahal', 'City Palace']),
  D('Manali','Himachal Pradesh',['Adventure', 'Wildlife'],'Manali,_Himachal_Pradesh','Mar – Jun, Dec – Feb',['Rohtang Pass', 'Solang Valley', 'Hadimba Temple']),
  D('Alleppey','Kerala',['Food', 'Wildlife', 'Spirituality'],'Alappuzha','Sep – Mar',['Backwater houseboats', 'Alappuzha Beach', 'Marari Beach']),
  D('Udaipur','Rajasthan',['Heritage', 'Shopping', 'Food'],'Udaipur','Oct – Mar',['City Palace', 'Lake Pichola', 'Jag Mandir']),
  D('Varanasi','Uttar Pradesh',['Spirituality', 'Heritage', 'Food'],'Varanasi','Oct – Mar',['Dashashwamedh Ghat', 'Kashi Vishwanath Temple', 'Sarnath']),
  D('Rishikesh','Uttarakhand',['Adventure', 'Spirituality'],'Rishikesh','Sep – Nov, Feb – May',['Laxman Jhula', 'Triveni Ghat', 'River rafting']),
  D('Leh','Ladakh',['Adventure', 'Spirituality', 'Wildlife'],'Leh','Jun – Sep',['Pangong Lake', 'Shanti Stupa', 'Thiksey Monastery']),
  D('Darjeeling','West Bengal',['Wildlife', 'Food', 'Adventure'],'Darjeeling','Mar – May, Oct – Nov',['Tiger Hill', 'Batasia Loop', 'Himalayan Railway']),
  D('Hampi','Karnataka',['Heritage', 'Adventure', 'Spirituality'],'Hampi','Oct – Feb',['Virupaksha Temple', 'Vittala Temple', 'Hampi Bazaar']),
  D('Agra','Uttar Pradesh',['Heritage', 'Shopping', 'Food'],'Agra','Oct – Mar',['Taj Mahal', 'Agra Fort', 'Fatehpur Sikri']),
  D('Mysore','Karnataka',['Heritage', 'Shopping', 'Food'],'Mysore','Oct – Mar',['Mysore Palace', 'Chamundi Hills', 'Brindavan Gardens']),
  D('Andaman Islands','Andaman and Nicobar',['Beaches', 'Adventure', 'Wildlife'],'Andaman_and_Nicobar_Islands','Oct – May',['Radhanagar Beach', 'Cellular Jail', 'Ross Island']),
  D('Pondicherry','Puducherry',['Beaches', 'Food', 'Spirituality', 'Heritage'],'Pondicherry','Oct – Mar',['Promenade Beach', 'Auroville', 'French Quarter']),
  D('Munnar','Kerala',['Wildlife', 'Adventure'],'Munnar','Sep – Mar',['Eravikulam National Park', 'Tea Museum', 'Mattupetty Dam']),
  D('Shimla','Himachal Pradesh',['Adventure', 'Shopping', 'Heritage'],'Shimla','Mar – Jun, Dec – Jan',['The Ridge', 'Mall Road', 'Jakhu Temple']),
  D('Amritsar','Punjab',['Spirituality', 'Food', 'Heritage', 'Shopping'],'Amritsar','Oct – Mar',['Golden Temple', 'Jallianwala Bagh', 'Wagah Border']),
  D('Jaisalmer','Rajasthan',['Heritage', 'Adventure', 'Shopping'],'Jaisalmer','Oct – Mar',['Jaisalmer Fort', 'Sam Sand Dunes', 'Patwon Ki Haveli']),
  D('Ooty','Tamil Nadu',['Wildlife', 'Food'],'Ooty','Oct – Jun',['Ooty Lake', 'Botanical Gardens', 'Doddabetta Peak']),
  D('Coorg','Karnataka',['Wildlife', 'Adventure', 'Food'],'Kodagu_district','Oct – Mar',['Abbey Falls', "Raja's Seat", 'Dubare Elephant Camp']),
  D('Mumbai','Maharashtra',['Food', 'Nightlife', 'Shopping', 'Heritage'],'Mumbai','Nov – Feb',['Gateway of India', 'Marine Drive', 'Elephanta Caves']),
  D('Delhi','Delhi',['Heritage', 'Food', 'Shopping'],'Delhi','Oct – Mar',['Red Fort', 'India Gate', 'Qutub Minar']),
  D('Kolkata','West Bengal',['Heritage', 'Food', 'Spirituality'],'Kolkata','Oct – Mar',['Victoria Memorial', 'Howrah Bridge', 'Dakshineswar Temple']),
  D('Chennai','Tamil Nadu',['Beaches', 'Food', 'Heritage'],'Chennai','Nov – Feb',['Marina Beach', 'Kapaleeshwarar Temple', 'Fort St. George']),
  D('Hyderabad','Telangana',['Heritage', 'Food', 'Shopping'],'Hyderabad','Oct – Mar',['Charminar', 'Golconda Fort', 'Ramoji Film City']),
  D('Bengaluru','Karnataka',['Nightlife', 'Food', 'Shopping'],'Bangalore','Oct – Feb',['Lalbagh', 'Bangalore Palace', 'Cubbon Park']),
  D('Kochi','Kerala',['Heritage', 'Food', 'Beaches'],'Kochi','Oct – Mar',['Fort Kochi', 'Chinese fishing nets', 'Mattancherry Palace']),
  D('Gokarna','Karnataka',['Beaches', 'Spirituality', 'Adventure'],'Gokarna,_Karnataka','Oct – Mar',['Om Beach', 'Mahabaleshwar Temple', 'Kudle Beach']),
  D('Ranthambore','Rajasthan',['Wildlife', 'Heritage', 'Adventure'],'Ranthambore_National_Park','Oct – Jun',['Ranthambore Fort', 'Tiger safari', 'Padam Talao']),
  D('Kaziranga','Assam',['Wildlife', 'Adventure'],'Kaziranga_National_Park','Nov – Apr',['One-horned rhino safari', 'Kohora range', 'Elephant safari']),
  D('Mahabalipuram','Tamil Nadu',['Heritage', 'Beaches', 'Spirituality'],'Mahabalipuram','Nov – Feb',['Shore Temple', 'Pancha Rathas', "Arjuna's Penance"]),
  D('Shirdi','Maharashtra',['Spirituality'],'Shirdi','Oct – Mar',['Sai Baba Temple', 'Dwarkamai', 'Samadhi Mandir']),
  D('Kovalam','Kerala',['Beaches'],'Kovalam','Sep – Mar',['Lighthouse Beach', 'Hawa Beach', 'Vizhinjam']),
  D('Varkala','Kerala',['Beaches', 'Spirituality'],'Varkala','Oct – Mar',['Varkala Cliff', 'Papanasam Beach', 'Janardhana Swamy Temple']),
  D('Thekkady','Kerala',['Wildlife', 'Food'],'Thekkady','Sep – Mar',['Periyar Tiger Reserve', 'Spice plantations', 'Kumily']),
  D('Wayanad','Kerala',['Wildlife', 'Adventure'],'Wayanad','Oct – May',['Edakkal Caves', 'Banasura Sagar Dam', 'Soochipara Falls']),
  D('Madurai','Tamil Nadu',['Spirituality', 'Heritage', 'Food'],'Madurai','Oct – Mar',['Meenakshi Temple', 'Thirumalai Nayak Palace', 'Gandhi Museum']),
  D('Rameswaram','Tamil Nadu',['Spirituality', 'Beaches'],'Rameswaram','Oct – Apr',['Ramanathaswamy Temple', 'Pamban Bridge', 'Dhanushkodi']),
  D('Kanyakumari','Tamil Nadu',['Spirituality', 'Beaches'],'Kanyakumari','Oct – Mar',['Vivekananda Rock Memorial', 'Thiruvalluvar Statue', 'Sunrise point']),
  D('Tirupati','Andhra Pradesh',['Spirituality'],'Tirupati','Sep – Feb',['Tirumala Temple', 'Sri Kapileswara Temple', 'Talakona Waterfall']),
  D('Aurangabad','Maharashtra',['Heritage'],'Chhatrapati_Sambhajinagar','Oct – Mar',['Ajanta Caves', 'Ellora Caves', 'Bibi Ka Maqbara']),
  D('Lonavala','Maharashtra',['Adventure', 'Food'],'Lonavala','Jun – Sep, Nov – Feb',['Bhushi Dam', 'Karla Caves', "Tiger's Leap"]),
  D('Mahabaleshwar','Maharashtra',['Adventure', 'Food'],'Mahabaleshwar','Oct – Jun',['Venna Lake', "Elephant's Head Point", 'Pratapgad Fort']),
  D('Nashik','Maharashtra',['Spirituality', 'Food'],'Nashik','Oct – Mar',['Trimbakeshwar Temple', 'Sula Vineyards', 'Pandavleni Caves']),
  D('Pune','Maharashtra',['Heritage', 'Food', 'Nightlife'],'Pune','Oct – Feb',['Shaniwar Wada', 'Aga Khan Palace', 'Sinhagad Fort']),
  D('Khajuraho','Madhya Pradesh',['Heritage', 'Spirituality'],'Khajuraho_Group_of_Monuments','Oct – Mar',['Kandariya Mahadeva Temple', 'Western Group of Temples', 'Lakshmana Temple']),
  D('Orchha','Madhya Pradesh',['Heritage', 'Spirituality'],'Orchha','Oct – Mar',['Orchha Fort', 'Chaturbhuj Temple', 'Betwa River']),
  D('Bhopal','Madhya Pradesh',['Heritage', 'Food'],'Bhopal','Oct – Mar',['Sanchi Stupa', 'Upper Lake', 'Bhimbetka rock shelters']),
  D('Bandhavgarh','Madhya Pradesh',['Wildlife'],'Bandhavgarh_National_Park','Oct – Jun',['Bandhavgarh National Park', 'Tiger safari', 'Bandhavgarh Fort']),
  D('Jodhpur','Rajasthan',['Heritage', 'Shopping', 'Food'],'Jodhpur','Oct – Mar',['Mehrangarh Fort', 'Umaid Bhawan Palace', 'Clock Tower market']),
  D('Pushkar','Rajasthan',['Spirituality', 'Shopping'],'Pushkar','Oct – Mar',['Pushkar Lake', 'Brahma Temple', 'Camel Fair']),
  D('Mount Abu','Rajasthan',['Spirituality', 'Adventure'],'Mount_Abu','Oct – Mar',['Dilwara Temples', 'Nakki Lake', 'Sunset Point']),
  D('Chandigarh','Chandigarh',['Shopping', 'Food'],'Chandigarh','Oct – Mar',['Rock Garden', 'Sukhna Lake', 'Rose Garden']),
  D('Dharamshala','Himachal Pradesh',['Adventure', 'Spirituality'],'Dharamshala','Mar – Jun, Sep – Nov',['Dalai Lama Temple', 'Triund Trek', 'Bhagsu Waterfall']),
  D('Kasol','Himachal Pradesh',['Adventure'],'Kasol','Mar – Jun, Sep – Nov',['Parvati Valley', 'Kheerganga Trek', 'Manikaran Sahib']),
  D('Spiti Valley','Himachal Pradesh',['Adventure', 'Spirituality', 'Wildlife'],'Spiti_Valley','Jun – Oct',['Key Monastery', 'Chandratal Lake', 'Kibber']),
  D('Nainital','Uttarakhand',['Adventure', 'Food'],'Nainital','Mar – Jun, Sep – Nov',['Naini Lake', 'Snow View Point', 'Tiffin Top']),
  D('Mussoorie','Uttarakhand',['Adventure', 'Shopping'],'Mussoorie','Mar – Jun, Sep – Nov',['Kempty Falls', 'Gun Hill', "Camel's Back Road"]),
  D('Haridwar','Uttarakhand',['Spirituality'],'Haridwar','Oct – Mar',['Har Ki Pauri', 'Mansa Devi Temple', 'Ganga Aarti']),
  D('Jim Corbett','Uttarakhand',['Wildlife'],'Jim_Corbett_National_Park','Nov – Jun',['Jim Corbett National Park', 'Dhikala zone', 'Corbett Falls']),
  D('Gangtok','Sikkim',['Adventure', 'Spirituality', 'Food'],'Gangtok','Mar – Jun, Oct – Dec',['Tsomgo Lake', 'Rumtek Monastery', 'MG Marg']),
  D('Shillong','Meghalaya',['Food', 'Nightlife'],'Shillong','Oct – May',['Umiam Lake', 'Elephant Falls', 'Don Bosco Museum']),
  D('Cherrapunji','Meghalaya',['Adventure'],'Cherrapunji','Oct – May',['Living root bridges', 'Nohkalikai Falls', 'Mawsmai Cave']),
  D('Puri','Odisha',['Spirituality', 'Beaches', 'Heritage'],'Puri','Oct – Mar',['Jagannath Temple', 'Puri Beach', 'Konark Sun Temple']),
  D('Bhubaneswar','Odisha',['Heritage', 'Spirituality'],'Bhubaneswar','Oct – Mar',['Lingaraja Temple', 'Udayagiri caves', 'Odisha State Museum']),
  D('Lucknow','Uttar Pradesh',['Food', 'Heritage', 'Shopping'],'Lucknow','Oct – Mar',['Bara Imambara', 'Rumi Darwaza', 'Chowk food lanes']),
  D('Ahmedabad','Gujarat',['Heritage', 'Food', 'Shopping'],'Ahmedabad','Oct – Mar',['Sabarmati Ashram', 'Adalaj Stepwell', 'Jama Masjid']),
  D('Kutch','Gujarat',['Heritage', 'Adventure'],'Great_Rann_of_Kutch','Nov – Feb',['White Rann', 'Kala Dungar', 'Mandvi Beach']),
  D('Dwarka','Gujarat',['Spirituality'],'Dwarka','Oct – Mar',['Dwarkadhish Temple', 'Bet Dwarka', 'Rukmini Temple']),
  D('Diu','Daman and Diu',['Beaches', 'Heritage'],'Diu,_India','Oct – Mar',['Diu Fort', 'Nagoa Beach', "St Paul's Church"]),
  D('Gir','Gujarat',['Wildlife'],'Gir_National_Park','Dec – Mar',['Gir National Park', 'Lion safari', 'Devalia Safari Park']),
  D('Srinagar','Jammu and Kashmir',['Heritage', 'Food', 'Shopping'],'Srinagar','Apr – Oct',['Dal Lake', 'Mughal Gardens', 'Shankaracharya Temple']),
  D('Gulmarg','Jammu and Kashmir',['Adventure'],'Gulmarg','Dec – Mar, Jun – Sep',['Gulmarg Gondola', 'Apharwat Peak', 'Alpather Lake']),
  D('Pahalgam','Jammu and Kashmir',['Adventure', 'Wildlife'],'Pahalgam','Apr – Oct',['Betaab Valley', 'Aru Valley', 'Baisaran']),
  D('Lakshadweep','Lakshadweep',['Beaches', 'Adventure'],'Lakshadweep','Oct – May',['Agatti Island', 'Bangaram Island', 'Minicoy']),
  D('Paris','France',['Heritage', 'Food', 'Shopping'],'Paris','Apr – Jun, Sep – Oct',['Eiffel Tower', 'Louvre Museum', 'Notre-Dame'],'France'),
  D('London','United Kingdom',['Heritage', 'Shopping', 'Nightlife'],'London','May – Sep',['Tower of London', 'British Museum', 'Buckingham Palace'],'United Kingdom'),
  D('Rome','Italy',['Heritage', 'Food', 'Spirituality'],'Rome','Apr – Jun, Sep – Oct',['Colosseum', 'Vatican Museums', 'Trevi Fountain'],'Italy'),
  D('Barcelona','Spain',['Beaches', 'Nightlife', 'Food', 'Heritage'],'Barcelona','May – Jun, Sep – Oct',['Sagrada Família', 'Park Güell', 'La Rambla'],'Spain'),
  D('Amsterdam','Netherlands',['Heritage', 'Nightlife', 'Shopping'],'Amsterdam','Apr – May, Sep',['Rijksmuseum', 'Anne Frank House', 'Canal cruise'],'Netherlands'),
  D('Venice','Italy',['Heritage', 'Food'],'Venice','Apr – Jun, Sep – Oct',["St Mark's Basilica", 'Grand Canal', 'Rialto Bridge'],'Italy'),
  D('Santorini','Greece',['Beaches', 'Food', 'Heritage'],'Santorini','May – Oct',['Oia sunset', 'Fira', 'Red Beach'],'Greece'),
  D('Athens','Greece',['Heritage', 'Food'],'Athens','Apr – Jun, Sep – Oct',['Acropolis', 'Parthenon', 'Plaka'],'Greece'),
  D('Istanbul','Turkey',['Heritage', 'Food', 'Shopping'],'Istanbul','Apr – May, Sep – Nov',['Hagia Sophia', 'Blue Mosque', 'Grand Bazaar'],'Turkey'),
  D('Prague','Czech Republic',['Heritage', 'Nightlife', 'Food'],'Prague','Apr – Jun, Sep – Oct',['Charles Bridge', 'Prague Castle', 'Old Town Square'],'Czech Republic'),
  D('Vienna','Austria',['Heritage', 'Food'],'Vienna','Apr – Jun, Sep – Oct',['Schönbrunn Palace', "St. Stephen's Cathedral", 'Belvedere'],'Austria'),
  D('Interlaken','Switzerland',['Adventure', 'Wildlife'],'Interlaken','Jun – Sep',['Jungfraujoch', 'Lake Brienz', 'Harder Kulm'],'Switzerland'),
  D('Reykjavik','Iceland',['Adventure', 'Wildlife'],'Reykjavík','Jun – Aug',['Blue Lagoon', 'Golden Circle', 'Hallgrímskirkja'],'Iceland'),
  D('Dubai','United Arab Emirates',['Shopping', 'Beaches', 'Nightlife', 'Food'],'Dubai','Nov – Mar',['Burj Khalifa', 'Dubai Mall', 'Palm Jumeirah'],'United Arab Emirates'),
  D('Cairo','Egypt',['Heritage', 'Food'],'Cairo','Oct – Apr',['Pyramids of Giza', 'Egyptian Museum', 'Khan el-Khalili'],'Egypt'),
  D('Marrakech','Morocco',['Shopping', 'Food', 'Heritage'],'Marrakesh','Mar – May, Sep – Nov',['Jemaa el-Fnaa', 'Majorelle Garden', 'Bahia Palace'],'Morocco'),
  D('Cape Town','South Africa',['Beaches', 'Wildlife', 'Adventure'],'Cape_Town','Nov – Mar',['Table Mountain', 'Cape of Good Hope', 'Boulders Beach'],'South Africa'),
  D('Serengeti','Tanzania',['Wildlife', 'Adventure'],'Serengeti_National_Park','Jun – Oct',['Great Migration', 'Ngorongoro Crater', 'Seronera'],'Tanzania'),
  D('Zanzibar','Tanzania',['Beaches', 'Heritage', 'Food'],'Zanzibar','Jun – Oct',['Stone Town', 'Nungwi Beach', 'Prison Island'],'Tanzania'),
  D('Bangkok','Thailand',['Food', 'Shopping', 'Nightlife', 'Spirituality'],'Bangkok','Nov – Feb',['Grand Palace', 'Wat Arun', 'Chatuchak Market'],'Thailand'),
  D('Phuket','Thailand',['Beaches', 'Nightlife', 'Adventure'],'Phuket_Province','Nov – Apr',['Patong Beach', 'Big Buddha', 'Phi Phi Islands'],'Thailand'),
  D('Chiang Mai','Thailand',['Spirituality', 'Wildlife', 'Food'],'Chiang_Mai','Nov – Feb',['Doi Suthep', 'Old City temples', 'Elephant sanctuaries'],'Thailand'),
  D('Bali','Indonesia',['Beaches', 'Spirituality', 'Adventure', 'Food'],'Bali','Apr – Oct',['Ubud Monkey Forest', 'Tanah Lot', 'Uluwatu Temple'],'Indonesia'),
  D('Singapore','Singapore',['Food', 'Shopping', 'Nightlife'],'Singapore','Feb – Apr',['Gardens by the Bay', 'Marina Bay Sands', 'Sentosa'],'Singapore'),
  D('Kuala Lumpur','Malaysia',['Food', 'Shopping'],'Kuala_Lumpur','May – Jul',['Petronas Towers', 'Batu Caves', 'Bukit Bintang'],'Malaysia'),
  D('Tokyo','Japan',['Food', 'Shopping', 'Nightlife', 'Heritage'],'Tokyo','Mar – May, Oct – Nov',['Senso-ji', 'Shibuya Crossing', 'Meiji Shrine'],'Japan'),
  D('Kyoto','Japan',['Heritage', 'Spirituality', 'Food'],'Kyoto','Mar – May, Oct – Nov',['Fushimi Inari', 'Kinkaku-ji', 'Arashiyama'],'Japan'),
  D('Seoul','South Korea',['Food', 'Shopping', 'Nightlife', 'Heritage'],'Seoul','Apr – Jun, Sep – Nov',['Gyeongbokgung', 'N Seoul Tower', 'Myeongdong'],'South Korea'),
  D('Hong Kong','China',['Food', 'Shopping', 'Nightlife'],'Hong_Kong','Oct – Dec',['Victoria Peak', 'Tian Tan Buddha', 'Star Ferry'],'China'),
  D('Beijing','China',['Heritage', 'Food'],'Beijing','Apr – May, Sep – Oct',['Great Wall', 'Forbidden City', 'Temple of Heaven'],'China'),
  D('Hanoi','Vietnam',['Food', 'Heritage'],'Hanoi','Oct – Apr',['Old Quarter', 'Hoan Kiem Lake', 'Temple of Literature'],'Vietnam'),
  D('Ha Long Bay','Vietnam',['Adventure', 'Beaches'],'Hạ_Long_Bay','Mar – May, Sep – Nov',['Bay cruise', 'Sung Sot Cave', 'Ti Top Island'],'Vietnam'),
  D('Siem Reap','Cambodia',['Heritage', 'Spirituality'],'Siem_Reap','Nov – Mar',['Angkor Wat', 'Bayon Temple', 'Ta Prohm'],'Cambodia'),
  D('Kathmandu','Nepal',['Spirituality', 'Adventure', 'Heritage'],'Kathmandu','Oct – Nov, Mar – Apr',['Boudhanath Stupa', 'Pashupatinath Temple', 'Swayambhunath'],'Nepal'),
  D('Maldives','Maldives',['Beaches', 'Adventure'],'Maldives','Nov – Apr',['Malé', 'Maafushi', 'Snorkelling reefs'],'Maldives'),
  D('Sydney','Australia',['Beaches', 'Food', 'Nightlife'],'Sydney','Sep – Nov, Mar – May',['Sydney Opera House', 'Bondi Beach', 'Harbour Bridge'],'Australia'),
  D('Queenstown','New Zealand',['Adventure'],'Queenstown,_New_Zealand','Dec – Feb, Jun – Aug',['Skyline Gondola', 'Bungee jumping', 'Milford Sound'],'New Zealand'),
  D('New York City','United States',['Food', 'Shopping', 'Nightlife', 'Heritage'],'New_York_City','Apr – Jun, Sep – Nov',['Statue of Liberty', 'Central Park', 'Times Square'],'United States'),
  D('San Francisco','United States',['Food', 'Adventure', 'Heritage'],'San_Francisco','Sep – Nov',['Golden Gate Bridge', 'Alcatraz', "Fisherman's Wharf"],'United States'),
  D('Las Vegas','United States',['Nightlife', 'Shopping', 'Food'],'Las_Vegas','Mar – May, Oct – Nov',['Las Vegas Strip', 'Bellagio Fountains', 'Fremont Street'],'United States'),
  D('Cancun','Mexico',['Beaches', 'Nightlife', 'Heritage'],'Cancún','Nov – Apr',['Chichén Itzá', 'Isla Mujeres', 'Playa Delfines'],'Mexico'),
  D('Rio de Janeiro','Brazil',['Beaches', 'Nightlife', 'Adventure'],'Rio_de_Janeiro','Dec – Mar',['Christ the Redeemer', 'Copacabana', 'Sugarloaf Mountain'],'Brazil'),
  D('Machu Picchu','Peru',['Heritage', 'Adventure', 'Spirituality'],'Machu_Picchu','May – Sep',['Inca Trail', 'Sun Gate', 'Huayna Picchu'],'Peru'),
  D('Banff','Canada',['Adventure', 'Wildlife'],'Banff','Jun – Sep',['Lake Louise', 'Moraine Lake', 'Banff Gondola'],'Canada')
].map((d,rank)=>({...d,rank}));

/* ---------- Photos ---------- */
// Wikimedia only serves thumbnails at fixed widths; any other width (such as 640px) is refused.
const STEPS=[960,500,330,250];
const NOT_A_PHOTO=/\.svg|locator|location_map|[_-]map[_.)-]|map_of_|flag_of_|coat_of_arms|emblem_of|seal_of|logo/i;
const imageFrom=j=>{
  const clean=x=>String(x&&x.source||'').split('?')[0];
  const thumb=clean(j.thumbnail),full=j.originalimage&&j.originalimage.width||0;
  if(!thumb||NOT_A_PHOTO.test(thumb))return '';
  if(!thumb.includes('/thumb/')&&full)return thumb; // already the original file
  const size=full?STEPS.find(s=>s<full):330;
  return size?thumb.replace(/\/\d+px-/,'/'+size+'px-'):clean(j.originalimage);
};
const getJson=async url=>{
  const r=await fetch(url,{headers:{'User-Agent':userAgent},signal:AbortSignal.timeout(8000)}).catch(()=>null);
  if(r&&r.ok)return r.json().catch(()=>null);
  if(!r||r.status!==404)console.error('Wikipedia:',r?r.status:'no connection',String(url));
  return null;
};
// Tries each article title in turn, then a Wikipedia search, until one has a real photo.
const lookup=async(titles,search)=>{
  let blurb='';
  for(const title of titles){
    const j=await getJson(WIKI+encodeURIComponent(title.replace(/ /g,'_')));
    if(!j||j.type==='disambiguation')continue;
    blurb=blurb||(j.extract||'').split('. ').slice(0,2).join('. ').slice(0,260);
    const photo=imageFrom(j);if(photo)return {photo,blurb};
  }
  const url=new URL('/w/api.php',WIKI);
  url.search=new URLSearchParams({action:'query',format:'json',generator:'search',gsrsearch:search,gsrlimit:'5',prop:'pageimages',piprop:'thumbnail|original',pithumbsize:'960'});
  const found=await getJson(url);
  for(const p of Object.values(found&&found.query&&found.query.pages||{}).sort((a,b)=>a.index-b.index)){
    const photo=imageFrom({thumbnail:p.thumbnail,originalimage:p.original});if(photo)return {photo,blurb};
  }
  return {photo:'',blurb};
};
// Saved rows with no photo, or with the old refused 640px address, are fetched again.
const usable=r=>!!(r&&r.photo&&!r.photo.includes('/640px-'));
const save=(db,name,info)=>db.execute('REPLACE INTO dest_photos VALUES (?,?,?)',[name,info.photo,info.blurb]);

const failed=new Map();let loading=null;
exports.list=list;
exports.lookup=lookup;
exports.usable=usable;
exports.save=save;
exports.photos=async db=>{
  const read=async()=>new Map((await db.execute('SELECT * FROM dest_photos'))[0].filter(usable).map(r=>[r.name,r]));
  const map=await read();
  const todo=list.filter(d=>!map.has(d.name)&&!(failed.get(d.name)>Date.now()));
  if(todo.length&&!loading)loading=(async()=>{
    for(let i=0;i<todo.length;i+=5)await Promise.all(todo.slice(i,i+5).map(async d=>{
      try{
        const info=await lookup([d.wiki,...d.sights],d.name+' '+d.country);
        if(info.photo)await save(db,d.name,info);else failed.set(d.name,Date.now()+2*60*1000);
      }catch(e){failed.set(d.name,Date.now()+2*60*1000)}
    }));
  })().finally(()=>{loading=null});
  if(!loading)return {map,pending:false};
  let done=false,timer;
  await Promise.race([loading.then(()=>{done=true}),new Promise(ok=>{timer=setTimeout(ok,6000)})]);
  clearTimeout(timer);
  return {map:await read(),pending:!done};
};
