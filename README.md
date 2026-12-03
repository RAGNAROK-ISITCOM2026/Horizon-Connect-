<div align="center">

<img src="website/public/images/ragnarok-box-front.png" alt="Le boîtier Ragnarok : écran OLED avec la mascotte et bouton rotatif" width="420">

# Ragnarok · Horizon Connect

**Éteindre l'école, la nuit.**

Ragnarok repère les PC qu'une école a oublié d'éteindre, vérifie que personne n'en a besoin, puis les éteint.

[![agent](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/actions/workflows/agent.yml/badge.svg)](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/actions/workflows/agent.yml)
[![Releases](https://img.shields.io/github/v/release/RAGNAROK-ISITCOM2026/Horizon-Connect-?label=agent&color=8fd8ff)](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/releases)

*Nuit de l'Info 2026 · défi ALUCO · équipe RAGNAROK (ISITCOM)*

</div>

---

## Le problème

Le soir, dans une école, des PC restent allumés dans des salles vides : environ **60 W** chacun, de
22 h à 7 h, soit **≈ 0,54 kWh par PC oublié et par nuit**. Une simple mise en veille ne suffit pas :
elle ne sait pas si quelqu'un travaille encore, et personne ne voit ce qui reste allumé.

## La solution

| | |
|---|---|
| 📟 **Un boîtier mural** | un ESP32 avec un petit écran, une mascotte et un bouton. Il voit quels PC de la salle sont allumés et les éteint, ou les rallume (Wake-on-LAN). |
| 💻 **Un agent sur chaque PC** | une petite application dans la barre des tâches (Windows, Linux). Elle donne l'état du PC au boîtier et prévient l'utilisateur 60 s avant d'éteindre ; il peut refuser. |
| 📱 **Une application mobile** | pour donner le Wi-Fi au boîtier par Bluetooth, en une minute. |
| 📊 **Un tableau de bord** | pour le gestionnaire de l'école : consommation, coût en €, gaspillage de nuit, températures, alertes, en direct. |

**Ce que Ragnarok ne lit jamais :** les fichiers, ce qui est tapé, les écrans et sites visités, les
noms des personnes. L'agent envoie seulement l'état de la machine (allumé, charge du processeur,
température, temps sans clavier ni souris).

<div align="center">
<img src="docs/images/server-dashboard.png" alt="Tableau de bord du gestionnaire : puissance, énergie, PC allumés, plan de l'école en LED" width="900">
<br><sub>Le tableau de bord (données simulées).</sub>
</div>

## Architecture

```mermaid
flowchart LR
    phone["📱 Application mobile<br/>Expo · React Native"]
    box["📟 Boîtier<br/>ESP32 · MicroPython"]
    agent["💻 Agent PC<br/>Tauri · Rust"]
    pc(("PC éteint"))
    broker["MQTT<br/>Mosquitto"]
    server["📊 Serveur + tableau de bord<br/>Next.js"]
    fake["PC simulés<br/>scripts/fake-agents.ts"]

    phone -- "Bluetooth LE<br/>Wi-Fi de l'école" --> box
    agent -- "HTTP signé HMAC-SHA256<br/>état toutes les 30 s" --> box
    box -- "réponse : action CLOSE" --> agent
    box -- "Wake-on-LAN" --> pc
    fake -- "télémétrie" --> broker
    broker --> server
```

Le boîtier et les agents fonctionnent sur le réseau local, sans cloud. Le tableau de bord reçoit
pour l'instant des **données simulées** par MQTT ; brancher les vrais PC dessus est la prochaine étape.

## Le dépôt

| Dossier | Quoi | Technologies | Documentation |
|---|---|---|---|
| [`embaded/`](embaded/) | programme du boîtier : menus, appairage Bluetooth, serveur HTTP des agents, Wake-on-LAN | ESP32-WROOM-32, MicroPython 1.29, OLED SSD1306, encodeur KY-040 | [README](embaded/README.md) |
| [`agent/`](agent/) | agent PC : appairage, état toutes les 30 s, extinction avec avertissement, mascotte dans la barre des tâches, lancement au démarrage | Tauri 2.13, Rust 1.99, HTML/JS | [README](agent/README.md) |
| [`mobile/`](mobile/) | configuration du Wi-Fi du boîtier par Bluetooth | Expo SDK 58, React Native 0.88, Bun | — |
| [`server/`](server/) | tableau de bord du gestionnaire et son API (flux en direct, historique 24 h, réglages) | Next.js 16.5, React 19, Tailwind 4, MQTT.js 5.17, Mosquitto 2.1 | [README](server/README.md) |
| [`website/`](website/) | site de présentation du projet | Next.js 16.5, React Three Fiber, Motion | — |
| [`.github/`](.github/workflows/) | intégration continue de l'agent : tests, et publication des installateurs à chaque tag | GitHub Actions | [agent.yml](.github/workflows/agent.yml) |

## Démarrage rapide

Il faut [Bun](https://bun.sh) 1.4 pour les parties JavaScript. Chaque dossier a son propre guide ;
voici l'essentiel.

<details>
<summary><b>📊 Tableau de bord</b> (le plus rapide à voir)</summary>

```sh
cd server
podman compose up -d          # ou docker compose up -d : broker MQTT sur 127.0.0.1:1883
cp .env.example .env.local
bun install
bun dev                       # http://localhost:3000
bun run fake-agents -- --history --speed 60   # dans un 2e terminal, après le serveur
```
</details>

<details>
<summary><b>🌐 Site de présentation</b></summary>

```sh
cd website
bun install
bun dev                       # http://localhost:3000
```
</details>

<details>
<summary><b>📟 Boîtier</b></summary>

Flasher MicroPython 1.29 sur l'ESP32, installer le pilote `ssd1306`, puis copier les fichiers :
câblage et commandes exactes dans [`embaded/README.md`](embaded/README.md).
</details>

<details>
<summary><b>💻 Agent PC</b></summary>

Installateurs prêts à l'emploi (Windows `.exe`, Linux `.deb` / `.AppImage`) dans les
[Releases](https://github.com/RAGNAROK-ISITCOM2026/Horizon-Connect-/releases). Pour le compiler :

```sh
cd agent
bun install
bun tauri dev
```

Dépendances système et publication d'une version : [`agent/README.md`](agent/README.md).
</details>

<details>
<summary><b>📱 Application mobile</b> (Android)</summary>

```sh
cd mobile
bun install
bun run android               # téléphone branché en USB, débogage activé
```
</details>

## Sécurité

- **Appairage d'un PC :** le boîtier affiche un code de 8 caractères à usage unique. Ensuite, le PC
  et le boîtier partagent une clé qui **signe chaque message** (HMAC-SHA256, avec un numéro qui ne
  peut que croître, contre le rejeu). Un faux boîtier sur le réseau ne peut pas éteindre un PC.
- **La clé de l'agent** est gardée dans le trousseau du système (Gestionnaire d'identification
  Windows, Secret Service sous Linux), pas dans un fichier.
- **Tout reste local :** le boîtier, le broker MQTT et le tableau de bord n'écoutent que sur le
  réseau local ou sur la machine elle-même.
- **Limites connues, acceptées pour le prototype :**
  - la liaison Bluetooth de l'appairage Wi-Fi n'est pas chiffrée ;
  - pendant la minute d'appairage d'un PC, quelqu'un qui enregistre le trafic du même réseau
    pourrait retrouver la clé ;
  - le tableau de bord n'a pas encore de connexion : c'est obligatoire avant d'y mettre de vraies
    données.

Détails du protocole : en tête de [`embaded/agents.py`](embaded/agents.py) (sa référence unique).

## Où en est le projet

- [x] Boîtier : menus, appairage Wi-Fi par Bluetooth, appairage des PC, extinction, Wake-on-LAN
- [x] Agent Windows et Linux, installateurs publiés automatiquement
- [x] Application mobile Android
- [x] Tableau de bord en direct, avec réglages (prix de l'électricité, heures de nuit, seuils)
- [ ] Connexion au tableau de bord
- [ ] Brancher les vrais agents sur le tableau de bord (aujourd'hui : données simulées)
- [ ] Mesure réelle de la consommation (aujourd'hui : estimée d'après la charge du processeur)

## Design

Toutes les interfaces (site, application, agent, tableau de bord) partagent le même style,
**« Glyph Nocturne »** : nuit, grille de LED, cyan pour ce qui est allumé, rouge seulement pour
l'action principale. La référence des couleurs et des polices est
[`website/app/globals.css`](website/app/globals.css).

## Équipe

Projet réalisé pendant la **Nuit de l'Info 2026** par l'équipe **RAGNAROK** (ISITCOM).
