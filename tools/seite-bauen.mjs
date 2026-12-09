// Baut die Seiten aus src/index.html und daten/laender.json.
//
//   node tools/seite-bauen.mjs
//
// Ergebnis in public/: eine Seite pro Land (de.html, us.html …) und
// index.html als Kopie der Deutschland-Seite. Eigene Seiten statt einer
// Seite mit allen Ländern, damit die Regler beim Landeswechsel frisch bei 0
// starten – ohne JavaScript geht das anders nicht.
//
// Marken in der Vorlage:
//   <!-- TITEL -->           -> Seitentitel
//   /* LAENDER-CSS */        -> die Werte des Landes als CSS-Variablen
//   <!-- LAENDER-MENUE -->   -> Aufklappmenü mit Links zu allen Ländern
//   <!-- LEUTE:1 --> … :4    -> die Leute um die Teller

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUSGABE = join(WURZEL, 'public');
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
const datei = (k) => `${k.toLowerCase()}.html`;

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

function landesCss(k) {
  const { jahr, anteile } = daten.laender[k];
  const werte = anteile.map((a, i) => {
    const zehntel = Math.max(0, Math.round(a * 1000));
    const n = i + 1;
    return `--w${n}: ${zehntel}; --w${n}g: ${Math.floor(zehntel / 10)}; --w${n}k: ${zehntel % 10};`;
  });
  return `  main {\n    ${werte.join('\n    ')}\n    --jahr: ${jahr};\n  }`;
}

function menue(aktuell) {
  const links = codes.map((k) => k === aktuell
    ? `<li><a href="${datei(k)}" aria-current="page">${NAMEN[k]}</a></li>`
    : `<li><a href="${datei(k)}">${NAMEN[k]}</a></li>`);
  return `<details class="land">
      <summary>${NAMEN[aktuell]}</summary>
      <ul>
        ${links.join('\n        ')}
      </ul>
    </details>`;
}

const daten = JSON.parse(readFileSync(join(WURZEL, 'daten', 'laender.json'), 'utf8'));
const vorlage = readFileSync(join(WURZEL, 'src', 'index.html'), 'utf8');

const codes = Object.keys(daten.laender).sort((a, b) => sortName(a).localeCompare(sortName(b), 'de'));
for (const k of codes) if (!NAMEN[k]) throw new Error(`Kein Name für ${k} in NAMEN`);
if (!codes.includes(STANDARD)) throw new Error(`Standardland ${STANDARD} fehlt in den Daten`);

function seiteFuer(k) {
  let seite = vorlage;
  const ersetze = (marke, inhalt) => {
    if (seite.split(marke).length !== 2) throw new Error(`Marke ${marke} nicht genau einmal in src/index.html`);
    seite = seite.replace(marke, () => inhalt);
  };
  ersetze('<!-- TITEL -->', `Vermögen in ${NAMEN[k]} – Kuchenverteilung`);
  ersetze('  /* LAENDER-CSS */', landesCss(k));
  ersetze('<!-- LAENDER-MENUE -->', menue(k));
  LEUTE.forEach((n, i) => ersetze(`<!-- LEUTE:${i + 1} -->`, leute(n)));
  return seite;
}

// public/ ist reines Bauergebnis
rmSync(AUSGABE, { recursive: true, force: true });
mkdirSync(AUSGABE, { recursive: true });
for (const k of codes) writeFileSync(join(AUSGABE, datei(k)), seiteFuer(k));
writeFileSync(join(AUSGABE, 'index.html'), seiteFuer(STANDARD));
console.log(`public/ gebaut: ${codes.length} Länderseiten + index.html (${NAMEN[STANDARD]})`);
