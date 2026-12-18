/**
 * Izriše magnetno polje trajnih magnetov kot SVG, ki ga prilepimo v prosojnico:
 * paličasti magnet (magnetne igle, opilki, silnice), podkvasti magnet in Zemljo.
 *
 * Silnice so izračunane, ne narisane na oko. Magnet nadomestimo z »magnetnim
 * nabojem« na čelnih ploskvah (na severni ploskvi pozitiven, na južni
 * negativen): zunaj magneta ima tako polje enako obliko kot polje enakomerno
 * namagnetenega magneta. Silnice sledimo z RK4 od severne ploskve do južne;
 * v magnetu jih sklenemo z ravno črto od južnega do severnega pola.
 * Zemljino polje je polje dipola v središču: silnica je r = L sin²θ.
 *
 * Uporaba:
 *   node scripts/magnetne-silnice.mjs <slika>
 *
 * Slike: palicasti-igle, palicasti-opilki, palicasti-silnice, podkvasti, zemlja,
 * par-privlak, par-odboj, kvadrupol, naloga-igle, naloga-igle-resitev.
 */

import { pathToFileURL } from 'node:url';

const f = (v) => Math.round(v * 10) / 10;

const SEVER = 'var(--barva-poudarek)';
const JUG = 'var(--barva-modra)';
const NA_POLU = 'var(--barva-na-poudarku)';
const TIHO = 'var(--barva-besedilo-tiho)';

/* ---------- fizika ---------- */

/** Polje točkastih »magnetnih nabojev« (oblika kot pri Coulombovem zakonu). */
function polje(x, y, naboji) {
  let bx = 0;
  let by = 0;
  for (const n of naboji) {
    const dx = x - n.x;
    const dy = y - n.y;
    const r2 = dx * dx + dy * dy + 1e-9;
    const k = n.q / (r2 * Math.sqrt(r2));
    bx += k * dx;
    by += k * dy;
  }
  return [bx, by];
}

/** Enakomerno razporejeni naboji na daljici od (x1, y1) do (x2, y2). */
function ploskev(x1, y1, x2, y2, st, q) {
  const n = [];
  for (let i = 0; i < st; i++) {
    const t = (i + 0.5) / st;
    n.push({ x: x1 + (x2 - x1) * t, y: y1 + (y2 - y1) * t, q: q / st });
  }
  return n;
}

/**
 * Sledi silnici od (x0, y0) v smeri polja (`naboji` je seznam nabojev ali
 * funkcija (x, y) → [bx, by]), dokler ne zapusti okvirja ali
 * dokler `konec(x, y)` ne vrne true. Vrne točke in razlog konca.
 */
function sledi(x0, y0, naboji, okvir, konec, { smer = 1, korak = 1.2, najvec = 5000 } = {}) {
  const enotska = (x, y) => {
    const [bx, by] = typeof naboji === 'function' ? naboji(x, y) : polje(x, y, naboji);
    const d = Math.hypot(bx, by);
    return d < 1e-14 ? null : [(smer * bx) / d, (smer * by) / d];
  };
  const tocke = [[x0, y0]];
  let x = x0;
  let y = y0;
  for (let i = 0; i < najvec; i++) {
    const k1 = enotska(x, y);
    if (!k1) break;
    const k2 = enotska(x + (korak / 2) * k1[0], y + (korak / 2) * k1[1]);
    const k3 = enotska(x + (korak / 2) * k2[0], y + (korak / 2) * k2[1]);
    const k4 = enotska(x + korak * k3[0], y + korak * k3[1]);
    x += (korak / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    y += (korak / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    tocke.push([x, y]);
    if (x < okvir.x0 || x > okvir.x1 || y < okvir.y0 || y > okvir.y1) return { tocke, razlog: 'okvir' };
    if (i > 3 && konec(x, y)) return { tocke, razlog: 'konec' };
  }
  return { tocke, razlog: 'najvec' };
}

/* ---------- risanje ---------- */

function pot(tocke, vsaka = 3) {
  let d = `M${f(tocke[0][0])},${f(tocke[0][1])}`;
  for (let i = vsaka; i < tocke.length; i += vsaka) d += `L${f(tocke[i][0])},${f(tocke[i][1])}`;
  const z = tocke[tocke.length - 1];
  return `${d}L${f(z[0])},${f(z[1])}`;
}

/** Konica puščice v točki (x, y) v smeri (ux, uy). */
function konicaV(x, y, ux, uy, v = 10, s = 5) {
  const tx = x + (ux * v) / 2;
  const ty = y + (uy * v) / 2;
  const px = -uy;
  const py = ux;
  return `${f(tx)},${f(ty)} ${f(tx - ux * v + px * s)},${f(ty - uy * v + py * s)} ${f(tx - ux * v - px * s)},${f(ty - uy * v - py * s)}`;
}

/** Konica na razdalji `pri` od začetka seznama točk; `proti` obrne smer. */
function konica(tocke, pri, proti = false) {
  let dolzina = 0;
  for (let i = 1; i < tocke.length; i++) {
    const [ax, ay] = tocke[i - 1];
    const [bx, by] = tocke[i];
    dolzina += Math.hypot(bx - ax, by - ay);
    if (dolzina >= pri) {
      const d = Math.hypot(bx - ax, by - ay) || 1;
      const s = proti ? -1 : 1;
      return konicaV(bx, by, (s * (bx - ax)) / d, (s * (by - ay)) / d);
    }
  }
  return null;
}

/** Dolžina lomljenke. */
function dolzinaPoti(tocke) {
  let d = 0;
  for (let i = 1; i < tocke.length; i++) d += Math.hypot(tocke[i][0] - tocke[i - 1][0], tocke[i][1] - tocke[i - 1][1]);
  return d;
}

/**
 * Paličasti magnet: levo severni pol (N), desno južni (S), ali obratno.
 * `oznake` izpiše N in S na polovicah.
 */
function risiPalicasti({ cx, cy, dolzina, debelina, sever = 'levo', oznake = true, velikost = 22 }) {
  const x0 = cx - dolzina / 2;
  const y0 = cy - debelina / 2;
  const levo = sever === 'levo' ? SEVER : JUG;
  const desno = sever === 'levo' ? JUG : SEVER;
  const deli = [
    `  <g stroke="currentColor" stroke-width="2">`,
    `    <rect x="${f(x0)}" y="${f(y0)}" width="${f(dolzina / 2)}" height="${f(debelina)}" fill="${levo}" />`,
    `    <rect x="${f(cx)}" y="${f(y0)}" width="${f(dolzina / 2)}" height="${f(debelina)}" fill="${desno}" />`,
    `  </g>`,
  ];
  if (oznake) {
    const yb = f(cy + velikost * 0.36);
    deli.push(
      `  <g font-size="${velikost}" font-weight="700" fill="${NA_POLU}" text-anchor="middle">`,
      `    <text x="${f(x0 + velikost * 0.9)}" y="${yb}">${sever === 'levo' ? 'N' : 'S'}</text>`,
      `    <text x="${f(x0 + dolzina - velikost * 0.9)}" y="${yb}">${sever === 'levo' ? 'S' : 'N'}</text>`,
      `  </g>`,
    );
  }
  return deli.join('\n');
}

/** Magnetna igla s središčem (x, y), severni konec v smeri (ux, uy). */
function igla(x, y, ux, uy, dolzina = 36, sirina = 10) {
  const px = -uy;
  const py = ux;
  const h = dolzina / 2;
  const w = sirina / 2;
  const n = [x + ux * h, y + uy * h];
  const s = [x - ux * h, y - uy * h];
  const a = [x + px * w, y + py * w];
  const b = [x - px * w, y - py * w];
  const t = (p) => `${f(p[0])},${f(p[1])}`;
  return [
    `    <polygon points="${t(n)} ${t(a)} ${t(b)}" fill="${SEVER}" />`,
    `    <polygon points="${t(s)} ${t(a)} ${t(b)}" fill="${JUG}" />`,
    `    <circle cx="${f(x)}" cy="${f(y)}" r="2" fill="${NA_POLU}" stroke="none" />`,
  ].join('\n');
}

/* ---------- paličasti magnet ---------- */

const PAL = { sirina: 600, visina: 340, cx: 300, cy: 170, dolzina: 200, debelina: 50 };

/** Naboji na čelnih ploskvah paličastega magneta (N levo). */
function nabojiPalicastega({ cx, cy, dolzina, debelina }, st = 15) {
  const xn = cx - dolzina / 2;
  const xs = cx + dolzina / 2;
  return [
    ...ploskev(xn, cy - debelina / 2, xn, cy + debelina / 2, st, 1),
    ...ploskev(xs, cy - debelina / 2, xs, cy + debelina / 2, st, -1),
  ];
}

function palicastiIgle() {
  const m = { ...PAL, visina: 290, cy: 145 };
  const naboji = nabojiPalicastega(m);
  const igle = [];
  const xs = [75, 145, 215, 300, 385, 455, 525];
  const ys = [30, 88, 202, 260];
  const tocke = [];
  for (const y of ys) for (const x of xs) tocke.push([x, y]);
  tocke.push([70, m.cy], [140, m.cy], [460, m.cy], [530, m.cy]);
  for (const [x, y] of tocke) {
    const [bx, by] = polje(x, y, naboji);
    const d = Math.hypot(bx, by);
    igle.push(igla(x, y, bx / d, by / d));
  }
  return [
    `<svg class="skica" viewBox="0 0 ${m.sirina} ${m.visina}" role="img" aria-label="Magnetne igle okoli paličastega magneta: severni pol vsake igle kaže stran od severnega pola magneta in proti južnemu">`,
    risiPalicasti(m),
    `  <g stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">`,
    ...igle,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/** Psevdonaključna števila, da je slika vsakič enaka. */
function nakljucno(seme) {
  let s = seme;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function palicastiOpilki() {
  const m = { ...PAL, sirina: 440, visina: 220, cx: 220, cy: 110 };
  const naboji = nabojiPalicastega(m);
  const rnd = nakljucno(7);
  const crte = [];
  const xn = m.cx - m.dolzina / 2;
  const xs = m.cx + m.dolzina / 2;
  let poskusov = 0;
  while (crte.length < 260 && poskusov < 20000) {
    poskusov++;
    const x = 10 + rnd() * (m.sirina - 20);
    const y = 10 + rnd() * (m.visina - 20);
    // ne v magnetu
    if (x > xn - 4 && x < xs + 4 && Math.abs(y - m.cy) < m.debelina / 2 + 4) continue;
    // opilki se naberejo tam, kjer je polje močno: ob polih
    const dn = Math.hypot(x - xn, y - m.cy);
    const ds = Math.hypot(x - xs, y - m.cy);
    const d = Math.min(dn, ds);
    if (rnd() > Math.exp(-(((d - 20) / 28) ** 2)) && d > 20) continue;
    const [bx, by] = polje(x, y, naboji);
    const b = Math.hypot(bx, by);
    const l = 4 + rnd() * 4;
    const ux = bx / b;
    const uy = by / b;
    crte.push(`<line x1="${f(x - ux * l)}" y1="${f(y - uy * l)}" x2="${f(x + ux * l)}" y2="${f(y + uy * l)}" />`);
  }
  return [
    `<svg class="skica" viewBox="0 0 ${m.sirina} ${m.visina}" role="img" aria-label="Železni opilki se naberejo ob obeh koncih paličastega magneta, na sredini jih skoraj ni">`,
    risiPalicasti(m),
    `  <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.8">`,
    ...crte.map((c) => `    ${c}`),
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

function palicastiSilnice() {
  const m = PAL;
  const naboji = nabojiPalicastega(m);
  const okvir = { x0: -2, y0: -2, x1: m.sirina + 2, y1: m.visina + 2 };
  const xn = m.cx - m.dolzina / 2;
  const xs = m.cx + m.dolzina / 2;
  const naJugu = (x, y) => Math.abs(x - xs) < 1.5 && Math.abs(y - m.cy) <= m.debelina / 2 + 1;
  const zrcali = (t) => t.map(([x, y]) => [2 * m.cx - x, y]);

  const naSeveru = (x, y) => Math.abs(x - xn) < 1.5 && Math.abs(y - m.cy) <= m.debelina / 2 + 1;

  // Izhodišča na krožnici okoli severnega pola, nato vsako silnico podaljšamo
  // nazaj do čelne ploskve, da se začne na magnetu.
  const koti = [0, 30, -30, 60, -60, 90, -90, 120, -120];
  const rk = 32;
  const zunaj = [];
  const konice = [];
  const ys = [];
  for (const k of koti) {
    const fi = (k * Math.PI) / 180;
    const x0 = xn - rk * Math.cos(fi);
    const y0 = m.cy - rk * Math.sin(fi);
    const nazaj = sledi(x0, y0, naboji, okvir, naSeveru, { smer: -1 }).tocke.reverse();
    const naprej = sledi(x0, y0, naboji, okvir, naJugu);
    const tocke = [...nazaj, ...naprej.tocke.slice(1)];
    ys.push(tocke[0][1]);
    if (naprej.razlog === 'konec') {
      zunaj.push(tocke);
      konice.push(konica(tocke, dolzinaPoti(tocke) / 2));
    } else {
      const z = zrcali(tocke);
      zunaj.push(tocke, z);
      konice.push(konica(tocke, 70), konica(z, 70, true));
    }
  }
  ys.sort((p, q) => p - q);
  const st = ys.length;

  const znotraj = ys.map((y) => `    <line x1="${f(xs)}" y1="${f(y)}" x2="${f(xn)}" y2="${f(y)}" />`);
  const notranjeKonice = [ys[1], ys[st - 2]].map((y) => `    <polygon points="${konicaV(m.cx + 50, y, -1, 0, 8, 4)}" />`);

  return [
    `<svg class="skica" viewBox="0 0 ${m.sirina} ${m.visina}" role="img" aria-label="Silnice paličastega magneta: zunaj magneta od severnega do južnega pola, v magnetu od južnega do severnega, zato so sklenjene">`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...zunaj.map((t) => `    <path d="${pot(t)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.filter(Boolean).map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    risiPalicasti({ ...m, oznake: false }),
    `  <g stroke="${NA_POLU}" stroke-width="1.3" opacity="0.9">`,
    ...znotraj,
    `  </g>`,
    `  <g fill="${NA_POLU}">`,
    ...notranjeKonice,
    `  </g>`,
    `  <g font-size="22" font-weight="700" fill="${NA_POLU}" text-anchor="middle" stroke-width="9" paint-order="stroke">`,
    `    <text x="${f(xn + 22)}" y="${f(m.cy + 8)}" stroke="${SEVER}">N</text>`,
    `    <text x="${f(xs - 22)}" y="${f(m.cy + 8)}" stroke="${JUG}">S</text>`,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/* ---------- podkvasti magnet ---------- */

function podkvasti() {
  const sirina = 380;
  const visina = 358;
  const krak = 56; // širina kraka
  const reza = 96; // razmik med krakoma
  const cx = sirina / 2;
  const vrh = 141; // zgornji rob krakov
  const pol = 75; // višina pola na vrhu kraka
  const dno = 245; // kjer se začne lok
  const xl0 = cx - reza / 2 - krak; // levi krak: zunanji rob
  const xl1 = cx - reza / 2; // levi krak: notranji rob
  const xd0 = cx + reza / 2;
  const xd1 = cx + reza / 2 + krak;

  // Naboji: na notranji ploskvi in na vrhu vsakega kraka.
  const naboji = [
    ...ploskev(xl1, vrh, xl1, vrh + pol, 14, 0.75),
    ...ploskev(xl0, vrh, xl1, vrh, 8, 0.25),
    ...ploskev(xd0, vrh, xd0, vrh + pol, 14, -0.75),
    ...ploskev(xd0, vrh, xd1, vrh, 8, -0.25),
  ];
  const okvir = { x0: -2, y0: -2, x1: sirina + 2, y1: visina + 2 };
  const naJugu = (x, y) =>
    (Math.abs(x - xd0) < 1.5 && y >= vrh - 1 && y <= vrh + pol + 1) ||
    (Math.abs(y - vrh) < 1.5 && x >= xd0 - 1 && x <= xd1 + 1);

  const crte = [];
  const konice = [];
  // iz notranje ploskve
  const stN = 7;
  for (let i = 0; i < stN; i++) {
    const y = vrh + (pol * (i + 0.5)) / stN;
    const { tocke } = sledi(xl1 + 0.6, y, naboji, okvir, naJugu);
    crte.push(tocke);
    konice.push(konica(tocke, dolzinaPoti(tocke) / 2));
  }
  // z vrha; silnice, ki zapustijo sliko, dopolnimo z zrcalno na južni strani
  const zrcali = (t) => t.map(([x, y]) => [2 * cx - x, y]);
  for (const odmik of [4, 11, 19]) {
    const { tocke, razlog } = sledi(xl1 - odmik, vrh - 0.6, naboji, okvir, naJugu);
    if (razlog === 'konec') {
      crte.push(tocke);
      konice.push(konica(tocke, dolzinaPoti(tocke) / 2));
    } else {
      const z = zrcali(tocke);
      crte.push(tocke, z);
      konice.push(konica(tocke, 50), konica(z, 50, true));
    }
  }

  // Oblika magneta: dva kraka in lok spodaj.
  const ro = (xd1 - xl0) / 2;
  const ri = (xd0 - xl1) / 2;
  const telo = [
    `M${xl0},${vrh}`,
    `L${xl0},${dno}`,
    `A${ro},${ro} 0 0 0 ${xd1},${dno}`,
    `L${xd1},${vrh}`,
    `L${xd0},${vrh}`,
    `L${xd0},${dno}`,
    `A${ri},${ri} 0 0 1 ${xl1},${dno}`,
    `L${xl1},${vrh}`,
    'Z',
  ].join(' ');

  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Silnice podkvastega magneta: med poloma so vzporedne in enako goste, polje je tam homogeno">`,
    `  <path d="${telo}" fill="var(--barva-crta)" stroke="currentColor" stroke-width="2" />`,
    `  <g stroke="currentColor" stroke-width="2">`,
    `    <rect x="${xl0}" y="${vrh}" width="${krak}" height="${pol}" fill="${SEVER}" />`,
    `    <rect x="${xd0}" y="${vrh}" width="${krak}" height="${pol}" fill="${JUG}" />`,
    `  </g>`,
    `  <g font-size="22" font-weight="700" fill="${NA_POLU}" text-anchor="middle">`,
    `    <text x="${xl0 + krak / 2}" y="${vrh + pol / 2 + 8}">N</text>`,
    `    <text x="${xd0 + krak / 2}" y="${vrh + pol / 2 + 8}">S</text>`,
    `  </g>`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...crte.map((t) => `    <path d="${pot(t)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.filter(Boolean).map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/* ---------- Zemlja ---------- */

function zemlja() {
  const sirina = 470;
  const visina = 400;
  const cx = 235;
  const cy = 205;
  const R = 82;
  const nagib = (11 * Math.PI) / 180; // magnetna os glede na os vrtenja
  // Smer proti geografskemu severu na magnetni osi (gor, nagnjena v desno).
  const ax = Math.sin(nagib);
  const ay = -Math.cos(nagib);
  // Pravokotno na magnetno os (proti vzhodu na sliki = desno).
  const px = -ay;
  const py = ax;
  /** Točka na silnici L pri kotu θ od magnetne osi in smer polja v njej (k manjšemu θ). */
  const tockaInSmer = (L, th, stran) => {
    const r = L * Math.sin(th) ** 2;
    const ux = ax * Math.cos(th) + stran * px * Math.sin(th);
    const uy = ay * Math.cos(th) + stran * py * Math.sin(th);
    const drdt = 2 * L * Math.sin(th) * Math.cos(th);
    const dux = -ax * Math.sin(th) + stran * px * Math.cos(th);
    const duy = -ay * Math.sin(th) + stran * py * Math.cos(th);
    const tx = -(drdt * ux + r * dux);
    const ty = -(drdt * uy + r * duy);
    const n = Math.hypot(tx, ty);
    return [cx + r * ux, cy + r * uy, tx / n, ty / n];
  };

  const v = (x, y) => x >= -2 && x <= sirina + 2 && y >= -2 && y <= visina + 2;
  const crte = [];
  const konice = [];
  // Silnica dipola r = L sin²θ, θ od magnetne osi; zunaj Zemlje (r ≥ R).
  for (const theta0Deg of [16, 26, 38, 54]) {
    const L = R / Math.sin((theta0Deg * Math.PI) / 180) ** 2;
    for (const stran of [1, -1]) {
      let odsek = [];
      const t0 = (theta0Deg * Math.PI) / 180;
      for (let i = 0; i <= 600; i++) {
        const th = t0 + ((Math.PI - 2 * t0) * i) / 600;
        const r = L * Math.sin(th) ** 2;
        // točka: r vzdolž smeri, zasukane za th od osi (proti severu) na stran `stran`
        const ux = ax * Math.cos(th) + stran * px * Math.sin(th);
        const uy = ay * Math.cos(th) + stran * py * Math.sin(th);
        const x = cx + r * ux;
        const y = cy + r * uy;
        if (v(x, y)) odsek.push([x, y]);
        else if (odsek.length) {
          crte.push(odsek);
          odsek = [];
        }
      }
      if (odsek.length > 1) crte.push(odsek);
      // Puščica na magnetnem ekvatorju (če je na sliki), sicer blizu južnega
      // izhodišča; polje kaže proti geografskemu severu (k manjšemu θ).
      const xe = cx + L * stran * px;
      const ye = cy + L * stran * py;
      if (xe > 12 && xe < sirina - 12 && ye > 12 && ye < visina - 12) konice.push(konicaV(xe, ye, ax, ay));
      else {
        const th = Math.PI - Math.asin(Math.sqrt((R + 45) / L));
        const [x, y, tx, ty] = tockaInSmer(L, th, stran);
        konice.push(konicaV(x, y, tx, ty));
      }
    }
  }

  // Paličasti magnet v Zemlji: južni pol proti geografskemu severu.
  const dm = 104;
  const tm = 22;
  const kot = (nagib * 180) / Math.PI;
  const os = 125;
  const k = dm / 2 - 14;

  // Magnetna igla na magnetnem ekvatorju (levo): tam je polje vodoravno, igla kaže proti severu.
  const rI = R + 20;
  const xi = cx - rI * px;
  const yi = cy - rI * py;

  const maska = 'stroke="var(--barva-ozadje)" stroke-width="6" paint-order="stroke"';

  return [
    `<svg class="skica skica--pokoncna" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Zemljino magnetno polje: kot polje paličastega magneta, katerega južni pol je blizu geografskega severnega pola; magnetna os je nagnjena glede na os vrtenja">`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...crte.map((t) => `    <path d="${pot(t, 2)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    `  <circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--barva-lab-tiha)" stroke="currentColor" stroke-width="2" />`,
    `  <g stroke="currentColor" stroke-width="1.5" stroke-dasharray="6 5">`,
    `    <line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy - os}" />`,
    `    <line x1="${cx}" y1="${cy + R}" x2="${cx}" y2="${cy + os}" />`,
    `  </g>`,
    `  <g transform="rotate(${f(kot)} ${cx} ${cy})" stroke="currentColor" stroke-width="1.5">`,
    `    <rect x="${cx - tm / 2}" y="${cy - dm / 2}" width="${tm}" height="${dm / 2}" fill="${JUG}" />`,
    `    <rect x="${cx - tm / 2}" y="${cy}" width="${tm}" height="${dm / 2}" fill="${SEVER}" />`,
    `  </g>`,
    `  <g font-size="17" font-weight="700" fill="${NA_POLU}" text-anchor="middle">`,
    `    <text x="${f(cx + k * ax)}" y="${f(cy + k * ay + 6)}">S</text>`,
    `    <text x="${f(cx - k * ax)}" y="${f(cy - k * ay + 6)}">N</text>`,
    `  </g>`,
    `  <g stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">`,
    igla(xi, yi, ax, ay, 30, 9),
    `  </g>`,
    `  <g font-size="16" fill="${TIHO}" text-anchor="middle" ${maska}>`,
    `    <text x="${cx}" y="${cy - os - 8}">geografski sever</text>`,
    `    <text x="${cx}" y="${cy + os + 20}">geografski jug</text>`,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/* ---------- skupina magnetov: par in kvadrupol ---------- */

/**
 * Paličasti magnet s središčem (cx, cy), dolžino `dolzina`, debelino `debelina`
 * in smerjo (ux, uy) od južnega proti severnemu polu.
 */
function magnetVSkupini({ cx, cy, dolzina, debelina, ux, uy }) {
  const px = -uy;
  const py = ux;
  const sever = { x: cx + (ux * dolzina) / 2, y: cy + (uy * dolzina) / 2, nx: ux, ny: uy };
  const jug = { x: cx - (ux * dolzina) / 2, y: cy - (uy * dolzina) / 2, nx: -ux, ny: -uy };
  const naboji = [
    ...ploskev(sever.x - (px * debelina) / 2, sever.y - (py * debelina) / 2, sever.x + (px * debelina) / 2, sever.y + (py * debelina) / 2, 15, 1),
    ...ploskev(jug.x - (px * debelina) / 2, jug.y - (py * debelina) / 2, jug.x + (px * debelina) / 2, jug.y + (py * debelina) / 2, 15, -1),
  ];
  /** Ali je točka v telesu magneta (z malo rezerve)? */
  const v = (x, y, rob = 0) => {
    const dx = x - cx;
    const dy = y - cy;
    return Math.abs(dx * ux + dy * uy) <= dolzina / 2 + rob && Math.abs(dx * px + dy * py) <= debelina / 2 + rob;
  };
  return { cx, cy, dolzina, debelina, ux, uy, px, py, sever, jug, naboji, v };
}

function risiMagnetVSkupini(m, velikost = 20) {
  const kot = f((Math.atan2(m.uy, m.ux) * 180) / Math.PI);
  const x0 = f(m.cx - m.dolzina / 2);
  const y0 = f(m.cy - m.debelina / 2);
  const k = m.dolzina / 2 - velikost * 0.85;
  const t = (x, y, c) => `<text x="${f(x)}" y="${f(y + velikost * 0.36)}">${c}</text>`;
  return [
    `  <g transform="rotate(${kot} ${f(m.cx)} ${f(m.cy)})" stroke="currentColor" stroke-width="2">`,
    `    <rect x="${x0}" y="${y0}" width="${f(m.dolzina / 2)}" height="${f(m.debelina)}" fill="${JUG}" />`,
    `    <rect x="${f(m.cx)}" y="${y0}" width="${f(m.dolzina / 2)}" height="${f(m.debelina)}" fill="${SEVER}" />`,
    `  </g>`,
    `  <g font-size="${velikost}" font-weight="700" fill="${NA_POLU}" text-anchor="middle">`,
    `    ${t(m.cx + m.ux * k, m.cy + m.uy * k, 'N')}${t(m.cx - m.ux * k, m.cy - m.uy * k, 'S')}`,
    `  </g>`,
  ].join('\n');
}

/**
 * Silnice skupine magnetov. Izhodišča so na krožnicah pred severnimi poli
 * (`koti` glede na smer iz pola); silnico podaljšamo nazaj do pola in naprej
 * do južnega pola ali roba slike. Silnice, ki pridejo od zunaj, poiščemo nazaj
 * od južnih polov.
 */
function silniceSkupine({ sirina, visina, magneti, koti, pri = 55 }) {
  const naboji = magneti.flatMap((m) => m.naboji);
  const okvir = { x0: -2, y0: -2, x1: sirina + 2, y1: visina + 2 };
  const naPolu = (pol, m) => (x, y) => {
    const dx = x - pol.x;
    const dy = y - pol.y;
    return Math.abs(dx * pol.nx + dy * pol.ny) < 1.5 && Math.abs(dx * m.px + dy * m.py) <= m.debelina / 2 + 1;
  };
  const vMagnetu = (x, y) => magneti.some((m) => m.v(x, y, -1.5));
  const naKaterem = (vrsta) => (x, y) => magneti.some((m) => naPolu(m[vrsta], m)(x, y)) || vMagnetu(x, y);

  const izhodisca = (m, pol) => {
    const rk = m.debelina * 0.65;
    return koti.map((k) => {
      const a = (k * Math.PI) / 180;
      return [pol.x + rk * (Math.cos(a) * pol.nx + Math.sin(a) * m.px), pol.y + rk * (Math.cos(a) * pol.ny + Math.sin(a) * m.py)];
    }).filter(([x, y]) => !magneti.some((n) => n.v(x, y, 1)));
  };

  const crte = [];
  const konice = [];
  for (const m of magneti) {
    for (const [x0, y0] of izhodisca(m, m.sever)) {
      const nazaj = sledi(x0, y0, naboji, okvir, naPolu(m.sever, m), { smer: -1 }).tocke.reverse();
      const naprej = sledi(x0, y0, naboji, okvir, naKaterem('jug'));
      const t = [...nazaj, ...naprej.tocke.slice(1)];
      crte.push(t);
      konice.push(naprej.razlog === 'konec' ? konica(t, dolzinaPoti(t) / 2) : konica(t, pri));
    }
  }
  for (const m of magneti) {
    for (const [x0, y0] of izhodisca(m, m.jug)) {
      const nazaj = sledi(x0, y0, naboji, okvir, naKaterem('sever'), { smer: -1 });
      if (nazaj.razlog === 'konec') continue; // že narisana od severnega pola
      const naprej = sledi(x0, y0, naboji, okvir, naPolu(m.jug, m));
      const t = [...nazaj.tocke.reverse(), ...naprej.tocke.slice(1)];
      crte.push(t);
      konice.push(konica([...t].reverse(), pri, true));
    }
  }
  return [
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...crte.map((t) => `    <path d="${pot(t)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.filter(Boolean).map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    ...magneti.map((m) => risiMagnetVSkupini(m)),
  ].join('\n');
}

function parMagnetov(istoimenska) {
  const sirina = 560;
  const visina = 236;
  const cy = 118;
  const skupno = { dolzina: 170, debelina: 40, uy: 0 };
  const magneti = [
    magnetVSkupini({ ...skupno, cx: 140, cy, ux: 1 }),
    magnetVSkupini({ ...skupno, cx: 420, cy, ux: istoimenska ? -1 : 1 }),
  ];
  const oznaka = istoimenska
    ? 'Silnice dveh paličastih magnetov, obrnjenih s severnima poloma drug proti drugemu: silnice se razmaknejo, na sredini je polje nič'
    : 'Silnice dveh paličastih magnetov s severnim polom ob južnem: silnice gredo z enega magneta na drugega, med poloma so goste';
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="${oznaka}">`,
    silniceSkupine({ sirina, visina, magneti, koti: [0, 25, -25, 50, -50, 80, -80, 115, -115] }),
    `</svg>`,
  ].join('\n');
}

function kvadrupol() {
  const sirina = 460;
  const visina = 460;
  const c = 230;
  const skupno = { dolzina: 120, debelina: 42 };
  const r = 62 + skupno.dolzina / 2; // od središča do središča magneta
  // Proti sredini so obrnjeni izmenično N (zgoraj, spodaj) in S (levo, desno).
  const magneti = [
    magnetVSkupini({ ...skupno, cx: c, cy: c - r, ux: 0, uy: 1 }),
    magnetVSkupini({ ...skupno, cx: c + r, cy: c, ux: 1, uy: 0 }),
    magnetVSkupini({ ...skupno, cx: c, cy: c + r, ux: 0, uy: -1 }),
    magnetVSkupini({ ...skupno, cx: c - r, cy: c, ux: -1, uy: 0 }),
  ];
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Magnetni kvadrupol: štirje paličasti magneti, proti sredini izmenično s severnim in južnim polom; silnice gredo od severnih do sosednjih južnih polov, na sredini je polje nič">`,
    silniceSkupine({ sirina, visina, magneti, koti: [12, -12, 40, -40, 70, -70, 105, -105] }),
    `  <circle cx="${c}" cy="${c}" r="4" fill="var(--barva-poudarek)" />`,
    `</svg>`,
  ].join('\n');
}

/* ---------- naloge ---------- */

/**
 * Paličasti magnet s severnim polom desno in točke A–D, v katerih dijak nariše
 * magnetno iglo. Z `resitev` so v točkah narisane igle v smeri polja.
 */
function nalogaIgle(resitev) {
  const m = { sirina: 520, visina: 230, cx: 260, cy: 115, dolzina: 200, debelina: 46 };
  // Naboji za N levo, zato jim obrnemo predznak (N je desno).
  const naboji = nabojiPalicastega(m).map((n) => ({ ...n, q: -n.q }));
  const tocke = [
    ['A', 70, m.cy, -18, -18],
    ['B', m.cx, 40, 0, -20],
    ['C', 450, m.cy, 18, -18],
    ['D', 405, 192, 26, -4],
  ];
  const deli = [];
  for (const [ime, x, y, dx, dy] of tocke) {
    if (resitev) {
      const [bx, by] = polje(x, y, naboji);
      const d = Math.hypot(bx, by);
      deli.push(`  <g stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">`, igla(x, y, bx / d, by / d, 44, 12), `  </g>`);
    } else {
      deli.push(`  <circle cx="${f(x)}" cy="${f(y)}" r="4" fill="currentColor" />`);
    }
    deli.push(`  <text x="${f(x + dx)}" y="${f(y + dy + 6)}" font-size="18" font-style="italic" fill="currentColor" text-anchor="middle">${ime}</text>`);
  }
  const oznaka = resitev
    ? 'Rešitev: igla v A kaže proti magnetu, v B od severnega proti južnemu koncu, v C stran od magneta, v D stran od severnega pola navzdol'
    : 'Paličasti magnet s severnim polom desno in točke A levo ob južnem polu, B nad sredino, C desno ob severnem polu in D pod severnim polom';
  return [
    `<svg class="skica" viewBox="0 0 ${m.sirina} ${m.visina}" role="img" aria-label="${oznaka}">`,
    risiPalicasti({ ...m, sever: 'desno' }),
    ...deli,
    `</svg>`,
  ].join('\n');
}

/* Pomožne funkcije za druge skripte (npr. polje-toka.mjs). */
export { f, SEVER, JUG, NA_POLU, TIHO, polje, sledi, pot, konicaV, konica, dolzinaPoti, igla };

/* ---------- izbira ---------- */

export const SLIKE = {
  'palicasti-igle': palicastiIgle,
  'palicasti-opilki': palicastiOpilki,
  'palicasti-silnice': palicastiSilnice,
  podkvasti,
  zemlja,
  'par-privlak': () => parMagnetov(false),
  'par-odboj': () => parMagnetov(true),
  kvadrupol,
  'naloga-igle': () => nalogaIgle(false),
  'naloga-igle-resitev': () => nalogaIgle(true),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ime = process.argv[2];
  if (!ime || !SLIKE[ime]) {
    console.error(`Uporaba: node scripts/magnetne-silnice.mjs <${Object.keys(SLIKE).join(' | ')}>`);
    process.exit(1);
  }
  console.log(SLIKE[ime]());
}
