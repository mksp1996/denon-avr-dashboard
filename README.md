# Denon AVR Dashboard · 2.1.0

**Eigenständige Home-Assistant-Integration (HACS) mit fest integriertem Fernbedienungsdashboard.** Für bereits eingerichtete Denon- und Marantz-Receiver, beispielsweise den AVR-S660H über „Denon & Marantz AVR“.

Die Integration fügt automatisch den Menüpunkt **Denon AVR** in der Seitenleiste hinzu. Sie ist keine Lovelace-Karte und benötigt weder Dashboard-YAML noch Ressourcen-Konfiguration.

## Fernbedienung

Die Bedienoberfläche ist einer digitalen AV-Fernbedienung nachempfunden:

- Zentrales Receiver-Display mit Quelle, Klangmodus, Zustand, Lautstärke und vorhandenen Titel-/Interpreteninformationen. Die gemeldeten dB-Werte werden ohne Umrechnung angezeigt; Cover werden nur über lokale HA-Pfade geladen.
- Große Power-Taste, direkte Eingangstasten und Klangmodus-Tasten.
- Lautstärke-Rocker, Stummschaltung, Schieberegler.
- Schnellwahl (Quick Select) und HEOS-Wiedergabetasten, sofern verfügbar.
- Optionales Menü-Steuerkreuz, wenn eine aktive, eindeutig demselben Denon-AVR-Plus-Hauptgerät zugeordnete Remote-Entität vorhanden ist. Die Tasten sind modellabhängig und experimentell; ein Praxistest steht aus.
- Rechts neben der Fernbedienung (mobil darunter): vorhandene Lautsprecherpegel, Bass, Höhen, Klangregelung, Audyssey/MultEQ, Dialog, Delay, Restorer, EQ, Bluetooth, ECO, Sleep-Timer und weitere Einstellungen.
- Live-Status und native Home-Assistant-Detaildialoge.

**Keine neuen Geräte, Receiver-Entitäten, Helfer, Sensoren oder Dienste.** Die Erweiterung nutzt ausschließlich bestehende Home-Assistant-Entitäten und die regulären HA-Dienste. Sie kommuniziert nicht direkt mit dem Receiver, benötigt keine separaten Zugangsdaten und verwendet keine externe Cloud.

Nur die bereits von den vorhandenen Entitäten unterstützten Funktionen werden angezeigt bzw. freigegeben. Deaktivierte Entitäten werden niemals automatisch aktiviert. Standardmäßige HACS-Updateverwaltung für das Repository ist davon unabhängig.

## Installation über HACS

1. Eine bestehende Denon-&-Marantz-AVR-Integration oder Denon AVR Plus muss eingerichtet sein.
2. HACS öffnen → Menü ⋮ → Benutzerdefinierte Repositories.
3. Repository: `https://github.com/mksp1996/denon-avr-dashboard`.
4. Kategorie **Integration** auswählen (nicht Dashboard).
5. **Denon AVR Dashboard** herunterladen und Home Assistant neu starten.
6. Einstellungen → Geräte & Dienste → Integration hinzufügen → **Denon AVR Dashboard**.
7. Optional aus vorhandenen Media Playern den Receiver auswählen. Leer lassen für die automatische Erkennung. Weitere bestehende Entitäten, etwa separate HEOS-Player, können optional ergänzt werden.
8. Fertig: **Denon AVR** erscheint in der Seitenleiste. Direkter lokaler Pfad: `/denon-avr`.

Die Integration ist für HA ab 2026.3 vorgesehen. Wenn ein Menüpunkt durch persönliche Seitenleisteneinstellungen ausgeblendet ist, aktiviere ihn im Benutzerprofil.

### Migration von Version 1.x

Version 1.x war eine Dashboard-Karte; Version 2.0 ist eine Integration. Solltest du v1 bereits installiert haben:

1. Entferne die alte benutzerdefinierte Karte bzw. das separate YAML-Dashboard und deinstalliere den alten Eintrag in HACS (Kategorie Dashboard). Entferne bei Bedarf die alte Lovelace-Ressource.
2. Entferne das alte benutzerdefinierte Repository aus HACS, falls es noch als Dashboard geführt wird.
3. Füge dieselbe Repository-URL erneut mit der Kategorie **Integration** hinzu.
4. Folge der Installation oben. Die vorhandene Integration **Denon & Marantz AVR** und deren Geräte/Entitäten bleiben unangetastet.

## Konfiguration und Entitäten

Die Einstellungen der Integration lassen sich über **Geräte & Dienste → Denon AVR Dashboard → Konfigurieren** ändern.

- **AV-Receiver**: Optional eine bereits existierende `media_player`-Entität auswählen. Bei automatischer Erkennung und mehreren Kandidaten bietet das Panel eine Receiver-Auswahl.
- **Weitere Entitäten**: Optionale vorhandene Einstellungen oder HEOS-Player, deren Gerätezuordnung vom Receiver abweicht.

Die Zuordnung der automatischen Steuerelemente erfolgt anhand der Home-Assistant-Geräte-ID, nicht anhand geratener Entitätspräfixe. Bei Denon AVR Plus werden auch aktive, vorhandene Entitäten der direkt zugeordneten Untergeräte automatisch in den Receiver-Einstellungen berücksichtigt. Automatisch erkannte Untergeräte ändern die Schnellwahl und Wiedergabesteuerung der Hauptfernbedienung nicht. Zuschaltbare Media-Player-Funktionen werden anhand der Feature-Flags erkannt. `number`, `select`, `switch`, `button` und weitere `media_player`-Entitäten verwenden die bestehenden Dienste. Nicht vorhandene Funktionen werden nicht simuliert; nicht unterstützte Entitäten öffnen gegebenenfalls den Detaildialog.

Bei eingeschränktem Zugriff auf Geräte-/Entitätsregistrierung können vorhandene Frontend-Registrierungsdaten und explizit ausgewählte Entitäten genutzt werden. Die Berechtigungen der angemeldeten Home-Assistant-Sitzung gelten unverändert.

## Fehlerbehebung

- **Kein Receiver erkannt:** In den Integrationseinstellungen die richtige bereits vorhandene Media-Player-Entität auswählen.
- **Einstellung fehlt:** Prüfen, ob diese Entität im ursprünglichen Gerät aktiviert ist und einen Zustand besitzt; bei Bedarf als weitere Entität ergänzen.
- **Menü fehlt:** HA neu starten und prüfen, ob die Integration unter Geräte & Dienste eingerichtet wurde. Browser/App neu laden.
- **Steuerung nicht möglich:** Den Zustand und verfügbaren Dienst der Entität in der ursprünglichen Integration prüfen. Fehlgeschlagene Dienste werden im Panel gemeldet.

## Entwicklung

Backend ohne zusätzliche Abhängigkeiten, Oberfläche in Vanilla JavaScript, keine Build-Schritte.

```bash
node --check custom_components/denon_avr_dashboard/remote-panel.js
node --test tests/dashboard.test.cjs
python3 -m unittest discover -s tests -p 'test_*.py'
```

Die Tests prüfen Zuordnung, Dienstaufrufe, Fernbedienung mit Mock-DOM und Registrierungslebenszyklus des Panels mit HA-Mocks. Ein Live-Test in Home Assistant mit physischem AVR ist noch erforderlich.

Nicht mit Denon, Marantz oder Home Assistant verbunden.
