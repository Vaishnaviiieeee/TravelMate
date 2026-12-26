
// OpenStreetMap services: Nominatim (find places), Overpass (attractions),
// OSRM (road distances and routes). Public services should be used lightly.
require('dns').setDefaultResultOrder('ipv4first');

const db = require('../database/pool');
const { external, userAgent } = require('../config');

const NOMINATIM = external.nominatim;
const OVERPASS = external.overpass;
const OSRM = external.osrm;

let overpassRetryAfter = 0;

const get = async (url, opts = {}) => {
  const r = await fetch(url, {
    ...opts,
    headers: {
      'User-Agent': userAgent,
      ...opts.headers
    },
    signal: opts.signal || AbortSignal.timeout(40000)
  }).catch(e => {
    throw new Error(
      url.split('?')[0] + ' : ' +
      (e.cause?.code || e.cause?.message || e.message)
    );
  });

  if (!r.ok) {
    throw new Error('OpenStreetMap service answered ' + r.status);
  }

  return r.json();
};

// Find attractions around a destination.
exports.attractions = async (destination, pt) => {
  const key = 'v3:' + destination.trim().toLowerCase().slice(0, 180);

  const [c] = await db.execute(
    'SELECT data FROM osm_cache WHERE place=?',
    [key]
  );

  if (c.length) return JSON.parse(c[0].data);

  const found = pt
    ? [{ lat: pt.lat, lon: pt.lng }]
    : await get(
        NOMINATIM + '?format=json&limit=1&q=' +
        encodeURIComponent(destination)
      ).catch(async e => {
        await new Promise(ok => setTimeout(ok, 1500));

        return get(
          NOMINATIM + '?format=json&limit=1&q=' +
          encodeURIComponent(destination)
        );
      });

  if (!found.length) return [];

  const around =
    `(around:15000,${Number(found[0].lat)},${Number(found[0].lon)})`;

  const q =
    `[out:json][timeout:25];(` +
    `nwr["tourism"~"^(attraction|museum|viewpoint)$"]["name"]${around};` +
    `nwr["historic"~"^(fort|monument|ruins|castle)$"]["name"]${around};` +
    `nwr["natural"="beach"]["name"]${around};` +
    `nwr["leisure"="nature_reserve"]["name"]${around};` +
    `nwr["natural"~"^(peak|waterfall)$"]["name"]${around};` +
    `nwr["amenity"="place_of_worship"]["wikidata"]["name"]${around};` +
    `);out center 200;`;

  if (Date.now() < overpassRetryAfter) return [];

  let data;

  for (const url of OVERPASS) {
    try {
      data = await get(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(12000)
      });

      overpassRetryAfter = 0;
      break;
    } catch (e) {
      console.error('Overpass:', e.message);
    }
  }

  if (!data) {
    overpassRetryAfter = Date.now() + 120000;
    console.error('Overpass unavailable. Attraction search temporarily paused.');
    return [];
  }

  const seen = new Set();

  const list = data.elements.map(e => {
    const t = e.tags;

    return {
      name: t['name:en'] || t.name,
      lat: e.lat ?? e.center?.lat,
      lng: e.lon ?? e.center?.lon,
      cat:
        t.natural === 'beach' ? 'Beach' :
        t.leisure === 'nature_reserve' || t.natural ? 'Nature' :
        t.amenity === 'place_of_worship' ? 'Worship' :
        t.historic ? 'Heritage' :
        t.tourism === 'museum' ? 'Museum' :
        t.tourism === 'viewpoint' ? 'Viewpoint' : 'Sight',
      paid: t.fee === 'yes',
      known: (t.wikidata ? 2 : 0) + (t.wikipedia ? 1 : 0),
      addr:
        t['addr:suburb'] ||
        t['addr:street'] ||
        t['addr:city'] || ''
    };
  })
    .filter(a =>
      a.name &&
      Number.isFinite(Number(a.lat)) &&
      Number.isFinite(Number(a.lng)) &&
      !seen.has(a.name) &&
      seen.add(a.name)
    )
    .sort((a, b) => b.known - a.known)
    .slice(0, 80);

  if (list.length) {
    await db.execute(
      'REPLACE INTO osm_cache VALUES (?,?)',
      [key, JSON.stringify(list)]
    );
  }

  return list;
};

// Approximate straight-line distance in kilometres.
const straight = (a, b) => {
  const r = Math.PI / 180;

  return Math.hypot(
    (b.lng - a.lng) * r *
      Math.cos((a.lat + b.lat) * r / 2),
    (b.lat - a.lat) * r
  ) * 6371;
};

// Group places into compact geographical areas.
const groupByArea = (places, k, cap = 4) => {
  if (!places.length) return [];

  const dist = (a, b) =>
    Math.hypot(
      a.lat - b.lat,
      (a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180)
    );

  let cent = [places[0]];

  while (cent.length < k) {
    const next = places.reduce((best, p) =>
      Math.min(...cent.map(c => dist(c, p))) >
      Math.min(...cent.map(c => dist(c, best)))
        ? p : best,
      places[1]
    );

    if (!next) break;
    cent.push(next);
  }

  cent = cent.map(c => ({
    lat: c.lat,
    lng: c.lng
  }));

  let groups;

  for (let round = 0; round < 10; round++) {
    groups = cent.map(() => []);

    const sorted = places.slice().sort((a, b) =>
      Math.min(...cent.map(c => dist(c, a))) -
      Math.min(...cent.map(c => dist(c, b)))
    );

    for (const p of sorted) {
      const order = cent
        .map((c, i) => i)
        .sort((a, b) =>
          dist(cent[a], p) - dist(cent[b], p)
        );

      const index =
        order.find(i => groups[i].length < cap) ?? order[0];

      groups[index].push(p);
    }

    cent = groups.map((g, i) =>
      g.length
        ? {
            lat: g.reduce((t, p) => t + p.lat, 0) / g.length,
            lng: g.reduce((t, p) => t + p.lng, 0) / g.length
          }
        : cent[i]
    );
  }

  return groups
    .filter(g => g.length)
    .sort((a, b) =>
      b.reduce((t, p) => t + (p.known || 0), 0) -
      a.reduce((t, p) => t + (p.known || 0), 0)
    );
};

exports.groupByArea = groupByArea;

// Existing general itinerary planner.
exports.plan = async (places, days) => {
  const best = places.slice(
    0,
    Math.max(1, Math.min(places.length, days * 4))
  );

  const k = Math.min(days, Math.ceil(best.length / 2));
  const out = [];

  for (const group of groupByArea(best, Math.max(1, k))) {
    const stops = [
      group.slice().sort((a, b) => b.known - a.known)[0]
    ];

    const left = group.filter(p => p !== stops[0]);

    while (left.length) {
      const last = stops[stops.length - 1];

      left.sort((a, b) =>
        straight(last, a) - straight(last, b)
      );

      stops.push(left.shift());
    }

    let route = [];
    let legs = stops.slice(1).map(() => ({ km: 0, min: 0 }));

    if (stops.length > 1) {
      try {
        const r = await get(
          OSRM +
          stops.map(s => s.lng + ',' + s.lat).join(';') +
          '?overview=full&geometries=geojson'
        );

        if (r.routes?.length) {
          route = r.routes[0].geometry.coordinates.map(
            ([x, y]) => [y, x]
          );

          legs = r.routes[0].legs.map(l => ({
            km: l.distance / 1000,
            min: l.duration / 60
          }));
        }

        await new Promise(ok => setTimeout(ok, 1100));
      } catch (e) {
        console.error('Route:', e.message);
      }
    }

    out.push({
      route,
      stops: stops.map((s, i) => ({
        ...s,
        km: i ? +legs[i - 1].km.toFixed(1) : 0,
        min: i ? Math.round(legs[i - 1].min) : 0
      }))
    });
  }

  return out;
};

// Find a destination's coordinates.
exports.geocode = async q => {
  const f = await get(
    NOMINATIM + '?format=json&limit=1&q=' +
    encodeURIComponent(q)
  );

  return f.length
    ? {
        name: f[0].display_name.split(',')[0],
        lat: Number(f[0].lat),
        lng: Number(f[0].lon)
      }
    : null;
};

// Existing straight-line shortest order helper.
const pathLen = a =>
  a.slice(1).reduce(
    (t, p, i) => t + straight(a[i], p),
    0
  );

const shortestOrder = pts => {
  if (pts.length < 3) return pts;

  if (pts.length <= 8) {
    let best = pts;
    let len = Infinity;

    const walk = (done, left) => {
      if (!left.length) {
        const l = pathLen(done);

        if (l < len) {
          len = l;
          best = done;
        }

        return;
      }

      if (done.length && pathLen(done) >= len) return;

      left.forEach((p, i) => {
        walk(
          [...done, p],
          [...left.slice(0, i), ...left.slice(i + 1)]
        );
      });
    };

    walk([], pts);
    return best;
  }

  const n = pts.length;
  const D = pts.map(a => pts.map(b => straight(a, b)));

  let bestIdx = null;
  let bestLen = Infinity;

  for (let s = 0; s < n; s++) {
    const used = new Array(n).fill(false);
    const path = [s];

    used[s] = true;

    while (path.length < n) {
      const last = path[path.length - 1];
      let b = -1;

      for (let k = 0; k < n; k++) {
        if (!used[k] && (b < 0 || D[last][k] < D[last][b])) {
          b = k;
        }
      }

      used[b] = true;
      path.push(b);
    }

    const len = path.slice(1).reduce(
      (t, p, i) => t + D[path[i]][p],
      0
    );

    if (len < bestLen) {
      bestLen = len;
      bestIdx = path;
    }
  }

  let p = bestIdx;

  for (let improved = true, rounds = 0;
       improved && rounds < 60;
       rounds++) {
    improved = false;

    for (let i = 0; i < n - 1; i++) {
      for (let j = i + 1; j < n; j++) {
        const before =
          (i > 0 ? D[p[i - 1]][p[i]] : 0) +
          (j < n - 1 ? D[p[j]][p[j + 1]] : 0);

        const after =
          (i > 0 ? D[p[i - 1]][p[j]] : 0) +
          (j < n - 1 ? D[p[i]][p[j + 1]] : 0);

        if (after < before - 1e-9) {
          p = [
            ...p.slice(0, i),
            ...p.slice(i, j + 1).reverse(),
            ...p.slice(j + 1)
          ];

          improved = true;
        }
      }
    }
  }

  return p.map(k => pts[k]);
};

exports.straight = straight;
exports.shortestOrder = shortestOrder;

// Get the OSRM Table API road-distance matrix.
const roadMatrix = async points => {
  const coordinates = points
    .map(p => p.lng + ',' + p.lat)
    .join(';');

  const tableUrl = OSRM.includes('/route/v1/driving/')
    ? OSRM.replace(
        '/route/v1/driving/',
        '/table/v1/driving/'
      ) + coordinates + '?annotations=distance,duration'
    : OSRM.replace(/\/?$/, '/') +
      'table/' + coordinates +
      '?annotations=distance,duration';

  const result = await get(tableUrl);

  if (
    result.code !== 'Ok' ||
    !Array.isArray(result.distances) ||
    result.distances.length !== points.length ||
    result.distances.some(row =>
      !Array.isArray(row) || row.length !== points.length
    )
  ) {
    throw new Error(
      'Could not calculate road distances. Please try again.'
    );
  }

  return result.distances;
};

// Optimize visiting order using road distances.
// Matrix index 0 is the GPS start when hasStart is true.
const optimizeRoadOrder = (places, matrix, hasStart) => {
  const n = places.length;

  if (!n) return [];

  const offset = hasStart ? 1 : 0;

  const distance = (a, b) => {
    const value = matrix[a]?.[b];
    return Number.isFinite(value) ? value : Infinity;
  };

  let best = [];
  let bestLength = Infinity;

  // Exact search for up to 8 stops.
  if (n <= 8) {
    const walk = (path, left, length) => {
      if (!left.length) {
        if (length < bestLength) {
          bestLength = length;
          best = path.slice();
        }

        return;
      }

      for (let i = 0; i < left.length; i++) {
        const next = left[i];
        const from = path.length
          ? path[path.length - 1]
          : 0;

        const cost = distance(from, next);

        if (!Number.isFinite(cost)) continue;
        if (length + cost >= bestLength) continue;

        walk(
          [...path, next],
          [...left.slice(0, i), ...left.slice(i + 1)],
          length + cost
        );
      }
    };

    if (hasStart) {
      walk(
        [],
        Array.from({ length: n }, (_, i) => i + 1),
        0
      );
    } else {
      for (let first = 0; first < n; first++) {
        walk(
          [first],
          Array.from({ length: n }, (_, i) => i)
            .filter(i => i !== first),
          0
        );
      }
    }
  } else {
    // Larger lists: nearest neighbour and 2-opt.
    const starts = hasStart
      ? [0]
      : Array.from({ length: n }, (_, i) => i);

    for (const first of starts) {
      const path = hasStart ? [] : [first];

      const remaining = new Set(
        Array.from({ length: n }, (_, i) => i + offset)
      );

      if (!hasStart) remaining.delete(first);

      while (remaining.size) {
        const last = path.length
          ? path[path.length - 1]
          : 0;

        let next = null;
        let cost = Infinity;

        for (const candidate of remaining) {
          const d = distance(last, candidate);

          if (d < cost) {
            cost = d;
            next = candidate;
          }
        }

        if (next === null || !Number.isFinite(cost)) break;

        path.push(next);
        remaining.delete(next);
      }

      if (path.length !== n) continue;

      const length = path.reduce(
        (total, p, i) =>
          total + distance(i ? path[i - 1] : 0, p),
        0
      );

      if (length < bestLength) {
        bestLength = length;
        best = path;
      }
    }

    if (best.length === n) {
      const total = path => path.reduce(
        (sum, p, i) =>
          sum + (i || hasStart ? distance(i ? path[i - 1] : 0, p) : 0),
        0
      );

      for (let improved = true, round = 0;
           improved && round < 60;
           round++) {
        improved = false;

        const firstIndex = hasStart ? 0 : 1;

        for (let i = firstIndex; i < best.length - 1; i++) {
          for (let j = i + 1; j < best.length; j++) {
            const candidate = [
              ...best.slice(0, i),
              ...best.slice(i, j + 1).reverse(),
              ...best.slice(j + 1)
            ];

            if (total(candidate) < total(best) - 1e-9) {
              best = candidate;

              improved = true;
            }
          }
        }
      }
    }
  }

  if (best.length !== n) {
    throw new Error(
      'Could not find a complete road route. Check the selected places.'
    );
  }

  return best.map(i => places[i - offset]);
};

// Selected-place route planner with optional GPS starting point.
exports.planSelected = async (places, days, start = null) => {
  if (!Array.isArray(places) || !places.length) return [];

  if (
    start &&
    (
      !Number.isFinite(Number(start.lat)) ||
      !Number.isFinite(Number(start.lng)) ||
      Math.abs(Number(start.lat)) > 90 ||
      Math.abs(Number(start.lng)) > 180
    )
  ) {
    throw new Error('Invalid GPS starting location.');
  }

  const k = Math.max(
    1,
    Math.min(Number(days) || 1, places.length)
  );

  const groups = groupByArea(
    places,
    k,
    Math.ceil(places.length / k)
  );

  if (start) {
    const near = g => Math.min(...g.map(p => straight(start, p)));
    groups.sort((a, b) => near(a) - near(b));
  }

  const out = [];

  for (let dayIndex = 0; dayIndex < groups.length; dayIndex++) {
    const group = groups[dayIndex];
    const dayStart = dayIndex === 0 ? start : null;

    const points = dayStart
      ? [dayStart, ...group]
      : group;

    // Keep requests within a practical size.
    if (points.length > 25) {
      throw new Error(
        'Too many places in one day for the road-routing service. Please split them across more days.'
      );
    }

    // Calculate road distances before optimizing the order.
    const matrix = await roadMatrix(points);

    const stops = optimizeRoadOrder(
      group,
      matrix,
      !!dayStart
    );

    // Include the GPS location as the first route coordinate.
    const routePoints = dayStart
      ? [dayStart, ...stops]
      : stops;

    const coordinates = routePoints
      .map(p => p.lng + ',' + p.lat)
      .join(';');

    const result = await get(
      OSRM + coordinates +
      '?overview=full&geometries=geojson'
    );

    if (
      result.code !== 'Ok' ||
      !result.routes?.length ||
      !result.routes[0].geometry?.coordinates
    ) {
      throw new Error(
        'Could not load the road route from OpenStreetMap. Please try again.'
      );
    }

    const roadRoute = result.routes[0];

    const route = roadRoute.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng]
    );

    const legs = roadRoute.legs || [];

    // A route with N coordinates must have N - 1 legs.
    if (legs.length !== routePoints.length - 1) {
      throw new Error(
        'OpenStreetMap returned incomplete route information.'
      );
    }

    out.push({
      route,
      start: dayStart || null,
      stops: stops.map((s, i) => {
        if (i === 0 && !dayStart) {
          return {
            ...s,
            km: 0,
            min: 0
          };
        }

        const leg = legs[dayStart ? i : i - 1];

        return {
          ...s,
          km: +(leg.distance / 1000).toFixed(1),
          min: Math.round(leg.duration / 60)
        };
      })
    });

    if (dayIndex < groups.length - 1) {
      await new Promise(ok => setTimeout(ok, 1100));
    }
  }

  return out;
};

// Search for places.
exports.search = async q => {
  const r = await get(
    NOMINATIM +
    '?format=json&limit=8&addressdetails=0&q=' +
    encodeURIComponent(q)
  );

  return r.map(x => {
    const parts = x.display_name.split(', ');

    return {
      name: parts[0],
      addr: parts.slice(1, 3).join(', '),
      cat: 'Added by you',
      lat: Number(x.lat),
      lng: Number(x.lon),
      paid: false
    };
  });
};

// Best road order for one day's places (used by "Optimize this day").
exports.roadOrder = async (places, start = null) => {
  const points = start ? [start, ...places] : places;

  if (points.length > 25) {
    throw new Error('Too many places in one day for the road-routing service.');
  }

  return optimizeRoadOrder(places, await roadMatrix(points), !!start);
};

// Road distance and time between stops in the given order, optionally from a starting point.
// legs[i] leads to stops[i]. If there is no road route, route is empty (no straight-line stand-in).
exports.legs = async (stops, start = null) => {
  const points = start ? [start, ...stops] : stops;
  let route = [];
  let legs = points.slice(1).map(() => ({ km: 0, min: 0 }));
  let road = false;

  if (points.length > 1 && points.length <= 25) {
    try {
      const r = await get(
        OSRM +
        points.map(s => s.lng + ',' + s.lat).join(';') +
        '?overview=full&geometries=geojson'
      );

      if (r.code === 'Ok' && r.routes?.length) {
        route = r.routes[0].geometry.coordinates.map(
          ([x, y]) => [y, x]
        );

        legs = r.routes[0].legs.map(l => ({
          km: l.distance / 1000,
          min: l.duration / 60
        }));

        road = true;
      }
    } catch (e) {
      console.error('Route:', e.message);
    }
  }

  if (!start) legs = [{ km: 0, min: 0 }, ...legs];

  return { route, legs, road };
};
