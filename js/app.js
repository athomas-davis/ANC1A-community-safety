(function () {
  var C = CS_CFG, D = CSData, api = D.make(C), L = window.L;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var num = function (v) { return Number(v).toLocaleString('en-US'); }, esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var OFF = {}, VIOL = {}; C.offenses.forEach(function (o) { OFF[o[0]] = o[1]; VIOL[o[0]] = !!o[2]; });
  var WEAPON = { GUN: 'Gun', KNIFE: 'Knife', OTHERS: 'Other or none' };
  var RED = '#c0432b', BLUE = '#4a62a0', INK = '#171c2e', thisYear = D.dc(Date.now()).y, year = D.defaultYear(C);
  var clock = function (h) { h = (h + 24) % 24; return h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? h + ' a.m.' : (h - 12) + ' p.m.'; }, slotName = function (s) { return clock(s * 2) + ' to ' + clock(s * 2 + 2); };
  var day = function (iso) { var p = iso.split('-'); return MON[p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; };
  var keyDay = function (k) { return FULL[Math.floor(k / 100) - 1] + ' ' + k % 100; };
  var S = { cur: null, old: null, end: 1231, hist: {}, crash: null, crashOld: null, cond: null, condOld: null, places: null, bias: null, smds: null };
  var F = fresh(), sel = null, match = null, tab = 'incidents', sort = { k: 'iso', d: -1 }, lyr = { violent: true, property: true, crash: false, cond: false, camera: false, station: false, smd: true, psa: false };
  function fresh() { return { off: {}, method: '', slot: '', when: 'ytd', from: '', to: '', smd: '', block: '' }; }

  function tally(rs, f) { var o = {}; rs.forEach(function (r) { var k = f(r); if (k != null) o[k] = (o[k] || 0) + 1; }); return o; }
  function change(n, p, tail) { var d = n - p; tail = tail || (S.end === 1231 ? 'than ' + (year - 1) : 'than the same dates in ' + (year - 1)); return !d ? 'Same as ' + tail.replace('than ', '') : num(Math.abs(d)) + (d > 0 ? ' more ' : ' fewer ') + tail + (p >= 20 ? ' (' + (d > 0 ? 'up ' : 'down ') + Math.round(Math.abs(d) / p * 100) + '%)' : ''); }
  var lastYears = function () { return S.end === 1231 ? String(year - 1) : 'Same dates, ' + (year - 1); };

  // ---- filters: the map, the table and the panel all read from here ----
  function range() {
    if (F.when === 'ytd') return [year + '-01-01', year + '-' + iso(S.end)];
    if (F.when === 'pick') return [F.from || year + '-01-01', F.to || year + '-12-31'];
    var last = new Date(year + '-' + iso(S.end) + 'T12:00:00Z'); return [new Date(+last - (F.when - 1) * 864e5).toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
  }
  function iso(k) { return String(Math.floor(k / 100)).padStart(2, '0') + '-' + String(k % 100).padStart(2, '0'); }
  function pass(r, anyBlock) {
    var g = range._; if (r.iso < g[0] || r.iso > g[1]) return false;
    if (F.off[r.k] === false) return false; if (F.method && r.method !== F.method) return false; if (F.slot !== '' && (r.h == null || Math.floor(r.h / 2) !== +F.slot)) return false;
    return (!F.smd || r.smd === F.smd) && (anyBlock || !F.block || r.block === F.block);
  }
  function shown() { range._ = range(); return S.cur.concat(S.old).filter(function (r) { return pass(r); }); }
  function yearAgo(d) { return (d.slice(0, 4) - 1) + d.slice(4); }
  function before() { var g = range._, k = [yearAgo(g[0]), yearAgo(g[1])]; if (+k[0].slice(0, 4) < year - 1) return null; range._ = k; var n = S.old.filter(function (r) { return pass(r); }).length; range._ = g; return n; }
  function inPlace(rs) { return rs.filter(function (r) { return (!F.smd || r.smd === F.smd) && r.iso >= range._[0] && r.iso <= range._[1]; }); }
  function filtered() { return Object.keys(F.off).some(function (k) { return F.off[k] === false; }) || F.method || F.slot !== '' || F.when !== 'ytd'; }

  // ---- opening block: a sentence whose words can be changed ----
  var A = { what: 'all', smd: '' };
  var MANY = { HOMICIDE: 'Homicides', 'SEX ABUSE': 'Sexual abuse reports', 'ASSAULT W/DANGEROUS WEAPON': 'Assaults with a weapon', ROBBERY: 'Robberies', 'THEFT/OTHER': 'Thefts', 'THEFT F/AUTO': 'Thefts from vehicles', 'MOTOR VEHICLE THEFT': 'Stolen vehicles', BURGLARY: 'Burglaries', ARSON: 'Arsons' };
  var WHAT = [['all', 'Reported crimes', function () { return true; }], ['violent', 'Violent crimes', function (r) { return VIOL[r.k]; }], ['property', 'Property crimes', function (r) { return !VIOL[r.k]; }], ['gun', 'Crimes with a gun', function (r) { return r.method === 'GUN'; }]].concat(C.offenses.map(function (o) { return [o[0], MANY[o[0]] || o[1], function (r) { return r.k === o[0]; }]; }));
  function word(id, label, opts, cur) { return '<span class="word">' + opts.filter(function (o) { return String(o[0]) === String(cur); })[0][1].replace(/(\S+)$/, '<span class="last">$1<svg viewBox="0 0 14 9" aria-hidden="true"><path d="M0 0h14L7 9z"/></svg></span>') + '<select id="' + id + '" aria-label="' + label + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></span>'; }
  function answer() {
    var el = $('#answer'), focus = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
    if (S.err) { el.innerHTML = '<p class="say2">MPD’s records did not load.</p><p>DC’s data server may be busy.</p><button class="btn p" data-act="retry" style="margin-top:16px">Try again</button>'; return; }
    if (!S.cur || load.busy) { el.innerHTML = '<p class="say2">Loading MPD’s records</p>'; return; }
    var w = WHAT.filter(function (x) { return x[0] === A.what; })[0], whole = S.end === 1231, spot = function (r) { return !A.smd || r.smd === A.smd; }, cur = D.upTo(S.cur, S.end).filter(spot), all = S.old.filter(spot), old = D.upTo(all, S.end);
    var a = cur.filter(w[2]), b = old.filter(w[2]), n = a.length, p = b.length, d = n - p, was = year === thisYear && !whole ? 'are' : 'were';
    var years = []; for (var y = thisYear; y > C.firstYear; y--) years.push([y, y === thisYear ? 'this year' : 'in ' + y]);
    var verb = !d ? was + ' unchanged' : was + (d > 0 ? ' up ' : ' down ') + (p >= 20 ? (Math.round(Math.abs(d) / p * 100) || 'less than 1') + '%' : 'by ' + num(Math.abs(d)));
    var ta = tally(a, function (r) { return r.k; }), tb = tally(b, function (r) { return r.k; }), top = C.offenses.map(function (o) { return [o[1], ta[o[0]] || 0, tb[o[0]] || 0]; }).sort(function (x, z) { return (d > 0 ? -1 : 1) * ((x[1] - x[2]) - (z[1] - z[2])); })[0], share = Math.abs(d) >= 10 && Math.abs(top[1] - top[2]) >= Math.abs(d) / 2 && WHAT.indexOf(w) < 4;
    var districts = [['', 'Columbia Heights']].concat(S.smds.map(function (s) { return [s.id, s.id]; }));
    el.innerHTML = '<p class="say2">' + word('a-what', 'Kind of crime', WHAT, A.what) + ' in ' + word('a-smd', 'Place', districts, A.smd) + ' ' + verb + ' ' + word('year', 'Year', years, year) + '.</p>' +
      '<p class="sub">' + num(n) + (whole ? ' in ' + year + ', compared with ' + num(p) + ' in ' + (year - 1) : ' through ' + keyDay(S.end) + ', compared with ' + num(p) + ' by that date in ' + (year - 1)) + '.' + (share ? ' ' + top[0] + ' alone went from ' + num(top[2]) + ' to ' + num(top[1]) + '.' : '') + (A.smd && (A.what === 'all' || A.what === 'violent' || A.what === 'SEX ABUSE') ? ' Sexual abuse reports are counted only for the whole neighborhood.' : '') + '</p>' +
      '<dl class="trio">' + WHAT.slice(1, 4).map(function (x) { return '<div><dt>' + x[1] + '</dt><dd><b>' + num(cur.filter(x[2]).length) + '</b><small>' + num(old.filter(x[2]).length) + (whole ? ' in ' + (year - 1) : ' last year') + '</small></dd></div>'; }).join('') + '</dl>' +
      yearLines(months(a), months(all.filter(w[2])), w[1]) + '<button class="btn s" data-act="answermap">See these on the map</button>';
    if (focus && $('#' + focus)) $('#' + focus).focus();
  }
  function yearLines(v, q, name) {
    var W = 600, T = 168, LM = 36, RM = 52, Bm = 26, m = Math.floor(S.end / 100) - 1, part = S.end % 100 < new Date(Date.UTC(year, m + 1, 0)).getUTCDate(), mx = Math.max.apply(0, v.concat(q, 2)), st = Math.max(1, nice(mx / 3)), ym = Math.ceil(mx / st) * st;
    var x = function (i) { return LM + i * (W - LM - RM) / 11; }, y = function (n) { return T - Bm - n / ym * (T - Bm - 12); }, pt = function (a, from) { return 'M' + a.map(function (n, i) { return x(i + (from || 0)).toFixed(1) + ' ' + y(n).toFixed(1); }).join('L'); }, o = '';
    for (var g = 0; g <= ym; g += st) o += '<path d="M' + LM + ' ' + y(g).toFixed(1) + 'H' + (W - RM) + '" stroke="#d3d8e4"/><text x="' + (LM - 8) + '" y="' + (y(g) + 5).toFixed(1) + '" text-anchor="end">' + num(g) + '</text>';
    var solid = v.slice(0, part ? m : m + 1); o += '<path d="' + pt(q) + '" fill="none" stroke="#8c96ae" stroke-width="2.5" stroke-linejoin="round"/>';
    if (solid.length) o += '<path d="' + pt(solid) + '" fill="none" stroke="#1e2747" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>';
    if (part) o += (m ? '<path d="' + pt(v.slice(m - 1, m + 1), m - 1) + '" fill="none" stroke="#1e2747" stroke-width="3.5" stroke-dasharray="2 7" stroke-linecap="round"/>' : '') + '<circle cx="' + x(m).toFixed(1) + '" cy="' + y(v[m]).toFixed(1) + '" r="5" fill="#fff" stroke="#1e2747" stroke-width="3"/>';
    var y1 = y(v[m]) + 5, y0 = y(q[11]) + 5; if (m === 11 && Math.abs(y1 - y0) < 19) { var up = v[m] >= q[11] ? 1 : -1, mid = (y1 + y0) / 2; y1 = mid - 9.5 * up; y0 = mid + 9.5 * up; }
    if (m < 11) y1 -= 12;
    o += '<text class="now" x="' + (x(m) + (m === 11 ? 12 : 0)) + '" y="' + y1.toFixed(1) + '" text-anchor="' + (m === 11 ? 'start' : 'middle') + '">' + year + '</text><text x="' + (x(11) + 12) + '" y="' + y0.toFixed(1) + '">' + (year - 1) + '</text>';
    [0, 3, 6, 9, 11].forEach(function (i) { o += '<text x="' + x(i) + '" y="' + (T - 4) + '" text-anchor="middle">' + MON[i] + '</text>'; });
    var sl = (W - LM - RM) / 11; FULL.forEach(function (l, i) { var t = l + ': ' + (i > m ? '' : num(v[i]) + ' in ' + year + (part && i === m ? ' so far' : '') + ', ') + num(q[i]) + ' in ' + (year - 1); o += '<rect x="' + (x(i) - sl / 2) + '" y="0" width="' + sl + '" height="' + (T - Bm) + '" fill="transparent" data-tip="' + t + '"/>'; });
    return '<svg class="lines" viewBox="0 0 ' + W + ' ' + T + '" role="img" aria-label="' + name + ' by month. ' + year + ': ' + v.slice(0, m + 1).join(', ') + '. ' + (year - 1) + ': ' + q.join(', ') + '.">' + o + '</svg>';
  }

  // ---- panel ----
  function filters() {
    var base = inPlace(S.cur.concat(S.old)), n = tally(base, function (r) { return r.k; }), opt = function (v, t, c) { return '<option value="' + v + '"' + (String(c) === String(v) ? ' selected' : '') + '>' + t + '</option>'; };
    var group = function (viol, name, color) { return '<fieldset><legend><span class="sw" style="background:' + color + ';align-self:center"></span>' + name + '<button class="txt" data-act="only" data-v="' + viol + '">Only these</button></legend>' + C.offenses.filter(function (o) { return o[2] === viol; }).map(function (o) { return '<label class="ck"><input type="checkbox" class="chk" data-off="' + o[0] + '"' + (F.off[o[0]] === false ? '' : ' checked') + '><span>' + o[1] + '</span><span>' + num(n[o[0]] || 0) + '</span></label>'; }).join('') + '</fieldset>'; };
    var slots = ''; for (var i = 0; i < 12; i++) slots += opt(i, slotName(i), F.slot);
    $('#filters').innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:17.5px">Choose what to show</b>' + (filtered() ? '<button class="txt" data-act="reset">Reset</button>' : '') + '</div><div class="f"><label class="l">Dates<select class="sel" data-f="when">' + opt('ytd', S.end === 1231 ? 'All of ' + year : year + ' so far', F.when) + opt(30, 'Last 30 days' + (S.end === 1231 ? ' of ' + year : ''), F.when) + opt(90, 'Last 90 days' + (S.end === 1231 ? ' of ' + year : ''), F.when) + opt('pick', 'Pick dates', F.when) + '</select></label>' +
      (F.when === 'pick' ? '<div class="two"><label class="l">From<input class="in" type="date" data-f="from" min="' + (year - 1) + '-01-01" max="' + year + '-12-31" value="' + (F.from || year + '-01-01') + '"></label><label class="l">To<input class="in" type="date" data-f="to" min="' + (year - 1) + '-01-01" max="' + year + '-12-31" value="' + (F.to || year + '-' + iso(S.end)) + '"></label></div>' : '') +
      group(1, 'Violent', RED) + group(0, 'Property', BLUE) + '<label class="l">Weapon<select class="sel" data-f="method">' + opt('', 'Any', F.method) + opt('GUN', 'Gun', F.method) + opt('KNIFE', 'Knife', F.method) + opt('OTHERS', 'Other or none', F.method) + '</select></label><label class="l">Time it began<select class="sel" data-f="slot">' + opt('', 'Any time', F.slot) + slots + '</select></label></div>';
  }
  function seat(id) { return C.seats()[id] || {}; }
  function card(rs) {
    var h = '', X = function (act, t) { return '<button class="x" data-act="' + act + '" aria-label="' + t + '">×</button>'; }, head = function (t, big, act, l) { return '<div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div style="font-size:' + (big ? 40 : 23) + 'px;font-weight:800;line-height:1.1;color:var(--green-d)">' + esc(t) + '</div>' + X(act, l) + '</div>'; }, box = function (i) { return '<section style="background:var(--green-t)">' + i + '</section>'; };
    var who = function (id) { var s = seat(id); if (s.vacant) return '<div style="margin-top:14px"><div class="lab">Commissioner</div><b>Vacant ' + esc(s.vacant) + '</b><br>Until then, write to the full commission at <a href="mailto:1A@anc.dc.gov">1A@anc.dc.gov</a></div>'; return s.name ? '<div style="margin-top:14px"><div class="lab">Commissioner</div><b>' + esc(s.name) + '</b><br><a href="mailto:' + id + '@anc.dc.gov">' + id + '@anc.dc.gov</a></div>' : ''; };
    if (sel) {
      var r = sel.r; h = box(head(sel.title, 0, 'closesel', 'Close') + sel.html);
    } else if (F.block) {
      var v = rs.filter(function (q) { return VIOL[q.k]; }).length, pr = before();
      h = box(head(F.block, 0, 'noblock', 'Show all blocks') + '<div class="facts3"><div><b>' + num(rs.length) + '</b>reports</div><div><b>' + (pr == null ? '' : num(pr)) + '</b>' + (pr == null ? '' : 'same dates a year earlier') + '</div><div><b>' + num(v) + '</b>violent</div><div><b>' + num(rs.length - v) + '</b>property</div></div><ul class="list">' + rs.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 8).map(function (q) { return '<li><b>' + OFF[q.k] + '</b><small>' + day(q.iso) + (q.h == null ? '' : ', began around ' + clock(q.h)) + (q.method !== 'OTHERS' ? ', ' + WEAPON[q.method].toLowerCase() : '') + '</small></li>'; }).join('') + '</ul>' + (rs.length > 8 ? '<p style="margin-top:8px">All ' + num(rs.length) + ' are in the table below the map.</p>' : ''));
    } else if (match) {
      var near = nearby(match, rs), ps = near.psa; h = box(head(match.label, 0, 'nomatch', 'Clear address') + (match.anc !== C.anc ? '<p style="margin-top:10px">This address is outside Columbia Heights' + (match.anc ? ', in ANC ' + esc(match.anc) : '') + '.</p>' : '<div class="facts3"><div><b>' + num(near.n) + '</b>reports within ' + C.nearFeet + ' feet</div><div><b>' + num(near.v) + '</b>of them violent</div><div><b>' + match.smd + '</b>district</div><div><b>' + (ps || '') + '</b>police service area</div></div><p style="margin-top:12px;font-size:15.5px;color:var(--mute)">MPD gives each location as the middle of a block, so distances are approximate.</p>' + who(match.smd)));
    } else if (F.smd) {
      var vv = rs.filter(function (q) { return VIOL[q.k]; }).length, p2 = before();
      h = box(head(F.smd, 1, 'nosmd', 'Show all of Columbia Heights') + '<div class="facts3"><div><b>' + num(rs.length) + '</b>reports</div><div><b>' + (p2 == null ? '' : num(p2)) + '</b>' + (p2 == null ? '' : 'same dates a year earlier') + '</div><div><b>' + num(vv) + '</b>violent</div><div><b>' + num(rs.length - vv) + '</b>property</div></div>' + who(F.smd));
    } else h = '<section style="color:var(--mute)">Select a district or a circle on the map, or search for a block, to see what was reported there.</section>';
    $('#card').innerHTML = h;
  }
  function feet(ax, ay, bx, by) { return Math.hypot((ax - bx) * 86600, (ay - by) * 111000) * 3.28084; }
  function nearby(m, rs) { var n = 0, v = 0, best = 1e9, psa = ''; rs.forEach(function (r) { if (r.x == null) return; var d = feet(r.x, r.y, m.x, m.y); if (d <= C.nearFeet) { n++; if (VIOL[r.k]) v++; } if (d < best) { best = d; } });
    if (S.places && S.places.psa) S.places.psa.features.forEach(function (f) { if (inGeo(m.x, m.y, f.geometry)) psa = f.properties.PSA; }); return { n: n, v: v, psa: psa }; }
  function inGeo(x, y, g) { return (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).some(function (p) { var i = false, r = p[0]; for (var a = 0, b = r.length - 1; a < r.length; b = a++) if ((r[a][1] > y) !== (r[b][1] > y) && x < (r[b][0] - r[a][0]) * (y - r[a][1]) / (r[b][1] - r[a][1]) + r[a][0]) i = !i; return i; }); }

  // ---- map ----
  var map, canvas, G = {};
  function initMap() {
    canvas = L.canvas({ padding: .5 }); map = L.map('map', { preferCanvas: true, renderer: canvas, scrollWheelZoom: false }).setView([38.9302, -77.0309], 15);
    L.tileLayer(C.base + 'DCGIS_DATA/DC_Basemap_LightGray_WebMercator/MapServer/tile/{z}/{y}/{x}', { attribution: 'Basemap: DC GIS (OCTO)', maxZoom: 20, maxNativeZoom: 19, className: 'ch-basemap' }).addTo(map);
    ['smd', 'psa', 'cond', 'crash', 'property', 'violent', 'camera', 'station', 'mark'].forEach(function (k) { G[k] = L.layerGroup().addTo(map); });
    map.on('mousedown', function () { map.scrollWheelZoom.enable(); }); $('#map').addEventListener('mouseleave', function () { map.scrollWheelZoom.disable(); }); map.on('zoomend', drawDistricts);
    if (window.ResizeObserver) new ResizeObserver(function () { map.invalidateSize(); }).observe($('#mapbox'));
  }
  function listW() { var p = $('#layers'), w = map.getSize().x; return w > 640 && p.classList.contains('open') ? p.offsetWidth + 12 : 0; }
  function fit(id, now) {
    if (!S.smds) return; map.invalidateSize(); var f = S.smds.filter(function (s) { return !id || s.id === id; }).map(function (s) { return s.feature; }), b = L.geoJSON({ type: 'FeatureCollection', features: f }).getBounds();
    map.fitBounds(b, { paddingTopLeft: [18, 18], paddingBottomRight: [18 + listW(), 18], maxZoom: id ? 17 : 15, animate: !now });
  }
  function goPoint(x, y, z) { z = Math.max(z || 0, map.getZoom()); map.setView(map.unproject(map.project([y, x], z).add([listW() / 2, 0]), z), z, { animate: true }); }
  function center(r) { var A = 0, x = 0, y = 0, o = r[0]; for (var i = 0; i < r.length - 1; i++) { var a = [r[i][0] - o[0], r[i][1] - o[1]], b = [r[i + 1][0] - o[0], r[i + 1][1] - o[1]], c = a[0] * b[1] - b[0] * a[1]; A += c; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; } return [o[1] + y / 3 / A, o[0] + x / 3 / A]; }
  function drawDistricts() {
    if (!S.smds) return; G.smd.clearLayers(); G.psa.clearLayers();
    S.smds.forEach(function (s) {
      var on = F.smd === s.id, g = L.geoJSON(s.feature, { style: { color: on ? '#161d38' : '#525a70', weight: on ? 4 : lyr.smd ? 1.3 : 0, fillColor: on ? BLUE : INK, fillOpacity: on ? .16 : .01 } });
      g.on('click', function () { pick({ smd: on ? '' : s.id }, 'map'); }); g.bindTooltip(s.id, { sticky: true, direction: 'top', className: 'ch-tip' }); G.smd.addLayer(g);
      if (lyr.smd && map.getZoom() >= 14) G.smd.addLayer(L.marker(center((s.feature.geometry.type === 'MultiPolygon' ? s.feature.geometry.coordinates[0] : s.feature.geometry.coordinates)[0]), { interactive: false, keyboard: false, icon: L.divIcon({ className: 'ch-wm' + (on ? ' ch-wm-on' : ''), iconSize: null, html: '<span style="font-size:' + (map.getZoom() < 15 ? 19 : map.getZoom() < 16 ? 26 : 34) + 'px">' + s.id.slice(2) + '</span>' }) }));
    });
    if (lyr.psa && S.places && S.places.psa) L.geoJSON(S.places.psa, { interactive: false, style: { color: '#922f67', weight: 3, dashArray: '8 6', fill: false } }).eachLayer(function (l) { G.psa.addLayer(l); G.psa.addLayer(L.marker(l.getBounds().getCenter(), { interactive: false, icon: L.divIcon({ className: 'ch-slbl', iconSize: null, html: '<span style="color:#922f67;border-color:#922f67">PSA ' + esc(l.feature.properties.PSA) + '</span>' }) })); });
    G.smd.getLayers().slice().reverse().forEach(function (l) { if (l.bringToBack) l.bringToBack(); });
  }
  function drawPoints(rs) {
    ['property', 'violent', 'crash', 'cond', 'camera', 'station', 'mark'].forEach(function (k) { G[k].clearLayers(); });
    var add = function (g, x, y, o, tip, fn) { var m = L.circleMarker([y, x], o); if (tip) m.bindTooltip(tip, { className: 'ch-tip', direction: 'top' }); if (fn) m.on('click', function (e) { L.DomEvent.stopPropagation(e); fn(); }); G[g].addLayer(m); };
    if (F.block) rs = S.cur.concat(S.old).filter(function (r) { return pass(r, 1); });   // keep the other blocks faintly in view
    var circles = function (viol, g, color) {
      if (!lyr[g]) return; var by = {}; rs.forEach(function (r) { if (r.x == null || VIOL[r.k] !== viol) return; var b = by[r.block] || (by[r.block] = { n: 0, x: r.x, y: r.y }); b.n++; });
      Object.keys(by).sort(function (a, b) { return by[b].n - by[a].n; }).forEach(function (k) { var b = by[k], dim = F.block && F.block !== k; add(g, b.x, b.y, { radius: Math.min(30, 3.4 + Math.sqrt(b.n) * 2), color: viol ? '#6e2212' : '#161d38', weight: F.block === k ? 3.5 : 1, opacity: dim ? .35 : 1, fillColor: color, fillOpacity: dim ? .15 : viol ? .78 : .5 }, esc(k) + ': ' + num(b.n) + (viol ? ' violent' : ' property'), function () { pick({ block: F.block === k ? '' : k }, 'map'); }); });
    };
    var g = range._, here = function (r) { return r.iso >= g[0] && r.iso <= g[1] && (!F.smd || r.smd === F.smd); };
    if (lyr.cond && S.cond) S.cond.concat(S.condOld || []).filter(function (r) { return r.open && (!F.smd || r.smd === F.smd); }).forEach(function (r) { add('cond', r.x, r.y, { radius: 5, color: '#6b4a00', weight: 1.2, fillColor: '#f0a83a', fillOpacity: .9 }, r.k, function () { openCond(r); }); });
    if (lyr.crash && S.crash) S.crash.concat(S.crashOld || []).filter(here).forEach(function (r) { add('crash', r.x, r.y, { radius: r.walk + r.bike + r.car + r.other ? 6 : 4, color: '#0e4a49', weight: 1.2, fillColor: r.walk + r.bike + r.car + r.other ? '#1c8c8a' : '#fff', fillOpacity: .85 }, 'Crash' + (r.walk + r.bike + r.car + r.other ? ', someone hurt' : ''), function () { openCrash(r); }); });
    circles(false, 'property', BLUE); circles(true, 'violent', RED);
    if (lyr.camera && S.places) S.places.cameras.forEach(function (c) { add('camera', c.x, c.y, { radius: 6, color: '#fff', weight: 2, fillColor: '#922f67', fillOpacity: 1 }, esc(c.kind + ' camera, ' + c.at), null); });
    if (lyr.station && S.places) S.places.stations.forEach(function (c) { add('station', c.x, c.y, { radius: 9, color: '#fff', weight: 2.5, fillColor: '#161d38', fillOpacity: 1 }, esc(c.name), null); });
    if (match) add('mark', match.x, match.y, { radius: 8, color: '#161d38', weight: 3, fillColor: '#f8c96f', fillOpacity: 1 }, esc(match.label), null);
    if (sel && sel.r && sel.r.x) add('mark', sel.r.x, sel.r.y, { radius: 14, color: '#161d38', weight: 3, fill: false }, null, null);
  }
  function rows3(a) { return '<ul class="list">' + a.filter(function (x) { return x[1]; }).map(function (x) { return '<li><small>' + x[0] + '</small><b>' + esc(x[1]) + '</b></li>'; }).join('') + '</ul>'; }
  function openCrash(r) { sel = { r: r, title: 'Traffic crash', html: rows3([['Date', day(r.iso)], ['Near', r.address], ['Hurt while walking', r.walk || ''], ['Hurt while biking', r.bike || ''], ['Hurt in a vehicle', r.car || ''], ['Hurt, listed only as other', r.other || ''], ['Killed', r.dead || ''], ['Injuries', r.walk + r.bike + r.car + r.other ? '' : 'None reported'], ['District', r.smd]]) }; update('sel'); }
  function openCond(r) { var late = r.open && r.due && r.due < Date.now() ? Math.floor((Date.now() - r.due) / 864e5) : 0; sel = { r: r, title: r.k, html: rows3([['Status', r.open ? 'Open' : r.aside ? 'Duplicate or canceled' : 'Closed'], ['Asked on', day(r.iso)], ['Due', r.due ? day(D.dc(r.due).iso) : ''], ['Past due by', late ? num(late) + (late === 1 ? ' day' : ' days') : ''], ['Closed on', !r.open && r.done ? day(D.dc(r.done).iso) : ''], ['Address', r.address], ['311 request number', r.id], ['District', r.smd]]) }; update('sel'); }
  function openCrime(r) { sel = { r: r, title: OFF[r.k], html: rows3([['Reported', day(r.iso)], ['Began', r.began == null ? 'Not recorded' : day(D.dc(r.began).iso) + ', around ' + clock(r.h)], ['Weapon', WEAPON[r.method] || r.method], ['Block', r.block || 'Not shown, to protect the person harmed'], ['District', r.block ? r.smd : ''], ['Police service area', r.block ? r.psa : ''], ['MPD case number', r.block ? r.id : '']]) }; update('sel'); }

  // ---- table ----
  var COLS = {
    incidents: [['iso', 'Reported', function (r) { return day(r.iso); }], ['k', 'Offense', function (r) { return OFF[r.k]; }], ['method', 'Weapon', function (r) { return WEAPON[r.method] || r.method; }], ['h', 'Began', function (r) { return r.h == null ? '' : clock(r.h); }], ['block', 'Block', function (r) { return r.block || 'Not shown'; }], ['smd', 'District', function (r) { return r.block ? r.smd : ''; }], ['psa', 'PSA', function (r) { return r.block ? r.psa : ''; }]],
    crashes: [['iso', 'Date', function (r) { return day(r.iso); }], ['address', 'Near', function (r) { return r.address; }], ['hurt', 'People hurt', function (r) { return r.walk + r.bike + r.car + r.other; }], ['walk', 'Walking', function (r) { return r.walk; }], ['bike', 'Biking', function (r) { return r.bike; }], ['smd', 'District', function (r) { return r.smd; }]],
    requests: [['iso', 'Asked on', function (r) { return day(r.iso); }], ['k', 'Request', function (r) { return r.k; }], ['open', 'Status', function (r) { return r.open ? (r.due && r.due < Date.now() ? 'Open, past due' : 'Open') : r.aside ? 'Duplicate or canceled' : 'Closed'; }], ['address', 'Address', function (r) { return r.address; }], ['smd', 'District', function (r) { return r.smd; }]]
  };
  function tableRows() {
    var g = range._, here = function (r) { return r.iso >= g[0] && r.iso <= g[1] && (!F.smd || r.smd === F.smd); };
    var a = tab === 'incidents' ? shown() : tab === 'crashes' ? (S.crash || []).concat(S.crashOld || []).filter(here) : (S.cond || []).concat(S.condOld || []).filter(here), c = COLS[tab].filter(function (x) { return x[0] === sort.k; })[0] || COLS[tab][0];
    var v = function (r) { return sort.k === 'iso' ? r.t : sort.k === 'h' ? (r.h == null ? -1 : r.h) : c[2](r); };
    return a.slice().sort(function (p, q) { var x = v(p), y = v(q); return (x < y ? -1 : x > y ? 1 : 0) * sort.d; });
  }
  var limit = 150, listed = [];
  function table() {
    listed = tableRows(); var g = range._, here = function (r) { return r.iso >= g[0] && r.iso <= g[1] && (!F.smd || r.smd === F.smd); }, n = { incidents: tab === 'incidents' ? listed.length : shown().length, crashes: S.crash ? S.crash.concat(S.crashOld || []).filter(here).length : '…', requests: S.cond ? S.cond.concat(S.condOld || []).filter(here).length : '…' };
    var top = $('#data .tw'), keep = table.keep && top ? top.scrollTop : 0; table.keep = 0;
    $('#data').innerHTML = '<div class="tabs">' + [['incidents', 'Reported crimes'], ['crashes', 'Crashes'], ['requests', 'Street repair requests']].map(function (t) { return '<button class="btn s' + (tab === t[0] ? ' p' : ' q') + '" data-tab="' + t[0] + '">' + t[1] + ' (' + (n[t[0]] === '…' ? '…' : num(n[t[0]])) + ')</button>'; }).join('') + '<button class="txt sum" data-act="csv">Download this table</button></div><div class="tw" tabindex="0" aria-label="Records"><table><thead><tr>' + COLS[tab].map(function (c) { return '<th aria-sort="' + (sort.k === c[0] ? (sort.d > 0 ? 'ascending' : 'descending') : 'none') + '"><button data-sort="' + c[0] + '">' + c[1] + (sort.k === c[0] ? (sort.d > 0 ? ' ↑' : ' ↓') : '') + '</button></th>'; }).join('') + '</tr></thead><tbody>' +
      listed.slice(0, limit).map(function (r, i) { return '<tr data-row="' + i + '" tabindex="0">' + COLS[tab].map(function (c) { return '<td>' + esc(c[2](r)) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' + (listed.length > limit ? '<p style="padding:12px"><button class="btn s" data-act="more">Show more (' + num(listed.length - limit) + ' left)</button></p>' : !listed.length ? '<p style="padding:20px">Nothing matches these choices.</p>' : '') + '</div>';
    if (keep) $('#data .tw').scrollTop = keep;
  }

  // ---- sections below the map: always the whole neighborhood, year against year ----
  function months(rs) { var o = Array(12).fill(0); rs.forEach(function (r) { o[r.m]++; }); return o; }
  function offenses() {
    var a = tally(D.upTo(S.cur, S.end), function (r) { return r.k; }), b = tally(D.upTo(S.old, S.end), function (r) { return r.k; });
    $('#oc').innerHTML = C.offenses.filter(function (o) { return (a[o[0]] || b[o[0]]) }).map(function (o) {
      var n = a[o[0]] || 0, p = b[o[0]] || 0, m = months(S.cur.filter(function (r) { return r.k === o[0] && r.key <= S.end; })), q = months(S.old.filter(function (r) { return r.k === o[0]; })), mx = Math.max.apply(0, m.concat(q, 4)), col = o[2] ? RED : BLUE, y = function (v) { return 46 - v / mx * 42; };
      return '<button data-act="one" data-k="' + o[0] + '"><b>' + o[1] + '</b><span class="n" style="color:' + col + '">' + num(n) + '</span><small>' + change(n, p) + '</small><svg viewBox="0 0 204 48" style="width:100%;margin-top:10px;display:block" aria-hidden="true">' + m.map(function (v, i) { return '<rect x="' + (i * 17 + 2) + '" y="' + y(v).toFixed(1) + '" width="12" height="' + (46 - y(v)).toFixed(1) + '" fill="' + col + '"/>'; }).join('') + '<path d="M' + q.map(function (v, i) { return (i * 17 + 8) + ' ' + y(v).toFixed(1); }).join('L') + '" fill="none" stroke="#fff" stroke-width="4"/><path d="M' + q.map(function (v, i) { return (i * 17 + 8) + ' ' + y(v).toFixed(1); }).join('L') + '" fill="none" stroke="' + INK + '" stroke-width="1.8"/></svg></button>'; }).join('');
    $('#offenses .lead').textContent = 'Bars are ' + year + ' by month; the line is ' + (year - 1) + '. Select one to see it on the map.';
  }
  function districts() {
    var a = D.upTo(S.cur, S.end), b = tally(D.upTo(S.old, S.end), function (r) { return r.smd; }), n = tally(a, function (r) { return r.smd; }), v = tally(a.filter(function (r) { return VIOL[r.k]; }), function (r) { return r.smd; }), mx = Math.max.apply(0, S.smds.map(function (s) { return n[s.id] || 0; }).concat(1));
    $('#dist').innerHTML = '<div class="scroll"><table class="t"><thead><tr><th>District</th><th class="hidephone" style="width:30%"></th><th class="num">' + year + '</th><th class="num">Violent</th><th class="num">' + lastYears() + '</th></tr></thead><tbody>' + S.smds.map(function (s) { var k = n[s.id] || 0; return '<tr><td><button class="txt" data-act="smd" data-k="' + s.id + '">' + s.id + '</button></td><td class="hidephone"><span class="bar" style="width:' + (k / mx * 100).toFixed(1) + '%"></span></td><td class="num"><b>' + num(k) + '</b></td><td class="num">' + num(v[s.id] || 0) + '</td><td class="num">' + num(b[s.id] || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    var by = {}; a.forEach(function (r) { if (r.block) (by[r.block] = by[r.block] || []).push(r); }); var old = tally(D.upTo(S.old, S.end), function (r) { return r.block; }), top = Object.keys(by).sort(function (x, y) { return by[y].length - by[x].length; }).slice(0, 8), t0 = by[top[0]] || [], th = t0.filter(function (r) { return r.k === 'THEFT/OTHER'; }).length;
    $('#blocklead').textContent = top.length ? 'The ' + top[0] + ' accounts for ' + Math.round(t0.length / a.length * 100) + '% of all reports. ' + Math.round(th / t0.length * 100) + '% of those are theft.' : '';
    $('#blocks').innerHTML = '<div class="scroll"><table class="t"><thead><tr><th>Block</th><th>Most common</th><th class="num">' + year + '</th><th class="num">' + lastYears() + '</th></tr></thead><tbody>' + top.map(function (k) { var c = tally(by[k], function (r) { return r.k; }), m = Object.keys(c).sort(function (x, y) { return c[y] - c[x]; })[0]; return '<tr><td><button class="txt" data-act="block" data-k="' + esc(k) + '">' + esc(k) + '</button></td><td>' + OFF[m] + '</td><td class="num"><b>' + num(by[k].length) + '</b></td><td class="num">' + num(old[k] || 0) + '</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function heat() {
    var a = D.upTo(S.cur, S.end).filter(function (r) { return r.h != null; }), c = {}, mx = 1; a.forEach(function (r) { var k = r.w + '-' + Math.floor(r.h / 2); c[k] = (c[k] || 0) + 1; mx = Math.max(mx, c[k]); });
    var s = tally(a, function (r) { return Math.floor(r.h / 2); }), pk = Object.keys(s).sort(function (x, y) { return s[y] - s[x]; })[0], late = D.upTo(S.cur, S.end).filter(function (r) { return VIOL[r.k] && r.h != null; }), lt = tally(late, function (r) { return Math.floor(r.h / 6); }), pv = Object.keys(lt).sort(function (x, y) { return lt[y] - lt[x]; })[0];
    $('#whenlead').textContent = 'The busiest two hours are ' + (slotName(+pk) + '.').replace('..', '.') + ' Violent crimes most often began between ' + (clock(pv * 6) + ' and ' + clock(pv * 6 + 6) + '.').replace('..', '.');
    $('#heat').innerHTML = '<table class="heat"><thead><tr><th class="d"><span class="vh">Day</span></th>' + Array.from({ length: 12 }, function (_, i) { return '<th scope="col">' + (['12a', '2a', '4a', '6a', '8a', '10a', '12p', '2p', '4p', '6p', '8p', '10p'][i]) + '</th>'; }).join('') + '</tr></thead><tbody>' + [1, 2, 3, 4, 5, 6, 0].map(function (d) { return '<tr><th class="d" scope="row"><span class="hidephone">' + DAY[d] + '</span><span class="vh">' + '</span>' + '<span class="onlyphone">' + DAY[d].slice(0, 3) + '</span></th>' + Array.from({ length: 12 }, function (_, i) { var n = c[d + '-' + i] || 0, q = n / mx; return '<td style="background:' + mix(q) + ';color:' + (q > .5 ? '#fff' : INK) + '" data-tip="' + DAY[d] + ', ' + slotName(i) + ': ' + n + '">' + n + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  function mix(q) { var a = [236, 239, 246], b = [30, 39, 71]; return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * q); }).join() + ')'; }
  function nice(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p); }
  function bars(lab, sets, line, tips) {   // stacked bars, with an optional line
    var W = 560, T = 290, LM = 44, B = 28, tot = lab.map(function (_, i) { return sets.reduce(function (s, x) { return s + (x.v[i] || 0); }, 0); }), mx = Math.max.apply(0, tot.concat(line || [], 4)), st = nice(mx / 4), ym = Math.ceil(mx / st) * st, y = function (v) { return T - B - v / ym * (T - B - 12); }, sl = (W - LM) / lab.length, bw = Math.min(sl * .64, 34), o = '';
    for (var g = 0; g <= ym; g += st) o += '<path d="M' + LM + ' ' + y(g) + 'H' + W + '" stroke="' + (g ? '#d9e1e9' : '#525a70') + '"/><text x="' + (LM - 8) + '" y="' + (y(g) + 5) + '" text-anchor="end">' + num(g) + '</text>';
    lab.forEach(function (l, i) { var x = LM + sl * i + (sl - bw) / 2, at = 0; sets.forEach(function (s, j) { var v = s.v[i] || 0; if (!v) return; var y1 = y(at), y2 = y(at + v); o += '<rect x="' + x.toFixed(1) + '" y="' + y2.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, y1 - y2 - (at ? 2 : 0)).toFixed(1) + '" fill="' + s.c + '"/>'; at += v; }); o += '<text x="' + (LM + sl * (i + .5)) + '" y="' + (T - 7) + '" text-anchor="middle">' + l + '</text>'; });
    if (line) { var d = 'M' + line.map(function (v, i) { return (LM + sl * (i + .5)).toFixed(1) + ' ' + y(v).toFixed(1); }).join('L'); o += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="6"/><path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="2.5"/>'; }
    lab.forEach(function (l, i) { o += '<rect tabindex="0" x="' + (LM + sl * i) + '" y="0" width="' + sl + '" height="' + (T - B) + '" fill="transparent" data-tip="' + tips[i] + '" aria-label="' + tips[i] + '"/>'; });
    return '<svg viewBox="0 0 ' + W + ' ' + T + '" style="width:100%;height:auto" role="group">' + o + '</svg>';
  }
  function trends() {
    var a = D.upTo(S.cur, S.end), v = months(a.filter(function (r) { return VIOL[r.k]; })), p = months(a.filter(function (r) { return !VIOL[r.k]; })), b = months(S.old), lg = '<span><i style="background:' + BLUE + '"></i>Property</span><span><i style="background:' + RED + '"></i>Violent</span>', stop = Math.floor(S.end / 100) - 1;
    $('#monthlead').textContent = 'Reports each month of ' + year + ', beside ' + (year - 1) + '.';
    $('#months').innerHTML = '<div class="legend">' + lg + '<span><i class="ln" style="background:' + INK + '"></i>All of ' + (year - 1) + '</span></div>' + bars(MON.map(function (m) { return m[0]; }), [{ v: p, c: BLUE }, { v: v, c: RED }], b, FULL.map(function (m, i) { return m + ': ' + (i > stop ? 'not yet in ' + year : num(p[i] + v[i]) + ' in ' + year + ' (' + v[i] + ' violent)') + ', ' + num(b[i]) + ' in ' + (year - 1); }));
    var ys = Object.keys(S.hist).map(Number).sort(); $('#yearlead').textContent = S.end === 1231 ? 'Each full year.' : 'January 1 through ' + keyDay(S.end) + ' of each year.';
    if (ys.length < 3) { $('#years').textContent = 'Loading earlier years'; return; }
    var cut = ys.map(function (y) { return D.upTo(S.hist[y], S.end); }), vv = cut.map(function (r) { return r.filter(function (q) { return VIOL[q.k]; }).length; }), pp = cut.map(function (r, i) { return r.length - vv[i]; });
    $('#years').innerHTML = '<div class="legend">' + lg + '</div>' + bars(ys, [{ v: pp, c: BLUE }, { v: vv, c: RED }], null, ys.map(function (y, i) { return y + ': ' + num(pp[i] + vv[i]) + ' reports, ' + num(vv[i]) + ' violent'; }));
  }
  function streets() {
    if (S.condErr) $('#cond').innerHTML = '<p>DC’s 311 records did not load.</p>';
    else if (S.cond) {
      var med = function (a) { a.sort(function (x, y) { return x - y; }); return a.length ? a[a.length >> 1] : null; }, live = S.cond.concat(S.condOld), late = live.filter(function (r) { return r.open && r.due && r.due < Date.now(); });
      $('#cond').innerHTML = '<p style="font-size:21px;font-weight:700;line-height:1.35;margin-bottom:16px;max-width:30em">' + num(late.length) + ' street repair requests made in ' + (year - 1) + ' or ' + year + ' are still open past the city’s own due date.</p><div class="scroll"><table class="t"><thead><tr><th>Request</th><th class="num">' + year + '</th><th class="num">' + lastYears() + '</th><th class="num">Typical days to close</th><th class="num">Open now</th><th class="num">Past due</th></tr></thead><tbody>' + C.conditions.map(function (c) { return c[1]; }).filter(function (k, i, all) { return all.indexOf(k) === i; }).map(function (k) {
        var a = D.upTo(S.cond, S.end).filter(function (r) { return r.k === k; }), b = D.upTo(S.condOld, S.end).filter(function (r) { return r.k === k; }), m = med(a.filter(function (r) { return !r.open && !r.aside && r.done && r.done >= r.t; }).map(function (r) { return (r.done - r.t) / 864e5; }));
        return '<tr><td>' + k + '</td><td class="num"><b>' + num(a.length) + '</b></td><td class="num">' + num(b.length) + '</td><td class="num">' + (m == null ? '' : m < 1 ? 'Under 1' : Math.round(m)) + '</td><td class="num">' + num(live.filter(function (r) { return r.open && r.k === k; }).length) + '</td><td class="num"><b>' + num(late.filter(function (r) { return r.k === k; }).length) + '</b></td></tr>'; }).join('') + '</tbody></table></div><p style="margin-top:14px"><button class="btn s" data-act="showcond">Show open requests on the map</button></p>';
    } else $('#cond').textContent = 'Loading 311 requests';
    if (S.crashErr) $('#crash').innerHTML = '<p>DC’s crash records did not load.</p>';
    else if (S.crash) {
      var end = Math.min(S.end, S.crashEnd), A = D.upTo(S.crash, end), B = D.upTo(S.crashOld, end), add = function (r, k) { return r.reduce(function (t, q) { return t + q[k]; }, 0); };
      $('#crash').innerHTML = '<table class="t"><thead><tr><th>Crashes</th><th class="num">' + year + '</th><th class="num">' + (year - 1) + '</th></tr></thead><tbody>' + [['All crashes', A.length, B.length], ['Hurt while walking', add(A, 'walk'), add(B, 'walk')], ['Hurt while biking', add(A, 'bike'), add(B, 'bike')], ['Hurt in a vehicle', add(A, 'car'), add(B, 'car')], ['Hurt, listed only as “other”', add(A, 'other'), add(B, 'other')], ['People killed', add(A, 'dead'), add(B, 'dead')]].map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><b>' + num(r[1]) + '</b></td><td class="num">' + num(r[2]) + '</td></tr>'; }).join('') + '</tbody></table><p style="margin-top:12px;color:var(--mute);font-size:16px">' + (end === 1231 ? '' : 'January 1 through ' + keyDay(end) + ' of each year. ') + 'People killed are also counted in the rows above.</p><p style="margin-top:14px"><button class="btn s" data-act="showcrash">Show crashes on the map</button></p><p style="margin-top:12px">For crossings, sidewalks, cameras and planned work, <a href="https://streets.columbiaheightsdata.com/">open the Street Safety dashboard</a>.</p>';
    } else $('#crash').textContent = 'Loading crashes';
  }
  function overdoses() {
    var o = C.overdose, h = o.nonfatal[0], d = o.nonfatal[2], cell = function (v) { return typeof v === 'number' ? num(v) : v; }, table = function (t, span, l) { return '<table class="t"><thead><tr><th>' + t + '</th><th class="num">' + span.replace(' to ', '<br>to ') + '</th><th class="num">All of ' + o.year + '</th></tr></thead><tbody>' + l.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><b>' + cell(r[1]) + '</b></td><td class="num">' + cell(r[2]) + '</td></tr>'; }).join('') + '</tbody></table>'; };
    $('#od').innerHTML = '<div><p class="odlead">DC Health counted <b>' + num(h[1]) + '</b> opioid overdoses that people survived in Columbia Heights from ' + o.latest + '. That is ' + o.rank + '.</p>' + table('Survived', o.latest, o.nonfatal) + table('Died', o.fatalSpan, o.fatal) + '<p class="fine">Compared with ' + o.year + ', the latest count is ' + (h[1] < h[2] ? num(h[2] - h[1]) + ' lower' : num(h[1] - h[2]) + ' higher') + ' here and ' + Math.round((d[2] - d[1]) / d[2] * 100) + '% lower across DC. The two periods overlap. Counts of deaths run about 90 days behind. These figures are not part of the crime counts on this page.</p><p class="fine">From <a href="' + o.source + '">DC Health’s overdose dashboard</a>, posted ' + o.posted + '.</p></div>' +
      '<div class="odhelp"><h3>If someone may be overdosing</h3><ol><li><b>Call <a href="tel:911">911</a></b> right away.</li><li><b>Give naloxone</b> (Narcan) if you have it. It is a nasal spray, and you do not need medical training to use it.</li><li><b>Stay with them</b> until help arrives.</li></ol><h3>Get free naloxone</h3><p>Text <b>LiveLongDC</b> to <a href="sms:888811">888-811</a> to have it delivered or to find a pickup spot. No prescription or ID is needed.</p><h3>Get help with drug use</h3><p>Call DC’s Access HelpLine, <a href="tel:18887934357">1-888-793-4357</a>, or call or text <a href="tel:988">988</a>, day or night.</p><a class="btn" href="' + o.more + '">More on health in the neighborhood</a></div>';
  }
  function funded() {
    var f = C.funding, cell = function (l, h, c) { return '<td data-l="' + l + '"' + (c ? ' class="' + c + '"' : '') + '><div>' + h + '</div></td>'; };
    $('#fund').innerHTML = '<table class="t fund"><thead><tr><th>Work</th><th>Group</th><th>Where</th><th>When</th><th>Paid by</th><th class="num">Amount</th></tr></thead>' + f.groups.map(function (g) {
      return '<tbody><tr class="grp"><th colspan="6" scope="rowgroup">' + g.title + '</th></tr>' + g.rows.map(function (r) {
        var src = r.source || g.source, link = src === 'ovsjg' ? f.ovsjg : src;
        return '<tr>' + cell('Work', '<b>' + r.work + '</b><small>' + r.what + '</small>') + cell('Group', r.group) + cell('Where', r.where) + cell('When', r.when || g.when) +
          cell('Paid by', (r.by || g.by) + '<small><a href="' + link + '">' + (r.label || 'List of grants') + '</a></small>') + cell('Amount', (r.amount ? '<b>$' + num(r.amount) + '</b>' : 'Not published') + (r.note ? '<small>' + r.note + '</small>' : ''), 'num') + '</tr>';
      }).join('') + '</tbody>';
    }).join('') + '</table>';
    $('#fundnotes').innerHTML = '<div><h3>Violence intervention</h3><p>We found no city record of who holds the Ward 1 violence intervention grant today, so it is not in the table.</p><p>In January 2026, DC <a href="https://dccouncil.gov/wp-content/uploads/2026/03/ONSE-FY25-26-Performance-Oversight-Responses.pdf">listed InnerCity Collaborative Community Development Corporation</a> as the Ward 1 group, with eight Columbia Heights blocks on 13th, 14th and 15th streets, Columbia Road and Fairmont Street. In March, DC <a href="https://onse.dc.gov/page/fy26-group-violence-reduction-strategy-grant">reopened the grant</a> to new applicants. For the year that began in October, it <a href="https://onse.dc.gov/page/fy27-group-violence-reduction-strategy-gvrs-grant">offered up to about $600,000</a> for Ward 1.</p></div>' +
      '<div><h3>What is not in the table</h3><p>DC Peace Team is one of 12 groups <a href="https://dmpsj.dc.gov/release/dmpsj-announces-recipients-safe-commercial-corridor-grants">sharing about $900,000</a> for safer shopping streets this year. DC did not say how much each group gets or where each will work.</p><p>Grants that cover all of DC or several wards are left out unless the group’s office is in Columbia Heights. DC does not say how many neighbors those grants reach.</p><p>DC posts these grants in separate lists and announcements. We put them together by hand on ' + f.read + '.</p></div>';
  }
  function help() {
    var c = function (cls, t, tel, d, href) { return '<div class="card ' + cls + '"><b>' + t + '</b><a class="tel" href="' + (href || 'tel:' + tel.replace(/[^\d]/g, '')) + '">' + tel + '</a><p>' + d + '</p></div>'; };
    $('#helpcards').innerHTML = c('em', 'Emergency, or a crime happening now', '911', 'Police, fire and medical.') + c('', 'Police help that is not urgent', '311', 'Also for streetlights, signals and other repairs. Online at <a href="https://311.dc.gov">311.dc.gov</a>.') + c('', 'Someone in a mental health crisis', '1-888-793-4357', 'DC’s Access HelpLine, day and night, can send a trained team. For thoughts of suicide, call or text <a href="tel:988">988</a>.') +
      c('', 'Support after a crime', '1-844-443-5732', 'DC Victim Hotline. Call or text, day or night, for victims of any crime. You do not need to have called the police.') + c('', 'Share a tip', '202-727-9099', 'Or text <a href="sms:50411">50411</a>. You can stay anonymous. Not for emergencies.') + '<div class="card"><b>Your police stations</b><p style="margin-top:8px"><b style="font-size:17px">Third District: PSAs 302 and 304</b>1620 V Street NW, <a href="tel:2026736815">202-673-6815</a></p><p style="margin-top:10px"><b style="font-size:17px">Fourth District: PSA 408</b>6001 Georgia Avenue NW, <a href="tel:2027157400">202-715-7400</a></p><p style="margin-top:10px">Not sure which is yours? <a href="#map-section">Search your block</a>.</p></div>';
  }
  function notes() {
    var b = S.bias && tally(S.bias, function (y) { return y; }), outs = S.cur ? D.upTo(S.cur, S.end).filter(function (r) { return r.k === 'SEX ABUSE'; }).length : 0;
    $('#notes').innerHTML = '<p>These are the same records MPD shows in <a href="https://crimecards.dc.gov/all:crimes/all:weapons/1:year%20to%20date/in:ANC:1A">DC Crime Cards</a> for ANC 1A, counted the same way: by the day a crime was reported, through the last full day. They are preliminary, and MPD revises them. They use DC’s legal definitions, so they do not match the FBI’s figures.</p>' +
      '<p>They cover nine kinds of serious crime that people reported and police recorded. Simple assault, vandalism, drug offenses and anything never reported are not in them. A rise can mean more crime, or more reporting.</p>' +
      '<p>MPD gives the block, not the address, so every circle sits at the middle of a block. Reports of sexual abuse are counted in the neighborhood totals, but this site does not show their block, district or case number, so they are not in the district counts.</p>' +
      '<p>“Began” is the earliest time the crime could have happened. For something found later, like a car stolen overnight, it may be hours off.</p>' +
      '<p>MPD labels each report with its ANC before it hides the exact address, starting in 2020. Reports from 2018 and 2019 were labeled afterward, so those two years are slightly less exact. A few reports sit just outside the line and are counted in the nearest district.</p>' +
      (b ? '<p>Hate crimes are kept in a separate MPD file and are not limited to the nine offenses above. It lists ' + num(b[year] || 0) + ' in Columbia Heights so far for ' + year + ' and ' + num(b[year - 1] || 0) + ' for ' + (year - 1) + '. MPD adds to that file more slowly.</p>' : '') +
      '<p>Gunshot sensor records are left out because the newest one was three months old when this site was built in December 2026. Arrests and response times are not included.</p>';
  }

  // ---- drawing it all ----
  function scopeBox(rs) {
    var p = []; if (F.smd) p.push(F.smd); if (F.block) p.push(F.block); if (filtered()) p.push('chosen reports');
    $('#scope').innerHTML = p.length ? '<div class="scope">Showing ' + esc(p.join(', ')) + '<button class="txt" data-act="all">Show everything</button></div>' : '';
    var g = range._, b = before(); $('#maplead').textContent = num(rs.length) + (rs.length === 1 ? ' report' : ' reports') + ', ' + day(g[0]) + ' to ' + day(g[1]) + (b == null ? '' : ', compared with ' + num(b) + ' a year earlier') + '. Bigger circles mean more reports on that block.';
  }
  function update(why) {
    if (!S.cur) return; var rs = shown(); limit = why === 'sel' ? limit : 150; if (why === 'sel') table.keep = 1;
    scopeBox(rs); card(rs); if (why !== 'sel') { filters(); drawDistricts(); table(); } drawPoints(rs);
  }
  function layersBox(open) {
    var el = $('#layers'); if (open == null) open = el.classList.contains('open'); el.classList.toggle('open', open);
    var sw = function (c, r) { return '<span class="sw" style="background:' + c + (r || '') + '"></span>'; };
    el.innerHTML = '<button class="fold" data-act="layers" aria-expanded="' + open + '"><span>Map layers</span><svg viewBox="0 0 12 8" width="13" style="transform:rotate(' + (open ? 180 : 0) + 'deg)" aria-hidden="true"><path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2.2"/></svg></button>' + (open ? '<div style="margin-top:6px">' + [['violent', 'Violent crime', sw(RED)], ['property', 'Property crime', sw(BLUE)], ['crash', 'Crashes', sw('#1c8c8a')], ['cond', 'Open street repairs', sw('#f0a83a')], ['camera', 'Traffic cameras', sw('#922f67')], ['station', 'Police and fire', sw('#161d38')], ['smd', 'District lines', sw('#fff', ';border:1.5px solid #171c2e;border-radius:0')], ['psa', 'Police service areas', sw('#fff', ';border:2px dashed #922f67;border-radius:0')]].map(function (l) { return '<label><input type="checkbox" data-lyr="' + l[0] + '"' + (lyr[l[0]] ? ' checked' : '') + '>' + l[2] + l[1] + '</label>'; }).join('') + '</div>' : '');
  }
  function seeMap(need) { setTimeout(function () { var b = $('#mapbox').getBoundingClientRect(), s = Math.min(b.bottom, innerHeight) - Math.max(b.top, 80); if (s < Math.min(b.height, innerHeight - 90) * (need || .9)) (innerWidth < 820 ? $('#mapbox') : $('#bench')).scrollIntoView({ block: 'start' }); }, 120); }
  function pick(ch, from) {
    Object.assign(F, ch); sel = null; if (ch.smd !== undefined) { F.block = ''; match = null; } update();
    if (ch.smd !== undefined) fit(F.smd); if (ch.block) { var r = S.cur.concat(S.old).filter(function (q) { return q.block === ch.block; })[0]; if (r && from !== 'map') goPoint(r.x, r.y, 16); }
    $('#panel').scrollTop = 0; if (from !== 'map') seeMap(); else if (innerWidth < 820 && (F.smd || F.block)) $('#panel').scrollIntoView({ block: 'start' });
  }

  // ---- loading ----
  async function load(y) {
    S.err = ''; load.busy = 1; answer(); $('#over').hidden = false; $('#over').textContent = 'Loading records from Open Data DC';
    var me = load.id = (load.id || 0) + 1, ok = function () { return me === load.id; };
    try {
      var r = await Promise.all([api.start(), api.crime(y), api.crime(y - 1)]); if (!ok()) return;
      S.smds = r[0]; S.cur = r[1]; S.old = r[2]; S.hist[y] = r[1]; S.hist[y - 1] = r[2]; S.end = D.lastDay(r[1], y); S.crash = S.cond = null; S.crashErr = S.condErr = 0;
      $('#over').hidden = true; load.busy = 0; answer(); update(); fit(F.smd, 1); offenses(); districts(); heat(); trends(); streets(); notes();
    } catch (e) { if (!ok()) return; S.err = e.message; $('#over').innerHTML = '<div>MPD’s records did not load. DC’s data server may be busy.<br><br><button class="btn p" data-act="retry">Try again</button></div>'; $('#maplead').textContent = 'The records did not load.'; S.condErr = S.crashErr = 1; streets(); load.busy = 0; answer(); return; }
    var side = [
      Promise.all([api.crashes(y), api.crashes(y - 1), api.crashEnd()]).then(function (x) { if (ok()) { S.crash = x[0]; S.crashOld = x[1]; S.crashEnd = x[2].y > y ? 1231 : x[2].key; } }, function () { S.crashErr = 1; }),
      Promise.all([api.conditions(y), api.conditions(y - 1)]).then(function (x) { if (ok()) { S.cond = x[0]; S.condOld = x[1]; } }, function () { S.condErr = 1; }),
      api.places().then(function (x) { S.places = x; }, function () {}), api.bias().then(function (x) { S.bias = x; }, function () {})];
    side.forEach(function (p) { p.then(function () { if (!ok()) return; streets(); notes(); table.keep = 1; table(); drawDistricts(); drawPoints(shown()); if (match) card(shown()); }); });
    for (var h = C.firstYear; h <= thisYear; h++) (function (h) { if (!S.hist[h]) api.crime(h).then(function (x) { if (x.length) S.hist[h] = x; if (ok()) trends(); }, function () {}); })(h);
  }

  // ---- events ----
  var st = {}; $$('[data-search]').forEach(function (el, i) { el.innerHTML = '<div class="box"><input aria-label="Find a block or address" placeholder="Try 1400 Irving St NW" autocomplete="off"><button class="go">Find</button></div><div class="sug" hidden></div>';
    var inp = $('input', el), box = $('.sug', el), last = [], go = async function (now) { var v = inp.value.trim(); if (v.length < 3) { box.hidden = true; return; } var me = st[i] = (st[i] || 0) + 1; try { last = await api.lookup(v); } catch (e) { last = []; } if (me !== st[i]) return; box.innerHTML = last.length ? last.map(function (a, k) { return '<button data-k="' + k + '"><span>' + esc(a.label) + '</span><b>' + esc(a.smd) + '</b></button>'; }).join('') : '<button disabled>No address found</button>'; box.hidden = false; if (now && last.length) choose(last[0]); };
    var choose = function (a) { box.hidden = true; $$('[data-search] input').forEach(function (x) { x.value = a.label; }); match = a; sel = null; F.block = ''; F.smd = ''; if (!S.cur) return; update(); goPoint(a.x, a.y, 16); $('#panel').scrollTop = 0; innerWidth < 820 ? $('#panel').scrollIntoView({ block: 'start' }) : seeMap(); };
    inp.addEventListener('input', function () { clearTimeout(go.t); go.t = setTimeout(go, 260); }); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(go.t); go(1); } if (e.key === 'Escape') box.hidden = true; }); $('.go', el).onclick = function () { go(1); };
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) choose(last[b.dataset.k]); }); });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-search]')) $$('.sug').forEach(function (s) { s.hidden = true; });
    var t = e.target, b;
    if (b = t.closest('[data-tab]')) { tab = b.dataset.tab; sort = { k: 'iso', d: -1 }; limit = 150; return table(); }
    if (b = t.closest('[data-sort]')) { var k = b.dataset.sort; sort = { k: k, d: sort.k === k ? -sort.d : k === 'iso' ? -1 : 1 }; return table(); }
    if (b = t.closest('[data-row]')) return row(+b.dataset.row);
    if (b = t.closest('[data-go]')) { $$('[data-go]').forEach(function (x) { x.classList.toggle('on', x === b); }); return $('#' + b.dataset.go).scrollIntoView({ block: 'start' }); }
    if (!(b = t.closest('[data-act]'))) return; var a = b.dataset.act, key = b.dataset.k;
    if (a === 'only') { C.offenses.forEach(function (o) { F.off[o[0]] = String(o[2]) === b.dataset.v; }); sel = null; update(); }
    if (a === 'reset') { var q = F; F = fresh(); F.smd = q.smd; F.block = q.block; sel = null; update(); } if (a === 'all') { F = fresh(); sel = match = null; update(); fit(); }
    if (a === 'closesel') { sel = null; update('sel'); } if (a === 'noblock') pick({ block: '' }, 'x'); if (a === 'nosmd') pick({ smd: '' }, 'x'); if (a === 'nomatch') { match = null; update(); fit(F.smd); }
    if (a === 'smd') pick({ smd: key }); if (a === 'block') { match = null; F.smd = ''; pick({ block: key }); }
    if (a === 'one') { F = fresh(); C.offenses.forEach(function (o) { F.off[o[0]] = o[0] === key; }); match = sel = null; update(); fit(); seeMap(); }
    if (a === 'answermap') { F = fresh(); F.smd = A.smd; if (A.what === 'gun') F.method = 'GUN'; else if (A.what !== 'all') C.offenses.forEach(function (o) { F.off[o[0]] = A.what === 'violent' ? !!o[2] : A.what === 'property' ? !o[2] : o[0] === A.what; }); lyr.violent = lyr.property = true; layersBox(); match = sel = null; tab = 'incidents'; update(); fit(F.smd); seeMap(); }
    if (a === 'layers') layersBox(!$('#layers').classList.contains('open')); if (a === 'more') { limit += 300; table.keep = 1; table(); } if (a === 'csv') csv(); if (a === 'retry') load(year);
    if (a === 'showcond' || a === 'showcrash') { lyr[a === 'showcond' ? 'cond' : 'crash'] = true; lyr.violent = lyr.property = false; tab = a === 'showcond' ? 'requests' : 'crashes'; sort = { k: 'iso', d: -1 }; layersBox(); update(); seeMap(); }
  });
  function row(i) { var r = listed[i]; (tab === 'incidents' ? openCrime : tab === 'crashes' ? openCrash : openCond)(r); if (r.x) goPoint(r.x, r.y, 16); $('#panel').scrollTop = 0; innerWidth < 820 ? $('#panel').scrollIntoView({ block: 'start' }) : seeMap(.5); }
  document.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target; if (t.dataset && t.dataset.row != null) { e.preventDefault(); row(+t.dataset.row); } });
  document.addEventListener('change', function (e) {
    var t = e.target; if (t.id === 'a-what' || t.id === 'a-smd') { A[t.id.slice(2)] = t.value; answer(); $('#said').textContent = $('.lines').getAttribute('aria-label').split('.')[0] + '. ' + $('#answer .sub').textContent; return; } if (t.id === 'year') { year = +t.value; var s = F.smd; F = fresh(); F.smd = s; sel = null; load(year); }
    if (t.dataset.off) { F.off[t.dataset.off] = t.checked; sel = null; update(); } if (t.dataset.lyr) { lyr[t.dataset.lyr] = t.checked; drawDistricts(); if (S.cur) drawPoints(shown()); }
    if (t.dataset.f) { F[t.dataset.f] = t.value; if (t.dataset.f === 'when' && t.value !== 'pick') F.from = F.to = ''; sel = null; update(); }
  });
  function csv() {
    var c = COLS[tab], q = function (v) { v = String(v); if (/^[=+@\-]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + [c.map(function (x) { return q(x[1]); }).join()].concat(listed.map(function (r) { return c.map(function (x) { return q(x[2](r)); }).join(); })).join('\r\n')], { type: 'text/csv' })); a.download = 'columbia-heights-' + tab + '-' + range._[0] + '-to-' + range._[1] + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  // table height
  var H0 = 262, hgt = function (v) { v = Math.max(120, Math.min(v, $('#bench').clientHeight - 240)); $('#data').style.height = v + 'px'; try { localStorage.setItem('chsafety.table', v); } catch (e) {} }, sp = $('#split');
  try { H0 = +localStorage.getItem('chsafety.table') || H0; } catch (e) {} $('#data').style.height = H0 + 'px';
  sp.addEventListener('pointerdown', function (e) { e.preventDefault(); var y = e.clientY, h = $('#data').offsetHeight, mv = function (v) { hgt(h + y - v.clientY); }, up = function () { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); });
  sp.addEventListener('dblclick', function () { hgt(262); }); sp.addEventListener('keydown', function (e) { if (/^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); hgt($('#data').offsetHeight + (e.key === 'ArrowUp' ? 24 : -24)); } });
  // tips
  var tip = $('#tip'), show = function (el, x, y) { if (!el) { tip.hidden = true; return; } tip.textContent = el.getAttribute('data-tip'); tip.hidden = false; var r = tip.getBoundingClientRect(); if (x == null) { var b = el.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top; } tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 12)) + 'px'; tip.style.top = Math.max(8, y - r.height - 12) + 'px'; };
  document.addEventListener('pointermove', function (e) { show(e.target.closest && e.target.closest('[data-tip]'), e.clientX, e.clientY); }); document.addEventListener('focusin', function (e) { show(e.target.closest('[data-tip]')); }); addEventListener('scroll', function () { tip.hidden = true; }, { passive: true });

  layersBox(innerWidth >= 1100); initMap(); overdoses(); help(); funded(); notes(); streets(); load(year);
})();
