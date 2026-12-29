/* Draws the Public Safety logo files.  node scripts/logo.js scripts/letters.json
   P is the paper behind the logo: it separates the houses and vehicles. favicon.svg is drawn by hand. */
const fs = require('fs'), path = require('path'), { house } = require('./houses.js'), T = JSON.parse(fs.readFileSync(process.argv[2])), dir = path.join(__dirname, '../img');
const N = '#161d38';
for (const [k, P, name, sub, G] of [['reversed', N, '#fff', '#b9c7ea', '#f8c96f'], ['color', '#fff', N, '#4a62a0', '#b0700c']]) {
const W = k === 'color' ? '#f3ead8' : '#fffaf0', M = '#f0a83a', V = '#d2553a', L = '#b9c7ea', B = '#6f8fd8', R = '#d6362b';
const st=(f,w,d,r)=>({fill:f,stroke:P,sw:1.6,win:w,winStroke:.6,door:d,roof:r,floor:21});
const row=(list,x0,base,w)=>{let g='',p=[],x=x0;for(const [k,h,s] of list){g+=house(k,x,w,h,base,s);p.push([k==='turret'?x+w*.25:x+w/2,base-h-8]);x+=w+.6}return{g,p,x}};
const line=p=>`<path d="M${p.map(q=>q.map(v=>v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${G}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>`+p.map(q=>`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="4.3" fill="${P}" stroke="${G}" stroke-width="2.6"/>`).join('');
const wh=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${N}" stroke="#fff" stroke-width="2"/>`;
// simple vehicles that hold up at menu size; halo keeps them off the houses
const engine=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-9V-40h52v-7h32c3 0 5 1 6 4l5 17v13z" fill="${R}" stroke="${P}" stroke-width="4" stroke-linejoin="round"/><path d="M52-27v-20h32c3 0 5 1 6 4l4 16z" fill="#fff"/><path d="M57-42h11v13H57zM73-42h11l4 13H73z" fill="${P}"/><path d="M0-43h50" stroke="#dfe5f3" stroke-width="5" stroke-dasharray="7 2.5"/><path d="M0-18h95v5H0z" fill="#fff"/><path d="M6-34h17v11H6zM28-34h17v11H28z" fill="#8f1d14"/><path d="M62-53h14v6H62z" fill="${L}"/>${wh(18,-8,8)}${wh(76,-8,8)}</g>`;
const cruiser=(x,y,k)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-8v-10c0-4 2-6 6-6.500l9-1.500 10-12c1-1.500 3-2 5-2h24c3 0 5 .6 6 2l11 12 13 3c4 1 6 3 6 7v8z" fill="#fff" stroke="${P}" stroke-width="4" stroke-linejoin="round"/><path d="M20-26l8-10h11v10zM43-36h11l9 10H43z" fill="${P}"/><path d="M33-45h9v5h-9z" fill="${R}"/><path d="M42-45h9v5h-9z" fill="#3f6fe0"/><path d="M1-17h52l16-8" stroke="#2b57b8" stroke-width="3.600" fill="none"/><path d="M1-12h56l18-9" stroke="${R}" stroke-width="3" fill="none"/>${wh(19,-8,7.500)}${wh(69,-8,7.500)}</g>`;
const set=[['cornice',66,st(W,'#4a62a0',V,V)],['gable',58,st(V,G,P,'#a93c24')],['turret',86,st(L,P,V,B)],['mansard',74,st(W,'#4a62a0',V,V)],['cornice',62,st(M,P,P,M)]];
const r = row(set.map(([q, h, s]) => [q, h - 5, s]), 2, 96, 38), art = r.g + engine(4, 112, .92) + cruiser(108, 112, .95) + line(r.p), w = 200, tw = Math.max(T['Columbia Heights'].w * .3, T['Public Safety'].w * .46), x = tw + 18;
const word = (t, y, s, c) => `<path transform="translate(1 ${y}) scale(${s})" d="${T[t].d}" fill="${c}"/>`, wrap = (wd, g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wd.toFixed(1)} 120" role="img" aria-label="Columbia Heights Public Safety">${g}</svg>`;
fs.writeFileSync(`${dir}/logo-${k}.svg`, wrap(x + w + 4, word('Columbia Heights', 64, .3, name) + word('Public Safety', 107, .46, sub) + `<g transform="translate(${x.toFixed(1)} 0)">${art}</g>`));
fs.writeFileSync(`${dir}/mark-${k}.svg`, wrap(w, art));
}
