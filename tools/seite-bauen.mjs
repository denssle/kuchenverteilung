// Baut die Seiten aus src/index.html, src/sprachen.json und daten/laender.json.
//
//   node tools/seite-bauen.mjs
//
// Ergebnis in public/: pro Sprache und Land eine Seite. Deutsch liegt oben
// (de.html, us.html …, index.html = Deutschland), jede weitere Sprache in
// ihrem Ordner (en/de.html …, en/index.html = ihr Standardland). Eigene
// Seiten statt einer Seite mit allen Ländern, damit die Regler beim
// Landeswechsel frisch bei 0 starten – ohne JavaScript geht das anders nicht.
//
// In der Vorlage:
//   {{schluessel}}           -> Text aus sprachen.json (texte), auch in CSS-Strings
//   <!-- ALTERNATE -->       -> <link rel="alternate" hreflang> zu den anderen Sprachen
//   <!-- SPRACHWAHL -->      -> Link zur selben Seite in der anderen Sprache
//   /* LAENDER-CSS */        -> die Werte des Landes als CSS-Variablen
//   <!-- LAENDER-MENUE -->   -> Aufklappmenü mit Links zu allen Ländern
//   <!-- LEUTE:1 --> … :4    -> die Leute um die Teller

import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const AUSGABE = join(WURZEL, 'public');
const BASIS_URL = 'https://kuchenverteilung.enzlor.uber.space/';

const daten = JSON.parse(readFileSync(join(WURZEL, 'daten', 'laender.json'), 'utf8'));
const sprachen = JSON.parse(readFileSync(join(WURZEL, 'src', 'sprachen.json'), 'utf8'));
const vorlage = readFileSync(join(WURZEL, 'src', 'index.html'), 'utf8');

const datei = (k) => `${k.toLowerCase()}.html`;
// Pfad einer Seite relativ zur Wurzel, z. B. "us.html" oder "en/us.html"
const pfad = (sprache, k) => (sprachen[sprache].ordner ? `${sprachen[sprache].ordner}/` : '') + datei(k);
// Relativer Link von einer Sprache zur anderen
const nachOben = (sprache) => (sprachen[sprache].ordner ? '../' : '');

// HTML-Text maskieren
const html = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Leute um die Teller: von 100 Menschen gehören so viele zu jeder Gruppe.
// Sie sitzen in Ringen um den Teller (Radius 4 rem); passen sie nicht in
// einen Ring, kommt ein zweiter dazu.
const LEUTE = [1, 9, 40, 50];
const RING_START = 4.9; // rem, Abstand des ersten Rings zur Tellermitte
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

function laenderSortiert(sprache) {
  const { laender, artikel } = sprachen[sprache];
  const ohneArtikel = (k) => laender[k].replace(new RegExp(artikel), '');
  return Object.keys(daten.laender).sort((a, b) => ohneArtikel(a).localeCompare(ohneArtikel(b), sprache));
}

function menue(sprache, aktuell) {
  const { laender } = sprachen[sprache];
  const links = laenderSortiert(sprache).map((k) => k === aktuell
    ? `<li><a href="${datei(k)}" aria-current="page">${html(laender[k])}</a></li>`
    : `<li><a href="${datei(k)}">${html(laender[k])}</a></li>`);
  return `<details class="land">
      <summary>${html(laender[aktuell])}</summary>
      <ul>
        ${links.join('\n        ')}
      </ul>
    </details>`;
}

function seiteFuer(sprache, k) {
  const { texte, laender } = sprachen[sprache];
  const andere = Object.keys(sprachen).filter((s) => s !== sprache);
  let seite = vorlage;
  const ersetze = (marke, inhalt) => {
    if (seite.split(marke).length !== 2) throw new Error(`Marke ${marke} nicht genau einmal in src/index.html`);
    seite = seite.replace(marke, () => inhalt);
  };

  ersetze('<!-- ALTERNATE -->', Object.keys(sprachen)
    .map((s) => `<link rel="alternate" hreflang="${s}" href="${BASIS_URL}${pfad(s, k)}">`).join('\n'));
  ersetze('<!-- SPRACHWAHL -->', `<nav class="sprache">${andere
    .map((s) => `<a href="${nachOben(sprache)}${pfad(s, k)}" hreflang="${s}" lang="${s}">${sprachen[s].sprachname}</a>`)
    .join(' · ')}</nav>`);
  ersetze('  /* LAENDER-CSS */', landesCss(k));
  ersetze('<!-- LAENDER-MENUE -->', menue(sprache, k));
  LEUTE.forEach((n, i) => ersetze(`<!-- LEUTE:${i + 1} -->`, leute(n)));

  const werte = { ...texte, lang: sprache, titel: texte.titel.replace('{land}', laender[k]) };
  seite = seite.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in werte)) throw new Error(`Text „${name}“ fehlt für ${sprache}`);
    return html(werte[name]);
  });
  return seite;
}

// Prüfen, bevor etwas geschrieben wird
for (const [sprache, { laender, standardland }] of Object.entries(sprachen)) {
  for (const k of Object.keys(daten.laender)) if (!laender[k]) throw new Error(`Kein Name für ${k} in ${sprache}`);
  if (!daten.laender[standardland]) throw new Error(`Standardland ${standardland} (${sprache}) fehlt in den Daten`);
}

// public/ ist reines Bauergebnis
rmSync(AUSGABE, { recursive: true, force: true });
let anzahl = 0;
for (const [sprache, { ordner, standardland }] of Object.entries(sprachen)) {
  const ziel = join(AUSGABE, ordner);
  mkdirSync(ziel, { recursive: true });
  for (const k of Object.keys(daten.laender)) {
    writeFileSync(join(ziel, datei(k)), seiteFuer(sprache, k));
    anzahl++;
  }
  writeFileSync(join(ziel, 'index.html'), seiteFuer(sprache, standardland));
}
copyFileSync(join(WURZEL, 'src', '.htaccess'), join(AUSGABE, '.htaccess'));
console.log(`public/ gebaut: ${anzahl} Seiten in ${Object.keys(sprachen).length} Sprachen, dazu je eine index.html und .htaccess`);
