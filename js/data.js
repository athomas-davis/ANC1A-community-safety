/* Asks DC for safety records and shapes them. Runs in the browser and in Node. */
(function (root) {
  // DC's server sometimes accepts a request and never answers, while the same request
  // sent again comes back in a second. So if there is no answer after backupMs, send
  // another and use whichever finishes first. Nothing can hang forever.
  function getJson(url, params, opt) {
    opt = opt || {};
    var tries = opt.tries || 5, backup = opt.backupMs || 3500, limit = opt.timeoutMs || 15000;
    var link = url + '?' + new URLSearchParams(Object.assign({ f: 'json' }, params || {}));
    return new Promise(function (resolve, reject) {
      var sent = 0, alive = 0, finished = false, timer = null, controls = [];
      function finish(fn, v) {
        if (finished) return;
        finished = true; clearTimeout(timer);
        controls.forEach(function (c) { c.abort(); });
        fn(v);
      }
      function send() {
        clearTimeout(timer);
        if (finished || sent >= tries) return;
        sent++; alive++;
        var ctl = new AbortController(), late = setTimeout(function () { ctl.abort(); }, limit);
        controls.push(ctl);
        timer = setTimeout(send, backup);
        fetch(link, { signal: ctl.signal }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        }).then(function (j) {
          if (j.error) throw new Error(j.error.message || 'DC GIS returned an error');
          clearTimeout(late); finish(resolve, j);
        }).catch(function (e) {
          clearTimeout(late); alive--;
          if (finished) return;
          if (sent < tries) { clearTimeout(timer); timer = setTimeout(send, 300 * sent); }
          else if (!alive) finish(reject, e && e.name === 'AbortError' ? new Error('DC GIS did not answer in time.') : e);
        });
      }
      send();
    });
  }

  function polysOf(f) { return f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]; }
  function inRing(x, y, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
  // Requests at intersections are often plotted exactly on a district line (13th and Euclid,
  // for example). Those belong to the neighborhood, so the line itself counts as inside.
  var EDGE = 1e-6;   // degrees, about 10 centimeters
  function onRing(x, y, ring) {
    for (var i = 1; i < ring.length; i++) {
      var a = ring[i - 1], b = ring[i], dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
      var t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
      if (Math.abs(a[0] + t * dx - x) < EDGE && Math.abs(a[1] + t * dy - y) < EDGE) return true;
    }
    return false;
  }
  function locator(smds) {
    var idx = smds.map(function (s) {
      var polys = polysOf(s.feature), xs = [], ys = [];
      polys.forEach(function (p) { p[0].forEach(function (c) { xs.push(c[0]); ys.push(c[1]); }); });
      return { id: s.id, polys: polys, x0: Math.min.apply(0, xs), x1: Math.max.apply(0, xs), y0: Math.min.apply(0, ys), y1: Math.max.apply(0, ys) };
    });
    var find = function (lng, lat) {
      for (var i = 0; i < idx.length; i++) {
        var s = idx[i];
        if (lng < s.x0 - EDGE || lng > s.x1 + EDGE || lat < s.y0 - EDGE || lat > s.y1 + EDGE) continue;
        for (var k = 0; k < s.polys.length; k++) {
          var p = s.polys[k];
          if (p.some(function (r) { return onRing(lng, lat, r); })) return s.id;
          if (inRing(lng, lat, p[0]) && !p.slice(1).some(function (h) { return inRing(lng, lat, h); })) return s.id;
        }
      }
      return null;
    };
    find.envelope = {
      xmin: Math.min.apply(0, idx.map(function (s) { return s.x0; })), ymin: Math.min.apply(0, idx.map(function (s) { return s.y0; })),
      xmax: Math.max.apply(0, idx.map(function (s) { return s.x1; })), ymax: Math.max.apply(0, idx.map(function (s) { return s.y1; }))
    };
    return find;
  }



  // ---- DC clock: every date is read in Washington time, wherever the reader is ----
  function offset(t) {
    var y = new Date(t).getUTCFullYear(), m = new Date(Date.UTC(y, 2, 1)).getUTCDay(), n = new Date(Date.UTC(y, 10, 1)).getUTCDay();
    var a = Date.UTC(y, 2, 1 + (7 - m) % 7 + 7, 7), b = Date.UTC(y, 10, 1 + (7 - n) % 7, 6);
    return t >= a && t < b ? 4 : 5;
  }
  function dc(t) { var d = new Date(t - offset(t) * 36e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), w: d.getUTCDay(), key: (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), iso: d.toISOString().slice(0, 10) }; }

  function pool(size) {
    var active = 0, queue = [];
    function next() { if (active >= size || !queue.length) return; var j = queue.shift(); active++; j.fn().then(j.ok, j.no).then(function () { active--; next(); }); }
    return function (fn) { return new Promise(function (ok, no) { queue.push({ fn: fn, ok: ok, no: no }); next(); }); };
  }
  function make(cfg) {
    var run = pool(cfg.concurrency), memo = {}, find, box, smds, edges;
    var once = function (k, fn) { return memo[k] || (memo[k] = fn().catch(function (e) { delete memo[k]; throw e; })); };
    async function rows(layer, where, fields, o) {
      o = o || {}; var out = [], off = 0, p = Object.assign({ where: where || '1=1', outFields: fields, outSR: '4326', returnGeometry: o.flat ? 'false' : 'true', geometryPrecision: 6, orderByFields: 'OBJECTID', resultRecordCount: 1000 },
        o.everywhere ? {} : { geometry: box, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' });
      for (;;) {
        var j = await run(function () { return getJson(cfg.base + layer + '/query', Object.assign({}, p, { resultOffset: off }), cfg); }), f = j.features || [];
        f.forEach(function (x) { var a = x.attributes, g = x.geometry || {}; a._x = g.x; a._y = g.y; a._rings = g.rings; out.push(a); });
        if (f.length < 1000) return out; off += 1000;
      }
    }
    // MPD places incidents at the middle of a block, so a few on the edge streets land just
    // outside the line. They still belong to ANC 1A, and go to the closest district.
    function district(x, y, max) {
      if (x == null) return null; var s = find(x, y); if (s) return s; var best = null, m = 1e9;
      edges.forEach(function (e) { e.rings.forEach(function (r) { for (var i = 1; i < r.length; i++) {
        var kx = 86600, ky = 111000, dx = (r[i][0] - r[i - 1][0]) * kx, dy = (r[i][1] - r[i - 1][1]) * ky, px = (x - r[i - 1][0]) * kx, py = (y - r[i - 1][1]) * ky, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, (px * dx + py * dy) / L)) : 0, d = Math.hypot(px - t * dx, py - t * dy);
        if (d < m) { m = d; best = e.id; } } }); });
      return max && m > max ? null : best;
    }
    function start() { return once('start', async function () {
      var j = await getJson(cfg.base + cfg.layers.districts + '/query', { where: "SMD_ID LIKE '" + cfg.anc + "%'", outFields: 'SMD_ID', outSR: '4326', geometryPrecision: 6, f: 'geojson' }, cfg);
      smds = j.features.map(function (f) { return { id: String(f.properties.SMD_ID).trim(), feature: { type: 'Feature', properties: {}, geometry: f.geometry } }; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
      if (!smds.length) throw new Error('District boundaries did not load.');
      find = locator(smds); var e = find.envelope; box = [e.xmin - 5e-5, e.ymin - 5e-5, e.xmax + 5e-5, e.ymax + 5e-5].join();
      edges = smds.map(function (s) { return { id: s.id, rings: polysOf(s.feature).map(function (p) { return p[0]; }) }; });
      return smds;
    }); }
    function layer(kind, y) {
      if (cfg[kind][y] !== undefined) return Promise.resolve(cfg[kind + 'Service'] + '/' + cfg[kind][y]);
      return once('n' + kind, function () { return getJson(cfg.base + cfg[kind + 'Service'], {}, cfg); }).then(function (i) {
        var h = i.layers.filter(function (l) { return new RegExp('- ' + y + '$|in ' + y + '$').test(l.name.trim()); })[0]; if (!h) throw new Error('DC has not published ' + y + ' yet.'); return cfg[kind + 'Service'] + '/' + h.id; });
    }
    function crime(y) { return once('c' + y, async function () {
      await start(); var l = await layer('crime', y);
      return (await rows(l, "ANC IN ('" + cfg.anc + "','ANC " + cfg.anc + "')", 'OBJECTID,CCN,REPORT_DAT,START_DATE,OFFENSE,METHOD,BLOCK,PSA', { everywhere: true })).map(function (r) {
        var hide = cfg.noPlace.indexOf(r.OFFENSE) >= 0, d = dc(r.REPORT_DAT), s = r.START_DATE != null ? dc(r.START_DATE) : null;
        return { t: r.REPORT_DAT, key: d.key, m: d.m, iso: d.iso, began: r.START_DATE, h: s ? s.h : null, w: s ? s.w : null, k: r.OFFENSE, method: r.METHOD, block: hide ? null : blockName(r.BLOCK), psa: hide ? '' : String(r.PSA || ''), smd: hide ? null : district(r._x, r._y), x: hide ? null : r._x, y: hide ? null : r._y, id: hide ? null : r.CCN };
      });
    }); }
    function crashes(y) { return once('x' + y, async function () {
      // DC pins crashes to the middle of the street, where the ANC's lines run, so a crash within 20 meters of the line counts
      await start(); var b = box.split(',').map(function (v, i) { return +v + (i < 2 ? -3e-4 : 3e-4); }), P = ['DRIVER', 'PEDESTRIAN', 'BICYCLIST'], f = ['OBJECTID', 'REPORTDATE', 'ADDRESS', 'LATITUDE', 'LONGITUDE', 'FATALPASSENGER', 'MAJORINJURIESPASSENGER', 'MINORINJURIESPASSENGER', 'FATALOTHER', 'MAJORINJURIESOTHER', 'MINORINJURIESOTHER'];
      P.forEach(function (p) { f.push('FATAL_' + p, 'MAJORINJURIES_' + p, 'MINORINJURIES_' + p); });
      return (await rows(cfg.layers.crashes, 'LONGITUDE>' + b[0] + ' AND LONGITUDE<' + b[2] + ' AND LATITUDE>' + b[1] + ' AND LATITUDE<' + b[3] + " AND REPORTDATE >= timestamp '" + y + "-01-01 05:00:00' AND REPORTDATE < timestamp '" + (y + 1) + "-01-01 05:00:00'", f.join(), { flat: true, everywhere: true })).map(function (r) {
        var s = function (a) { return a.reduce(function (t, k) { return t + (+r[k] || 0); }, 0); }, d = dc(r.REPORTDATE);
        return { t: r.REPORTDATE, key: d.key, m: d.m, iso: d.iso, address: title(r.ADDRESS), smd: district(r.LONGITUDE, r.LATITUDE, 20), x: r.LONGITUDE, y: r.LATITUDE,
          walk: s(['FATAL_PEDESTRIAN', 'MAJORINJURIES_PEDESTRIAN', 'MINORINJURIES_PEDESTRIAN']), bike: s(['FATAL_BICYCLIST', 'MAJORINJURIES_BICYCLIST', 'MINORINJURIES_BICYCLIST']), car: s(['FATAL_DRIVER', 'MAJORINJURIES_DRIVER', 'MINORINJURIES_DRIVER', 'FATALPASSENGER', 'MAJORINJURIESPASSENGER', 'MINORINJURIESPASSENGER']),
          other: s(['FATALOTHER', 'MAJORINJURIESOTHER', 'MINORINJURIESOTHER']), dead: s(['FATAL_PEDESTRIAN', 'FATAL_BICYCLIST', 'FATAL_DRIVER', 'FATALPASSENGER', 'FATALOTHER']) };
      }).filter(function (r) { return r.smd; });
    }); }
    // the crash file can run a few days behind, so its comparison stops at its own newest day
    function crashEnd() { return once('xend', async function () { var j = await run(function () { return getJson(cfg.base + cfg.layers.crashes + '/query', { where: 'REPORTDATE <= CURRENT_TIMESTAMP', outStatistics: JSON.stringify([{ statisticType: 'max', onStatisticField: 'REPORTDATE', outStatisticFieldName: 'MX' }]) }, cfg); }); return dc(Object.values(j.features[0].attributes)[0]); }); }
    function conditions(y) { return once('q' + y, async function () {
      await start(); var names = {}; cfg.conditions.forEach(function (c) { names[c[0]] = c[1]; });
      var got = await rows(await layer('requests', y), 'SERVICECODEDESCRIPTION IN (' + cfg.conditions.map(function (c) { return "'" + c[0] + "'"; }).join() + ')', 'OBJECTID,SERVICEREQUESTID,SERVICECODEDESCRIPTION,ADDDATE,RESOLUTIONDATE,SERVICEDUEDATE,SERVICEORDERSTATUS,STREETADDRESS'), seen = {};
      return got.map(function (r) {
        var s = String(r.SERVICEORDERSTATUS || '').toUpperCase(), aside = /DUPLICATE|CANCEL|TRANSFER/.test(s), open = !aside && !/CLOSED/.test(s), d = dc(r.ADDDATE);
        return { id: r.SERVICEREQUESTID, k: names[r.SERVICECODEDESCRIPTION], t: r.ADDDATE, key: d.key, m: d.m, iso: d.iso, due: r.SERVICEDUEDATE, done: r.RESOLUTIONDATE, open: open, aside: aside, address: title(r.STREETADDRESS), smd: find(r._x, r._y), x: r._x, y: r._y };
      }).filter(function (r) { if (!r.smd || seen[r.id]) return false; return (seen[r.id] = 1); });
    }); }
    function places() { return once('places', async function () {
      await start();
      var r = await Promise.all([rows(cfg.layers.cameras, '1=1', 'OBJECTID,ENFORCEMENT_TYPE,LOCATION_DESCRIPTION,SPEED_LIMIT,ACTIVE_STATUS'), rows(cfg.layers.police, "DISTRICT IS NOT NULL OR 1=1", 'OBJECTID,NAME,ADDRESS,PHONE').catch(function () { return []; }), rows(cfg.layers.fire, '1=1', 'OBJECTID,NAME').catch(function () { return []; }),
        getJson(cfg.base + cfg.layers.psa + '/query', { where: "PSA IN ('" + cfg.psas.join("','") + "')", outFields: 'PSA', outSR: '4326', geometryPrecision: 6, f: 'geojson' }, cfg).catch(function () { return null; })]);
      return { cameras: r[0].filter(function (c) { return find(c._x, c._y) && /^active/i.test(c.ACTIVE_STATUS || ''); }).map(function (c) { return { x: c._x, y: c._y, kind: c.ENFORCEMENT_TYPE, at: c.LOCATION_DESCRIPTION }; }),
        stations: r[1].map(function (c) { return { x: c._x, y: c._y, name: c.NAME, at: title(c.ADDRESS) }; }).concat(r[2].map(function (c) { return { x: c._x, y: c._y, name: c.NAME, at: 'Fire and EMS' }; })), psa: r[3] };
    }); }
    function bias() { return once('bias', async function () { await start(); return (await rows(cfg.layers.bias, "DATE_OF_OFFENSE >= timestamp '2018-01-01 05:00:00'", 'OBJECTID,DATE_OF_OFFENSE')).filter(function (r) { return find(r._x, r._y); }).map(function (r) { return dc(r.DATE_OF_OFFENSE).y; }); }); }
    async function lookup(text) {
      var w = String(text).toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).map(function (t) { return { ST: 'STREET', RD: 'ROAD', PL: 'PLACE', AVE: 'AVENUE', TER: 'TERRACE' }[t] || t; }).slice(0, 7);
      if (!w.length) return [];
      var j = await getJson(cfg.base + cfg.layers.address + '/query', { where: w.map(function (t) { return "ADDRESS LIKE '%" + t + "%'"; }).join(' AND '), outFields: 'ADDRESS,SMD,ANC,LATITUDE,LONGITUDE', returnGeometry: 'false', orderByFields: 'ADDRESS', resultRecordCount: 7 }, cfg);
      return (j.features || []).map(function (f) { var a = f.attributes; return { label: title(a.ADDRESS), smd: String(a.SMD || '').replace(/^SMD\s*/i, ''), anc: String(a.ANC || '').replace(/^ANC\s*/i, ''), x: a.LONGITUDE, y: a.LATITUDE }; });
    }
    return { start: start, crime: crime, crashes: crashes, crashEnd: crashEnd, conditions: conditions, places: places, bias: bias, lookup: lookup };
  }
  function title(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/(^|[\s\/(-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(Nw|Ne|Sw|Se)\b/g, function (m) { return m.toUpperCase(); }).replace(/\bAnd\b/g, 'and').replace(/\bOf\b/g, 'of').replace(/(\d)(St|Nd|Rd|Th)\b/g, function (m, a, b) { return a + b.toLowerCase(); }); }
  function blockName(b) { return title(b).replace(/ - /, '–').replace(/ Block of /, ' block of '); }

  // Jan 1 through the last full day on record, beside the same dates in any other year.
  function lastDay(rs, y) { var now = dc(Date.now()); if (now.y > y) return 1231; var k = 0; rs.forEach(function (r) { if (r.key > k && r.key < now.key) k = r.key; }); return k || 101; }
  function upTo(rs, key) { return rs.filter(function (r) { return r.key <= key; }); }
  function defaultYear(cfg) { var n = dc(Date.now()); return n.m + 1 < cfg.newYearStarts ? n.y - 1 : n.y; }
  var api = { make: make, dc: dc, lastDay: lastDay, upTo: upTo, defaultYear: defaultYear };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CSData = api;
})(typeof window !== 'undefined' ? window : globalThis);
