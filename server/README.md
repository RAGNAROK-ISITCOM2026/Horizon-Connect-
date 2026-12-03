# Ragnarok server

Tableau de bord d'administration : il écoute la télémétrie des 18 PC de l'école (MQTT), garde l'état
en mémoire et le sert au tableau de bord (HTTP + Server-Sent Events).

**Les données sont FAUSSES** : elles viennent de `scripts/fake-agents.ts`, en attendant les vrais agents.
**Il n'y a pas encore de connexion (login)** : elle doit exister avant toute donnée réelle. D'ici là,
le broker et le serveur n'écoutent que sur `127.0.0.1`.

## Lancer

Prérequis : Bun 1.4.2, Podman (ou Docker).

```sh
podman compose up -d            # broker Mosquitto sur 127.0.0.1:1883 (vérifié avec podman-compose)
cp .env.example .env.local      # variables requises : voir les commentaires du fichier
bun install
bun dev                         # terminal 1 (écoute sur 127.0.0.1 seulement) : http://localhost:3000
bun run fake-agents -- --history --speed 1   # terminal 2, APRÈS le serveur
```

`docker compose up -d` lit le même `docker-compose.yml` ; seul Podman a été essayé.

Démarrer le serveur **avant** les faux agents : les messages MQTT (QoS 0) ne sont pas conservés, et
`--history` publie les dernières 24 h une seule fois, au lancement. Le serveur garde tout en mémoire :
après un redémarrage du serveur, relancer les faux agents avec `--history`.

Options des faux agents : `--history` (24 h passées, une mesure par PC toutes les 6 s, puis le direct),
`--speed N` (la journée type défile N fois plus vite, ex. `--speed 60` = une heure par minute ; les
mesures restent datées à l'heure réelle).

## API

| Route | Réponse |
|---|---|
| `GET /api/snapshot` | `Snapshot` : état des PC, totaux (énergie et coût du jour, de la nuit), alertes, réglages |
| `GET /api/history?minutes=N` | `History` : une moyenne par minute terminée (1 à 1440, défaut 1440) et le CPU moyen par heure |
| `GET /api/stream` | SSE : un événement `snapshot` tout de suite puis toutes les 2 s |
| `GET /api/settings` / `PUT /api/settings` | `Settings` ; le PUT prend un `SettingsUpdate`, 400 avec un message en français si invalide |

Les formes, les topics MQTT (`ragnarok/v1/<salle>/<pc>/telemetry`) et le contenu d'un message ont un
seul propriétaire : [`lib/contract.ts`](lib/contract.ts). Ne pas les recopier ici.

Les réglages (prix, fuseau horaire, heures de nuit, seuils) sont enregistrés dans
`DATA_DIR/settings.json` (par défaut `./data`). Un nouveau prix s'ajoute à l'historique des prix et
s'applique à partir de la minute suivante ; les coûts passés gardent le prix de leur époque.

## Vérifier

```sh
bun test
bun run typecheck
bun run lint
```

## Où est quoi

- `lib/mqtt/subscriber.ts` : le seul module qui parle au broker (démarré par `instrumentation.ts`).
- `lib/server/` : variables d'environnement, validation des messages, stockage en mémoire, énergie et
  coût, alertes, réglages.
- `app/api/` : les routes ci-dessus.
- `scripts/fake-agents.ts` : les faux PC.
