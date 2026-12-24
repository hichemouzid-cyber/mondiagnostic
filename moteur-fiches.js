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
  o.r(x, y, w, h, null, 0, C.line);
  const s = SV[o.D.sevOf(ob)]; d.setDrawColor('#FFFFFF'); d.setLineWidth(1.5); d.circle(px, py, 4.6, 'S'); d.setDrawColor('#C2404A'); d.setLineWidth(.8); d.circle(px, py, 4.6, 'S');
  const lab = String(+ob.num || ob.num), lw = Math.max(8, o.tw(lab, 9, true) + 4), up = py - 12 > y; const ly = up ? py - 11.6 : py + 5.6; d.setLineWidth(.4); d.setDrawColor('#FFFFFF'); d.setFillColor('#C2404A'); d.roundedRect(cl(px - lw / 2, x + .6, x + w - lw - .6), ly, lw, 5.8, 2.9, 2.9, 'FD'); o.t(lab, cl(px, x + .6 + lw / 2, x + w - lw / 2 - .6), ly + 4.1, 9, true, '#FFFFFF', 'center');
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
  header(o, ob.code, `Façade ${D.face(ob.facade).toLowerCase()}   ·   Niveau ${ob.level}   ·   ${D.kindLabel(ob.kind) || ob.kind}`, xr => { o.chip(n ? `${s}  ${SV[s][2]}` : 'Aucun désordre', xr, 14, s, 11); o.t('Retour à l’index', xr, 26.4, 8, false, '#4A6FB5', 'right'); });
  const ph = o.o.photos === false ? [] : await photosOf(o, ob);
  /* hauteur des cartes de désordres */
  const cols = n <= 1 ? 1 : n === 2 || n === 4 ? 2 : 3, gap = 4, cw = (IW - gap * (cols - 1)) / cols;
  const cards = ds.map((x, i) => { const ty = D.typeOf(x.typeId), [fa, su] = split(ty.group), a = o.wrap(ty.label, cw - 24, 9.6, true), cm = net(x.comment), c = cm ? o.wrap(cm, cw - 14, 8.6) : []; return { x, i, a, c, fa, h: 4 + a.length * 4.1 + 4.6 + c.length * 3.7 + 1.6 }; });
  const rows = []; for (let i = 0; i < n; i += cols) rows.push(cards.slice(i, i + cols)); const rh = rows.map(r => Math.max(...r.map(c => c.h)));
  const dn = net(ob.description), desc = dn ? o.wrap(dn, IW - 40, 9) : [], rn = net(ob.recommendation), rec = rn ? o.wrap(rn, IW - 42, 9) : [];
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
  header(o, 'Synthèse de la façade ' + f.label.toLowerCase(), `Niveaux ${lv[0]} à ${lv[lv.length - 1]}   ·   ${L.length} fiches`);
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
  header(o, 'Index de la façade ' + f.label.toLowerCase(), 'Numéro de page de chaque fiche, par étage');
  let lx = M; for (const k of 'DCBA?') { o.r(lx, y, 4, 3.4, SV[k][0], .8); const tx = k === '?' ? 'Aucun désordre relevé' : `${k} ${SV[k][2]}`; o.t(tx, lx + 5.4, y + 2.8, 8.4, false, C.mut); lx += o.tw(tx, 8.4) + 12; } y += 8;
  for (const c of lv) {
    o.t(c, M, y + rh * .62, 10, true); const q = L.filter(x => x.level === c); q.forEach((a, i) => { const x = x0 + (i % cols) * w, yy = y + Math.floor(i / cols) * rh, sv = SV[D.sevOf(a)], pg = pageOf.get(a.id); o.r(x, yy, w - 1.6, rh - 1.2, sv[0], 1); const ty = yy + (rh - 1.2) / 2 + 1.05; o.t(a.code.split('-').slice(2).join('-'), x + 1.6, ty, 7.8, true, sv[1]); if (pg) { o.t('p. ' + pg, x + w - 3, ty, 7.8, false, sv[1], 'right'); o.links.push([o.n, x, yy, w - 1.6, rh - 1.2, pg]); } });
    y += Math.ceil(q.length / cols) * rh + 2.6;
  }
}
/* ---- document ---- */
async function build(D, opt) {
  const P = opt.progress || (() => {}), solo = x => x.disorders.length || (x.general && x.general.photoIds.length) || x.description;
  const run = async (pageOf, dry, sel) => {
    const o = new Out(D, opt), map = new Map(), out = [], num = new Map(); let first = true, done = 0;
    for (const f of D.facades) {
      const L = D.list.filter(x => x.facade === f.code); if (!L.length) continue;
      if (!first) o.page(); first = false; out.push(['Façade ' + f.label, o.n, 0]); const ps = o.n; num.set(ps, 'S:' + f.code); synth(o, f, D.list, pageOf); o.page(); const pi = o.n; num.set(pi, 'I:' + f.code); map.set('I:' + f.code, pi); index(o, f, D.list, pageOf); map.set('S:' + f.code, ps); let lv = '';
      for (const ob of sel.filter(x => x.facade === f.code && solo(x))) { o.page(); map.set(ob.id, o.n); num.set(o.n, ob.id); if (lv !== ob.level) { lv = ob.level; out.push(['Niveau ' + lv, o.n, 1]); } if (!dry) await fiche(o, ob); o.links.push([o.n, W - M - 40, 23, 36, 5, pi, 1]); P(++done, sel.length); }
      L.filter(x => !solo(x)).forEach(x => map.set(x.id, -pi));
    }
    return { o, map, out, num };
  };
  const a = await run(new Map(), true, D.list), pg = new Map([...a.map].filter(([, v]) => v > 0)); const { o, map, out, num } = await run(pg, false, opt.sel || D.list), d = o.d, N = o.n, NT = a.o.n; const loc = new Map([...num].map(([n, id]) => [pg.get(id), n]));
  for (let i = 1; i <= N; i++) { d.setPage(i); d.setDrawColor(C.line); d.setLineWidth(.25); d.line(M, H - 12.5, W - M, H - 12.5); o.t(D.company, M, H - 8, 8, false, C.mut); o.t(D.project, W / 2, H - 8, 8, false, C.mut, 'center'); o.t(`Page ${pg.get(num.get(i))} / ${NT}`, W - M, H - 8, 8.6, true, C.navy, 'right'); }
  for (const l of o.links) { d.setPage(l[0]); const q = l[6] ? l[5] : loc.get(l[5]); if (q) d.link(l[1], l[2], l[3], l[4], { pageNumber: q }); }
  let par = null; for (const [t, p, k] of out) { if (!k) par = d.outline.add(null, t, { pageNumber: p }); else d.outline.add(par, t, { pageNumber: p }); }
  d.setProperties({ title: D.project, author: D.company }); d.setDisplayMode('fullpage', 'single', 'UseOutlines');
  return { doc: d, pages: a.map, count: N, total: NT, outline: out };
}
g.RapportPDF = { build, split, net };
})(window);
