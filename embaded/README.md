# Ragnarok box — programme MicroPython

Le boîtier mural Ragnarok : un écran OLED avec la mascotte, un bouton rotatif et un buzzer. Il se
connecte au Wi-Fi depuis l'application mobile (Bluetooth), puis allume et éteint les PC de la salle
via l'agent installé sur chacun (`../agent/`).

## Carte et firmware

- **Carte :** ESP32-WROOM-32, sans PSRAM.
- **Firmware :** MicroPython **v1.29.0** (ESP-IDF 5.5.2), image `ESP32_GENERIC`. C'est la version
  testée sur le boîtier. Les modules `bluetooth`, `network`, `socket` et `hashlib` utilisés par le
  programme sont déjà inclus dans cette image.
- **Pilote d'écran (absent du dépôt) :** `ssd1306` de micropython-lib, à installer sur la carte
  (voir « Flashage »). `lib/uimenu/display.py` accepte aussi l'ancien pilote Adafruit.

## Câblage

| Composant | Broche | ESP32 | Remarque |
|---|---|---|---|
| OLED SSD1306 128×32 (I²C) | VCC | 3V3 | |
| | GND | GND | |
| | SCL | GPIO 22 | I²C logiciel (`SoftI2C`) |
| | SDA | GPIO 21 | |
| Encodeur KY-040 | + | 3V3 | **3,3 V, pas 5 V** : les résistances de tirage de la carte mettraient 5 V sur les broches de l'ESP32. |
| | GND | GND | |
| | CLK | GPIO 32 | voie A |
| | DT | GPIO 33 | voie B |
| | SW | GPIO 25 | bouton ; pull-up interne activé dans le code |
| Buzzer actif | + | GPIO 26 | branché directement, sans transistor (`buzzer.py`) |
| | − | GND | |

Les broches sont définies en haut de `main.py`. Si tourner le bouton vers la droite fait monter la
sélection, mettez `TURN_DIRECTION = -1` dans `main.py`, ou utilisez SETTINGS → INVERT KNOB.

## Flashage

Avec [esptool](https://docs.espressif.com/projects/esptool/) et
[mpremote](https://docs.micropython.org/en/latest/reference/mpremote.html) (`pip install esptool mpremote`).
Remplacez `/dev/ttyUSB0` par le port de votre carte (`COM3`… sous Windows).

1. Téléchargez le firmware ESP32_GENERIC v1.29.0 sur https://micropython.org/download/ESP32_GENERIC/
2. Effacez la carte et écrivez le firmware :
   ```sh
   esptool --chip esp32 --port /dev/ttyUSB0 erase-flash
   esptool --chip esp32 --port /dev/ttyUSB0 --baud 460800 write-flash -z 0x1000 ESP32_GENERIC-v1.29.0.bin
   ```
   (les versions d'esptool avant la 5 écrivent `erase_flash` et `write_flash`.)
3. Installez le pilote d'écran (mpremote le télécharge depuis le PC et le copie dans `/lib` de la carte) :
   ```sh
   mpremote connect /dev/ttyUSB0 mip install ssd1306
   ```
4. Copiez le programme depuis ce dossier, **sans** `__pycache__` :
   ```sh
   cd embaded
   mpremote connect /dev/ttyUSB0 cp main.py buzzer.py mascot.py wifi.py ble_setup.py pairing_screen.py \
       agents.py agents_menu.py add_agent_screen.py http_api.py wake.py :
   mpremote connect /dev/ttyUSB0 mkdir :lib/uimenu
   mpremote connect /dev/ttyUSB0 cp lib/uimenu/__init__.py lib/uimenu/display.py lib/uimenu/knob.py \
       lib/uimenu/lang.py lib/uimenu/menu.py lib/uimenu/screens.py :lib/uimenu/
   mpremote connect /dev/ttyUSB0 reset
   ```
   Avec Thonny : ouvrez chaque fichier et « Enregistrer sous… → Appareil MicroPython », en gardant
   la même arborescence (`lib/uimenu/`).

Au démarrage, `main.py` se lance tout seul. Pour reprendre la main dans Thonny : Ctrl+C.

## Ce que fait chaque fichier

| Fichier | Rôle |
|---|---|
| `main.py` | menus, textes EN/FR, réglages, boucle d'affichage (une image toutes les 20 ms) |
| `mascot.py` | dessin de la mascotte (32×32 pixels à gauche de l'écran) |
| `buzzer.py` | bips (clic, pas du bouton, double bip) |
| `wifi.py` | connexion Wi-Fi, mot de passe gardé dans `wifi.json` |
| `pairing_screen.py`, `ble_setup.py` | SETTINGS → PAIRING : réception du Wi-Fi depuis le téléphone (Bluetooth) |
| `agents.py` | appairage et protocole des PC agents (description complète en haut du fichier) |
| `http_api.py` | petit serveur HTTP (port 80) pour les agents, actif seulement en Wi-Fi |
| `agents_menu.py`, `add_agent_screen.py` | menu AGENTS et écran ADD AGENT |
| `wake.py` | Wake-on-LAN pour allumer un PC éteint |
| `lib/uimenu/` | petite bibliothèque d'interface : écran, police 5×7, bouton, menus, traductions |

## Menus

- **AGENTS** (en Wi-Fi) : un PC par ligne, avec OPEN PC (Wake-on-LAN) ou CLOSE PC, STATUS (CPU,
  température, inactivité) et REMOVE. L'en-tête affiche `allumés/appairés AGENT`, par ex. `3/4 AGENT`.
- **SETTINGS** : PAIRING (hors Wi-Fi), ADD AGENT et INFO (adresse IP et MAC, en Wi-Fi), LANGUAGE,
  INVERT KNOB, RESET FACTORY.
- **UPDATE** : pour l'instant une simple animation, rien n'est téléchargé.

## Appairage Wi-Fi depuis l'application mobile

1. Sur le boîtier : SETTINGS → PAIRING. Il cherche les réseaux Wi-Fi, puis s'annonce en Bluetooth
   sous le nom `RAGNAROK-XXXX` et affiche un **code à 6 chiffres**.
2. Dans l'application (`../mobile/`) : recherchez le boîtier, choisissez le réseau, tapez le mot de
   passe et, la première fois, le code affiché.
3. Le boîtier coupe le Bluetooth, rejoint le réseau et affiche WIFI OK. En cas d'erreur (mauvais mot
   de passe, réseau absent), le Bluetooth revient et l'application affiche la raison.

Le boîtier retient le téléphone (8 au maximum) : les fois suivantes, le code n'est plus demandé.
Après 5 mauvais codes, il faut rouvrir PAIRING (un nouveau code est tiré). Le protocole Bluetooth
est décrit en haut de `ble_setup.py` et doit rester identique à `mobile/src/ble/protocol.ts`.

**Limite connue, acceptée :** la liaison Bluetooth n'est pas chiffrée. Pendant l'appairage, un
appareil proche peut lire le mot de passe Wi-Fi. Le boîtier n'écoute que pendant que l'écran
PAIRING est ouvert.

## Appairage d'un PC (agent)

En Wi-Fi : SETTINGS → ADD AGENT affiche un code de 8 caractères (`XXXX XXXX`), à taper dans l'agent
sur le PC. Le code contient l'adresse IP du boîtier et un secret à usage unique ; ensuite le PC et le
boîtier partagent une clé qui signe chaque message. Détails et limites : en haut de `agents.py`.
Le PC doit être sur le même réseau, et ce réseau ne doit pas isoler les appareils entre eux (certains
réseaux d'école ou d'entreprise le font : l'agent ne peut alors pas joindre le boîtier).

## Contrainte matérielle : Wi-Fi et Bluetooth jamais en même temps

Sur cette carte, avec ce programme, allumer le Bluetooth pendant que le Wi-Fi tourne (ou l'inverse)
fait planter le boîtier (« WiFi Out of Memory », puis un assert NimBLE qui redémarre la carte),
constaté le 2026-12-03. Le programme alterne donc : scan Wi-Fi → Wi-Fi coupé → Bluetooth →
Bluetooth coupé → connexion Wi-Fi. Pendant PAIRING, le serveur des agents est arrêté. Détails dans
`pairing_screen.py`.

## Données gardées sur la carte

| Fichier | Contenu |
|---|---|
| `wifi.json` | nom et mot de passe du réseau Wi-Fi |
| `phones.json` | identifiants des téléphones appairés |
| `agents.json` | PC appairés : nom, adresse MAC, clé partagée |
| `settings.json` | langue, sens du bouton |

SETTINGS → RESET FACTORY efface les quatre fichiers, puis redémarre la carte. Si un fichier ne peut
pas être effacé, l'écran affiche une erreur et rien ne redémarre.

## Documents cités dans le code

Les commentaires renvoient à `RAGNAROK-CONTROLLER.md` (boîtier, câblage), `MASCOT.md` (mascotte) et
`controller-3d-front.html` (aperçu 3D, d'où vient la police 5×7). Ces documents ne sont pas dans ce
dépôt. Attention : la section câblage de `RAGNAROK-CONTROLLER.md` fait passer le buzzer par un
transistor NPN, alors que le boîtier réel le branche directement sur GPIO 26 ; ce README suit le
boîtier réel et le code.
