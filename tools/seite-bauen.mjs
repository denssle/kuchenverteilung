// Baut public/index.html aus src/index.html und daten/laender.json.
//
//   node tools/seite-bauen.mjs
//
// Setzt an zwei Stellen ein:
//   /* LAENDER-CSS */          -> pro Land eine :has()-Regel mit den Werten
//   <!-- LAENDER-OPTIONEN -->  -> die <option>s der Länderwahl

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const STANDARD = 'DE';

// So, wie es in „Wie ist das Vermögen in … verteilt?“ passt
const NAMEN = {
  CN: 'China',
  DE: 'Deutschland',
  FR: 'Frankreich',
  GB: 'Großbritannien',
  IN: 'Indien',
  IT: 'Italien',
  AT: 'Österreich',
  CH: 'der Schweiz',
  ES: 'Spanien',
  US: 'den USA',
};
// Sortiert ohne Artikel
const sortName = (k) => NAMEN[k].replace(/^(der|den|die) /, '');

const daten = JSON.parse(readFileSync(join(WURZEL, 'daten', 'laender.json'), 'utf8'));
let seite = readFileSync(join(WURZEL, 'src', 'index.html'), 'utf8');

const codes = Object.keys(daten.laender).sort((a, b) => sortName(a).localeCompare(sortName(b), 'de'));
for (const k of codes) if (!NAMEN[k]) throw new Error(`Kein Name für ${k} in NAMEN`);

const css = codes.map((k) => {
  const { jahr, anteile } = daten.laender[k];
  const werte = anteile.map((a, i) => {
    const zehntel = Math.max(0, Math.round(a * 1000));
    const n = i + 1;
    return `--w${n}: ${zehntel}; --w${n}g: ${Math.floor(zehntel / 10)}; --w${n}k: ${zehntel % 10};`;
  });
  return `  main:has(#land option[value="${k.toLowerCase()}"]:checked) {\n    ${werte.join('\n    ')}\n    --jahr: ${jahr};\n  }`;
}).join('\n');

const optionen = codes
  .map((k) => `<option value="${k.toLowerCase()}"${k === STANDARD ? ' selected' : ''}>${NAMEN[k]}</option>`)
  .join('\n      ');

const ersetze = (marke, inhalt) => {
  if (seite.split(marke).length !== 2) throw new Error(`Marke ${marke} nicht genau einmal in src/index.html`);
  seite = seite.replace(marke, () => inhalt);
};
// Leute um die Teller: von 100 Menschen gehören so viele zu jeder Gruppe.
// Sie sitzen in Ringen um den Teller (Radius 4 rem); passen sie nicht in
// einen Ring, kommt ein zweiter dazu.
const LEUTE = [1, 9, 40, 50];
const RING_START = 4.75; // rem, Abstand des ersten Rings zur Tellermitte
const RING_ABSTAND = 0.85; // rem zwischen den Ringen
const PLATZ = 0.85; // rem, die ein Mensch im Ring braucht

function leute(anzahl) {
  const kapazitaet = (k) => Math.floor((2 * Math.PI * (RING_START + k * RING_ABSTAND)) / PLATZ);
  let ringe = 1;
  while ([...Array(ringe).keys()].reduce((s, k) => s + kapazitaet(k), 0) < anzahl) ringe++;
  const gesamt = [...Array(ringe).keys()].reduce((s, k) => s + kapazitaet(k), 0);

  const teile = [];
  let rest = anzahl;
  for (let k = 0; k < ringe; k++) {
    const n = k === ringe - 1 ? rest : Math.round((anzahl * kapazitaet(k)) / gesamt);
    rest -= n;
    const r = RING_START + k * RING_ABSTAND;
    for (let j = 0; j < n; j++) {
      const winkel = ((j + (k % 2) * 0.5) * 360) / n; // äußere Ringe versetzt
      teile.push(`<i class="mensch" style="--w:${winkel.toFixed(1)}deg;--r:${r}rem"></i>`);
    }
  }
  return `<div class="leute" aria-hidden="true">${teile.join('')}</div>`;
}

ersetze('  /* LAENDER-CSS */', css);
LEUTE.forEach((n, i) => ersetze(`<!-- LEUTE:${i + 1} -->`, leute(n)));
ersetze('<!-- LAENDER-OPTIONEN -->', optionen);

mkdirSync(join(WURZEL, 'public'), { recursive: true });
writeFileSync(join(WURZEL, 'public', 'index.html'), seite);
console.log(`public/index.html gebaut: ${codes.length} Länder`);
