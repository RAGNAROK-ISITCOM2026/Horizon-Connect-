// Final French copy of the hero and the opening story (spec § « HÉROS + HISTOIRE »), as data so the pinned
// story and its reduced-motion flat version say exactly the same thing.
// Typography: NNBSP before ; : ! ? and inside « », NBSP between a number and its unit.
import { NBSP, NNBSP } from "@/lib/copy";

export const HERO = {
  clock: "22:00",
  headlineStart: "L'école est vide.",
  headlineLit: "Sept ordinateurs sont encore allumés.",
  lede: "Ragnarok repère les PC qu'une école a oublié d'éteindre, vérifie que personne n'en a besoin, puis les éteint.",
  playLabel: "Regarder le labo B s'éteindre",
  playHint: "La lecture s'arrête dès que vous faites défiler la page.",
  dashboardLabel: "Aller au tableau de bord",
  demoLabel: `SOIRÉE DÉMO · 18${NBSP}PC · 5${NBSP}SALLES`,
  prompt: "FAITES DÉFILER POUR ÉTEINDRE",
  replayNote: "L'histoire repart du début de la soirée, avant vos changements.",
  boxAlt: `La boîte Ragnarok au mur du labo B${NNBSP}: un boîtier noir mat avec un petit écran et un bouton rotatif.`,
} as const;

/** Where a caption sits over the stage on desktop (on phones every caption is a bottom sheet). */
export type CaptionLayout = "center" | "low" | "side" | "night" | "top";

export interface StoryCaption {
  /** The big Doto line. */
  readonly lead: string;
  /** The lit (cyan) part of the big line, if any. */
  readonly lit?: string;
  /** Prefix the lit part with the « ≈ » mark (an estimate). */
  readonly isEstimate?: boolean;
  readonly body?: string;
  readonly layout: CaptionLayout;
  /** [fade-in start, fade-out end] in story progress p; adapted from the prototype's data-in / data-out. */
  readonly range: readonly [number, number];
  /** Rail button name: « Étape N sur 7 : … ». */
  readonly railLabel: string;
  /** p at which the reduced-motion vignette freezes this step. */
  readonly stillAt: number;
}

const rail = (n: number, text: string): string => `Étape ${n} sur 7${NNBSP}: ${text}`;

export const CAPTIONS: readonly StoryCaption[] = [
  {
    lead: "Regardez de plus près.",
    layout: "center",
    range: [0.075, 0.19],
    railLabel: rail(1, "regarder de plus près"),
    stillAt: 0.14,
  },
  {
    lead: "Voici le labo B.",
    lit: "Quatre PC, inactifs depuis deux heures.",
    body: "Personne n'est connecté. Depuis le couloir, impossible de deviner qu'ils tournent.",
    layout: "low",
    range: [0.205, 0.315],
    railLabel: rail(2, "le labo B"),
    stillAt: 0.26,
  },
  {
    lead: "Au mur, une petite boîte.",
    body:
      `Une boîte par salle, et elle ne connaît que la sienne. Là, elle affiche «${NNBSP}LAB B 4 LIBRES${NNBSP}»${NNBSP}: ` +
      "quatre PC allumés, et personne devant.",
    layout: "side",
    range: [0.335, 0.47],
    railLabel: rail(3, "la boîte au mur"),
    stillAt: 0.4,
  },
  {
    lead: "Un cran. Une pression.",
    body:
      `On tourne le bouton d'un cran jusqu'à «${NNBSP}Fermer libres${NNBSP}», on appuie pour confirmer. ` +
      "N'importe qui peut le faire en quittant la salle.",
    layout: "side",
    range: [0.485, 0.61],
    railLabel: rail(4, "un cran, une pression"),
    stillAt: 0.55,
  },
  {
    lead: "D'abord, on vérifie.",
    lit: "Ensuite, on éteint. Un par un.",
    body: `Personne n'est connecté, aucune sauvegarde ni mise à jour ne tourne${NNBSP}: chaque PC s'arrête proprement.`,
    layout: "side",
    range: [0.63, 0.775],
    railLabel: rail(5, "l'extinction"),
    stillAt: 0.7,
  },
  {
    lead: "Salle éteinte. Bonne nuit.",
    layout: "night",
    range: [0.79, 0.855],
    railLabel: rail(6, "bonne nuit"),
    stillAt: 0.82,
  },
  {
    lead: "Le labo B est noir.",
    lit: `2,2${NBSP}kWh économisés d'ici demain matin.`,
    isEstimate: true,
    body:
      `C'est une estimation${NNBSP}: 4${NBSP}PC × 60${NBSP}W × 9${NBSP}h, jusqu'à 7${NBSP}h. ` +
      "Trois PC tournent encore ailleurs. Le gestionnaire les voit tous sur une seule page.",
    layout: "top",
    // Ends past 1 so the last caption stays up at the very end of the story.
    range: [0.87, 2],
    railLabel: rail(7, "le bilan"),
    stillAt: 0.95,
  },
];

/** The last caption's two links. */
export const FINAL_LINKS = {
  action: { href: "#tableau-de-bord", label: "Ouvrir le tableau de bord" },
  ghost: { href: "#boite", label: "Voir la boîte" },
} as const;

/** Window labels shown over the lit windows during the intro (room index in initialRooms()). */
export const WINDOW_LABELS: ReadonlyArray<{ readonly room: number; readonly text: string; readonly isPhone: boolean }> = [
  { room: 1, text: "LABO B · 4", isPhone: true },
  { room: 0, text: "LABO A · 1", isPhone: false },
  { room: 3, text: "CDI · 1", isPhone: false },
  { room: 4, text: "ADMIN · 1", isPhone: false },
];

export const STEP_COUNT = CAPTIONS.length;
/** id of each reduced-motion vignette (the autoplay button scrolls to the last one). */
export const vignetteId = (i: number): string => `histoire-etape-${i + 1}`;
