# Rechentraining – Design

Stand: 29.11.2026 · Name: «Rechentraining». Die Variante steht als Untertitel dabei, z. B. «Rechentraining – Tennis» (später «– Boxen», «– Zauber»).

## Worum es geht und warum

Ein VR-Spiel für die Meta Quest 3, mit dem Schülerinnen und Schüler Kopfrechnen üben. Es soll sich anfühlen wie ein Rhythmus-Schlagspiel: Musik läuft, Dinge fliegen im Takt auf einen zu, man trifft sie mit Schwung. Hier sind es Tennisbälle mit Zahlen, und man schlägt mit einem Tennisschläger das richtige Resultat zurück.

Ziel ist **Motivation**: Kinder sollen freiwillig und gern rechnen üben. Diese erste Version ist ein Test mit echten Schülern, ob das Spielprinzip motiviert. Erst wenn ja, folgt in einem zweiten Schritt eine Unity-Version mit schönerer Grafik.

## Ziele

- Ein Spiel, das man in der Quest 3 über einen Link im Browser öffnet und sofort spielt (WebXR).
- Die Lehrperson stellt genau ein, was geübt wird (Rechenarten, Zahlenraum, Übergänge, Stellen, Tempo).
- Rechnung wird oben angezeigt **und vorgelesen**.
- Musik im Takt; Bälle kommen auf dem Schlag, aber mit Abstand je nach Schwierigkeit.
- Fehler werden nicht bestraft, sondern am Ende ohne Zeitdruck nochmals geübt.

- Auch ohne VR-Brille im Browser spielbar (Computer, Tablet, Handy): gleiche Aufgaben und gleicher Ablauf, die Bälle werden angetippt (ergänzt am 12.12.2026).

## Nicht-Ziele (diese Version)

- Keine Speicherung von Resultaten, keine Konten, kein Server, kein Verlauf über mehrere Tage.
- Keine Box- und Zauberstab-Variante (kommen evtl. später als wählbare Varianten).
- Keine Unity-Version, keine aufwändige Grafik.
- Keine Musik mit Urheberrecht.

## Anti-Ziele (wäre ein Misserfolg, auch wenn es technisch läuft)

- Kinder werden durch Zeitdruck überrollt oder frustriert.
- Man kann «verlieren» oder wird für Fehler bestraft.
- Man kann ohne Rechnen raten (z. B. weil die falschen Zahlen offensichtlich falsch sind).
- Es sieht aus wie eine Kopie eines bestehenden Spiels (Name, Look, Lichtschwerter, Würfel-Optik).

## Rahmenbedingungen

- Läuft im Meta-Quest-Browser (WebXR, `immersive-vr`), gehostet auf GitHub Pages wie die anderen Projekte.
- Reines HTML/CSS/JavaScript ohne Build-Schritt; Three.js von jsDelivr (wie Vokal-Kart).
- Offline-fähig als PWA mit Service Worker (`sw.js` mit VERSION, wie Sprechbrett/Vokal-Rennen).
- Datenschutz: nichts verlässt die Brille, und das Spiel speichert nichts (Einstellungen stecken nur im Link).
- Schweizer Schreibweise: Tausendertrennzeichen Apostroph (10'000), Mal als «·», Geteilt als «:».
- Kommentare im Code auf Englisch.

## Gewählte Lösungswege (Approaches)

**Technik** – erwogen wurden:

- **A) WebXR mit Three.js** – Webseite, Link öffnen und spielen, volle Kontrolle über Treffer, Ballflug und Takt. **Gewählt**: schnellster Weg zum Test mit Schülern, gleiche Technik wie die bestehenden Projekte, kein Entwicklermodus nötig.
- B) WebXR mit A-Frame – einfacher Einstieg, aber präzises Timing und Treffererkennung schwerer abzustimmen. Verworfen.
- C) Native Unity-App – schönere Grafik, aber Entwicklermodus und Installation auf jeder Brille. Zurückgestellt auf Schritt 2 (nach dem Test).

**Vorlesen** – Der Quest-Browser unterstützt laut Foren die eingebaute Sprachausgabe (`speechSynthesis`) nicht. Gewählt: **vorproduzierte Sprachschnipsel** mit der freien deutschen Computerstimme «Thorsten» (Piper-TTS, Stimme CC0), die zur Laufzeit zusammengesetzt werden. Alternative eigene Stimme wurde verworfen (zu viele Aufnahmen). Falls `speechSynthesis` auf dem Gerät doch vorhanden ist, darf es nicht stattdessen genutzt werden – einheitliche Stimme ist wichtiger.

**Musik** – Zuerst im Code erzeugte Beats; nach dem ersten Test auf der Brille verworfen (klang schlecht). Gewählt: «Disco Funk Background» von VibeHorn (Pixabay-Inhaltslizenz), 117 BPM, Bälle im Takt der Musik. Musik und Spielgeräusche einzeln einstellbar (aus/leise/mittel/laut).

**Schläger** – Tennisschläger (neutral). Trommeln verworfen (gibt es schon), Boxen und Zauberstab später.

**Einstellungen** – Gewählt: **C) beides** – fertige Stufen zum schnellen Start plus Feineinstellung, die sich als Link teilen lässt.

## Wie das Spiel abläuft

### Startseite (2D, vor dem Eintauchen)

Normale Webseite im Quest-Browser (bzw. am Computer):

- Fertige Stufen als grosse Knöpfe, z. B. «Plus bis 10», «Plus/Minus bis 20 mit Übergang», «Einmaleins», «Plus/Minus bis 100».
- «Eigene Übung»: Formular mit allen Einstellungen (siehe unten). Ergibt einen Link, der genau diese Übung startet (Einstellungen in der URL). Den Link kann man am Computer erstellen und in der Brille öffnen oder als Lesezeichen speichern. Eine eigene Vorlagen-Verwaltung im Spiel (speichern, benennen) gibt es nicht; Lesezeichen genügen, und so wird nichts gespeichert (*meine Entscheidung*).
- Knopf «Spielen» startet die VR-Sitzung.

### Einstellungen

- **Rechenarten**: Plus, Minus, Mal, Geteilt (mehrere wählbar, werden gemischt).
- **Plus/Minus – Zahlenraum**: 0–5, 0–10, 0–20, 0–100, 0–1000, 0–10'000. Alle Zahlen und das Resultat liegen im Zahlenraum; bei Minus kein negatives Resultat.
- **Plus/Minus – Übergang, getrennt pro Stelle**: Zehner-, Hunderter- und Tausenderübergang je einzeln wählbar (bei Minus entsprechend Entbündeln). Es erscheinen nur die Stellen, die im Zahlenraum vorkommen (bis 20: nur Zehner; bis 1000: Zehner und Hunderter; bis 10'000: alle drei; bei 0–5 und 0–10 entfällt die Einstellung). Bedeutung:
  - Nicht angekreuzte Stelle: dort kommt **nie** ein Übergang vor.
  - Angekreuzte Stellen: jede Rechnung hat an **mindestens einer** davon einen Übergang.
  - Nichts angekreuzt = Rechnungen ganz ohne Übergang.
  - Zusatzschalter «auch Rechnungen ohne Übergang mischen» (*meine Entscheidung*): dann ist etwa ein Drittel der Rechnungen ohne Übergang.
  - Beispiele bis 1000: 347 + 28 (nur Zehner), 347 + 160 (nur Hunderter), 347 + 268 (beides).
- **Mal – Stellen**: Stellenzahl der ersten und der zweiten Zahl, je 1–3 (z. B. 1·1 = Einmaleins, 2·1, 2·2). «1 Stelle» heisst hier 0–10, also inkl. 0 und 10 wie im kleinen Einmaleins.
- **Geteilt – Stellen**: Stellenzahl von Divisor und Resultat, je 1–3 («1 Stelle» = 0–10 wie bei Mal; der Divisor ist nie 0, das Resultat darf 0 sein, z. B. 0 : 5 = 0). Geht immer ohne Rest auf.
- **Tempo**: langsam / mittel / schnell (Grundtempo, siehe Takt).

### Eine Runde

1. Die Runde dauert etwa einen Song (ca. 2½ Minuten).
2. Oben erscheint die Rechnung auf einer Tafel und wird vorgelesen.
3. Danach fliegen **3 Bälle** heran und kommen **gleichzeitig auf demselben Schlag** nebeneinander an (links, Mitte, rechts, etwa Brusthöhe), mit gut Abstand dazwischen, damit man nicht aus Versehen den falschen trifft (*meine Entscheidung*). Einer trägt das richtige Resultat, zwei **plausible falsche** Zahlen. Die Position des richtigen Balls ist zufällig.
4. **Der erste berührte Ball zählt** als Antwort (*meine Entscheidung*); danach fliegen die anderen vorbei.
5. Richtiger Ball → fliegt weg, Treffer-Sound und Effekt, **1 Punkt**.
6. Falschen Ball getroffen oder keinen → kein Punkt, kein Abzug; die Rechnung kommt in die Übungsliste. Das Spiel läuft einfach weiter.
7. Die nächste Rechnung kommt nach einigen Takten.

### Takt und Abstand

- Die Bälle kommen immer auf einem Schlag an, aber nicht auf jedem.
- Wie viele Takte zwischen Rechnungen liegen, hängt von der **Schwierigkeit der Rechnung** ab (leicht: dicht; schwer, z. B. 347 + 586: deutlich mehr Denkzeit) und vom eingestellten **Tempo**.

### Plausible falsche Zahlen

Die falschen Antworten sind typische Fehler, damit man rechnen muss und nicht raten kann, z. B.:

- Plus/Minus: Übergang vergessen (47 + 28 → 65), um 1 daneben, um 10/100 daneben.
- Mal: Nachbarresultat in der Reihe (7·8 → 48 oder 63), um 10 daneben.
- Geteilt: um 1 daneben, Nachbarzahl.
- Nie negativ, nie doppelt, nie gleich dem richtigen Resultat, möglichst im Zahlenraum.

### Übungsrunde am Ende

- Nach dem Song kommen die falsch gelösten Rechnungen nochmals, **ohne Zeitdruck**: Musik ruhig oder aus, die Bälle schweben vor dem Kind und warten, bis es schlägt.
- Wird wieder falsch geschlagen, wird kurz die richtige Lösung gezeigt und gesagt, dann geht es weiter.
- Keine Fehler → Übungsrunde entfällt.

### Abschluss

- Punktzahl der Runde und Liste der Rechnungen, die falsch waren (mit richtigem Resultat).
- Knöpfe: «Nochmals» / «Zurück zur Auswahl». Nichts wird gespeichert.

### Steuerung

- Der Tennisschläger ist an einem Controller (Hand wählbar: links/rechts).
- Treffer zählen bei Berührung, ohne Mindestschwung – damit auch Kinder mit motorischen Schwierigkeiten treffen. Die Trefferzone ist eher grosszügig.
- Spielbar im Stehen und im Sitzen (Bälle kommen in Brusthöhe relativ zur Kopfhöhe beim Start).

## Für die spätere Unity-Version

Rechnungsgenerator, Schwierigkeitsschätzung, falsche Antworten und Rundenablauf werden als eigenständige Module ohne Three.js geschrieben und mit Tests abgesichert, damit sie sich leicht nach C# übertragen lassen. Sprachschnipsel, Musik-Logik und Sounds sind wiederverwendbar.

## Dem Umsetzer überlassen

- Aussehen der Umgebung (neutral, freundlich, z. B. Tennisplatz-artig, eigener Look).
- Genaue Takte/Abstände pro Schwierigkeit und Tempo, Fluggeschwindigkeit.
- Genaue Liste der fertigen Stufen.
- Welche Sprachschnipsel und wie sie zusammengesetzt werden; Lobwörter.
- Testen am Mac ohne Brille (z. B. WebXR-Emulator).
- Ob die Seite als App im Quest-Menü installierbar ist (PWA) – prüfen und im README beschreiben.
