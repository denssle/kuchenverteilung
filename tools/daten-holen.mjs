// Holt die Vermögensanteile aus der World Inequality Database (wid.world).
//
// Die WID bietet nur ein Gesamt-ZIP (~800 MB) an. Der Server kann aber
// Teilbereiche liefern (HTTP Range), also lesen wir nur das Inhaltsverzeichnis
// am Ende des ZIPs und danach gezielt die Dateien der gewünschten Länder.
//
//   node tools/daten-holen.mjs          -> schreibt daten/laender.json
//   node tools/daten-holen.mjs --liste  -> zeigt nur, was geladen würde
//
// Keine Abhängigkeiten, braucht Node 18+ (fetch).

import { inflateRawSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL_ZIP = 'https://wid.world/bulk_download/wid_all_data.zip';
const LAENDER = ['DE', 'AT', 'CH', 'FR', 'IT', 'ES', 'GB', 'US', 'CN', 'IN'];

// Anteil am Nettovermögen, Erwachsene, gleichmäßig auf Paare verteilt
const VARIABLE = 'shweal992j';
const GRUPPEN = ['p99p100', 'p90p99', 'p50p90', 'p0p50'];

const ZIEL = join(dirname(fileURLToPath(import.meta.url)), '..', 'daten', 'laender.json');
const nurListe = process.argv.includes('--liste');

async function bereich(start, ende) {
  const r = await fetch(URL_ZIP, { headers: { Range: `bytes=${start}-${ende}` } });
  if (r.status !== 206) throw new Error(`Server liefert keinen Teilbereich (HTTP ${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

async function groesse() {
  const r = await fetch(URL_ZIP, { method: 'HEAD' });
  if (!r.ok) throw new Error(`HEAD fehlgeschlagen (HTTP ${r.status})`);
  return { laenge: Number(r.headers.get('content-length')), stand: r.headers.get('last-modified') };
}

// Inhaltsverzeichnis (Central Directory) lesen
async function inhaltsverzeichnis(laenge) {
  const schwanz = await bereich(Math.max(0, laenge - 70000), laenge - 1);
  const eocd = schwanz.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('Ende des ZIP-Inhaltsverzeichnisses nicht gefunden');

  let anzahl = schwanz.readUInt16LE(eocd + 10);
  let cdGroesse = schwanz.readUInt32LE(eocd + 12);
  let cdStart = schwanz.readUInt32LE(eocd + 16);

  // ZIP64: Werte stehen im ZIP64-EOCD-Datensatz
  if (cdStart === 0xffffffff || anzahl === 0xffff || cdGroesse === 0xffffffff) {
    const loc = schwanz.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x07]), eocd);
    const z64pos = Number(schwanz.readBigUInt64LE(loc + 8));
    const z64 = await bereich(z64pos, z64pos + 55);
    anzahl = Number(z64.readBigUInt64LE(32));
    cdGroesse = Number(z64.readBigUInt64LE(40));
    cdStart = Number(z64.readBigUInt64LE(48));
  }

  const cd = await bereich(cdStart, cdStart + cdGroesse - 1);
  const eintraege = [];
  let p = 0;
  for (let i = 0; i < anzahl; i++) {
    if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error('Inhaltsverzeichnis kaputt');
    const methode = cd.readUInt16LE(p + 10);
    let gepackt = cd.readUInt32LE(p + 20);
    let entpackt = cd.readUInt32LE(p + 24);
    const nameLen = cd.readUInt16LE(p + 28);
    const extraLen = cd.readUInt16LE(p + 30);
    const kommLen = cd.readUInt16LE(p + 32);
    let offset = cd.readUInt32LE(p + 42);
    const name = cd.toString('utf8', p + 46, p + 46 + nameLen);

    // ZIP64-Extrafeld: ersetzt die Felder, die auf 0xffffffff stehen
    let e = p + 46 + nameLen;
    const eEnde = e + extraLen;
    while (e + 4 <= eEnde) {
      const id = cd.readUInt16LE(e), len = cd.readUInt16LE(e + 2);
      if (id === 0x0001) {
        let q = e + 4;
        if (entpackt === 0xffffffff) { entpackt = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (gepackt === 0xffffffff) { gepackt = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (offset === 0xffffffff) { offset = Number(cd.readBigUInt64LE(q)); q += 8; }
      }
      e += 4 + len;
    }

    eintraege.push({ name, methode, gepackt, entpackt, offset });
    p += 46 + nameLen + extraLen + kommLen;
  }
  return eintraege;
}

async function dateiLesen(eintrag) {
  const kopf = await bereich(eintrag.offset, eintrag.offset + 29);
  const datenStart = eintrag.offset + 30 + kopf.readUInt16LE(26) + kopf.readUInt16LE(28);
  const roh = await bereich(datenStart, datenStart + eintrag.gepackt - 1);
  if (eintrag.methode === 0) return roh.toString('utf8');
  if (eintrag.methode === 8) return inflateRawSync(roh).toString('utf8');
  throw new Error(`Unbekannte Kompression ${eintrag.methode} bei ${eintrag.name}`);
}

// Aus der Länder-CSV die neuesten Werte holen, für die alle vier Gruppen da sind
function auswerten(csv) {
  const zeilen = csv.split(/\r?\n/);
  const kopf = zeilen[0].split(';');
  const sp = (n) => {
    const i = kopf.indexOf(n);
    if (i < 0) throw new Error(`Spalte ${n} fehlt (Kopf: ${zeilen[0]})`);
    return i;
  };
  const iVar = sp('variable'), iPerz = sp('percentile'), iJahr = sp('year'), iWert = sp('value');

  // p90p99 fehlt bei vielen Ländern; dann aus den obersten 10 % minus dem
  // obersten 1 % rechnen.
  const BENOETIGT = [...GRUPPEN, 'p90p100'];
  const proJahr = new Map();
  for (let z = 1; z < zeilen.length; z++) {
    const f = zeilen[z].split(';');
    if (f[iVar] !== VARIABLE || !BENOETIGT.includes(f[iPerz])) continue;
    const jahr = Number(f[iJahr]);
    if (!proJahr.has(jahr)) proJahr.set(jahr, {});
    proJahr.get(jahr)[f[iPerz]] = Number(f[iWert]);
  }
  for (const w of proJahr.values()) {
    if (!Number.isFinite(w.p90p99) && Number.isFinite(w.p90p100) && Number.isFinite(w.p99p100)) {
      w.p90p99 = w.p90p100 - w.p99p100;
    }
  }
  const jahre = [...proJahr.keys()]
    .filter((j) => GRUPPEN.every((g) => Number.isFinite(proJahr.get(j)[g])))
    .sort((a, b) => b - a);
  if (!jahre.length) return null;
  const w = proJahr.get(jahre[0]);
  return { jahr: jahre[0], anteile: GRUPPEN.map((g) => Math.round(w[g] * 1e4) / 1e4) };
}

const { laenge, stand } = await groesse();
console.log(`ZIP: ${(laenge / 1e6).toFixed(0)} MB, Stand ${stand}`);
const alle = await inhaltsverzeichnis(laenge);
console.log(`Inhaltsverzeichnis: ${alle.length} Dateien`);

const gesucht = LAENDER.map((k) => {
  const e = alle.find((x) => x.name.endsWith(`WID_data_${k}.csv`));
  if (!e) throw new Error(`Keine Datei für ${k} im ZIP`);
  return [k, e];
});

// --untersuchen=DE: welche Vermögensanteils-Variablen gibt es, für welche Jahre?
const unters = process.argv.find((a) => a.startsWith('--untersuchen='));
if (unters) {
  const k = unters.split('=')[1];
  const csv = await dateiLesen(gesucht.find(([x]) => x === k)[1]);
  const zeilen = csv.split(/\r?\n/);
  console.log('Kopf:', zeilen[0]);
  const kopf = zeilen[0].split(';');
  const iVar = kopf.indexOf('variable'), iPerz = kopf.indexOf('percentile'), iJahr = kopf.indexOf('year');
  const stat = new Map();
  for (const z of zeilen.slice(1)) {
    const f = z.split(';');
    if (!f[iVar]?.startsWith('shweal') || !GRUPPEN.includes(f[iPerz])) continue;
    const s = `${f[iVar]} ${f[iPerz]}`;
    const j = Number(f[iJahr]);
    const alt = stat.get(s) ?? { n: 0, von: j, bis: j };
    stat.set(s, { n: alt.n + 1, von: Math.min(alt.von, j), bis: Math.max(alt.bis, j) });
  }
  for (const [s, v] of [...stat].sort()) console.log(`${s}: ${v.n} Werte, ${v.von}–${v.bis}`);
  process.exit(0);
}

if (nurListe) {
  let summe = 0;
  for (const [k, e] of gesucht) {
    summe += e.gepackt;
    console.log(`${k}  ${e.name}  ${(e.gepackt / 1e6).toFixed(1)} MB gepackt, ${(e.entpackt / 1e6).toFixed(1)} MB entpackt`);
  }
  console.log(`Zusammen zu laden: ${(summe / 1e6).toFixed(1)} MB`);
  process.exit(0);
}

const ergebnis = { quelle: 'World Inequality Database, wid.world', variable: VARIABLE, gruppen: GRUPPEN, stand, laender: {} };
for (const [k, e] of gesucht) {
  const daten = auswerten(await dateiLesen(e));
  if (!daten) { console.warn(`${k}: keine vollständigen Werte für ${VARIABLE}`); continue; }
  ergebnis.laender[k] = daten;
  const summe = daten.anteile.reduce((a, b) => a + b, 0);
  console.log(`${k} ${daten.jahr}: ${daten.anteile.map((a) => (a * 100).toFixed(1)).join(' / ')}  (Summe ${(summe * 100).toFixed(1)} %)`);
}

mkdirSync(dirname(ZIEL), { recursive: true });
writeFileSync(ZIEL, JSON.stringify(ergebnis, null, 2) + '\n');
console.log(`Geschrieben: ${ZIEL}`);
