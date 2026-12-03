// Final French copy of « 02 — Fonctionnement » (spec §5). Kept apart from the playback logic so wording
// changes never touch the state machine. NBSP sits between a number and its unit, NNBSP before ? : and
// inside « », as the spec's typography rules require.
import { NBSP, NNBSP } from "@/lib/copy";

export interface HowStepCopy {
  readonly title: string;
  readonly body: string;
}

export const HOW_STEPS: readonly HowStepCopy[] = [
  {
    title: "L'agent remarque",
    body: "Un petit programme, sur chaque PC, voit que personne n'y a touché depuis un moment.",
  },
  {
    title: "Ragnarok vérifie",
    body: `Une sauvegarde, un rendu ou une mise à jour en cours${NNBSP}? Le PC reste allumé. Quelqu'un est connecté${NNBSP}? On lui demande d'abord.`,
  },
  {
    title: "L'utilisateur est prévenu",
    body: `«${NNBSP}Ce PC s'éteint dans 5${NBSP}minutes.${NNBSP}» Si quelqu'un est encore là, il annule.`,
  },
  {
    title: "Le PC s'éteint proprement",
    body: "Ensuite, le tableau de bord et la boîte au mur se mettent à jour.",
  },
];

export const HOW_REGION_LABEL = `Démonstration${NNBSP}: un PC du labo A, étape par étape`;
export const HOW_WINDOW_TITLE = "Dissertation d'histoire (non enregistrée)";
export const HOW_MACHINE_LABEL = "LABO A · PC 1";
export const HOW_READINGS_LABEL = "Relevés de l'agent";

export const HOW_CHIP = {
  idle: `Aucune saisie depuis 40${NBSP}min`,
  checking: "Vérification en cours",
  kept: "Arrêt annulé",
} as const;

export const HOW_SCREEN_OFF = "Arrêt propre";

export const HOW_WARNING = {
  lead: "Ce PC s'éteint dans",
  body: "Personne ne l'a utilisé depuis un moment. Enregistrez votre travail, ou gardez-le allumé.",
  keep: "Le garder allumé",
  shutdown: "Éteindre proprement",
} as const;

export const HOW_READING_LABEL = {
  input: "Dernière action",
  cpu: "Processeur",
  job: "Tâche longue",
  session: "Session ouverte",
} as const;

export const HOW_READING_VALUE = {
  notChecked: "pas encore vérifié",
  checking: "vérification…",
  noJob: "aucune",
  sessionOpen: "oui",
  justNow: "à l'instant",
  cpuIdle: `2${NBSP}%`,
  cpuKept: `9${NBSP}%`,
  off: "PC éteint",
} as const;

/** "il y a 40 min" — the minutes grow while the warning runs. */
export const minutesAgo = (minutes: number): string => `il y a ${minutes}${NBSP}min`;

/** Narration, one line per step (index = step). */
export const HOW_SAY: readonly string[] = [
  `L'agent de ce PC du labo A n'a vu ni clic ni frappe depuis 40${NBSP}minutes.`,
  "Aucune tâche longue en cours, mais quelqu'un est connecté. Il est donc prévenu d'abord.",
  "Ici, l'élève, c'est vous. Cinq minutes durent cinq secondes dans cette démo.",
  `Personne n'a annulé${NNBSP}: le PC s'est éteint proprement. Le tableau de bord et la boîte du labo A se mettent à jour.`,
];
export const HOW_SAY_CHECKING = "Avant tout, Ragnarok regarde ce que fait ce PC.";
export const HOW_SAY_KEPT = "Vous êtes encore là, donc le PC reste allumé. Ragnarok repassera plus tard.";

export const HOW_CONTROLS = { play: "Lecture", pause: "Pause", replay: "Rejouer" } as const;

/** "ÉTAPE 02 / 04". */
export const stepCounter = (step: number): string => `Étape 0${step + 1} / 04`;
