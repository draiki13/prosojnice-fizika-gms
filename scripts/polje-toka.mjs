/**
 * Izriše magnetno polje električnega toka kot SVG za prosojnice: Oerstedov
 * poskus, silnice ravnega vodnika (v prostoru in v tlorisu), pravilo desne
 * roke, silnice tokovne zanke in tuljave ter primerjavo z električnim dipolom.
 *
 * Silnice zanke in tuljave so izračunane z Biot-Savartovim zakonom: vsak ovoj
 * razdelimo na kratke odseke in seštejemo njihove prispevke v ravnini skozi
 * os. Silnici sledimo z RK4 (funkcija `sledi` iz magnetne-silnice.mjs), dokler
 * se ne sklene ali ne zapusti slike.
 *
 * Uporaba:
 *   node scripts/polje-toka.mjs <slika>
 *
 * Slike za prosojnice: oersted, vodnik-prostor, vodnik-tloris,
 * vodnik-tloris-v, desna-roka, zanka, tuljava, tuljava-prostor, dipol.
 * Slike za naloge: naloga-tloris(-resitev), naloga-smer-toka(-resitev),
 * naloga-zanka, naloga-tuljava-prostor(-resitev), naloga-tuljava(-resitev),
 * dva-vodnika, dva-vodnika-resitev, dva-vodnika-obratno.
 */

import { pathToFileURL } from 'node:url';
import { f, SEVER, JUG, TIHO, polje, sledi, pot, konicaV, konica, dolzinaPoti, igla } from './magnetne-silnice.mjs';

const PLOSKEV = 'var(--barva-ploskev)';
const OZADJE = 'var(--barva-ozadje)';

/* ---------- gradniki ---------- */

/** Prerez vodnika: ⊙ (tok iz ravnine proti nam) ali ⊗ (tok v ravnino). */
function prerez(x, y, iz, r = 8) {
  const k = r * 0.55;
  const znak = iz
    ? `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.3)}" fill="currentColor" />`
    : `<path d="M${f(x - k)},${f(y - k)}L${f(x + k)},${f(y + k)}M${f(x - k)},${f(y + k)}L${f(x + k)},${f(y - k)}" stroke="currentColor" stroke-width="1.8" />`;
  return `    <circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${PLOSKEV}" stroke="currentColor" stroke-width="2" />${znak}`;
}

/** Puščica (črta s konico) od (x1, y1) do (x2, y2). */
function puscica(x1, y1, x2, y2, { debelina = 2.5, konicaDolzina = 14, konicaSirina = 6, barva = 'currentColor' } = {}) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  const kx = x2 - ux * konicaDolzina * 0.6;
  const ky = y2 - uy * konicaDolzina * 0.6;
  return [
    `    <line x1="${f(x1)}" y1="${f(y1)}" x2="${f(kx)}" y2="${f(ky)}" stroke="${barva}" stroke-width="${debelina}" />`,
    `    <polygon points="${konicaV(x2 - (ux * konicaDolzina) / 2, y2 - (uy * konicaDolzina) / 2, ux, uy, konicaDolzina, konicaSirina)}" fill="${barva}" />`,
  ].join('\n');
}

const oznaka = (x, y, besedilo, { velikost = 17, sidro = 'middle', barva = 'currentColor', poseben = '' } = {}) =>
  `    <text x="${f(x)}" y="${f(y)}" font-size="${velikost}" fill="${barva}" text-anchor="${sidro}" stroke="${OZADJE}" stroke-width="4" paint-order="stroke"${poseben}>${besedilo}</text>`;

/* ---------- Oerstedov poskus ---------- */

/**
 * Tloris: magnetna igla pod vodnikom, ki poteka v smeri sever–jug. Brez toka
 * igla kaže proti severu; ko steče tok proti severu, se severni pol igle
 * zasuče proti zahodu (polje pod vodnikom kaže na zahod). Tretja slika (tok
 * obrnemo) pokaže iglo šele ob odgovoru.
 */
function oersted() {
  const sirina = 600;
  const visina = 250;
  const r = 62;
  const odklon = (62 * Math.PI) / 180;
  const plosce = [
    { x: 100, tok: 0, napis: 'brez toka' },
    { x: 300, tok: 1, napis: 'tok proti severu' },
    { x: 500, tok: -1, napis: 'tok obrnemo' },
  ];
  const cy = 118;
  const deli = [];
  for (const { x, tok, napis } of plosce) {
    deli.push(`  <circle cx="${x}" cy="${cy}" r="${r}" fill="${PLOSKEV}" stroke="currentColor" stroke-width="2" />`);
    const ux = tok === 0 ? 0 : -tok * Math.sin(odklon);
    const uy = tok === 0 ? -1 : -Math.cos(odklon);
    const iglaSvg = [`  <g stroke="currentColor" stroke-width="1.2" stroke-linejoin="round">`, igla(x, cy, ux, uy, 104, 22), `  </g>`].join('\n');
    deli.push(tok === -1 ? `  <g class="ob-odgovoru">\n${iglaSvg}\n  </g>` : iglaSvg);
    // vodnik nad iglo: svetel rob loči vodnik od igle pod njim
    deli.push(`  <line x1="${x}" y1="26" x2="${x}" y2="${visina - 40}" stroke="${OZADJE}" stroke-width="8" />`);
    deli.push(`  <line x1="${x}" y1="26" x2="${x}" y2="${visina - 40}" stroke="currentColor" stroke-width="4" />`);
    if (tok !== 0) {
      const y0 = tok === 1 ? 52 : 34;
      deli.push(puscica(x + 18, y0 + (tok === 1 ? 0 : 0), x + 18, tok === 1 ? y0 - 22 : y0 + 22, { debelina: 2.5, konicaDolzina: 11, konicaSirina: 5 }));
      deli.push(oznaka(x + 34, 47, 'I', { poseben: ' font-style="italic"' }));
    }
    deli.push(oznaka(x, visina - 12, napis, { velikost: 16 }));
  }
  // smer neba
  deli.push(puscica(22, 70, 22, 30, { debelina: 2, konicaDolzina: 10, konicaSirina: 5, barva: TIHO }));
  deli.push(oznaka(22, 90, 'sever', { velikost: 14, barva: TIHO }));
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Oerstedov poskus v tlorisu: vodnik poteka nad magnetno iglo v smeri sever–jug. Brez toka igla kaže proti severu, ko steče tok proti severu, se njen severni pol zasuče proti zahodu, ko tok obrnemo, proti vzhodu">`,
    ...deli,
    `</svg>`,
  ].join('\n');
}

/* ---------- ravni vodnik ---------- */

/** Navpičen vodnik skozi vodoravno ploščo; silnice so krogi okoli vodnika. */
function vodnikProstor() {
  const sirina = 320;
  const visina = 340;
  const cx = 160;
  const cy = 222;
  const nagib = 0.3;
  const polmeri = [32, 60, 100];
  const deli = [];
  // spodnji del vodnika (za ploščo)
  deli.push(`  <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${visina - 8}" stroke="currentColor" stroke-width="5" />`);
  // plošča
  const pw = 140;
  const ph = 44;
  deli.push(
    `  <polygon points="${f(cx - pw + 30)},${cy - ph} ${f(cx + pw + 10)},${cy - ph} ${f(cx + pw - 30)},${cy + ph} ${f(cx - pw - 10)},${cy + ph}" fill="${PLOSKEV}" stroke="${TIHO}" stroke-width="1.5" opacity="0.92" />`,
  );
  // silnice: zadnja polovica, vodnik nad ploščo, sprednja polovica
  for (const rx of polmeri) {
    const ry = rx * nagib;
    deli.push(`  <path d="M${cx - rx},${cy} A${rx},${f(ry)} 0 0 1 ${cx + rx},${cy}" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85" />`);
  }
  deli.push(`  <line x1="${cx}" y1="18" x2="${cx}" y2="${cy}" stroke="currentColor" stroke-width="5" />`);
  const fiKonic = [62, 118, 76];
  polmeri.forEach((rx, i) => {
    const ry = rx * nagib;
    deli.push(`  <path d="M${cx - rx},${cy} A${rx},${f(ry)} 0 0 0 ${cx + rx},${cy}" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85" />`);
    // spredaj kaže polje v desno (tok navzgor, polje v nasprotni smeri urinega kazalca, gledano od zgoraj)
    const fi = (fiKonic[i] * Math.PI) / 180;
    const ux = rx * Math.sin(fi);
    const uy = -ry * Math.cos(fi);
    const l = Math.hypot(ux, uy);
    deli.push(`  <polygon points="${konicaV(cx + rx * Math.cos(fi), cy + ry * Math.sin(fi), ux / l, uy / l, 11, 5)}" fill="currentColor" />`);
  });
  deli.push(puscica(cx + 20, 100, cx + 20, 58, { debelina: 2.5, konicaDolzina: 12, konicaSirina: 5 }));
  deli.push(oznaka(cx + 36, 86, 'I', { poseben: ' font-style="italic"' }));
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Navpičen vodnik s tokom navzgor gre skozi vodoravno ploščo; silnice na plošči so krogi okoli vodnika, gledano od zgoraj v nasprotni smeri urinega kazalca">`,
    ...deli,
    `</svg>`,
  ].join('\n');
}

/**
 * Tloris: vodnik v prerezu (⊙ ali ⊗), krožne silnice in magnetne igle.
 * Polmeri rastejo geometrijsko, ker polje pada z oddaljenostjo od vodnika.
 * `skrito`: puščice in igle se pokažejo šele ob odgovoru.
 */
function vodnikTloris(iz, skrito = false) {
  const velikost = 270;
  const c = velikost / 2;
  const polmeri = [0, 1, 2, 3, 4].map((n) => 24 * 1.45 ** n);
  const smer = iz ? 1 : -1; // 1: v nasprotni smeri urinega kazalca
  const tangenta = (th) => [-Math.sin(th) * smer, -Math.cos(th) * smer];
  const krogi = polmeri.map((r) => `    <circle cx="${c}" cy="${c}" r="${f(r)}" />`);
  const konice = polmeri.map((r, n) => {
    const th = ((20 + 72 * n) * Math.PI) / 180;
    const [ux, uy] = tangenta(th);
    return `    <polygon points="${konicaV(c + r * Math.cos(th), c - r * Math.sin(th), ux, uy, 11, 5)}" />`;
  });
  const igle = [45, 135, 225, 315].map((st) => {
    const th = (st * Math.PI) / 180;
    const r = 89;
    const [ux, uy] = tangenta(th);
    return igla(c + r * Math.cos(th), c - r * Math.sin(th), ux, uy, 30, 9);
  });
  const usmerjeno = [
    `  <g fill="currentColor">`,
    ...konice,
    `  </g>`,
    `  <g stroke="currentColor" stroke-width="1" stroke-linejoin="round">`,
    ...igle,
    `  </g>`,
  ].join('\n');
  const opis = iz
    ? 'Vodnik v prerezu, tok teče iz ravnine proti nam; silnice so krogi v nasprotni smeri urinega kazalca, bliže vodniku so gostejše'
    : 'Vodnik v prerezu, tok teče v ravnino; silnice so krogi v smeri urinega kazalca';
  return [
    `<svg class="skica" viewBox="0 0 ${velikost} ${velikost}" role="img" aria-label="${opis}">`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85">`,
    ...krogi,
    `  </g>`,
    skrito ? `  <g class="ob-odgovoru">\n${usmerjeno}\n  </g>` : usmerjeno,
    prerez(c, c, iz, 10),
    `</svg>`,
  ].join('\n');
}

/* ---------- pravilo desne roke ---------- */

/**
 * Desna roka objame vodnik: palec kaže smer toka, prsti smer silnic.
 * Pogled od spredaj: prsti so pred vodnikom in tečejo od leve proti desni,
 * kar je tudi smer silnic na sprednji strani.
 */
function desnaRoka() {
  const sirina = 400;
  const visina = 340;
  const cx = 170;
  const deli = [];
  const krog = (cy, rx, ry, zadaj) =>
    `  <path d="M${cx - rx},${cy} A${rx},${ry} 0 0 ${zadaj ? 1 : 0} ${cx + rx},${cy}" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85" />`;
  const silnice = [
    [104, 78, 20],
    [292, 78, 20],
  ];
  for (const [cy, rx, ry] of silnice) {
    deli.push(krog(cy, rx, ry, true));
    deli.push(`  <polygon points="${konicaV(cx - 22, cy - ry + 1, -1, -0.08, 9, 4.5)}" fill="currentColor" opacity="0.7" />`);
  }
  deli.push(`  <line x1="${cx}" y1="12" x2="${cx}" y2="${visina - 10}" stroke="currentColor" stroke-width="5" />`);
  // roka: hrbet dlani levo, štirje prsti spredaj, palec navzgor ob vodniku
  const roka = [
    `  <g fill="${PLOSKEV}" stroke="currentColor" stroke-width="2" stroke-linejoin="round">`,
    // hrbet dlani
    `    <path d="M${cx - 62},150 C${cx - 84},170 ${cx - 84},236 ${cx - 58},262 L${cx - 30},262 L${cx - 30},150 Z" />`,
    // palec: od dlani navzgor ob vodniku
    `    <path d="M${cx - 44},176 C${cx - 46},150 ${cx - 36},120 ${cx - 28},92 C${cx - 24},78 ${cx - 6},78 ${cx - 4},92 C${cx - 2},116 ${cx - 6},150 ${cx - 2},178 Z" />`,
    `    <path d="M${cx - 24},96 C${cx - 22},88 ${cx - 10},88 ${cx - 8},96" fill="none" stroke-width="1.4" />`,
  ];
  // prsti: štirje vodoravni pasovi, ki se na desni ukrivijo nazaj okoli vodnika
  const prsti = [158, 184, 210, 236];
  prsti.forEach((y, i) => {
    const d = 26;
    const desno = cx + 42 - i * 3;
    roka.push(
      `    <path d="M${cx - 56},${y} L${desno - 10},${y} C${desno + 8},${y} ${desno + 8},${y + d} ${desno - 10},${y + d} L${cx - 56},${y + d} Z" />`,
    );
    roka.push(`    <path d="M${desno - 6},${y + 6} C${desno + 1},${y + 9} ${desno + 1},${y + d - 9} ${desno - 6},${y + d - 6}" fill="none" stroke-width="1.2" opacity="0.6" />`);
  });
  roka.push(`  </g>`);
  deli.push(...roka);
  // sprednji polovici silnic sta pred roko
  for (const [cy, rx, ry] of silnice) {
    deli.push(krog(cy, rx, ry, false));
    deli.push(`  <polygon points="${konicaV(cx + 22, cy + ry - 1, 1, -0.08, 12, 5.5)}" fill="currentColor" />`);
  }
  // tok
  deli.push(puscica(cx + 20, 60, cx + 20, 22, { debelina: 2.5, konicaDolzina: 12, konicaSirina: 5 }));
  deli.push(oznaka(cx + 36, 46, 'I', { poseben: ' font-style="italic"' }));
  // napisa
  deli.push(oznaka(cx - 50, 38, 'palec:', { velikost: 20, sidro: 'end', barva: TIHO }));
  deli.push(oznaka(cx - 50, 62, 'smer toka', { velikost: 20, sidro: 'end', barva: TIHO }));
  deli.push(oznaka(cx + 88, 196, 'prsti:', { velikost: 20, sidro: 'start', barva: TIHO }));
  deli.push(oznaka(cx + 88, 220, 'smer silnic', { velikost: 20, sidro: 'start', barva: TIHO }));
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Pravilo desne roke: desna roka objame vodnik tako, da palec kaže v smeri toka; prsti se ukrivijo v smeri silnic">`,
    ...deli,
    `</svg>`,
  ].join('\n');
}

/* ---------- zanka in tuljava (Biot-Savart) ---------- */

/**
 * Polje krožnih ovojev z osjo v smeri x, v ravnini skozi os (z = 0). Ovoj
 * s središčem x0 in polmerom a; tok teče zgoraj (y = a) proti nam (+z).
 * Vrne funkcijo v koordinatah slike (y navzdol).
 */
function poljeOvojev(ovoji, { cx, cy, merilo, odseki = 160, tok = 1 }) {
  const seg = [];
  for (const { x0, a } of ovoji) {
    for (let i = 0; i < odseki; i++) {
      const fi = ((i + 0.5) / odseki) * 2 * Math.PI;
      const dfi = (2 * Math.PI) / odseki;
      seg.push({ x: x0, y: a * Math.cos(fi), z: a * Math.sin(fi), dy: -a * Math.sin(fi) * dfi, dz: a * Math.cos(fi) * dfi });
    }
  }
  return (X, Y) => {
    const x = (X - cx) / merilo;
    const y = (cy - Y) / merilo;
    let bx = 0;
    let by = 0;
    for (const s of seg) {
      const rx = x - s.x;
      const ry = y - s.y;
      const rz = -s.z;
      const r2 = rx * rx + ry * ry + rz * rz;
      const k = 1 / (r2 * Math.sqrt(r2));
      bx += (s.dy * rz - s.dz * ry) * k;
      by += s.dz * rx * k;
    }
    return [tok * bx, -tok * by];
  };
}

/** Sklenjena silnica skozi (x0, y0) ali dva kosa, ki zapustita sliko. */
function silnicaSkozi(x0, y0, b, okvir, korak = 1) {
  let n = 0;
  const sklenjena = (x, y) => ++n > 40 && Math.hypot(x - x0, y - y0) < korak * 1.5;
  const naprej = sledi(x0, y0, b, okvir, sklenjena, { korak, najvec: 8000 });
  if (naprej.razlog === 'konec') return { kosi: [[...naprej.tocke, [x0, y0]]], sklenjena: true };
  n = 0;
  const nazaj = sledi(x0, y0, b, okvir, () => false, { korak, smer: -1, najvec: 8000 });
  return { kosi: [[...nazaj.tocke.reverse(), ...naprej.tocke.slice(1)]], sklenjena: false };
}

/** Konica na točki lomljenke, ki je najbližje (x, y). */
function konicaBlizu(tocke, x, y) {
  let naj = 1;
  let d = Infinity;
  for (let i = 1; i < tocke.length; i++) {
    const di = Math.hypot(tocke[i][0] - x, tocke[i][1] - y);
    if (di < d) {
      d = di;
      naj = i;
    }
  }
  const [ax, ay] = tocke[naj - 1];
  const [bx, by] = tocke[naj];
  const l = Math.hypot(bx - ax, by - ay) || 1;
  return { d, tocka: konicaV(bx, by, (bx - ax) / l, (by - ay) / l, 11, 5) };
}

/**
 * Konice na silnici: na sredini vsakega kosa zunaj območja `notri` (dovolj
 * dolgega) in, če je `vNotranjosti`, še na točki, najbližji (xn, yn).
 */
function koniceSilnice(tocke, notri, { najkrajsi = 90 } = {}) {
  const kosi = [];
  let kos = null;
  for (const t of tocke) {
    if (notri(t[0], t[1])) kos = null;
    else {
      if (!kos) kosi.push((kos = []));
      kos.push(t);
    }
  }
  return kosi.filter((k) => dolzinaPoti(k) > najkrajsi).map((k) => konica(k, dolzinaPoti(k) / 2)).filter(Boolean);
}

/**
 * Skupni izris silnic ovojev: silnice, konice in prerezi vodnikov.
 * `tok`: 1 — zgoraj tok proti nam (⊙), −1 — zgoraj od nas (⊗).
 * `silnice`: false nariše le prereze (za nalogo, v kateri silnice riše dijak).
 */
function risiOvoje({ sirina, visina, cx, cy, merilo, ovoji, semena, notri, konicePri, opis, dodatek = '', tok = 1, silnice = true }) {
  const b = poljeOvojev(ovoji, { cx, cy, merilo, tok });
  const okvir = { x0: -2, y0: -2, x1: sirina + 2, y1: visina + 2 };
  const crte = [];
  for (const yy of silnice ? semena : []) {
    const { kosi } = silnicaSkozi(cx, cy - yy * merilo, b, okvir);
    crte.push(...kosi);
  }
  const konice = crte.flatMap((t) => koniceSilnice(t, notri));
  for (const [x, y] of silnice ? konicePri(merilo) : []) {
    let naj = null;
    for (const t of crte) {
      const k = konicaBlizu(t, x, y);
      if (!naj || k.d < naj.d) naj = k;
    }
    if (naj && naj.d < 12) konice.push(naj.tocka);
  }
  const prerezi = ovoji.flatMap(({ x0, a }) => [prerez(cx + x0 * merilo, cy - a * merilo, tok > 0), prerez(cx + x0 * merilo, cy + a * merilo, tok < 0)]);
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="${opis}">`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...crte.map((t) => `    <path d="${pot(t)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    `  <g>`,
    ...prerezi,
    `  </g>`,
    dodatek,
    `</svg>`,
  ].join('\n');
}

function zanka() {
  const sirina = 420;
  const visina = 320;
  const cx = 210;
  const cy = 160;
  const merilo = 68;
  return risiOvoje({
    sirina,
    visina,
    cx,
    cy,
    merilo,
    ovoji: [{ x0: 0, a: 1 }],
    semena: [-0.8, -0.55, -0.28, 0, 0.28, 0.55, 0.8],
    notri: (x, y) => Math.abs(x - cx) < 0.25 * merilo && Math.abs(y - cy) < 0.7 * merilo,
    konicePri: () => [[cx, cy]],
    opis: 'Tokovna zanka v prerezu: zgoraj tok teče proti nam, spodaj od nas. Okoli vsakega prereza so silnice skoraj krogi; v sredini zanke kažejo vse v isto smer, v desno',
  });
}

function tuljava() {
  const sirina = 640;
  const visina = 316;
  const cx = 320;
  const cy = 158;
  const merilo = 54;
  const ovoji = Array.from({ length: 9 }, (_, k) => ({ x0: -2.2 + 0.55 * k, a: 1 }));
  const n = (x, y, c, b) => `    <text x="${f(x)}" y="${f(y)}" font-size="24" font-weight="700" fill="${b}" text-anchor="middle" stroke="${OZADJE}" stroke-width="5" paint-order="stroke">${c}</text>`;
  const dodatek = [`  <g class="ob-odgovoru">`, n(cx + 2.95 * merilo, cy - 0.42 * merilo, 'N', SEVER), n(cx - 2.95 * merilo, cy - 0.42 * merilo, 'S', JUG), `  </g>`].join('\n');
  return risiOvoje({
    sirina,
    visina,
    cx,
    cy,
    merilo,
    ovoji,
    semena: [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75],
    notri: (x, y) => Math.abs(x - cx) < 2.6 * merilo && Math.abs(y - cy) < 1.2 * merilo,
    konicePri: (m) => [
      [cx, cy],
      [cx, cy - 0.5 * m],
      [cx, cy + 0.5 * m],
    ],
    opis: 'Tuljava v prerezu: zgoraj tok v ovojih teče proti nam, spodaj od nas. V tuljavi so silnice vzporedne in kažejo v desno, zunaj se vračajo kot pri paličastem magnetu; desni konec je severni pol',
    dodatek,
  });
}

/**
 * Tuljava v prostoru: na sprednji strani ovojev teče tok navzdol, polje v
 * tuljavi kaže v desno, desni konec je severni pol. `obratno` obrne tok (in
 * s tem polje in pola); `polje` in `poli` izrišeta puščico polja in oznaki N, S.
 */
function tuljavaProstor({ obratno = false, polje: zPoljem = true, poli = true } = {}) {
  const sm = obratno ? -1 : 1;
  const sirina = 560;
  const visina = 266;
  const cy = 144;
  const a = 72;
  const x0 = 130;
  const x1 = 430;
  const zavoji = 6;
  const nagib = 0.32;
  const tocka = (t) => {
    const x = x0 + ((x1 - x0) * t) / (2 * Math.PI * zavoji);
    return [x + nagib * a * Math.sin(t), cy - a * Math.cos(t), Math.sin(t)];
  };
  const kosi = { spredaj: [], zadaj: [] };
  let trenutni = null;
  let spredaj = null;
  const korakov = 720;
  for (let i = 0; i <= korakov; i++) {
    const t = (2 * Math.PI * zavoji * i) / korakov;
    const [x, y, z] = tocka(t);
    const s = z >= 0;
    if (s !== spredaj) {
      if (trenutni) trenutni.push([x, y]);
      trenutni = [[x, y]];
      (s ? kosi.spredaj : kosi.zadaj).push(trenutni);
      spredaj = s;
    } else trenutni.push([x, y]);
  }
  const deli = [];
  deli.push(`  <g fill="none" stroke="${TIHO}" stroke-width="2" stroke-linecap="round">`, ...kosi.zadaj.map((t) => `    <path d="${pot(t, 2)}" />`), `  </g>`);
  // polje v tuljavi
  if (zPoljem) {
    const [za, ko] = obratno ? [x1 + 10, x0 + 10] : [x0 + 10, x1 + 10];
    deli.push(puscica(za, cy, ko, cy, { debelina: 3, konicaDolzina: 16, konicaSirina: 7, barva: SEVER }));
  }
  deli.push(`  <g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">`, ...kosi.spredaj.map((t) => `    <path d="${pot(t, 2)}" />`), `  </g>`);
  // tok na sprednji strani ovojev teče navzdol
  const konice = [];
  for (let k = 0; k < zavoji; k++) {
    const t = Math.PI / 2 + 2 * Math.PI * k + 0.15;
    const [x, y] = tocka(t);
    const [x2, y2] = tocka(t + 0.05);
    const l = Math.hypot(x2 - x, y2 - y);
    konice.push(`    <polygon points="${konicaV(x, y, (sm * (x2 - x)) / l, (sm * (y2 - y)) / l, 12, 5.5)}" />`);
  }
  deli.push(`  <g fill="currentColor">`, ...konice, `  </g>`);
  // dovod in odvod
  const [xa, ya] = tocka(0);
  const [xb, yb] = tocka(2 * Math.PI * zavoji);
  deli.push(`  <path d="M${f(xa - 70)},${f(ya - 30)} L${f(xa - 20)},${f(ya - 30)} L${f(xa)},${f(ya)}" fill="none" stroke="currentColor" stroke-width="3" />`);
  deli.push(`  <path d="M${f(xb)},${f(yb)} L${f(xb + 20)},${f(yb - 30)} L${f(xb + 70)},${f(yb - 30)}" fill="none" stroke="currentColor" stroke-width="3" />`);
  deli.push(`  <polygon points="${konicaV(xa - 40, ya - 30, sm, 0, 12, 5.5)}" fill="currentColor" />`);
  deli.push(`  <polygon points="${konicaV(xb + 48, yb - 30, sm, 0, 12, 5.5)}" fill="currentColor" />`);
  deli.push(oznaka(xa - 40, ya - 42, 'I', { poseben: ' font-style="italic"' }));
  const pol = (x, c, b) => `    <text x="${f(x)}" y="${f(cy + 9)}" font-size="26" font-weight="700" fill="${b}" text-anchor="middle">${c}</text>`;
  if (poli) {
    const [desno, levo] = obratno ? [['S', JUG], ['N', SEVER]] : [['N', SEVER], ['S', JUG]];
    deli.push(`  <g>`, pol(x1 + 72, ...desno), pol(x0 - 58, ...levo), `  </g>`);
  }
  const opis = obratno
    ? `Tuljava v prostoru: na sprednji strani ovojev teče tok navzgor${poli ? '; polje v tuljavi kaže v levo, zato je levi konec severni pol N, desni južni pol S' : ''}`
    : `Tuljava v prostoru: na sprednji strani ovojev teče tok navzdol${poli ? '; polje v tuljavi kaže v desno, zato je desni konec severni pol N, levi južni pol S' : ''}`;
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="${opis}">`,
    ...deli,
    `</svg>`,
  ].join('\n');
}

/* ---------- električni dipol za primerjavo ---------- */

/** Električne silnice para nasprotnih nabojev: od + do −. */
function dipol() {
  const sirina = 600;
  const visina = 340;
  const cy = 170;
  const xp = 200;
  const xm = 400;
  const naboji = [
    { x: xp, y: cy, q: 1 },
    { x: xm, y: cy, q: -1 },
  ];
  const okvir = { x0: -2, y0: -2, x1: sirina + 2, y1: visina + 2 };
  const rn = 18;
  const crte = [];
  const konice = [];
  const koti = [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180];
  for (const k of koti) {
    const a = (k * Math.PI) / 180;
    const x0 = xp + rn * Math.cos(a);
    const y0 = cy - rn * Math.sin(a);
    const t = sledi(x0, y0, naboji, okvir, (x, y) => Math.hypot(x - xm, y - cy) < rn);
    crte.push(t.tocke);
    konice.push(t.razlog === 'konec' ? konica(t.tocke, dolzinaPoti(t.tocke) / 2) : konica(t.tocke, 48));
    if (t.razlog === 'okvir') {
      const zrcalo = t.tocke.map(([x, y]) => [2 * ((xp + xm) / 2) - x, y]).reverse();
      crte.push(zrcalo);
      konice.push(konica([...zrcalo].reverse(), 48, true));
    }
  }
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Električne silnice para nasprotnih nabojev: začnejo se na pozitivnem in končajo na negativnem naboju">`,
    `  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`,
    ...crte.map((t) => `    <path d="${pot(t)}" />`),
    `  </g>`,
    `  <g fill="currentColor">`,
    ...konice.filter(Boolean).map((p) => `    <polygon points="${p}" />`),
    `  </g>`,
    `  <g fill="${PLOSKEV}" stroke="currentColor" stroke-width="2.5">`,
    `    <circle cx="${xp}" cy="${cy}" r="${rn}" />`,
    `    <circle cx="${xm}" cy="${cy}" r="${rn}" />`,
    `  </g>`,
    `  <g font-size="24" font-weight="700" fill="currentColor" text-anchor="middle">`,
    `    <text x="${xp}" y="${cy + 8}">+</text>`,
    `    <text x="${xm}" y="${cy + 8}">–</text>`,
    `  </g>`,
    `</svg>`,
  ].join('\n');
}

/* ---------- slike za naloge ---------- */

/** Točka s črko; (dx, dy) je zamik črke od točke. */
function tockaZ(x, y, crka, dx, dy) {
  return [
    `    <circle cx="${f(x)}" cy="${f(y)}" r="3.5" fill="currentColor" />`,
    oznaka(x + dx, y + dy + 6, crka, { velikost: 18, poseben: ' font-weight="700"' }),
  ].join('\n');
}

/** Prerez vodnika brez oznake smeri toka (smer določi dijak). */
const prazenPrerez = (x, y, r = 10) =>
  `    <circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${PLOSKEV}" stroke="currentColor" stroke-width="2" />`;

/** Konica na krožnici pri kotu th (y navzgor); smer 1: nasprotno urinemu kazalcu. */
function konicaNaKrogu(cx, cy, r, th, smer, v = 11, s = 5) {
  return `    <polygon points="${konicaV(cx + r * Math.cos(th), cy - r * Math.sin(th), -Math.sin(th) * smer, -Math.cos(th) * smer, v, s)}" />`;
}

/**
 * Navpičen vodnik s tokom navzgor, pogled od zgoraj: točke A–D na krogu okoli
 * vodnika. Rešitev: ⊙, krožne silnice v nasprotni smeri urinega kazalca, igle.
 */
function nalogaTloris(resitev) {
  const v = 280;
  const c = v / 2;
  const r = 84;
  const tocke = [
    ['A', 90],
    ['B', 0],
    ['C', 270],
    ['D', 180],
  ];
  const deli = [];
  if (resitev) {
    deli.push(`  <g fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85">`, ...[42, 84, 126].map((rr) => `    <circle cx="${c}" cy="${c}" r="${rr}" />`), `  </g>`);
    const konice = [
      [42, 45],
      [42, 225],
      [84, 135],
      [84, 315],
      [126, 45],
      [126, 225],
    ].map(([rr, st]) => konicaNaKrogu(c, c, rr, (st * Math.PI) / 180, 1));
    deli.push(`  <g fill="currentColor">`, ...konice, `  </g>`);
  }
  for (const [crka, st] of tocke) {
    const th = (st * Math.PI) / 180;
    const x = c + r * Math.cos(th);
    const y = c - r * Math.sin(th);
    const dx = 18 * Math.cos(th + Math.PI / 4);
    const dy = -18 * Math.sin(th + Math.PI / 4);
    if (resitev) {
      deli.push(`  <g stroke="currentColor" stroke-width="1" stroke-linejoin="round">`, igla(x, y, -Math.sin(th), -Math.cos(th), 38, 11), `  </g>`);
      deli.push(oznaka(x + 1.3 * dx, y + 1.3 * dy + 6, crka, { velikost: 18, poseben: ' font-weight="700"' }));
    } else deli.push(tockaZ(x, y, crka, dx, dy));
  }
  deli.push(resitev ? prerez(c, c, true, 11) : prazenPrerez(c, c, 11));
  const opis = resitev
    ? 'Pogled od zgoraj: tok teče proti nam, silnice so krogi v nasprotni smeri urinega kazalca. Igla v A kaže levo, v B navzgor, v C desno, v D navzdol'
    : 'Pogled od zgoraj na vodnik, ki gre navpično skozi ploščo; točke A zgoraj, B desno, C spodaj in D levo od vodnika';
  return [`<svg class="skica" viewBox="0 0 ${v} ${v}" role="img" aria-label="${opis}">`, ...deli, `</svg>`].join('\n');
}

/** Trije vodniki v prerezu, ob vsakem igla; iz igle določimo smer toka. */
function nalogaSmerToka(resitev) {
  const sirina = 600;
  const visina = 200;
  const cy = 92;
  const r = 56;
  const primeri = [
    { x: 100, th: 90, iz: false },
    { x: 300, th: 0, iz: true },
    { x: 500, th: 180, iz: false },
  ];
  const deli = [];
  primeri.forEach(({ x, th, iz }, i) => {
    const t = (th * Math.PI) / 180;
    const smer = iz ? 1 : -1;
    if (resitev) {
      deli.push(`  <circle cx="${x}" cy="${cy}" r="${r}" fill="none" stroke="currentColor" stroke-width="1.6" opacity="0.85" />`);
      deli.push(`  <g fill="currentColor">`, konicaNaKrogu(x, cy, r, t + Math.PI, smer), `  </g>`);
    }
    const ux = -Math.sin(t) * smer;
    const uy = -Math.cos(t) * smer;
    deli.push(`  <g stroke="currentColor" stroke-width="1" stroke-linejoin="round">`, igla(x + r * Math.cos(t), cy - r * Math.sin(t), ux, uy, 40, 11), `  </g>`);
    deli.push(resitev ? prerez(x, cy, iz, 11) : prazenPrerez(x, cy, 11));
    deli.push(oznaka(x, visina - 12, `${i + 1}`, { velikost: 18, poseben: ' font-weight="700"' }));
  });
  const opis = resitev
    ? 'Rešitev: v vodniku 1 tok teče od nas, v vodniku 2 proti nam, v vodniku 3 od nas; silnice skozi igle so krogi okoli vodnikov'
    : 'Trije vodniki v prerezu: pri vodniku 1 je igla nad njim in kaže desno, pri vodniku 2 je desno od njega in kaže navzgor, pri vodniku 3 je levo od njega in kaže navzgor';
  return [`<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="${opis}">`, ...deli, `</svg>`].join('\n');
}

/** Krožna zanka na mizi; gledano od zgoraj teče tok v smeri urinega kazalca. */
function nalogaZanka() {
  const sirina = 440;
  const visina = 250;
  const cx = 220;
  const cy = 108;
  const rx = 150;
  const ry = 50;
  const vrzel = 0.06;
  const tocka = (t) => [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  const tocke = [];
  for (let i = 0; i <= 400; i++) tocke.push(tocka(Math.PI / 2 + vrzel + ((2 * Math.PI - 2 * vrzel) * i) / 400));
  const deli = [];
  deli.push(
    `  <polygon points="${cx - 175},${cy - 78} ${cx + 175},${cy - 78} ${cx + 210},${cy + 82} ${cx - 210},${cy + 82}" fill="${PLOSKEV}" stroke="${TIHO}" stroke-width="1.2" />`,
  );
  deli.push(`  <path d="${pot(tocke, 2)}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" />`);
  const konice = [0.2, 0.8, 1.25, 1.75].map((k) => {
    const t = k * Math.PI;
    const [x, y] = tocka(t);
    const ux = -rx * Math.sin(t);
    const uy = ry * Math.cos(t);
    const l = Math.hypot(ux, uy);
    return `    <polygon points="${konicaV(x, y, ux / l, uy / l, 14, 6)}" />`;
  });
  deli.push(`  <g fill="currentColor">`, ...konice, `  </g>`);
  // dovoda: tok priteče po levem in odteče po desnem
  const [xl, yl] = tocka(Math.PI / 2 + vrzel);
  const [xd, yd] = tocka(Math.PI / 2 - vrzel);
  deli.push(`  <path d="M${f(xl)},${f(yl)} L${f(xl - 6)},${visina - 8} M${f(xd)},${f(yd)} L${f(xd + 6)},${visina - 8}" fill="none" stroke="currentColor" stroke-width="3.5" />`);
  deli.push(`  <g fill="currentColor">`, `    <polygon points="${konicaV(xl - 4, yl + 42, 0, -1, 12, 5.5)}" />`, `    <polygon points="${konicaV(xd + 4, yd + 42, 0, 1, 12, 5.5)}" />`, `  </g>`);
  deli.push(oznaka(xl - 22, yl + 50, 'I', { poseben: ' font-style="italic"' }));
  return [
    `<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="Krožna zanka leži na mizi; gledano od zgoraj teče tok v smeri urinega kazalca. Tok priteče po levem dovodu in odteče po desnem">`,
    ...deli,
    `</svg>`,
  ].join('\n');
}

/** Tuljava v prerezu z obrnjenim tokom (zgoraj ⊗): levo severni pol. */
function nalogaTuljava(resitev) {
  const sirina = 560;
  const visina = 300;
  const cx = 280;
  const cy = 150;
  const merilo = 42;
  const ovoji = Array.from({ length: 7 }, (_, k) => ({ x0: -1.65 + 0.55 * k, a: 1 }));
  const n = (x, y, c, b) => `    <text x="${f(x)}" y="${f(y)}" font-size="24" font-weight="700" fill="${b}" text-anchor="middle" stroke="${OZADJE}" stroke-width="5" paint-order="stroke">${c}</text>`;
  const dodatek = resitev ? [`  <g>`, n(cx - 2.45 * merilo, cy - 0.42 * merilo, 'N', SEVER), n(cx + 2.45 * merilo, cy - 0.42 * merilo, 'S', JUG), `  </g>`].join('\n') : '';
  return risiOvoje({
    sirina,
    visina,
    cx,
    cy,
    merilo,
    ovoji,
    tok: -1,
    silnice: resitev,
    semena: [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75],
    notri: (x, y) => Math.abs(x - cx) < 2.05 * merilo && Math.abs(y - cy) < 1.2 * merilo,
    konicePri: (m) => [
      [cx, cy],
      [cx, cy - 0.5 * m],
      [cx, cy + 0.5 * m],
    ],
    opis: resitev
      ? 'Rešitev: v tuljavi so silnice vzporedne in kažejo v levo, zunaj se vračajo kot pri paličastem magnetu; levi konec je severni pol N, desni južni pol S'
      : 'Tuljava v prerezu skozi os: zgoraj tok v ovojih teče od nas, spodaj proti nam',
    dodatek,
  });
}

/**
 * Dva vzporedna vodnika v prerezu in točke A, M, B na premici skozi oba.
 * Silnice: pri enako usmerjenih tokovih Cassinijeve krivulje (r₁r₂ = konst.),
 * pri nasprotnih Apolonijevi krogi (r₁/r₂ = konst.).
 */
function dvaVodnika({ obratno = false, resitev = false } = {}) {
  const sirina = 460;
  const visina = 300;
  const cx = 230;
  const cy = 150;
  const d = 64;
  const vodniki = [
    { x: cx - d, s: 1 },
    { x: cx + d, s: obratno ? -1 : 1 },
  ];
  const b = (x, y) => {
    let bx = 0;
    let by = 0;
    for (const v of vodniki) {
      const dx = x - v.x;
      const dy = y - cy;
      const r2 = dx * dx + dy * dy + 1e-9;
      bx += (v.s * dy) / r2;
      by += (-v.s * dx) / r2;
    }
    return [bx, by];
  };
  const deli = [];
  if (resitev) {
    const okvir = { x0: -2, y0: -2, x1: sirina + 2, y1: visina + 2 };
    let semena;
    if (!obratno) {
      const notranje = [0.6, 0.88].map((c) => d * (1 - Math.sqrt(1 - c)));
      const zunanje = [1.35, 2.2, 4.5].map((c) => d * (Math.sqrt(1 + c) - 1));
      // konica manjše zanke na zunanji, večje na notranji strani, da se ne prekrivata
      semena = [
        ...notranje.flatMap((s, i) => [cx - d + s, cx + d - s].map((x) => [x, i === 0 ? 'zunaj' : 'znotraj'])),
        ...zunanje.map((s) => [cx + d + s, null]),
      ];
    } else {
      const notranje = [0.22, 0.48].map((k) => (2 * d * k) / (1 + k));
      semena = [...notranje.flatMap((s, i) => [cx - d + s, cx + d - s].map((x) => [x, i === 0 ? 'zunaj' : null])), [cx, null]];
    }
    const crte = [];
    const konice = [];
    for (const [x0, stran] of semena) {
      const { kosi, sklenjena } = silnicaSkozi(x0, cy, b, okvir, 0.8);
      for (const t of kosi) {
        crte.push(t);
        if (sklenjena) {
          // zanke okoli enega vodnika: konica na zunanji ali notranji strani; sicer zgoraj (in spodaj)
          const naj = (mera) => t.reduce((n, p, i) => (i > 0 && mera(p) > mera(t[n]) ? i : n), 1);
          const kje =
            stran === 'zunaj'
              ? [naj((p) => Math.abs(p[0] - cx))]
              : stran === 'znotraj'
                ? [naj((p) => -Math.abs(p[0] - cx))]
                : dolzinaPoti(t) > 300
                  ? [naj((p) => -p[1]), naj((p) => p[1])]
                  : [naj((p) => -p[1])];
          for (const i of kje) {
            const [ax, ay] = t[i - 1];
            const [bx2, by2] = t[i];
            const l = Math.hypot(bx2 - ax, by2 - ay) || 1;
            konice.push(konicaV(bx2, by2, (bx2 - ax) / l, (by2 - ay) / l, 11, 5));
          }
        } else konice.push(konicaBlizu(t, x0, cy - 48).tocka);
      }
    }
    deli.push(`  <g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">`, ...crte.map((t) => `    <path d="${pot(t)}" />`), `  </g>`);
    deli.push(`  <g fill="currentColor">`, ...konice.map((p) => `    <polygon points="${p}" />`), `  </g>`);
  }
  deli.push(prerez(vodniki[0].x, cy, true, 11), prerez(vodniki[1].x, cy, vodniki[1].s > 0, 11));
  deli.push(tockaZ(cx - 2 * d, cy, 'A', -14, -18), tockaZ(cx, cy, 'M', 12, -24), tockaZ(cx + 2 * d, cy, 'B', 14, -18));
  const opis = obratno
    ? 'Dva vzporedna vodnika v prerezu: v levem tok teče proti nam, v desnem od nas. Silnice so krogi okoli vsakega vodnika; med vodnikoma kažejo vse navzgor, polje je tam najmočnejše'
    : resitev
      ? 'Dva vzporedna vodnika v prerezu, v obeh tok teče proti nam. Blizu vodnikov so silnice krogi okoli vsakega posebej, dlje stran ovali okoli obeh; v točki M je polje nič'
      : 'Dva vzporedna vodnika v prerezu, v obeh tok teče proti nam; točka A je levo od levega vodnika, M na sredini med njima, B desno od desnega';
  return [`<svg class="skica" viewBox="0 0 ${sirina} ${visina}" role="img" aria-label="${opis}">`, ...deli, `</svg>`].join('\n');
}

/* ---------- izbira ---------- */

export const SLIKE = {
  oersted,
  'vodnik-prostor': vodnikProstor,
  'vodnik-tloris': () => vodnikTloris(true),
  'vodnik-tloris-v': () => vodnikTloris(false, true),
  'desna-roka': desnaRoka,
  zanka,
  tuljava,
  'tuljava-prostor': () => tuljavaProstor(),
  dipol,
  'naloga-tloris': () => nalogaTloris(false),
  'naloga-tloris-resitev': () => nalogaTloris(true),
  'naloga-smer-toka': () => nalogaSmerToka(false),
  'naloga-smer-toka-resitev': () => nalogaSmerToka(true),
  'naloga-zanka': nalogaZanka,
  'naloga-tuljava-prostor': () => tuljavaProstor({ obratno: true, polje: false, poli: false }),
  'naloga-tuljava-prostor-resitev': () => tuljavaProstor({ obratno: true }),
  'naloga-tuljava': () => nalogaTuljava(false),
  'naloga-tuljava-resitev': () => nalogaTuljava(true),
  'dva-vodnika': () => dvaVodnika(),
  'dva-vodnika-resitev': () => dvaVodnika({ resitev: true }),
  'dva-vodnika-obratno': () => dvaVodnika({ obratno: true, resitev: true }),
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ime = process.argv[2];
  if (!ime || !SLIKE[ime]) {
    console.error(`Uporaba: node scripts/polje-toka.mjs <${Object.keys(SLIKE).join(' | ')}>`);
    process.exit(1);
  }
  console.log(SLIKE[ime]());
}
