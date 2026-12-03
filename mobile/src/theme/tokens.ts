// Design tokens of the « Glyph Nocturne » look, shared with the website.
// OWNER: website/app/globals.css (@theme). These values are a COPY, approved by the maintainer so the two
// apps can look the same without a shared package; change a colour there first, then here.
// Three colour roles, never mixed:
//   - monochrome (night / rule / ink) for everything at rest;
//   - OLED cyan for anything that is ON or live (lit pixels, the connected box, signal dots);
//   - signal red for ACTIONS only (the main button of a screen). Never for a state, never as text colour.

export const colors = {
  night0: '#050506', // screen background
  night1: '#0b0b0d', // panels, cards
  night2: '#121215', // pressed rows, inputs
  oledBlack: '#000000', // only inside an OLED screen
  rule: '#1c1c20', // 1px hairlines
  ruleStrong: '#2a2c31', // ghost button and input borders
  dotOff: '#17181b', // LED off
  ink: '#f2f0eb',
  ink2: '#a8a6a0',
  ink3: '#8a8883', // labels >= 12px only (~5.7:1)
  oled: '#8fd8ff',
  oledMid: '#3f7894',
  oledSoft: 'rgba(143, 216, 255, 0.1)',
  oledLine: 'rgba(143, 216, 255, 0.4)',
  // #d61a22 with white text is ~5.1:1 (AA); pressed darkens, because a lighter red fails AA with white.
  signal: '#d61a22',
  signalPress: '#b3131a',
  white: '#ffffff',
} as const;

/** Font family names as registered by useFonts() in App.tsx (keys of the map passed to it). */
export const fonts = {
  dots: 'Doto_700Bold',
  sans: 'SpaceGrotesk_400Regular',
  sansMedium: 'SpaceGrotesk_500Medium',
  mono: 'SpaceMono_400Regular',
  monoBold: 'SpaceMono_700Bold',
} as const;

export const radii = { chip: 6, card: 12, panel: 20, oled: 3, pill: 999 } as const;

/** Phone sizes of the website's type scale (its clamp() minimums). */
export const type = {
  display: { fontSize: 40, lineHeight: 40 },
  h2: { fontSize: 28, lineHeight: 30, letterSpacing: -0.6 },
  h3: { fontSize: 18, lineHeight: 22 },
  lede: { fontSize: 17, lineHeight: 25 },
  body: { fontSize: 15, lineHeight: 22 },
  label: { fontSize: 11, lineHeight: 14, letterSpacing: 1.6 },
} as const;

export const space = { gutter: 24, top: 64 } as const;
