# Kuchenverteilung

Wie ist das Vermögen in einem Land verteilt? Raten mit Kuchen.

> „Wie ist das Vermögen in [Land ▾] verteilt?"

Oben steht ein ganzer Kuchen (Kuchendiagramm) mit der Prozentzahl, die noch
übrig ist. Darunter vier zunächst leere Teller, jeder mit Namen und
Prozentzahl: das oberste 1 %, die 9 % darunter, die mittleren 40 % und die
untere Hälfte. Unter jedem Teller sitzt ein Regler von 0 bis 100 %. Je weiter
man ihn aufzieht, desto mehr verschwindet vom Kuchen und landet auf dem Teller.
Bei nur wenigen Prozentpunkten liegen dort bloß Krümel. Danach die Auflösung:
wie viel Kuchen jede Gruppe wirklich hält, und wie viel davon pro Kopf ankommt.

## Grundsätze

- **Nur HTML und CSS**, kein JavaScript im Browser.
  - Länderwahl: eine Seite pro Land (`de.html`, `us.html` …), im Satz ein
    Aufklappmenü aus `<details>` mit Links. Nur so starten die Regler beim
    Landeswechsel frisch; das Formular hat `autocomplete="off"`, damit der
    Browser alte Stände nicht wiederherstellt.
  - Die Auflösung hängt an `.aufloesung[open]`, nicht an irgendeinem offenen
    `<details>` – sonst verrät das Ländermenü die Lösung.
  - Regler: CSS kann den Wert eines `<input type="range">` nicht lesen. Trick:
    `view-timeline` am Schieberknopf treibt eine Animation, die eine per
    `@property` registrierte Ganzzahl setzt. Braucht Scroll-driven Animations
    (Chrome/Edge 115, Safari 26, Firefox 159). Erprobt im Prototyp, jetzt `src/index.html`.
    Jeder Regler braucht eine Hülle mit `overflow: hidden` in Reglerbreite,
    sonst misst die Timeline am Fenster und die Werte hängen von der Position
    auf der Seite ab.
  - Die Regler sind unabhängig; wer mehr als 100 % verteilt, bekommt einen
    Hinweis, der Kuchen bleibt bei 0 stehen.
  - Kuchen und Teller: `conic-gradient`, Zahlen über CSS-Counter, Krümel statt
    Stück unter 3 %.
- Die Seite wird aus den Daten erzeugt (Node-Skript), nicht von Hand gepflegt.
- Daten: [World Inequality Database](https://wid.world) (Vermögensanteile
  p99–p100, p90–p99, p50–p90, p0–p50), mit Quellenangabe auf der Seite.
- Gehostet auf Uberspace unter https://kuchenverteilung.enzlor.uber.space/,
  Deploy per GitHub Actions bei jedem Push auf main: baut die Seiten und
  spiegelt public/ in den eigenen Docroot
  /var/www/virtual/enzlor/kuchenverteilung.enzlor.uber.space/ (nicht ~/html,
  das gehört der Startseite). Secrets: UBERSPACE_HOST, UBERSPACE_USER,
  DEPLOY_KEY_PRIVATE.

## Aufbau

| Pfad | Was |
|---|---|
| `src/index.html` | Vorlage: Texte als `{{schluessel}}`, dazu die Marken `<!-- ALTERNATE -->`, `<!-- SPRACHWAHL -->`, `/* LAENDER-CSS */`, `<!-- LAENDER-MENUE -->`, `<!-- LEUTE:1 -->`…`:4` |
| `src/sprachen.json` | pro Sprache: Ordner, Standardland, Ländernamen samt Artikel („in **den** USA“), alle Texte |
| `src/.htaccess` | `Cache-Control: no-cache` für die HTML-Seiten, wird nach `public/` kopiert |
| `daten/laender.json` | Vermögensanteile pro Land, eingecheckt |
| `tools/daten-holen.mjs` | holt die Anteile aus der WID und schreibt `daten/laender.json` |
| `tools/seite-bauen.mjs` | baut pro Sprache und Land eine Seite: Deutsch oben (`de.html`, `index.html` = Deutschland), Englisch unter `en/` (`en/index.html` = USA) |
| `public/` | Ergebnis, wird bei jedem Bau neu angelegt, nicht eingecheckt |

    node tools/seite-bauen.mjs                    # Seiten bauen, offline
    node tools/daten-holen.mjs --liste            # zeigt, was geladen würde
    node tools/daten-holen.mjs                    # Daten neu holen (~50 MB)
    node tools/daten-holen.mjs --untersuchen=DE   # welche Variablen gibt es?

Die WID bietet nur ein Gesamt-ZIP (~800 MB) an; `daten-holen` liest per
HTTP-Range nur das Inhaltsverzeichnis und die zehn Länderdateien. Variable:
`shweal992j` (Anteil am Nettovermögen, Erwachsene, Paare je zur Hälfte).
`p90p99` fehlt bei den meisten Ländern und wird als `p90p100 − p99p100`
gerechnet. Welche Länder geholt werden, steht in `daten-holen.mjs`; ihre Namen pro
Sprache in `src/sprachen.json`. Eine neue Sprache ist ein weiterer Block dort
(mit eigenem `ordner`); der Generator bricht ab, wenn ein Text oder
Ländername fehlt.

## Stand

Läuft mit echten Daten für zehn Länder (Stand 2024): Regler, Krümel, Hinweis
bei mehr als 100 %, eine Seite pro Land, Auflösung, Neu verteilen, Leute um
die Teller (1/9/40/50 von 100).
Online unter https://kuchenverteilung.enzlor.uber.space/.
Auf Deutsch und Englisch (`/en/`), Sprachwahl oben rechts.
