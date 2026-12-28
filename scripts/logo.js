/* Draws the Community Safety logo files.  node scripts/logo.js letters.json */
const fs = require('fs'), path = require('path'), { house } = require('../js/houses.js'), T = JSON.parse(fs.readFileSync(process.argv[2])), dir = path.join(__dirname, '../img');
const SK = { color: { house: '#2c6394', hi: '#e0a21b', tree: '#5d9b52', trunk: '#14263f', name: '#14263f', sub: '#2c6394', line: '#26303b', paper: '#fff' }, reversed: { house: '#fff', hi: '#ffd685', tree: '#9ccc7f', trunk: '#fff', name: '#fff', sub: '#a9cdf0', line: '#ffd685', paper: '#14263f' } };
const ROW = [['t', 15, 44], ['cornice', 25, 54], ['t', 15, 50], ['gable', 26, 68], ['turret', 29, 84], ['t', 15, 56], ['mansard', 27, 76]];
function lamp(x, w, h, base, s) { const c = x + w / 2, t = base - h; return `<path d="M${c} ${base}V${t + 13}" stroke="${s.trunk}" stroke-width="3" stroke-linecap="round"/><path d="M${c - 5} ${base}h10" stroke="${s.trunk}" stroke-width="3.4" stroke-linecap="round"/><path d="M${c - 6.5} ${t + 13}l2.500-11h8l2.500 11z" fill="${s.hi}" stroke="${s.trunk}" stroke-width="2" stroke-linejoin="round"/>`.replace(/2\.500/g, '2.5'); }
function mark(k, x0, base) {
  const s = SK[k]; let x = x0, o = '', p = [];
  ROW.forEach(([kind, w, h], i) => { if (kind === 't') { o += lamp(x, w, h, base, s); p.push([x + w / 2, base - h - 12]); } else { const f = i === 4 ? s.hi : s.house; o += house(kind, x, w, h, base, { fill: f, stroke: f, sw: .6, win: s.paper, detail: s.paper, floor: 17 }); p.push([x + (kind === 'turret' ? w * .25 : w / 2), base - h - 13]); } x += w + 3; });
  o += `<path d="M${p.map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${s.line}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>` + p.map(q => `<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4.1" fill="${s.paper}" stroke="${s.line}" stroke-width="2.8"/>`).join('');
  return { w: x - x0 - 3, svg: o };
}
const word = (t, x, y, z, f) => `<path transform="translate(${x} ${y}) scale(${z / 100})" d="${T[t].d}" fill="${f}"/>`;
const wrap = (w, h, i) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h}" role="img" aria-label="Columbia Heights Community Safety">${i}</svg>`;
for (const k in SK) { const s = SK[k], tw = Math.max(T['Columbia Heights'].w * .3, T['Community Safety'].w * .46), m = mark(k, tw + 18, 108);
  fs.writeFileSync(`${dir}/logo-${k}.svg`, wrap(tw + 18 + m.w + 4, 120, word('Columbia Heights', 1, 64, 30, s.name) + word('Community Safety', 0, 107, 46, s.sub) + m.svg));
  const m2 = mark(k, 4, 108); fs.writeFileSync(`${dir}/mark-${k}.svg`, wrap(m2.w + 8, 112, m2.svg)); }
const s = SK.reversed;
fs.writeFileSync(`${dir}/favicon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#14263f"/>${house('gable', 7, 24, 42, 57, { fill: '#fff', stroke: '#fff', sw: .5, win: '#14263f', detail: '#fff', floor: 16 })}${lamp(36, 20, 44, 57, s)}</svg>`);
