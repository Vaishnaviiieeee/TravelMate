
// All settings come from environment variables (see .env.example). Nothing secret is stored in the code.
const env=process.env,production=env.NODE_ENV==='production';
const secret=env.SESSION_SECRET||'';
if(secret.length<16||/change-this/i.test(secret))throw new Error('Set SESSION_SECRET in .env to a long random text (at least 16 characters, not the example text).');

module.exports={
  production,port:Number(env.PORT)||3000,sessionSecret:secret,
  cookieSecure:env.COOKIE_SECURE?env.COOKIE_SECURE==='true':production,
  db:{host:env.DB_HOST||'127.0.0.1',user:env.DB_USER||'root',password:env.DB_PASSWORD||'',database:env.DB_NAME||'travelmate_app'},
  brevo:{
    apiKey:env.BREVO_API_KEY||'',
    senderEmail:env.BREVO_SENDER_EMAIL||'',
    senderName:env.BREVO_SENDER_NAME||'TravelMate'
  },
  external:{
    nominatim:env.NOMINATIM_URL||'https://nominatim.openstreetmap.org/search',
    overpass:env.OVERPASS_URL?[env.OVERPASS_URL]:['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'],
    osrm:env.OSRM_URL||'https://router.project-osrm.org/route/v1/driving/',
    forecast:env.WEATHER_URL||'https://api.open-meteo.com/v1/forecast',
    archive:env.ARCHIVE_URL||'https://archive-api.open-meteo.com/v1/archive',
    wiki:env.WIKI_URL||'https://en.wikipedia.org/api/rest_v1/page/summary/'
  },
  // Wikipedia and OpenStreetMap ask for a way to contact you; set CONTACT_EMAIL in .env.
  userAgent:'TravelMate-student-project'+(env.CONTACT_EMAIL?' ('+env.CONTACT_EMAIL+')':'')
};
