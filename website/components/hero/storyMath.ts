// Pure maths of the pinned hero stage: the intro composition, the building's opacity, caption fades and the
// autoplay easing. No React, no DOM reads except scrollToProgress (called from handlers only).
import type { Camera } from "@/lib/types";
import { P, smooth, storyCameraAt } from "@/lib/demo/story";
import { DEFAULT_CAMERA, GROUND_Y, PARAPET, WORLD } from "@/lib/school/geometry";

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Screen scale of one world unit, for a stage of height 1 and width `aspect` (same "meet" fit as paint.ts). */
const unitScale = (aspect: number, zoom: number): number => Math.min(aspect / WORLD.w, 1 / WORLD.h) * zoom;

/**
 * The intro composition. On a wide stage the headline needs the upper half, so the building starts smaller and
 * lower (roof line at 50 % of the height); on a tall phone it stays full width, nearly centred, because a
 * smaller building would be unreadable at 360 px. On very wide screens the roof rises so the ground line
 * stays above the bottom labels (8 % margin).
 */
export function introCamera(aspect: number): Camera {
  if (aspect < 1.2) return { ...DEFAULT_CAMERA, y: DEFAULT_CAMERA.y - 0.03 / unitScale(aspect, 1) };
  const zoom = 0.66;
  const scale = unitScale(aspect, zoom);
  const roofTop = Math.min(0.48, 0.92 - (GROUND_Y - PARAPET.y) * scale);
  return { x: DEFAULT_CAMERA.x, y: PARAPET.y + (0.5 - roofTop) / scale, zoom };
}

/**
 * Camera at progress p. storyCameraAt() drives the whole dive; the intro pose is blended in only at the very
 * start (before the dive) and again at the end (behind the last caption, which uses the intro's layout).
 */
export function heroCameraAt(p: number, aspect: number): Camera {
  const story = storyCameraAt(p);
  const intro = introCamera(aspect);
  const t = Math.max(1 - smooth(0.03, 0.12, p), smooth(0.88, 0.97, p));
  if (t <= 0) return story;
  return { x: lerp(story.x, intro.x, t), y: lerp(story.y, intro.y, t), zoom: lerp(story.zoom, intro.zoom, t) };
}

/** Where a world point lands on the stage, in % of its width and height, for a given camera. */
export function worldToStage(x: number, y: number, camera: Camera, aspect: number): { left: number; top: number } {
  const scale = unitScale(aspect, camera.zoom);
  return { left: (0.5 + ((x - camera.x) * scale) / aspect) * 100, top: (0.5 + (y - camera.y) * scale) * 100 };
}

/** The building recedes to .35 while the box is in front of it, then comes back for the pull-back. */
export const schoolOpacityAt = (p: number): number => 1 - 0.65 * smooth(P.recede[0], P.recede[1], p) * (1 - smooth(P.boxOut[0], 0.86, p));

const FADE = 0.018;

/** A caption's opacity at p over its [in, out] range (the prototype's 0.018 fades). */
export function captionOpacity(range: readonly [number, number], p: number): number {
  const [a, b] = range;
  const fadeIn = a <= 0 ? 1 : smooth(a, a + FADE, p);
  const fadeOut = b >= 1 ? 1 : 1 - smooth(b - FADE, b, p);
  return Math.min(fadeIn, fadeOut);
}

/** Rises 24px on the way in, leaves 16px upward on the way out. */
export function captionShift(range: readonly [number, number], p: number): number {
  const [a, b] = range;
  const fadeIn = a <= 0 ? 1 : smooth(a, a + FADE, p);
  const fadeOut = b >= 1 ? 1 : 1 - smooth(b - FADE, b, p);
  return (1 - fadeIn) * 24 - (1 - fadeOut) * 16;
}

/** The box on stage: slides in over P.boxIn, leaves over P.boxOut. */
export const boxPresenceAt = (p: number): number => smooth(P.boxIn[0], P.boxIn[1], p) * (1 - smooth(P.boxOut[0], P.boxOut[1], p));

/**
 * Autoplay easing: linear, then an ease-out over the last 2 s that keeps the same speed where it starts, so
 * the scroll lands softly without a visible change of pace. f(0) = 0, f(1) = 1, f'(1) = 0.
 */
export function autoplayEase(durationS: number): (t: number) => number {
  const k = Math.max(0, 1 - 2 / durationS);
  const speed = 1 / (1 - (1 - k) / 2);
  return (t) => {
    if (t <= k) return speed * t;
    const u = t - k;
    return speed * k + speed * u - (speed * u * u) / (2 * (1 - k));
  };
}

/** Scroll range of the pinned section: its top in page coordinates and the distance the stage stays pinned. */
export function storyScrollRange(section: HTMLElement): { top: number; range: number } {
  const top = section.getBoundingClientRect().top + window.scrollY;
  return { top, range: Math.max(1, section.offsetHeight - window.innerHeight) };
}

/** Scrolls the page so the story shows progress p. */
export function scrollToProgress(section: HTMLElement, p: number, behavior: ScrollBehavior): void {
  const { top, range } = storyScrollRange(section);
  window.scrollTo({ top: top + p * range, behavior });
}
