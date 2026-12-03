// All visible text of « 01 · La boîte », in French (final copy from the spec). French typography:
// NNBSP before ; : ! ? and inside « », NBSP between a number and its unit.
import { NBSP, NNBSP } from "@/lib/copy";
import type { GalleryKey } from "@/lib/oled/screens";
import type { Mood } from "@/lib/types";
import type { PartKey } from "@/components/box/model/dims";

const q = (text: string): string => `«${NNBSP}${text}${NNBSP}»`;
const X = `${NBSP}×${NBSP}`;

export const HEADER = {
  title: "Une boîte au mur de chaque salle.",
  lede: "Elle ne connaît que sa salle. En partant le soir, n'importe qui voit ce qui tourne encore, et l'éteint d'un cran et d'une pression.",
} as const;

export const STAGE = {
  label: "La boîte du labo B en 3D. Les flèches gauche et droite tournent le bouton, Entrée l'enfonce.",
  posterAlt: "La boîte Ragnarok vue de trois quarts.",
  photoAlt: `La boîte Ragnarok au mur du labo B${NNBSP}: un boîtier noir mat avec un petit écran et un bouton rotatif.`,
  noWebgl: "La 3D n'est pas disponible sur cet appareil. Voici la boîte en photo.",
  loading: "Chargement de la 3D…",
  dragHint: "GLISSEZ POUR FAIRE LE TOUR · TOURNEZ LE BOUTON",
} as const;

export const PANEL = {
  screenCaption: "SON ÉCRAN, EN DIRECT",
  ghost: "Voir dedans",
  exploded: "Vue éclatée",
  help: "Son écran en vrai, en direct. Flèches ← → pour tourner, Entrée pour appuyer.",
  functionsTitle: "Ce qu'elle fait",
} as const;

export interface BoxFunction {
  readonly title: string;
  readonly text: string;
}

export const FUNCTIONS: readonly BoxFunction[] = [
  {
    title: "En un coup d'œil",
    text: `Le nom de la salle et le nombre de PC libres${NNBSP}: allumés, et personne devant. Un petit carré se remplit tant qu'un PC est allumé.`,
  },
  { title: "Fermer libres", text: "Éteint les PC que personne n'utilise. Si quelqu'un est encore connecté, il est prévenu d'abord." },
  { title: "Ouvrir salle", text: "Réveille tous les PC de la salle, pour le premier cours du matin." },
  { title: "Le bouton", text: "20 crans par tour pour parcourir le menu, une pression pour confirmer." },
];

export interface Callout {
  readonly part: PartKey;
  /** Shown on phones, where the full text does not fit beside the model. */
  readonly short: string;
  readonly text: string;
}

/** « Voir dedans »: what you see through the faded lid. */
export const INSIDE_CALLOUTS: readonly Callout[] = [
  { part: "oled", short: "OLED", text: `ÉCRAN OLED SSD1306 · 128${X}32 · 0,91″` },
  { part: "esp", short: "ESP32", text: "ESP32-WROOM-32 · USB-C" },
  { part: "base", short: `70${X}52${X}32`, text: `70${X}52${X}32${NBSP}MM` },
  { part: "enc", short: "EC11", text: `ENCODEUR EC11 · 20${NBSP}CRANS` },
  { part: "buzzer", short: "BUZZER", text: `BUZZER ACTIF 12${NBSP}MM` },
];

export interface ExplodedPart {
  readonly part: PartKey;
  readonly index: string;
  /** Short name beside the model; the full name and the sentence sit in the list under the stage. */
  readonly short: string;
  readonly name: string;
  readonly text: string;
}

export const EXPLODED_PARTS: readonly ExplodedPart[] = [
  { part: "base", index: "01", short: "SOCLE", name: "SOCLE", text: `Deux trous de serrure au dos${NNBSP}: il s'accroche au mur sur deux vis.` },
  { part: "esp", index: "02", short: "ESP32", name: "ESP32 DEVKIT · WROOM-32 · USB-C", text: "Le cerveau. Alimenté et programmé par son port USB-C." },
  { part: "oled", index: "03", short: "ÉCRAN OLED", name: `ÉCRAN OLED 0,91″ · SSD1306 · 128${X}32 · I²C`, text: "Le seul endroit où la boîte vous parle." },
  { part: "lid", index: "04", short: "COUVERCLE", name: "COUVERCLE", text: "Imprimé en 3D, noir mat. Une fenêtre d'écran, un trou pour le bouton, une grille pour le son." },
  { part: "enc", index: "05", short: "ENCODEUR", name: "ENCODEUR EC11 SUR KY-040", text: "20 crans par tour, poussoir intégré." },
  { part: "buzzer", index: "06", short: "BUZZER", name: `BUZZER ACTIF · 12${NBSP}MM`, text: "Deux bips quand l'action est terminée." },
  { part: "nut", index: "07", short: "ÉCROU", name: "RONDELLE + ÉCROU", text: "Cachés sous le col du bouton." },
  { part: "knob", index: "08", short: "BOUTON", name: `BOUTON CHAMPIGNON · Ø${NBSP}21${NBSP}MM · AXE EN D 6${NBSP}MM`, text: "Tourner pour choisir, appuyer pour confirmer." },
];

export const GALLERY = {
  title: "Six écrans, une mascotte.",
  lede: `Le vrai écran de 128${X}32, pixel pour pixel${NNBSP}: la mascotte à gauche, 15 caractères au plus par ligne à droite.`,
  regionLabel: "Les six écrans de la boîte",
} as const;

export interface GalleryCard {
  readonly key: GalleryKey;
  readonly title: string;
  readonly text: string;
}

export const GALLERY_CARDS: readonly GalleryCard[] = [
  { key: "menu", title: "La salle en un coup d'œil", text: `${q("LAB B 4 LIBRES")} (quatre PC allumés, personne devant), puis le menu. Le choix en cours s'inverse.` },
  { key: "closing", title: "Extinction", text: `Après une pression sur ${q("Fermer libres")}. Les yeux de la mascotte s'agitent pendant qu'elle travaille.` },
  { key: "closed", title: "Salle éteinte", text: `${q("Bonne nuit.")} La mascotte s'endort avec la salle.` },
  { key: "opened", title: "Salle allumée", text: `${q("Ouvrir salle")}, le matin${NNBSP}: chaque PC se réveille, et la mascotte aussi.` },
  { key: "warned", title: "Usager prévenu", text: `Quelqu'un est encore connecté${NNBSP}: il a cinq minutes, et il peut annuler.` },
  { key: "nothing", title: "Rien à éteindre", text: "Rien à faire, et elle le dit." },
];

export const MOODS_COPY = {
  title: "Cinq humeurs, aucune mauvaise.",
  lede: "La mascotte est calme et gentille. Elle n'est jamais dessinée triste ni en colère.",
  groupLabel: "Choisir une humeur de la mascotte",
} as const;

export const MOOD_LINES: Readonly<Record<Mood, string>> = {
  sleep: "La salle est éteinte, personne ne touche au bouton.",
  awake: "Un PC est allumé. Elle cligne des yeux, son antenne clignote.",
  look: `Juste après un cran ou une pression${NNBSP}: elle lit le menu avec vous.`,
  work: "Pendant l'extinction ou l'ouverture, les yeux de gauche à droite.",
  happy: `Juste après le réveil de la salle${NNBSP}: ${q(`Bonjour${NNBSP}!`)}`,
};

export const SPECS: readonly string[] = [
  `70${X}52${X}32${NBSP}MM`,
  `OLED 128${X}32`,
  `1${NBSP}BOUTON`,
  `1${NBSP}BUZZER`,
  "ESP32",
  "USB-C",
];

export const SPECS_LABEL = "Caractéristiques de la boîte";

export const NOTE = `Prototype${NNBSP}: conception et modèle 3D. Les cotes viennent de tailles de modules courantes, pas encore mesurées sur de vraies pièces. Aucun firmware n'est écrit pour l'instant.`;
