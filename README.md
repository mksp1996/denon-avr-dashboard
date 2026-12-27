# Denon AVR Dashboard

Eine HACS-Frontend-Erweiterung für bestehende Denon- und Marantz-Receiver in Home Assistant. Entwickelt für die Integration **Denon & Marantz AVR** (z. B. AVR-S660H).

**Keine zusätzlichen Geräte, Entitäten, Helfer, Sensoren oder Dienste.** Die Erweiterung greift ausschließlich über die bestehende, angemeldete Home-Assistant-Sitzung auf vorhandene Entitäten zu. Sie verbindet sich nicht direkt mit dem Receiver, benötigt keine Zugangsdaten und verwendet keine externen Bibliotheken.

## Funktionen

- Receiver automatisch erkennen oder im visuellen Karteneditor auswählen.
- Hauptsteuerung: Ein/Aus, Quelle, Klangmodus, Lautstärke, Stummschaltung, Details.
- Lautsprecherkanäle und Pegel, Audyssey/MultEQ, Dialog, Delay, Restorer, EQ, Bluetooth, ECO, Quick Select, Sleep-Timer und weitere Einstellungen – **sofern die jeweiligen Entitäten bereits vorhanden sind**.
- HEOS und weitere Media Player am selben Gerät (oder explizit ergänzte Player).
- Nach Geräte-ID dynamisch gruppierte Entitäten; umbenannte Entitäten bleiben zugeordnet.
- Responsive Oberfläche für Desktop, Smartphone und Tablet; unterstützt das Home-Assistant-Theme.
- Nicht verfügbare Entitäten werden angezeigt, aber können nicht gesteuert werden. Deaktivierte Entitäten werden nicht aktiviert oder erstellt.

## Installation über HACS

1. HACS öffnen → Menü ⋮ → Benutzerdefinierte Repositories.
2. Repository: `https://github.com/mksp1996/denon-avr-dashboard`
3. Kategorie: **Dashboard** (in älteren Versionen Lovelace/Plugin).
4. Hinzufügen und **Denon AVR Dashboard** herunterladen.
5. Browser/App gegebenenfalls neu laden. Falls HACS die Ressource nicht automatisch registriert, unter Einstellungen → Dashboards → Ressourcen (erfordert erweiterten Modus) eine JavaScript-Modul-Ressource eintragen:
   `/hacsfiles/denon-avr-dashboard/denon-avr-dashboard.js`

### Als eigenes Dashboard in der Seitenleiste

1. Einstellungen → Dashboards → Dashboard hinzufügen → Neues Dashboard von Grund auf.
2. Name z. B. **Denon AVR**, Icon `mdi:audio-video`, In Seitenleiste anzeigen.
3. Das Dashboard öffnen → Bearbeiten → Menü ⋮ → Raw-Konfigurationseditor.
4. Den Inhalt von [dashboard.yaml](dashboard.yaml) vollständig einsetzen und speichern.

Alternativ eine Karte zu einem vorhandenen Dashboard hinzufügen und im Kartenpicker **Denon AVR Dashboard** suchen. Die Karte enthält die gesamte Bedienoberfläche; kein weiteres Dashboard-Plugin nötig.

### Konfiguration

```yaml
type: custom:denon-avr-dashboard
```

Wird genau ein passender Hauptreceiver erkannt, wird er verwendet. Bei mehreren Geräten ist eine Auswahl möglich. Im Karteneditor lässt sich ein bestimmter Receiver dauerhaft hinterlegen (empfohlen bei mehreren Geräten).

```yaml
type: custom:denon-avr-dashboard
title: Denon AVR
entity: media_player.dein_receiver
entities:
  - media_player.dein_heos_player
hide_entities:
  - switch.dein_ausgeblendeter_schalter
```

Die IDs sind **Platzhalter**, keine neu anzulegenden Entitäten. Ersetze sie durch die IDs aus deinem Home Assistant oder lasse die optionalen Felder weg. `entities` ergänzt existierende, ggf. einem anderen Gerät zugeordnete Entitäten; `hide_entities` blendet Entitäten nur in dieser Karte aus.

| Option | Bedeutung |
|---|---|
| `title` | Optionaler Titel; sonst Gerätename |
| `entity` | Vorhandene Media-Player-ID des Hauptreceivers |
| `entities` | Optionale Liste zusätzlicher vorhandener Entitäten |
| `hide_entities` | Optionale Liste auszublendender Zusatzentitäten |

## Funktionsweise und Grenzen

Die Karte liest die Geräte- und Entitätsregistrierung und den aktuellen Zustand über `hass`. Gerätezuordnung erfolgt anhand der Geräte-ID, nicht anhand eines erratenen Entitätsnamen-Präfixes. Falls die Registrierungsabfragen für den angemeldeten Benutzer eingeschränkt sind, nutzt die Karte die verfügbaren Frontend-Registrierungsdaten und ermöglicht die manuelle Auswahl/Ergänzung.

Nur von der vorhandenen Integration gemeldete Media-Player-Funktionen und Zustandseigenschaften sind steuerbar. Für bestehende `number`, `select`, `switch`, `button` und weitere `media_player`-Entitäten werden die regulären HA-Dienste aufgerufen. Sonstige Entitäten öffnen den HA-Detaildialog. Die Karte bietet keine zusätzlichen AVR-Protokollfunktionen und aktiviert keine deaktivierten Entitäten. HACS installiert die Frontend-Datei; das Dashboard in der Seitenleiste wird einmalig wie oben eingerichtet.

## Fehlerbehebung

- Receiver wird nicht erkannt: Im Karteneditor den richtigen vorhandenen Media Player auswählen.
- Weitere Einstellungen fehlen: Prüfen, ob diese Entitäten aktiviert und demselben HA-Gerät zugeordnet sind. Optional vorhandene IDs in `entities` ergänzen.
- Karte nicht gefunden: Ressource prüfen und Browser-Cache bzw. App neu laden.
- Ein Service fehlt oder ein Gerät reagiert nicht: Den Zustand in Home Assistant prüfen. Fehlgeschlagene Aufrufe erscheinen in der Karte.

## Entwicklung

Vanilla JavaScript, keine Build-Abhängigkeiten. Tests: `node --test tests/dashboard.test.cjs`. JavaScript-Syntax: `node --check denon-avr-dashboard.js`.

Version 1.0.0. Lokale Unit- und Mock-Tests ersetzen keinen Test mit einem echten AVR und einem laufenden Home Assistant.

Nicht mit Denon, Marantz oder Home Assistant verbunden.
