# NEXUS – Bestandsaufnahme und Plan (Stand 1.7.0, 22.12.2026)

## Aufbau
Electron + React + TypeScript + Vite + Three.js.
- `src/main.tsx` Seiten, Speicher, Projektordner
- `src/ui/Workspace.tsx` Karussell, Claude-Übergabe, Bilder
- `src/ui/Browser.tsx` Browser-Leiste · `src/ui/styles.css` Design
- `src/memory/` 3D-Gehirn und Verbindungen
- `electron/` Fenster, Obsidian, Downloads, Zwischenablage (`site.cjs`: Knöpfe auf den Websites)

## Vorhanden
3D-Karussell, ChatGPT/Gemini als eingebettete Website, Claude über Claude Desktop oder claude.ai,
Browser-Leiste, Gedächtnis mit Obsidian, Projektordner (nur Name), Markdown-Sicherung.

## Gibt es noch nicht
API-Anbindung, Modell- und Effort-Auswahl, eigene Chatverwaltung, Mehrfach-/Vergleichsmodus,
Plugin-System, DROPBUILD, Musikplayer, Spracheingabe, Prompt-Werkstatt, Automatisierungen, Updates.

## Fehler mit Ursache
1. Gedächtnis, schmale Liste: `.page` rechnet den Innenabstand mit der Breite von `main`, nicht mit der
   eigenen. Je breiter die Browser-Leiste, desto schmaler die Liste.
2. Schwarzer Streifen unten: `.hero.memory` schiebt das Gehirn um 14 % nach oben (gemessen: Ende bei 525 von 600 px).
3. Wobble: die Federkurve `--spring` schießt 16 % über das Ziel. Die Karten behalten sie, alles andere bekommt eine ruhigere.
4. Projekte: nur Anlegen mit Namen. Beschreibung, Bearbeiten, Löschen fehlen.
5. Schmale Fenster: nur das rechte Fenster weicht aus, der Rest wird kleiner gerechnet.
6. „Zu weit scrollen“: hier nicht nachgestellt.

## Schwachstellen
- Windows, echte Anmeldungen, echter Vault und GitHub-Installer sind ungetestet.
- Enter an Claude Desktop tippt per Tastendruck und kann ein falsches Fenster treffen.
- „Kopieren für Claude“ hängt vom Seitenaufbau der Anbieter ab.
- Keine automatischen Tests, sehr lange Codezeilen: vor großen Funktionen aufteilen.

## Offene Entscheidung: API
Modellwahl, Effort, Verbindungstest, Vergleichen und Zusammenführen brauchen APIs.
Das widerspricht bisher „0 €, nichts mit API“. Claude- und OpenAI-API werden getrennt vom Abo bezahlt.
Kostenlos möglich: Ollama (lokal). Gemini-API hat eine Gratisstufe, Bedingungen für die EU vorher prüfen.

## Phasen (nach jeder: bauen, testen, Git-Commit als Sicherung)
1. Oberfläche: Fehler 1–3 und 5, Schließen-Knopf, Code aufteilen
2. Projekte vollständig mit eigenem Kontext
3. Musikplayer (Windows-Mediensteuerung SMTC oder YouTube Music im Fenster), dann Beat-Reaktion
4. Verbindungen und Modelle (nach der API-Entscheidung), Schlüssel verschlüsselt (safeStorage)
5. Gemeinsamer Workspace, Chats, Prompt-Werkstatt
6. Plugin-System mit Berechtigungen und „Create Plugin“
7. DROPBUILD, zuerst nur Web/Electron und Python
8. Sprache, Automatisierungen, Backup, Updates

## Stand 1.8.0
Erledigt: Fehler 1–5, Schließen-Knopf, Projekte mit Beschreibung. Offen: Code weiter aufteilen. Entscheidung: 0 €, ohne API. Nächster Schritt: Musikplayer.

## Stand 1.10.0
Musikplayer (YouTube Music in NEXUS) und Beat-Reaktion. Nicht enthalten: Erkennung aus externem Browser (SMTC). Nächster Schritt: Anbieter/Modelle, braucht API-Entscheidung (aktuell 0 €).

## Stand 1.11.0
Prompt-Werkstatt, Sicherung speichern/laden und tägliche Sicherung (7 Tage). Offen bei 0 €: Plugin-System, DROPBUILD.
