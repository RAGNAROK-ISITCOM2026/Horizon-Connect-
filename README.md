<div align="center">

<img src="docs/images/hero.gif" alt="La mascotte Ragnarok vit une nuit : elle voit des PC allumés, vérifie, les éteint, puis s'endort. À côté, RAGNAROK écrit en LED." width="100%">

### Éteindre l'école, la nuit.

Ragnarok repère les PC qu'une école a oublié d'éteindre,<br>
vérifie que personne n'en a besoin, puis les éteint.

[![agent CI](https://img.shields.io/github/actions/workflow/status/RAGNAROK-ISITCOM2026/Horizon-Connect-/agent.yml?label=agent%20CI&style=flat-square&labelColor=0b0b0d&color=8fd8ff)](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/actions/workflows/agent.yml)
[![release](https://img.shields.io/github/v/release/RAGNAROK-ISITCOM2026/Horizon-Connect-?label=agent&style=flat-square&labelColor=0b0b0d&color=8fd8ff)](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/releases)
![Windows · Linux · Android](https://img.shields.io/badge/Windows%20·%20Linux%20·%20Android-0b0b0d?style=flat-square)
![Nuit de l'Info 2026](https://img.shields.io/badge/Nuit%20de%20l'Info-2026-d61a22?style=flat-square&labelColor=0b0b0d)

![MicroPython](https://img.shields.io/badge/MicroPython-1.29-0b0b0d?style=flat-square&logo=micropython&logoColor=8fd8ff)
![Rust](https://img.shields.io/badge/Rust-1.99-0b0b0d?style=flat-square&logo=rust&logoColor=8fd8ff)
![Tauri](https://img.shields.io/badge/Tauri-2.13-0b0b0d?style=flat-square&logo=tauri&logoColor=8fd8ff)
![Next.js](https://img.shields.io/badge/Next.js-16.5-0b0b0d?style=flat-square&logo=nextdotjs&logoColor=8fd8ff)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-0b0b0d?style=flat-square&logo=expo&logoColor=8fd8ff)
![MQTT](https://img.shields.io/badge/MQTT-Mosquitto%202.1-0b0b0d?style=flat-square&logo=eclipsemosquitto&logoColor=8fd8ff)

**[Une nuit](#-une-nuit-avec-ragnarok)** ·
**[Le boîtier](#-le-boîtier)** ·
**[La mascotte](#-la-mascotte)** ·
**[Le tableau de bord](#-le-tableau-de-bord)** ·
**[Architecture](#-architecture)** ·
**[Démarrer](#-démarrer)** ·
**[Sécurité](#-sécurité)**

*Défi ALUCO · équipe RAGNAROK (ISITCOM)*

</div>

<img src="docs/images/divider.gif" width="100%" alt="">

## 🌙 Une nuit avec Ragnarok

<img src="docs/images/school.gif" alt="L'école en LED à 22 h : 7 PC oubliés brillent en cyan, puis s'éteignent un à un. À 22 h 05, l'école est éteinte et la mascotte dort." width="100%">

Le soir, des PC restent allumés dans des salles vides : environ **60 W** chacun, de 22 h à 7 h,
soit **≈ 0,54 kWh par PC oublié et par nuit**. Une minuterie de veille ne sait pas si quelqu'un
travaille encore, et personne ne voit ce qui reste allumé.

| | Ragnarok… | |
|:-:|---|---|
| **1** | **voit** | chaque PC envoie son état au boîtier de la salle toutes les 30 s : allumé, charge du processeur, température, temps sans clavier ni souris. |
| **2** | **vérifie** | quelqu'un travaille encore ? L'agent affiche un compte à rebours de **60 s** sur le PC, et un clic sur « Keep it on » annule tout. |
| **3** | **éteint** | personne ne répond : le PC s'éteint. Pour le rallumer, **OUVRIR PC** sur le boîtier envoie un Wake-on-LAN. |

> **Ce que Ragnarok ne lit jamais :** les fichiers, ce qui est tapé, les écrans et sites visités,
> les noms des personnes. Seulement l'état de la machine.

<img src="docs/images/divider.gif" width="100%" alt="">

## 📟 Le boîtier

<img src="docs/images/box.gif" alt="L'écran du boîtier et son bouton rotatif : appairage d'un PC avec le code K7F3 Q9X2, menu AGENTS, FERMER PC, ARRET ENVOYE, puis la mascotte s'endort quand plus aucun PC n'est allumé." width="100%">

Un petit boîtier mural par salle : écran OLED 128 × 32, un bouton rotatif, un buzzer. On tourne,
on clique : **AGENTS** liste les PC de la salle, chacun avec **FERMER PC**, **OUVRIR PC** ou son
**ETAT**. L'en-tête affiche les PC allumés sur les PC appairés (`3/4 AGENT`).

| Pièce | Rôle |
|---|---|
| ESP32-WROOM-32 | le cerveau, sous MicroPython 1.29 : Wi-Fi, Bluetooth, petit serveur HTTP pour les agents |
| OLED SSD1306 128 × 32 | la mascotte à gauche, le menu à droite |
| Encodeur KY-040 | tourner pour choisir, appuyer pour valider |
| Buzzer actif | un bip à chaque cran, un double bip quand une action part |

Câblage, flashage et appairage : [`embaded/README.md`](embaded/README.md).

<img src="docs/images/divider.gif" width="100%" alt="">

## 🤖 La mascotte

<div align="center">
<img src="docs/images/moods.gif" alt="Les cinq humeurs de la mascotte : dort, éveillée, regarde, travaille, contente." width="100%">
</div>

Elle vit sur l'écran du boîtier, dans la barre des tâches de chaque PC, dans l'application et sur
le tableau de bord. Elle dit ce que fait Ragnarok sans un mot : **elle dort** quand l'école est
éteinte, **regarde** quand quelque chose demande de l'attention, **travaille** pendant une
extinction, **sourit** quand tout est en ordre. Elle n'est jamais fâchée ni triste.

Dans la barre des tâches, l'agent la montre selon l'état du lien avec le boîtier :

<img src="agent/src-tauri/icons/tray-online.png" width="40" alt="en ligne"> &nbsp;
<img src="agent/src-tauri/icons/tray-offline.png" width="40" alt="hors ligne"> &nbsp;
<img src="agent/src-tauri/icons/tray-closing.png" width="40" alt="extinction en cours"> &nbsp;
<img src="agent/src-tauri/icons/tray-unpaired.png" width="40" alt="pas appairé">
<br><sub>en ligne · hors ligne · extinction en cours · pas appairé</sub>

<img src="docs/images/divider.gif" width="100%" alt="">

## 📊 Le tableau de bord

<img src="docs/images/dashboard.gif" alt="Le tableau de bord en direct : puissance, énergie et coût du jour, PC allumés, plan de l'école en LED avec la fiche d'un PC au survol, courbe de puissance sur 24 h, carte de charge des processeurs, températures." width="100%">

Pour le gestionnaire de l'école, en direct :

- **la puissance, l'énergie et le coût du jour**, et le **gaspillage de la nuit** en kWh et en € ;
- **le plan de l'école en LED** : chaque écran brille selon la charge de son processeur ;
- **la courbe des 24 dernières heures**, les heures de nuit en ombre ;
- **la charge de chaque PC, heure par heure**, les **températures** et les **alertes** (PC trop
  chaud, processeur saturé, PC oublié la nuit) ;
- **des réglages** : prix de l'électricité (chaque nouveau prix s'ajoute à l'historique, les
  coûts passés gardent le prix de leur époque), fuseau horaire, heures de nuit, seuils d'alerte.

Les données sont **simulées** pour l'instant (18 PC, de vraies journées de cours et des PC oubliés
la nuit). La consommation est **estimée** d'après la charge du processeur, pas encore mesurée.

<img src="docs/images/divider.gif" width="100%" alt="">

## 🧩 Architecture

```mermaid
flowchart LR
    phone["📱 Application mobile<br/>Expo · React Native"]
    box["📟 Boîtier<br/>ESP32 · MicroPython"]
    agent["💻 Agent PC<br/>Tauri · Rust"]
    pc(("PC éteint"))
    broker["MQTT<br/>Mosquitto"]
    server["📊 Tableau de bord<br/>Next.js"]
    fake["PC simulés"]

    phone -- "Bluetooth LE · Wi-Fi de l'école" --> box
    agent -- "HTTP signé HMAC · état toutes les 30 s" --> box
    box -- "réponse : FERMER" --> agent
    box -- "Wake-on-LAN" --> pc
    fake -- "télémétrie" --> broker --> server
```

Tout reste sur le réseau local, sans cloud. Le tableau de bord reçoit pour l'instant des données
simulées ; y brancher les vrais agents est la prochaine étape.

| Dossier | Quoi | Technologies |
|---|---|---|
| [`embaded/`](embaded/) | le programme du boîtier | ESP32, MicroPython 1.29 · [README](embaded/README.md) |
| [`agent/`](agent/) | l'agent PC : appairage, état, extinction, barre des tâches, démarrage auto | Tauri 2.13, Rust 1.99 · [README](agent/README.md) |
| [`mobile/`](mobile/) | donner le Wi-Fi au boîtier par Bluetooth | Expo SDK 58, React Native 0.88 |
| [`server/`](server/) | le tableau de bord et son API (flux en direct, historique, réglages) | Next.js 16.5, MQTT.js 5.17, Mosquitto 2.1 · [README](server/README.md) |
| [`website/`](website/) | le site de présentation | Next.js 16.5, React Three Fiber |
| [`.github/`](.github/workflows/agent.yml) | tests de l'agent sur Windows et Linux, installateurs publiés à chaque tag | GitHub Actions |

<img src="docs/images/divider.gif" width="100%" alt="">

## 🚀 Démarrer

Il faut [Bun](https://bun.sh) 1.4 pour les parties JavaScript.

<details>
<summary><b>📊 Le tableau de bord</b>, le plus rapide à voir</summary>

```sh
cd server
podman compose up -d          # ou docker compose up -d : broker MQTT sur 127.0.0.1:1883
cp .env.example .env.local
bun install
bun dev                       # http://localhost:3000
bun run fake-agents -- --history --speed 60   # 2e terminal, après le serveur
```
</details>

<details>
<summary><b>💻 L'agent PC</b></summary>

Installateurs prêts à l'emploi dans les
[Releases](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/releases) : Windows
`-setup.exe`, Linux `.deb` et `.AppImage`. Pour le compiler :

```sh
cd agent
bun install
bun tauri dev
```

Dépendances système et publication d'une version : [`agent/README.md`](agent/README.md).
</details>

<details>
<summary><b>📟 Le boîtier</b></summary>

Flasher MicroPython 1.29 sur l'ESP32, installer le pilote `ssd1306`, copier les fichiers :
tout est dans [`embaded/README.md`](embaded/README.md).
</details>

<details>
<summary><b>📱 L'application mobile</b> (Android)</summary>

```sh
cd mobile
bun install
bun run android               # téléphone branché en USB, débogage activé
```
</details>

<details>
<summary><b>🌐 Le site de présentation</b></summary>

```sh
cd website
bun install
bun dev                       # http://localhost:3000
```
</details>

<img src="docs/images/divider.gif" width="100%" alt="">

## 🔐 Sécurité

- **Appairage d'un PC :** le boîtier affiche un code de 8 caractères à usage unique. Ensuite, le PC
  et le boîtier partagent une clé qui **signe chaque message** (HMAC-SHA256, avec un compteur qui
  ne fait que monter, contre le rejeu). Un faux boîtier sur le réseau ne peut pas éteindre un PC.
- **La clé de l'agent** est rangée dans le trousseau du système (Gestionnaire d'identification
  Windows, Secret Service sous Linux), jamais dans un fichier.
- **Tout reste local :** le boîtier, le broker MQTT et le tableau de bord n'écoutent que sur le
  réseau local ou sur la machine elle-même.
- **Limites connues, acceptées pour le prototype :**
  - la liaison Bluetooth de l'appairage Wi-Fi n'est pas chiffrée ;
  - pendant la minute d'appairage d'un PC, quelqu'un qui enregistre le trafic du même réseau
    pourrait retrouver la clé ;
  - le tableau de bord n'a pas encore de connexion : obligatoire avant de vraies données.

Le protocole complet est décrit en tête de [`embaded/agents.py`](embaded/agents.py), sa référence unique.

## 🗺️ Où en est le projet

- [x] Boîtier : menus, Wi-Fi par Bluetooth, appairage des PC, extinction, Wake-on-LAN
- [x] Agent Windows et Linux, installateurs publiés automatiquement
- [x] Application mobile Android
- [x] Tableau de bord en direct, réglable (prix, heures de nuit, seuils)
- [ ] Connexion au tableau de bord
- [ ] Les vrais agents sur le tableau de bord (aujourd'hui : données simulées)
- [ ] Mesure réelle de la consommation (aujourd'hui : estimée)

## 🎨 Design

Le site, l'application, l'agent et le tableau de bord partagent un même style, **« Glyph
Nocturne »** : la nuit, une grille de LED, le **cyan** pour ce qui est allumé, le **rouge**
seulement pour l'action principale. Couleurs et polices :
[`website/app/globals.css`](website/app/globals.css).

Les animations de cette page ne sont pas dessinées à la main : la mascotte, la police et les
écrans du boîtier sont rendus **par le code même du boîtier** (`embaded/mascot.py`,
`embaded/lib/uimenu/display.py`), et le tableau de bord est filmé en direct.

<img src="docs/images/divider.gif" width="100%" alt="">

<div align="center">

Fait pendant la **Nuit de l'Info 2026** par l'équipe **RAGNAROK** (ISITCOM).

<sub>Bonne nuit. 💤</sub>

</div>
