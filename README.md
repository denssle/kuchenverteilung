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
  - Länderwahl: ein `<select>`, alle Länder auf einer Seite;
    `:has(option:checked)` setzt die Werte des Landes als CSS-Variablen.
  - Regler: CSS kann den Wert eines `<input type="range">` nicht lesen. Trick:
    `view-timeline` am Schieberknopf treibt eine Animation, die eine per
    `@property` registrierte Ganzzahl setzt. Braucht Scroll-driven Animations
    (Chrome/Edge 115, Safari 26, Firefox 159). Erprobt in `prototyp/regler.html`.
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
- Gehostet auf Uberspace, Deploy per GitHub Actions.

## Stand

Regler-Prototyp (`prototyp/regler.html`) funktioniert: Kuchen schrumpft,
Teller füllen sich, Krümel unter 3 %, Hinweis bei mehr als 100 %.
Noch offen: Länderwahl, Datenskript, Auflösung.
