/* Moteur PDF « Mon Diagnostic » : une fiche par page, synthèse par façade, index des pages.
   Entrée : dossier D = { project, company, levels, facades, list, typeOf, sevOf, kindLabel, docImg(which,key), photo(id) } */
(function (g) {
const C = { navy: '#213350', mut: '#5E6E82', line: '#D5DDE8', blue: '#E8EDF7', bg: '#F5F7FB', white: '#FFFFFF' };
const SV = { D: ['#F4B9B5', '#7A1F1F', 'Critique'], C: ['#FAD0A4', '#6B3A05', 'Importante'], B: ['#FBE8A3', '#5C4700', 'Modérée'], A: ['#BFE4CC', '#1D4D30', 'Faible'], '?': ['#E3E8EE', '#44566B', 'Aucun désordre'] };
const FAM = { 'Étanchéité': '#BFD9F2', 'Manœuvre et quincaillerie': '#D9CDF0', 'Profilés, vitrages et entretien': '#BFE6DF', 'Stores intérieurs': '#F6D3DF', 'Accès des secours': '#FAD9BE' };
const RK = { '?': 0, A: 1, B: 2, C: 3, D: 4 }, W = 210, H = 297, M = 12, IW = W - 2 * M, BOT = H - 15;
const PT = 0.3528;
const split = gr => { const i = gr.indexOf(' – '); return i < 0 ? [gr, ''] : [gr.slice(0, i), gr.slice(i + 3)]; };
const clean = s => String(s || '').replace(/[\u2009\u202f\u00a0]/g, ' ').replace(/→/g, '>').replace(/≈/g, 'env. ').trim();

/* retire du PDF les bouts de phrase « à vérifier / à confirmer » (la donnée de l'appli ne change pas) */
const net = s => { const p = String(s || '').split(/(\s*[;,.]\s+)/), out = []; for (let i = 0; i < p.length; i += 2) if (p[i] && !/à (vérifier|confirmer|compléter|tester)|suppos/i.test(p[i])) out.push(out.length ? p[i - 1] + p[i] : p[i]); return out.join('').replace(/[\s;,]+$/, ''); };

class Out {
  constructor(D, opt) { this.D = D; this.o = opt; this.d = new g.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }); this.n = 1; this.links = []; this.cache = new Map(); }
  page() { this.d.addPage('a4', 'portrait'); this.n++; }
  font(sz, b, col) { this.d.setFont('helvetica', b ? 'bold' : 'normal'); this.d.setFontSize(sz); this.d.setTextColor(col || C.navy); }
  tw(s, sz, b) { this.d.setFont('helvetica', b ? 'bold' : 'normal'); this.d.setFontSize(sz); return this.d.getTextWidth(clean(s)); }
  t(s, x, y, sz, b, col, al) { this.font(sz, b, col); this.d.text(clean(s), x, y, { align: al || 'left' }); }
  wrap(s, w, sz, b) { this.d.setFont('helvetica', b ? 'bold' : 'normal'); this.d.setFontSize(sz); return this.d.splitTextToSize(clean(s), w); }
  r(x, y, w, h, fill, rad, st) { const d = this.d; if (fill) d.setFillColor(fill); if (st) { d.setDrawColor(st); d.setLineWidth(.25); } const m = fill && st ? 'FD' : fill ? 'F' : 'S'; if (rad) d.roundedRect(x, y, w, h, rad, rad, m); else d.rect(x, y, w, h, m); }
  dot(n, x, y, sev, r) { r = r || 2.6; const s = SV[sev] || SV['?']; this.d.setFillColor(s[0]); this.d.setDrawColor('#FFFFFF'); this.d.setLineWidth(.4); this.d.circle(x, y, r, 'FD'); this.t(n, x, y + r * .42, r * 3.3, true, s[1], 'center'); }
  chip(txt, xr, y, sev, sz) { const s = SV[sev] || SV['?'], w = this.tw(txt, sz, true) + 4, h = sz * PT + 2.2; this.r(xr - w, y, w, h, s[0], h / 2); this.t(txt, xr - w / 2, y + h / 2 + sz * PT * .36, sz, true, s[1], 'center'); return w; }
}
/* ---- images ---- */
async function jpeg(o, src, wmm, hmm) {
  const dpi = o.o.dpi || (o.o.hq ? 230 : 150), im = src.el, px = Math.min(im.naturalWidth, Math.round(wmm / 25.4 * dpi)), py = Math.round(px * im.naturalHeight / im.naturalWidth);
  const c = document.createElement('canvas'); c.width = px; c.height = py; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, px, py); x.drawImage(im, 0, 0, px, py);
  return c.toDataURL('image/jpeg', o.o.q || (o.o.hq ? .85 : .72));
}
async function docJ(o, which, key) {
  const k = which + ':' + key; if (o.cache.has(k)) return o.cache.get(k);
  const im = await o.D.docImg(which, key); let v = null;
  if (im) { const w = Math.min(im.naturalWidth, 3000), h = Math.round(w * im.naturalHeight / im.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h); v = { u: c.toDataURL('image/jpeg', .8), r: w / h, k }; }
  o.cache.set(k, v); return v;
}
async function extract(o, ob, which, x, y, w, h) {
  const d = o.d, p = ob[which], key = which === 'plan' ? ob.level : ob.facade, im = p && await docJ(o, which, key);
  o.t(which === 'plan' ? 'Plan du niveau ' + ob.level : 'Élévation ' + o.D.face(ob.facade).toLowerCase(), x, y + 3, 8, true, C.mut); y += 4.5; h -= 4.5;
  o.r(x, y, w, h, '#FFFFFF', 0);
  if (!im) { o.r(x, y, w, h, C.bg, 1.5); return; }
  let iw = w * 2.7, ih = iw / im.r; if (ih < h * 1.6) { ih = h * 1.6; iw = ih * im.r; }
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)), l = cl(w / 2 - p.x * iw, w - iw, 0), t = cl(h / 2 - p.y * ih, h - ih, 0), px = x + l + p.x * iw, py = y + t + p.y * ih;
  d.saveGraphicsState(); d.rect(x, y, w, h, null); d.clip(); d.discardPath(); d.addImage(im.u, 'JPEG', x + l, y + t, iw, ih, im.k, 'FAST'); d.restoreGraphicsState();
  o.r(x, y, w, h, null, 0, C.line); lk(o, x, y, w, h, (which === 'plan' ? 'P:' : 'E:') + key);
  const s = SV[o.D.sevOf(ob)]; d.setDrawColor('#FFFFFF'); d.setLineWidth(1.5); d.circle(px, py, 4.6, 'S'); d.setDrawColor('#C2404A'); d.setLineWidth(.8); d.circle(px, py, 4.6, 'S');
  const lab = ob.code, lw = Math.max(8, o.tw(lab, 8, true) + 4), up = py - 12 > y; const ly = up ? py - 11.6 : py + 5.6; d.setLineWidth(.4); d.setDrawColor('#FFFFFF'); d.setFillColor('#C2404A'); d.roundedRect(cl(px - lw / 2, x + .6, x + w - lw - .6), ly, lw, 5.8, 2.9, 2.9, 'FD'); o.t(lab, cl(px, x + .6 + lw / 2, x + w - lw / 2 - .6), ly + 4, 8, true, '#FFFFFF', 'center');
}
/* ---- rangement automatique des photos : cherche les rangées qui donnent les plus grandes photos ---- */
function arrange(ph, w, h, gap, cap) {
  const n = ph.length; let best = null;
  const go = (i, rows) => {
    if (i === n) {
      const R = rows.length, hm = (h - gap * (R - 1)) / R - cap; if (hm < 12) return; let area = 0, min = 1e9; const hs = rows.map(r => { const sa = r.reduce((s, k) => s + ph[k].r, 0), hh = Math.min(hm, (w - gap * (r.length - 1)) / sa); area += hh * hh * sa; r.forEach(k => { min = Math.min(min, hh * hh * ph[k].r); }); return hh; });
      const ls = rows.map(r => r.length), sc = (area * .4 + min * n * .6) * (1 - .03 * (Math.max(...ls) - Math.min(...ls))); if (!best || sc > best.sc) best = { sc, rows, hs }; return;
    }
    if (rows.length < 4) for (let k = 1; k <= Math.min(5, n - i); k++) go(i + k, [...rows, Array.from({ length: k }, (_, j) => i + j)]);
  };
  go(0, []); return best;
}
function header(o, title, sub, right) {
  o.r(M, 11, IW, 18, C.blue, 3); o.t(title, M + 6, 19.6, 17, true); o.t(sub, M + 6, 25.6, 9.2, false, C.mut); if (right) right(M + IW - 6);
}
async function photosOf(o, ob) {
  const out = [], by = new Map(), add = async (pid, tag, sev, label) => {
    const p = await o.D.photo(pid); if (!p) return; const red = pid.match(/^PHrouge/), k = red ? 'R' + pid : p.key; let e = by.get(k);
    if (!e) { e = { el: p.el, r: p.el.naturalWidth / p.el.naturalHeight, tags: [], labels: [], pid }; by.set(k, e); out.push(e); }
    if (tag && !e.tags.some(t => t[0] === tag)) { e.tags.push([tag, sev]); } if (label && !e.labels.includes(label)) e.labels.push(label);
  };
  for (const pid of (ob.general && ob.general.photoIds) || []) await add(pid, '', '', 'Vue générale');
  for (const [i, d] of ob.disorders.entries()) for (const pid of d.photoIds) {
    if (!/^PHrouge/.test(pid) && d.photoIds.some(q => /^PHrouge/.test(q) && q.includes(pid.slice(2)))) continue; /* la même photo annotée la remplace */
    await add(pid, String(i + 1), d.severity, o.D.typeOf(d.typeId).label);
  }
  return out;
}
async function fiche(o, ob) {
  const D = o.D, d = o.d, s = D.sevOf(ob), ds = ob.disorders, n = ds.length;
  header(o, ob.code, `Façade ${D.face(ob.facade).toLowerCase()}   ·   Niveau ${ob.level}   ·   ${D.kindLabel(ob.kind) || ob.kind}`, xr => { o.chip(n ? `${s}  ${SV[s][2]}` : 'Aucun désordre', xr, 14, s, 11); let x = xr; for (const [t, k] of [['Index', 'I:' + ob.facade], ['Façade', 'E:' + ob.facade], ['Plan', 'P:' + ob.level]]) { const w = o.tw(t, 8.4, true); o.t(t, x, 26.4, 8.4, true, '#4A6FB5', 'right'); lk(o, x - w - 1.5, 22.6, w + 3, 5.6, k); x -= w + 5; } });
  const ph = o.o.photos === false ? [] : await photosOf(o, ob);
  /* hauteur des cartes de désordres */
  const cols = n <= 1 ? 1 : n === 2 || n === 4 ? 2 : 3, gap = 4, cw = (IW - gap * (cols - 1)) / cols;
  const cards = ds.map((x, i) => { const ty = D.typeOf(x.typeId), [fa, su] = split(ty.group), a = o.wrap(ty.label, cw - 24, 9.6, true), cm = net(x.comment), c = cm ? o.wrap(cm, cw - 14, 8.6) : []; return { x, i, a, c, fa, h: 4 + a.length * 4.1 + 4.6 + c.length * 3.7 + 1.6 }; });
  const rows = []; for (let i = 0; i < n; i += cols) rows.push(cards.slice(i, i + cols)); const rh = rows.map(r => Math.max(...r.map(c => c.h)));
  const dn = ds.some(x => D.typeOf(x.typeId).label.trim() === net(ob.description).trim()) ? '' : net(ob.description), desc = dn ? o.wrap(dn, IW - 40, 9) : [], rn = net(ob.recommendation), rec = rn ? o.wrap(rn, IW - 42, 9) : [];
  const fix = 33 + (n ? 8 + rh.reduce((a, b) => a + b + 3, 0) : 0) + (desc.length ? desc.length * 4 + 5 : 0) + (rec.length ? rec.length * 4 + 8 : 0);
  const free = BOT - fix; let lh = Math.min(95, (free - 8) / 2);
  if (ph.length) { let bs = -1; for (let v = 38; v <= 78; v += 4) { const hv = free - v - 8, A = arrange(ph, IW, hv, 4, 5.6); if (!A) break; const ar = A.rows.reduce((t, r, i) => t + A.hs[i] * A.hs[i] * r.reduce((q, k) => q + ph[k].r, 0), 0), sc = ar + v * IW * .28; if (sc > bs) { bs = sc; lh = v; } } }
  let y = 34;
  if (ph.length) { await extract(o, ob, 'plan', M, y, (IW - 5) / 2, lh); await extract(o, ob, 'elev', M + (IW + 5) / 2, y, (IW - 5) / 2, lh); y += lh + 6; }
  if (n) {
    o.t(n === 1 ? 'Désordre constaté' : `Désordres constatés (${n})`, M, y + 3, 11.5, true); y += 6.5;
    rows.forEach((r, k) => { r.forEach((c, j) => { const x = M + j * (cw + gap), sv = SV[c.x.severity]; o.r(x, y, cw, rh[k], C.bg, 2, C.line); o.dot(c.i + 1, x + 5.6, y + 5.8, c.x.severity, 2.9); o.chip(c.x.severity === '?' ? '-' : c.x.severity, x + cw - 3, y + 3, c.x.severity, 9); let yy = y + 6.8; c.a.forEach(l => { o.t(l, x + 11, yy, 9.6, true); yy += 4.1; }); o.t(c.fa, x + 11, yy, 8, false, C.mut); yy += 4.4; c.c.forEach(l => { o.t(l, x + 11, yy, 8.6); yy += 3.7; }); }); y += rh[k] + 3; });
  }
  if (desc.length) { o.t('Observation :', M, y + 4, 9, true); desc.forEach((l, i) => o.t(l, M + 24, y + 4 + i * 4, 9)); y += desc.length * 4 + 5; }
  if (!ph.length) { y += 2; for (const w of ['plan', 'elev']) { await extract(o, ob, w, M, y, IW, lh); y += lh + 5; } }
  else {
    const ph0 = y + 1, hav = BOT - (rec.length ? rec.length * 4 + 8 : 0) - ph0, cap = 5.6, A = arrange(ph, IW, hav, 4, cap);
    const tot = A.hs.reduce((a, b) => a + b + cap, 0) + 4 * (A.rows.length - 1); let yy = ph0 + Math.min(4, Math.max(0, (hav - tot) / 3)); const vg = Math.min(9, 4 + (hav - tot) / (A.rows.length + 1));
    for (const [ri, r] of A.rows.entries()) {
      const hh = A.hs[ri], tw = r.reduce((a, k) => a + ph[k].r * hh, 0), sp = Math.min(12, r.length > 1 ? (IW - tw) / (r.length - 1) : 0); let xx = M + (IW - tw - sp * (r.length - 1)) / 2;
      for (const k of r) { const p = ph[k], w = p.r * hh; d.addImage(await jpeg(o, p, w, hh), 'JPEG', xx, yy, w, hh, undefined, 'FAST'); p.tags.forEach((t, i) => o.dot(t[0], xx + 5 + i * 7.2, yy + 5, t[1], 3.3)); let L = p.labels.length > 1 && p.tags.length ? 'Désordres ' + p.tags.map(t => t[0]).join(', ') : p.labels[0] || ''; while (o.tw(L, 8) > w && L.length > 6) L = L.replace(/…$/, '').slice(0, -2) + '…'; o.t(L, xx + w / 2, yy + hh + 3.7, 8, false, C.mut, 'center'); xx += w + sp; }
      yy += hh + cap + vg;
    }
  }
  if (rec.length) { const h = rec.length * 4 + 4, yy = BOT - h; o.r(M, yy, IW, h, C.blue, 2); o.t('Préconisation', M + 5, yy + 5, 9, true); rec.forEach((l, i) => o.t(l, M + 36, yy + 5 + i * 4, 9)); }
}
/* ---- synthèse d'une façade ---- */
function bar(o, x, y, w, h, cnt, max) { let xx = x; for (const k of 'DCBA') if (cnt[k]) { const ww = w * cnt[k] / max; o.r(xx, y, Math.max(.4, ww - .3), h, SV[k][0]); if (ww > 5) o.t(cnt[k], xx + ww / 2, y + h / 2 + 1.1, 8, true, SV[k][1], 'center'); xx += ww; } return xx; }
function synth(o, f, all, pageOf) {
  const D = o.D, L = all.filter(x => x.facade === f.code), dis = L.flatMap(x => x.disorders.map(d => ({ o: x, d }))), lv = D.levels.filter(l => L.some(x => x.level === l.code)).map(l => l.code);
  const zero = () => ({ A: 0, B: 0, C: 0, D: 0, '?': 0 }), wd = L.filter(x => x.disorders.length), sev = zero(); L.forEach(x => sev[D.sevOf(x)]++);
  header(o, 'Synthèse de la façade ' + f.label.toLowerCase(), `Niveaux ${lv[0]} à ${lv[lv.length - 1]}   ·   ${L.length} fiches`, xr => { o.t('Voir la façade', xr, 18.6, 9, true, '#4A6FB5', 'right'); lk(o, xr - 28, 13.5, 30, 7, 'E:' + f.code); o.t('Index', xr, 25.4, 9, true, '#4A6FB5', 'right'); lk(o, xr - 28, 21, 30, 6.5, 'I:' + f.code); });
  let y = 34; const T = [[L.length, 'fiches relevées'], [wd.length, 'fiches avec désordre'], [dis.length, 'désordres recensés'], [sev.C + sev.D, 'fiches en gravité C ou D']];
  T.forEach((t, i) => { const w = (IW - 12) / 4, x = M + i * (w + 4); o.r(x, y, w, 18, [C.blue, '#E3F3EE', '#F0EBF9', '#FCE9E3'][i], 2.5); o.t(t[0], x + 5, y + 9.4, 18, true); o.t(t[1], x + 5, y + 14.6, 8.4, false, C.mut); }); y += 24;
  /* étages (gauche) / familles (droite) */
  const hw = (IW - 10) / 2, y0 = y; o.t('Désordres par étage', M, y + 3, 11.5, true); y += 7;
  const pl = lv.slice().reverse().map(c => { const z = zero(); dis.filter(q => q.o.level === c).forEach(q => z[q.d.severity]++); return [c, z, z.A + z.B + z.C + z.D + z['?']]; }), mx = Math.max(1, ...pl.map(p => p[2]));
  pl.forEach(p => { o.t(p[0], M, y + 4.2, 9, true, C.mut); if (p[2]) { const e = bar(o, M + 11, y, hw - 22, 5.8, p[1], mx); o.t(p[2], e + 1.6, y + 4.2, 9, true); } else o.t('0', M + 11, y + 4.2, 9, false, C.mut); y += 8.4; });
  const yl = y; y = y0; const xr = M + hw + 10; o.t('Désordres par famille', xr, y + 3, 11.5, true); y += 7;
  const fam = {}; dis.forEach(q => { const k = split(D.typeOf(q.d.typeId).group)[0]; fam[k] = (fam[k] || 0) + 1; }); const fl = Object.entries(fam).sort((a, b) => b[1] - a[1]), fm = Math.max(1, ...fl.map(v => v[1]));
  fl.forEach(([k, v]) => { o.t(k, xr, y + 3, 9); o.r(xr, y + 4.6, (hw - 12) * v / fm, 4.6, FAM[k] || '#E3E8EE', 1); o.t(v, xr + (hw - 12) * v / fm + 1.6, y + 8.2, 9, true); y += 13.4; });
  y = Math.max(y, yl) + 1; let lx = M; for (const k of 'DCBA') { o.r(lx, y, 4, 3.4, SV[k][0], .8); const tx = `${k} ${SV[k][2]}`; o.t(tx, lx + 5.4, y + 2.8, 8.4, false, C.mut); lx += o.tw(tx, 8.4) + 12; } y += 9;
  /* types */
  const ty = {}; dis.forEach(q => { const k = q.d.typeId; (ty[k] = ty[k] || zero())[q.d.severity]++; }); const tl = Object.entries(ty).map(([k, z]) => [D.typeOf(k).label, z, z.A + z.B + z.C + z.D + z['?']]).sort((a, b) => b[2] - a[2])  .slice(0, 10), tm = Math.max(1, ...tl.map(v => v[2]));
  if (tl.length) { o.t('Désordres les plus fréquents', M, y + 3, 11.5, true); y += 7; tl.forEach(v => { let s = v[0]; while (o.tw(s, 9) > 76) s = s.replace(/…$/, '').slice(0, -2) + '…'; o.t(s, M + 78, y + 4, 9, false, C.navy, 'right'); const e = bar(o, M + 81, y, IW - 93, 5.4, v[1], tm); o.t(v[2], e + 1.6, y + 4, 9, true); y += 7.8; }); y += 5; }
  const note = D.note && D.note(f, L); if (note) o.t(note, M, BOT - 2, 8.4, false, C.mut);
}
/* ---- index d'une façade : toutes les fiches, par étage, avec la page ---- */
function index(o, f, all, pageOf) {
  const D = o.D, L = all.filter(x => x.facade === f.code), lv = D.levels.map(l => l.code).filter(c => L.some(x => x.level === c)), cols = 7, x0 = M + 13, w = (IW - 13) / cols;
  const nr = lv.reduce((a, c) => a + Math.ceil(L.filter(x => x.level === c).length / cols), 0), rh = Math.min(7.2, (BOT - 46 - lv.length * 2.6) / nr); let y = 34;
  header(o, 'Index de la façade ' + f.label.toLowerCase(), 'Numéro de page de chaque fiche, par étage', xr => { o.t('Voir la façade', xr, 21, 9, true, '#4A6FB5', 'right'); lk(o, xr - 28, 16, 30, 8, 'E:' + f.code); });
  let lx = M; for (const k of 'DCBA?') { o.r(lx, y, 4, 3.4, SV[k][0], .8); const tx = k === '?' ? 'Aucun désordre relevé' : `${k} ${SV[k][2]}`; o.t(tx, lx + 5.4, y + 2.8, 8.4, false, C.mut); lx += o.tw(tx, 8.4) + 12; } y += 8;
  for (const c of lv) {
    o.t(c, M, y + rh * .62, 10, true); const q = L.filter(x => x.level === c); q.forEach((a, i) => { const x = x0 + (i % cols) * w, yy = y + Math.floor(i / cols) * rh, sv = SV[D.sevOf(a)], pg = pageOf.get(a.id); o.r(x, yy, w - 1.6, rh - 1.2, sv[0], 1); const ty = yy + (rh - 1.2) / 2 + 1.05; o.t(a.code.split('-').slice(2).join('-'), x + 1.6, ty, 7.8, true, sv[1]); if (pg) { o.t('p. ' + pg, x + w - 3, ty, 7.8, false, sv[1], 'right'); lk(o, x, yy, w - 1.6, rh - 1.2, 'D:' + a.id); } });
    y += Math.ceil(q.length / cols) * rh + 2.6;
  }
}
/* ---- page de garde, présentation, sommaire ---- */
const BLEU = '#273583';
function para(o, txt, x, y, w, sz, col) { for (const l of String(txt || '').split(/\n+/)) for (const q of o.wrap(l, w - 2, sz)) { o.t(q, x, y, sz, false, col || C.navy); y += sz * PT * 1.42; } return y; }
const nomProjet = p => { const m = String(p || '').match(/^(\d{5,})\s*[-–]?\s*(.+)$/); return m ? [m[2], m[1]] : [p, '']; };
async function garde(o, all, faces, titre) {
  const D = o.D, d = o.d, I = D.info || {}, [nom, ref] = nomProjet(D.project), logo = D.logo && await D.logo();
  if (logo) { const r = logo.naturalWidth / logo.naturalHeight; let h = 17, w = h * r; if (w > 62) { w = 62; h = w / r; } const c = document.createElement('canvas'); c.width = Math.min(1000, logo.naturalWidth || 800); c.height = Math.round(c.width / r); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(logo, 0, 0, c.width, c.height); d.addImage(c.toDataURL('image/png'), 'PNG', M, 14, w, h); } else o.t(D.company, M, 24, 15, true, BLEU);
  o.r(M, 46, 1.6, 36, BLEU); o.t(I.titre || 'Diagnostic des façades', M + 7, 52, 13, false, BLEU); let sz = 34; while (o.tw(nom, sz, true) > IW - 8 && sz > 16) sz--; o.t(nom, M + 7, 67, sz, true, BLEU); o.t(titre, M + 7, 79.5, 15, false, C.mut);
  const cov = D.cover && await D.cover(); let y = 204;
  if (cov) { const h = Math.min(141, W * cov.naturalHeight / cov.naturalWidth), y0 = 85, c = document.createElement('canvas'); c.width = Math.min(1800, cov.naturalWidth); c.height = Math.round(c.width * h / W); const x = c.getContext('2d'), k = c.width / cov.naturalWidth, hh = cov.naturalHeight * k; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(cov, 0, (c.height - hh) / 2, c.width, hh);
    for (const [p, q] of [[0, c.height * .07], [c.height, c.height * .93]]) { const g1 = x.createLinearGradient(0, p, 0, q); g1.addColorStop(0, '#fff'); g1.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g1; x.fillRect(0, Math.min(p, q), c.width, Math.abs(p - q)); }
    d.addImage(c.toDataURL('image/jpeg', .84), 'JPEG', 0, y0, W, h, undefined, 'FAST'); if (I.coverCredit) o.t(I.coverCredit, W - M, y0 + h + 1.5, 7, false, C.mut, 'right'); y = Math.max(226, y0 + h + 5); }
  else { const f = faces.slice().sort((p, q) => all.filter(z => z.facade === q.code).length - all.filter(z => z.facade === p.code).length)[0], im = f && await cadre(o, 'elev', f.code, all.filter(q => q.facade === f.code && q.elev)); if (im) { let w = IW, h = w / im.r; if (h > 98) { h = 98; w = h * im.r; } d.addImage(im.u, 'JPEG', M + (IW - w) / 2, 92, w, h, undefined, 'FAST'); } }
  const R = [['Maître d’ouvrage', I.client], ['Adresse', I.address], ['Affaire', I.reference || ref], ['Relevé', I.inspectors], ['Rédaction', I.author], ['Édition', D.date || new Date().toLocaleDateString('fr-FR')]].filter(r => r[1]);
  for (const [k, v] of R) { o.t(k, M + 2, y + 5.2, 10, false, C.mut); o.wrap(v, IW - 52, 10.5, true).slice(0, 2).forEach((l, i) => o.t(l, M + 48, y + 5.2 + i * 4.6, 10.5, true)); y += 8.4; d.setDrawColor(C.line); d.setLineWidth(.25); d.line(M, y, M + IW, y); }
}
function presentation(o, all, complet) {
  const D = o.D, I = D.info || {}; header(o, 'Présentation', 'Le diagnostic et la façon de lire ce rapport'); let y = 38; const H2 = t => { o.t(t, M, y, 12.5, true, BLEU); y += 6; };
  if (I.mission || I.building || I.methodology) { H2('La mission'); for (const t of [I.mission, I.building, I.methodology]) if (t) y = para(o, t, M, y, IW, 9.8) + 1.6; y += 4; }
  H2('Le code d’une pastille'); y = para(o, 'Chaque châssis est identifié par une pastille unique. La même pastille renvoie à la même fiche sur le plan, sur la façade et dans ce rapport.', M, y, IW, 9.8) + 1;
  const ex = all.find(q => /^O-N05-OA-084$/.test(q.code)) || all.find(q => q.disorders.length) || all[0], pt = ex.code.split('-'); if (pt.length === 4) { const B = [['Façade', pt[0], D.face(ex.facade)], ['Niveau', pt[1], 'Étage ' + (+pt[1].replace(/\D/g, '') || 'rez-de-chaussée')], ['Type', pt[2], D.kindLabel(ex.kind) || ex.kind], ['Numéro', pt[3], 'Trame de la façade']], w = (IW - 12) / 4; B.forEach((b, i) => { const x = M + i * (w + 4); o.r(x, y, w, 23, C.blue, 2.5); o.t(b[0], x + w / 2, y + 5.4, 8.6, false, C.mut, 'center'); o.t(b[1], x + w / 2, y + 13.6, 17, true, BLEU, 'center'); o.t(b[2], x + w / 2, y + 19.6, 8.8, false, C.navy, 'center'); }); y += 27; }
  const kinds = [...new Set(all.map(q => q.kind))].map(k => `${k} : ${(D.kindLabel(k) || k).toLowerCase()}`).join('   ·   '); y = para(o, kinds, M, y + 1, IW, 8, C.mut) + 5;
  H2('Les indices de gravité'); y = para(o, 'Chaque désordre a son indice. La pastille prend la couleur de l’indice le plus élevé.', M, y, IW, 9.8) + 1; for (const k of 'DCBA') { const l = o.wrap((D.sevDesc || {})[k] || '', IW - 48, 9.6), h = Math.max(8.6, l.length * 4.4 + 4); o.r(M, y, 40, h, SV[k][0], 2); o.t(`${k}   ${SV[k][2]}`, M + 5, y + h / 2 + 1.3, 10.5, true, SV[k][1]); l.forEach((q, i) => o.t(q, M + 45, y + h / 2 + 1.3 - (l.length - 1) * 2.2 + i * 4.4, 9.6)); y += h + 1.8; } y += 5;
  H2('Se déplacer dans le PDF'); for (const t of [complet ? 'Sur un plan ou une façade, cliquer sur une pastille ouvre sa fiche.' : 'Sur un plan ou une façade, cliquer sur une pastille ouvre ses désordres.', complet ? 'Sur une fiche, « Plan », « Façade » et « Index » ramènent au dessin ou à la liste.' : 'Dans la liste, « plan » et « façade » ramènent au dessin.', 'En haut des dessins, les boutons passent d’une façade ou d’un étage à l’autre.']) { o.d.setFillColor(BLEU); o.d.circle(M + 1.5, y - 1.2, .8, 'F'); y = para(o, t, M + 5, y, IW - 5, 9.8) + .8; }
}
function sommaire(o, all, faces, lvls, to, complet) {
  const D = o.D; header(o, 'Sommaire', 'Cliquer sur une ligne pour y aller'); let y = 38; const pg = k => (to.get(k) || [0])[0];
  const row = (t, k, sub) => { const n = pg(k); if (!n) return; o.t(t, M + (sub ? 8 : 0), y + 4.6, sub ? 10.4 : 11.6, !sub, sub ? C.navy : BLEU); o.t(n, M + IW, y + 4.6, 10.4, true, C.navy, 'right'); const a = M + (sub ? 8 : 0) + o.tw(t, sub ? 10.4 : 11.6, !sub) + 3, b = M + IW - 9; o.d.setDrawColor('#C5CFDD'); o.d.setLineWidth(.2); o.d.setLineDashPattern([.5, 1.2], 0); if (b > a) o.d.line(a, y + 4.4, b, y + 4.4); o.d.setLineDashPattern([], 0); lk(o, M, y, IW, 6.6, k); y += sub ? 6.4 : 8; }, tit = t => { y += 3; o.t(t, M, y + 4.6, 11.6, true, BLEU); y += 7.4; };
  row('Présentation', 'X:pre'); row('Synthèse', 'X:syn'); if (pg('E:' + faces[0].code) && (complet ? to.has('E:' + faces[0].code) : true)) { tit('Façades avec les pastilles'); for (const f of faces) row('Façade ' + f.label.toLowerCase(), 'E:' + f.code, 1); }
  if (pg('P:' + lvls[0])) { tit('Plans avec les pastilles'); const w = IW / 6; lvls.forEach((l, i) => { const x = M + (i % 6) * w, yy = y + Math.floor(i / 6) * 9; o.r(x, yy, w - 2.5, 7, C.blue, 1.6); o.t(l, x + 3, yy + 4.8, 9.8, true, BLEU); o.t('p. ' + pg('P:' + l), x + w - 5, yy + 4.8, 8.8, false, C.mut, 'right'); lk(o, x, yy, w - 2.5, 7, 'P:' + l); }); y += Math.ceil(lvls.length / 6) * 9; }
  tit(complet ? 'Fiches, une par page' : 'Liste des désordres'); for (const f of faces) { const L = all.filter(q => q.facade === f.code), n = L.reduce((q, z) => q + z.disorders.length, 0); if (complet) row(`Façade ${f.label.toLowerCase()} : synthèse, index et fiches (${n} désordres)`, 'S:' + f.code, 1); else { const l0 = lvls.find(l => to.has('L:' + f.code + l)); if (l0) row(`Façade ${f.label.toLowerCase()} (${n} désordres)`, 'L:' + f.code + l0, 1); } }
  /* familles */
  const fam = {}; all.forEach(q => q.disorders.forEach(e => { const t = D.typeOf(e.typeId), k = split(t.group)[0]; ((fam[k] = fam[k] || {})[t.label] = (fam[k][t.label] || 0) + 1); })); const T = Object.entries(fam).map(([k, v]) => [k, Object.entries(v).sort((p, q) => q[1] - p[1]), Object.values(v).reduce((p, q) => p + q, 0)]).sort((p, q) => q[2] - p[2]);
  y += 5; o.t('Les familles de désordres', M, y + 4.6, 11.6, true, BLEU); y += 8.4; for (const [k, v, n] of T) { const l = o.wrap(v.map(e => e[0]).join(', '), IW - 68, 8.8), h = Math.max(7.6, l.length * 3.9 + 3.4); if (y + h > BOT) break; o.r(M, y, 60, h, FAM[k] || '#E3E8EE', 1.8); o.t(k, M + 3.5, y + h / 2 + 1.2, 9.2, true); o.t(n, M + 57, y + h / 2 + 1.2, 9.2, true, C.navy, 'right'); l.forEach((q, i) => o.t(q, M + 64, y + h / 2 + 1.2 - (l.length - 1) * 1.95 + i * 3.9, 8.8)); y += h + 1.6; }
}
async function debut(o, all, faces, lvls, reg, out, dry, titre, complet) {
  if (!dry) await garde(o, all, faces, titre); out.push(['Page de garde', 1, 0]); o.page(); reg('X:pre', o.n, 0); out.push(['Présentation', o.n, 0]); if (!dry) presentation(o, all, complet); o.page(); const ns = o.n; reg('X:som', ns, 0); out.push(['Sommaire', ns, 0]); o.page(); return ns;
}
function finSommaire(o, ns, all, faces, lvls, to, complet) { const n = o.n; o.n = ns; o.d.setPage(ns); sommaire(o, all, faces, lvls, to, complet); o.n = n; }

/* ---- rapport complet : synthèse, plans, puis par façade : synthèse, index, dessin, une fiche par page ---- */
function pied(o, big) {
  const d = o.d, N = o.n, D = o.D; for (let p = 2; p <= N; p++) { d.setPage(p); const b = big.has(p), w = b ? 420 : W, h = b ? 297 : H; d.setDrawColor(C.line); d.setLineWidth(.25); d.line(M, h - 12.5, w - M, h - 12.5); o.t(D.company, M, h - 8, 8, false, C.mut); o.t(D.project, w / 2, h - 8, 8, false, C.mut, 'center'); o.t(`Page ${p} / ${N}`, w - M, h - 8, 8.6, true, C.navy, 'right'); }
}
function lier(o, to) { let n = 0; for (const [p, x, y, w, h, k] of o.links) { const q = to.get(k); if (!q) continue; o.d.setPage(p); o.d.link(x, y, w, h, q[1] > 40 ? { pageNumber: q[0], magFactor: 'XYZ', top: q[1] - 6 } : { pageNumber: q[0], magFactor: 'Fit' }); n++; } return n; }
function signets(o, out, titre) { let par = null; for (const [t, p, k] of out) { const n = o.d.outline.add(k ? par : null, t, { pageNumber: p }); if (!k) par = n; } o.d.setProperties({ title: titre, author: o.D.company }); o.d.setDisplayMode('fullpage', 'single', 'UseOutlines'); }
async function build(D, opt) {
  const P = opt.progress || (() => {}), all = D.list, solo = x => x.disorders.length || (x.general && x.general.photoIds.length) || x.description, tot = all.filter(solo).length;
  const faces = D.facades.filter(f => all.some(x => x.facade === f.code)), lvls = D.levels.map(l => l.code).filter(c => all.some(x => x.level === c));
  const run = async (pageOf, dry) => {
    const o = new Out(D, opt), to = new Map(), out = [], big = new Set(), pages = new Map(), reg = (k, n) => to.set(k, [n || o.n, 0]), a3 = () => { o.d.addPage('a3', 'landscape'); o.n++; big.add(o.n); }; let done = 0;
    const ns = await debut(o, all, faces, lvls, reg, out, dry, 'Rapport complet', true); reg('X:syn'); out.push(['Synthèse', o.n, 0]); if (!dry) synGen(o, all, faces, lvls, 'Synthèse du diagnostic');
    if (opt.elevs !== false) for (const f of faces) { a3(); reg('E:' + f.code); if (f === faces[0]) out.push(['Tout le bâtiment : façades', o.n, 0]); out.push(['Façade ' + f.label, o.n, 1]); if (!dry) await planche(o, 'elev', f.code, all, faces, lvls, 'sa fiche'); }
    if (opt.plans !== false) for (const l of lvls) { a3(); reg('P:' + l); if (l === lvls[0]) out.push(['Tout le bâtiment : plans', o.n, 0]); out.push(['Plan ' + l, o.n, 1]); if (!dry) await planche(o, 'plan', l, all, faces, lvls, 'sa fiche'); }
    for (const f of faces) {
      const L = all.filter(x => x.facade === f.code); o.page(); reg('S:' + f.code); out.push(['Fiches façade ' + f.label.toLowerCase(), o.n, 0]); if (!dry) synth(o, f, all, pageOf);
      o.page(); reg('I:' + f.code); const pi = o.n; for (const l of lvls) reg('L:' + f.code + l); out.push(['Index', o.n, 1]); if (!dry) index(o, f, all, pageOf);
      if (opt.elevs === false) reg('E:' + f.code);
      let lv = ''; for (const ob of L.filter(solo)) { o.page(); reg('D:' + ob.id); pages.set(ob.id, o.n); if (lv !== ob.level) { lv = ob.level; out.push(['Niveau ' + lv, o.n, 1]); } if (!dry) { await fiche(o, ob); P(++done, tot); } }
      L.filter(x => !solo(x)).forEach(x => pages.set(x.id, -pi));
    }
    if (!dry) finSommaire(o, ns, all, faces, lvls, to, true); return { o, to, out, big, pages };
  };
  const a = await run(new Map(), true), { o, to, out, big, pages } = await run(new Map([...a.pages].filter(([, v]) => v > 0)), false);
  pied(o, big); const nl = lier(o, to); signets(o, out, D.project); return { doc: o.d, pages, count: o.n, outline: out, links: nl };
}

/* ============ Rapport express cliquable : synthèse, façades et plans avec pastilles, liste des désordres ============ */
const FACETXT = 'Façades', ETXT = 'Étages';
function lk(o, x, y, w, h, key) { o.links.push([o.n, x, y, w, h, key]); }
function btn(o, txt, x, y, key, on, sz) { sz = sz || 9; const w = o.tw(txt, sz, true) + 5, h = 6; o.r(x, y, w, h, on ? '#213350' : '#FFFFFF', 2, on ? null : '#B9C6DA'); o.t(txt, x + w / 2, y + 4.2, sz, true, on ? '#FFFFFF' : C.navy, 'center'); if (!on) lk(o, x, y, w, h, key); return w + 1.6; }
async function cadre(o, which, key, pins) { /* recadre le plan : enlève le blanc autour */
  const im = await o.D.docImg(which, key); if (!im) return null;
  const w = 400, h = Math.round(w * im.naturalHeight / im.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
  const a = x.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4; if (a[k] + a[k + 1] + a[k + 2] < 690) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; } }
  let b = [x0 / w, y0 / h, (x1 + 1) / w, (y1 + 1) / h];
  if (pins.length) { const X = pins.map(p => p[which].x), Y = pins.map(p => p[which].y), m = .1, g = [Math.min(...X) - m, Math.min(...Y) - m, Math.max(...X) + m, Math.max(...Y) + m]; const need = (lo, hi, a0, a1) => { const min = (hi - lo) * .6; if (a1 - a0 < min) { const q = (min - a1 + a0) / 2; a0 -= q; a1 += q; if (a0 < lo) { a1 += lo - a0; a0 = lo; } if (a1 > hi) { a0 -= a1 - hi; a1 = hi; } } return [Math.max(lo, a0), Math.min(hi, a1)]; }; const [p0, p1] = need(b[0], b[2], g[0], g[2]), [q0, q1] = need(b[1], b[3], g[1], g[3]); b = [p0, q0, p1, q1]; }
  b = [Math.max(0, b[0] - .006), Math.max(0, b[1] - .006), Math.min(1, b[2] + .006), Math.min(1, b[3] + .006)];
  const W0 = im.naturalWidth, H0 = im.naturalHeight, sx = b[0] * W0, sy = b[1] * H0, sw = (b[2] - b[0]) * W0, sh = (b[3] - b[1]) * H0, cv = document.createElement('canvas'); cv.width = Math.round(sw); cv.height = Math.round(sh); const z = cv.getContext('2d'); z.fillStyle = '#fff'; z.fillRect(0, 0, cv.width, cv.height); z.globalAlpha = which === 'elev' ? .55 : .75; z.drawImage(im, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
  return { u: cv.toDataURL('image/jpeg', .86), r: sw / sh, b };
}
function navA3(o, D, faces, lvls, cur) {
  let x = 12; x += btn(o, 'Sommaire', x, 21, 'X:som', false); x += btn(o, 'Synthèse', x, 21, 'X:syn', false) + 5; o.t(FACETXT, x, 25.2, 8.6, false, C.mut); x += 14.5; for (const f of faces) x += btn(o, f.label, x, 21, 'E:' + f.code, cur === 'E:' + f.code); x += 5; o.t(ETXT, x, 25.2, 8.6, false, C.mut); x += 13; for (const l of lvls) x += btn(o, l, x, 21, 'P:' + l, cur === 'P:' + l);
  let xr = 408; for (const k of '?ABCD') { const tx = k === '?' ? 'Aucun désordre' : `${k} ${SV[k][2]}`; xr -= o.tw(tx, 8.4); o.t(tx, xr, 25.2, 8.4, false, C.mut); xr -= 5.4; o.r(xr, 22, 4, 4, SV[k][0], .8, '#7D8CA3'); xr -= 5; }
}
async function planche(o, which, key, all, faces, lvls, quoi) {
  const D = o.D, L = all.filter(x => (which === 'plan' ? x.level : x.facade) === key && x[which]), nd = L.reduce((a, x) => a + x.disorders.length, 0), PW = 420, PH = 297, d = o.d;
  o.t(which === 'plan' ? 'Plan du niveau ' + key : 'Façade ' + D.face(key).toLowerCase(), 12, 16, 18, true); o.t(`${L.length} fiches   ·   ${nd} désordres   ·   cliquer sur une pastille pour ouvrir ${quoi || 'ses désordres'}`, 408, 15.4, 9.6, false, C.mut, 'right');
  navA3(o, D, faces, lvls, (which === 'plan' ? 'P:' : 'E:') + key);
  const im = await cadre(o, which, key, L); if (!im) return; const aw = PW - 24, ah = PH - 32 - 14; let w = aw, h = w / im.r; if (h > ah) { h = ah; w = h * im.r; } const x0 = 12 + (aw - w) / 2, y0 = 31 + (ah - h) / 2;
  d.addImage(im.u, 'JPEG', x0, y0, w, h, undefined, 'FAST');
  const pos = L.map(ob => ({ ob, s: D.sevOf(ob), x: x0 + (ob[which].x - im.b[0]) / (im.b[2] - im.b[0]) * w, y: y0 + (ob[which].y - im.b[1]) / (im.b[3] - im.b[1]) * h })).sort((a, b) => RK[a.s] - RK[b.s]);
  /* étiquette écartée de la fenêtre et reliée par un fil : code complet (plan), étage + numéro (façade) */
  const cut = c => { const t = c.split('-'); return t.length > 2 ? [t.slice(0, 2).join('-'), t.slice(2).join('-')] : [c, '']; }, lab = new Map(pos.map(p => [p, which === 'elev' ? [p.ob.level, String(p.ob.num)] : cut(p.ob.code)]));
  const fs = which === 'elev' ? 6.6 : 6.4, pw = Math.max(0, ...pos.map(p => Math.max(o.tw(lab.get(p)[0], fs, true), o.tw(lab.get(p)[1], fs, true)))) + 1.6, lh = fs * PT * 1.05, ph = lh * 2 + 1;
  const cx = pos.reduce((q, p) => q + p.x, 0) / (pos.length || 1), cy = pos.reduce((q, p) => q + p.y, 0) / (pos.length || 1);
  for (const p of pos) { p.ax = p.x; p.ay = p.y; }
  const col = pos.map(p => Math.min(99, ...pos.filter(q => q !== p && Math.abs(q.ax - p.ax) < 2 && Math.abs(q.ay - p.ay) > 5).map(q => Math.abs(q.ay - p.ay)))).sort((x, y) => x - y), pas = col[Math.floor(col.length / 2)] || 12;
  for (const p of pos) {
    if (which === 'elev') { p.y = p.ay - Math.max(ph / 2 + 1.6, Math.min(8, pas * .53)); continue; }
    const v = pos.filter(q => q !== p).map(q => [Math.hypot(q.ax - p.ax, q.ay - p.ay), q]).sort((x, y) => x[0] - y[0]).slice(0, 3).filter(q => q[0] < 45).map(q => q[1]); let nx = 0, ny = -1;
    if (v.length) { let xx = 0, xy = 0, yy = 0; for (const q of v) { const e = q.ax - p.ax, g2 = q.ay - p.ay, l = Math.hypot(e, g2) || 1; xx += e * e / l / l; xy += e * g2 / l / l; yy += g2 * g2 / l / l; } const t = .5 * Math.atan2(2 * xy, xx - yy); nx = -Math.sin(t); ny = Math.cos(t); }
    if (nx * (cx - p.ax) + ny * (cy - p.ay) < 0) { nx = -nx; ny = -ny; } const L = Math.abs(nx) * pw / 2 + Math.abs(ny) * ph / 2 + 5.2; p.x = p.ax + nx * L; p.y = p.ay + ny * L;
  }
  const mx = 1, my = .7; for (let t = 0; t < 80; t++) { let mv = false; for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) { const p = pos[i], q = pos[j], ex = pw + mx - Math.abs(p.x - q.x), ey = ph + my - Math.abs(p.y - q.y); if (ex > .02 && ey > .02) { mv = true; if (ex < ey) { const g3 = (p.x <= q.x ? 1 : -1) * ex / 2; p.x -= g3; q.x += g3; } else { const g3 = (p.y <= q.y ? 1 : -1) * ey / 2; p.y -= g3; q.y += g3; } } } if (!mv) break; }
  d.setLineWidth(.28); for (const p of pos) { d.setDrawColor(p.ob.disorders.length ? '#213350' : '#8D9BAE'); d.line(p.ax, p.ay, p.x, p.y); }
  for (const p of pos) { d.setLineWidth(.25); d.setDrawColor('#213350'); d.setFillColor(SV[p.s][0]); d.circle(p.ax, p.ay, .85, 'FD'); }
  for (const p of pos) { const z = p.ob.disorders.length, [l1, l2] = lab.get(p), c = z ? SV[p.s][1] : C.mut; d.setLineWidth(.22); d.setDrawColor(z ? '#213350' : '#9AA7B8'); d.setFillColor(SV[p.s][0]); d.roundedRect(p.x - pw / 2, p.y - ph / 2, pw, ph, 1.1, 1.1, 'FD'); if (l2) { o.t(l1, p.x, p.y - .3, fs, true, c, 'center'); o.t(l2, p.x, p.y + lh - .35, fs, true, c, 'center'); } else o.t(l1, p.x, p.y + fs * PT * .36, fs, true, c, 'center'); lk(o, p.x - pw / 2, p.y - ph / 2, pw, ph, 'D:' + p.ob.id); }
}
function synGen(o, all, faces, lvls, titre) {
  const D = o.D, dis = all.flatMap(x => x.disorders.map(d => ({ o: x, d }))), sev = { A: 0, B: 0, C: 0, D: 0, '?': 0 }; all.forEach(x => sev[D.sevOf(x)]++);
  header(o, titre || 'Rapport express', `${D.project}   ·   ${D.sub || 'Diagnostic des façades'}`); let y = 34;
  [[all.length, 'fiches relevées'], [all.filter(x => x.disorders.length).length, 'fiches avec désordre'], [dis.length, 'désordres recensés'], [sev.C + sev.D, 'fiches en gravité C ou D']].forEach((t, i) => { const w = (IW - 12) / 4, x = M + i * (w + 4); o.r(x, y, w, 18, [C.blue, '#E3F3EE', '#F0EBF9', '#FCE9E3'][i], 2.5); o.t(t[0], x + 5, y + 9.4, 18, true); o.t(t[1], x + 5, y + 14.6, 8.4, false, C.mut); }); y += 25;
  o.t('Où sont les désordres ?', M, y + 3, 12.5, true); o.t('Cliquer sur une façade, un étage ou une case.', M + IW, y + 3, 8.6, false, C.mut, 'right'); y += 7;
  const lw = 24, cw = (IW - lw) / faces.length, ch = 8.6; faces.forEach((f, i) => { const x = M + lw + i * cw; o.r(x + .6, y, cw - 1.2, 8.4, C.navy, 1.8); o.t('Façade ' + f.label.toLowerCase(), x + cw / 2, y + 5.6, 9.6, true, '#FFFFFF', 'center'); lk(o, x, y, cw, 8.4, 'E:' + f.code); }); y += 9.6;
  for (const l of lvls.slice().reverse()) { o.r(M, y, lw - 1.4, ch - 1, C.navy, 1.8); o.t(l, M + (lw - 1.4) / 2, y + 5.1, 9.6, true, '#FFFFFF', 'center'); lk(o, M, y, lw - 1.4, ch - 1, 'P:' + l);
    faces.forEach((f, i) => { const x = M + lw + i * cw, q = all.filter(a => a.level === l && a.facade === f.code), n = q.reduce((a, b) => a + b.disorders.length, 0), s = q.reduce((a, b) => RK[D.sevOf(b)] > RK[a] ? D.sevOf(b) : a, '?'), c = {}; q.forEach(b => b.disorders.forEach(e => { c[e.severity] = (c[e.severity] || 0) + 1; })); if (!q.length) { o.t('-', x + cw / 2, y + 5, 9, false, '#A9B4C3', 'center'); return; } o.r(x + .6, y, cw - 1.2, ch - 1, n ? '#FFFFFF' : '#F1F4F8', 1.5, '#D5DDE8'); if (!n) { o.t('aucun désordre', x + cw / 2, y + 5, 8, false, C.mut, 'center'); return; } o.t(n, x + 9, y + 5.2, 10, true, C.navy, 'right'); let bx = x + 11, tot = cw - 14; for (const k of 'DCBA') if (c[k]) { const w = tot * c[k] / n; o.r(bx, y + 2, Math.max(.5, w - .3), ch - 5, SV[k][0]); bx += w; } lk(o, x + .6, y, cw - 1.2, ch - 1, 'L:' + f.code + l); }); y += ch; }
  y += 2; let lx = M + lw; for (const k of 'DCBA') { o.r(lx, y, 4, 3.4, SV[k][0], .8); const tx = `${k} ${SV[k][2]}`; o.t(tx, lx + 5.4, y + 2.8, 8.4, false, C.mut); lx += o.tw(tx, 8.4) + 12; } y += 10;
  const ty = {}; dis.forEach(q => { const k = q.d.typeId; (ty[k] = ty[k] || { A: 0, B: 0, C: 0, D: 0, '?': 0 })[q.d.severity]++; }); const tl = Object.entries(ty).map(([k, z]) => [D.typeOf(k).label, z, z.A + z.B + z.C + z.D + z['?']]).sort((a, b) => b[2] - a[2]).slice(0, 8);
  o.t('Désordres les plus fréquents', M, y + 3, 12.5, true); y += 7.5; tl.forEach(v => { let s = v[0]; while (o.tw(s, 9) > 72) s = s.replace(/…$/, '').slice(0, -2) + '…'; o.t(s, M + 74, y + 4, 9, false, C.navy, 'right'); const e = bar(o, M + 77, y, IW - 89, 5.2, v[1], tl[0][2]); o.t(v[2], e + 1.6, y + 4, 9, true); y += 7.2; });
  const ns = faces.map(f => [f, D.note && D.note(f, all.filter(x => x.facade === f.code))]).filter(n => n[1]); ns.forEach(([f, n], i) => o.t(`Façade ${f.label.toLowerCase()} : ${n.charAt(0).toLowerCase() + n.slice(1)}`, M, BOT - 2 - i * 4, 8.4, false, C.mut));
}
function liste(o, all, faces, lvls, reg) {
  const D = o.D; for (const f of faces) {
    const L = all.filter(x => x.facade === f.code && x.disorders.length); if (!L.length) continue; let y = 0, lv = '';
    const top = () => { o.page(); header(o, 'Désordres de la façade ' + f.label.toLowerCase(), 'Un clic sur « plan » ou « façade » ramène à la pastille', xr => { o.t('Synthèse', xr, 21, 9, true, '#4A6FB5', 'right'); lk(o, xr - 18, 16, 20, 8, 'X:syn'); }); y = 34; };
    top(); for (const l of lvls) { const Q = L.filter(x => x.level === l); if (!Q.length) continue; if (y + 24 > BOT) top(); reg('L:' + f.code + l, o.n, y); o.r(M, y, IW, 7, C.blue, 1.5); o.t('Niveau ' + l, M + 4, y + 4.9, 10, true); o.t(`${Q.reduce((a, b) => a + b.disorders.length, 0)} désordres`, M + IW - 4, y + 4.9, 8.6, false, C.mut, 'right'); y += 9;
      for (const ob of Q) { const rows = ob.disorders.map(q => { const c = net(q.comment); return [q, o.wrap(D.typeOf(q.typeId).label + (c ? ' : ' + c : ''), IW - 78, 8.8)]; }), h = Math.max(6.4, rows.reduce((a, r) => a + Math.max(4.8, r[1].length * 3.9 + .9), 0) + 1.6); if (y + h > BOT) { top(); o.t(`Niveau ${l} (suite)`, M, y + 2, 9, true, C.mut); y += 5; }
        reg('D:' + ob.id, o.n, y); const s = SV[D.sevOf(ob)]; o.r(M, y + .5, 10.4, 5.2, s[0], 2.6); o.t(String(+ob.num || ob.num), M + 5.2, y + 4.2, 9, true, s[1], 'center'); o.t(ob.code, M + 13, y + 4.2, 9, true); let yy = y; for (const [q, w] of rows) { o.r(M + 43, yy + 1, 5, 3.9, (SV[q.severity] || SV['?'])[0], 1); o.t(q.severity === '?' ? '-' : q.severity, M + 45.5, yy + 4, 8, true, (SV[q.severity] || SV['?'])[1], 'center'); w.forEach((t, i) => o.t(t, M + 50, yy + 4 + i * 3.9, 8.8)); yy += Math.max(4.8, w.length * 3.9 + .9); }
        o.t('plan', M + IW - 16, y + 4.2, 8.4, true, '#4A6FB5', 'right'); lk(o, M + IW - 25, y, 10, 6, 'P:' + ob.level); o.t('façade', M + IW - 1, y + 4.2, 8.4, true, '#4A6FB5', 'right'); lk(o, M + IW - 13, y, 13, 6, 'E:' + ob.facade); y += h; o.d.setDrawColor('#E6EBF2'); o.d.setLineWidth(.2); o.d.line(M, y, M + IW, y); y += .8; } y += 4; }
  }
}
async function buildExpress(D, opt) {
  const P = opt.progress || (() => {}), all = D.list, faces = D.facades.filter(f => all.some(x => x.facade === f.code)), lvls = D.levels.map(l => l.code).filter(c => all.some(x => x.level === c)), o = new Out(D, opt), to = new Map(), out = [], big = new Set(), reg = (k, n, y) => to.set(k, [n, y]);
  const ns = await debut(o, all, faces, lvls, reg, out, false, 'Rapport express', false); reg('X:syn', o.n, 0); out.push(['Synthèse', o.n, 0]); synGen(o, all, faces, lvls, 'Synthèse du diagnostic'); const T = faces.length + lvls.length; let i = 0; const a3 = () => { o.d.addPage('a3', 'landscape'); o.n++; big.add(o.n); };
  if (opt.elevs !== false) for (const f of faces) { a3(); reg('E:' + f.code, o.n, 0); out.push(['Façade ' + f.label, o.n, i ? 1 : 1]); await planche(o, 'elev', f.code, all, faces, lvls); P(++i, T); }
  if (opt.plans !== false) for (const l of lvls) { a3(); reg('P:' + l, o.n, 0); out.push(['Plan ' + l, o.n, 1]); await planche(o, 'plan', l, all, faces, lvls); P(++i, T); }
  const p0 = o.n + 1; liste(o, all, faces, lvls, reg); out.push(['Liste des désordres', p0, 0]);
  finSommaire(o, ns, all, faces, lvls, to, false); pied(o, big); const nl = lier(o, to), pages = new Map(all.map(x => { const q = to.get('D:' + x.id) || to.get('P:' + x.level) || [1]; return [x.id, to.has('D:' + x.id) ? q[0] : -q[0]]; }));
  signets(o, out, D.project + ' - rapport express'); return { doc: o.d, pages, count: o.n, outline: out, links: nl };
}
g.RapportPDF = { build, buildExpress, split, net };
})(window);
