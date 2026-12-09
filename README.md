# Kuchenverteilung

Wie ist das Vermögen in einem Land verteilt? Raten mit Kuchen.

Man wählt ein Land, bekommt einen Kuchen aus 20 Stücken und vier Teller --
das oberste 1 %, die 9 % darunter, die mittleren 40 % und die untere Hälfte --
und verteilt die Stücke so, wie man die Verteilung schätzt. Danach die
Auflösung: wie viel Kuchen jede Gruppe wirklich hält, und wie viel davon pro
Kopf ankommt.

## Grundsätze

- **Nur HTML und CSS**, kein JavaScript im Browser. Eingaben über Radiobuttons,
  Zählen über CSS-Counter, Auflösung über `<details>`/`:has()`.
- Pro Land eine statische Seite, erzeugt aus den Daten statt von Hand gepflegt.
- Daten: [World Inequality Database](https://wid.world) (Vermögensanteile
  p99–p100, p90–p99, p50–p90, p0–p50), mit Quellenangabe auf der Seite.
- Gehostet auf Uberspace, Deploy per GitHub Actions.

## Stand

Idee, noch nichts gebaut.
