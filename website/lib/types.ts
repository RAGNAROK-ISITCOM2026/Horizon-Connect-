// Shared types for the simulated evening. Pure data: no React, no DOM.

/** The five mascot moods. There is deliberately no sad or angry mood (MASCOT.md). */
export type Mood = "sleep" | "awake" | "look" | "work" | "happy";

export interface Pc {
  readonly isOn: boolean;
  /** Minutes since the last mouse or keyboard input. */
  readonly idleMin: number;
  readonly isLoggedIn: boolean;
  /** A long job that must not be interrupted (backup, render, update), in French, e.g. "une sauvegarde". */
  readonly job: string | null;
  readonly isWarned: boolean;
  /** performance.now() timestamp at which a warned PC shuts down; 0 when not warned. */
  readonly warnUntil: number;
}

export type RoomId = "labo-a" | "labo-b" | "labo-c" | "cdi" | "admin";

export interface Room {
  readonly id: RoomId;
  /** French display name, e.g. "Labo B". */
  readonly name: string;
  /** Name on the OLED: ASCII uppercase, no accents, short (e.g. "LAB B"). */
  readonly oledName: string;
  readonly pcs: readonly Pc[];
}

/**
 * What a PC looks like on every glyph, LED and map:
 * off = hollow, idle = cyan dot (breathing), busy = on and in use or running a job (cyan square, framed),
 * warned = idle, user warned, waiting for the countdown (blinking cyan).
 */
export type PcState = "off" | "idle" | "busy" | "warned";

/** Camera over the school drawing, in world units (see lib/school/geometry.ts). */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

/** A value read once, or polled every frame (for scroll-driven values, without re-rendering React). */
export type Live<T> = T | (() => T);

export type BoxAction = "close" | "open";

export interface BoxBusy {
  readonly label: string;
  readonly start: number;
  readonly dur: number;
  readonly action: BoxAction;
}

export interface BoxToast {
  readonly lines: readonly string[];
  readonly mood: Mood;
  readonly until: number;
}

/** The live Lab B box: the state machine from ragnarok.html. Timestamps are performance.now(). */
export interface BoxState {
  /** Selected menu item: 0 = FERMER LIBRES, 1 = OUVRIR SALLE. */
  readonly sel: number;
  /** Total detents turned since load (signed); 18° per detent for the knob rotation. */
  readonly steps: number;
  readonly lastInput: number;
  readonly pressedAt: number;
  readonly busy: BoxBusy | null;
  readonly toast: BoxToast | null;
}

export interface Said {
  readonly text: string;
  readonly mood: Mood;
  readonly until: number;
}

export interface DemoState {
  readonly rooms: readonly Room[];
  /** What happened tonight, newest first, at most LOG_LINES. */
  readonly log: readonly string[];
  readonly box: BoxState;
  /** A one-off message from the mascot after an action. */
  readonly said: Said | null;
  /** Number of finale shutdown steps still pending (one window after the other). */
  readonly closingLeft: number;
  readonly isSoundOn: boolean;
}

export type SuggestionKind = "close" | "warn" | "warned" | "keep";

/** One dashboard suggestion, as data; the Dashboard section renders it. */
export interface Suggestion {
  readonly kind: SuggestionKind;
  readonly roomIndex: number;
  /** Set for per-PC suggestions (warn, warned, keep). */
  readonly pcIndex: number | null;
  /** Lower first: what can be shut down now, then warnings, then what stays on. */
  readonly rank: number;
  readonly text: string;
  readonly detail: string;
  /** Button label; null when there is no button (kind "keep"). */
  readonly actionLabel: string | null;
  /** For kind "warned": when the user's PC shuts down (performance.now()). */
  readonly warnUntil: number;
}
