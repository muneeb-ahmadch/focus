export type ColorScheme = 'light' | 'dark';

export interface ThemeInput {
  scheme: ColorScheme;
  highContrast: boolean;
  dyslexiaFont: boolean;
}

export type BodyWeight = 'regular' | 'bold';
export type DisplayWeight = 'semibold' | 'bold' | 'extrabold';

// Keys must match the fonts registered in app/_layout.tsx
export const FONT_FAMILY = {
  body: { regular: 'AtkinsonHyperlegible_400Regular', bold: 'AtkinsonHyperlegible_700Bold' },
  display: {
    semibold: 'BricolageGrotesque_600SemiBold',
    bold: 'BricolageGrotesque_700Bold',
    extrabold: 'BricolageGrotesque_800ExtraBold',
  },
} as const;

type TextStyle = { fontSize: number; lineHeight: number; letterSpacing: number; fontFamily: string };

export interface Theme {
  scheme: ColorScheme;
  colors: {
    bg: string;
    surface: string;
    text: string;
    textMuted: string;
    // foreground-safe interactive colour (links, selected borders, icons on surface)
    accent: string;
    onAccent: string;
    accentSoft: string;
    // filled call-to-action (amber in every palette)
    primary: string;
    onPrimary: string;
    primarySoft: string;
    success: string;
    successSoft: string;
    danger: string;
    dangerSoft: string;
    warning: string;
    border: string;
    lockedBg: string;
    overlay: string;
    // navy header band used on Home and celebration screens
    hero: string;
    onHero: string;
    heroMuted: string;
    xp: string;
    streak: string;
    signRed: string;
    signBlue: string;
  };
  space: { xs: 4; sm: 8; md: 12; lg: 16; xl: 24; xxl: 32 };
  radius: { card: 20; control: 12; pill: 999 };
  corner: { option: 16; sheet: 28 };
  shadow: { card: string; raised: string; primary: string; sheet: string };
  font: {
    xs: 13;
    sm: 15;
    md: 17;
    lg: 22;
    xl: 28;
    xxl: 34;
    family: string;
    letterSpacing: number;
    lineHeightMultiplier: number;
  };
  motion: {
    fast: 120;
    base: 240;
    slow: 400;
    celebrate: 1200;
    // cubic-bezier control points for the house ease-out
    easeOut: readonly [number, number, number, number];
    spring: {
      pop: { damping: number; stiffness: number; mass: number };
      gentle: { damping: number; stiffness: number; mass: number };
    };
  };
  text(size: number, weight?: BodyWeight): TextStyle;
  display(size: number, weight?: DisplayWeight): TextStyle;
}

type Palette = Theme['colors'];

const SIGNS = { signRed: '#C0392B', signBlue: '#1B5FAA' };

// Colours that stay the same in every theme (light, dark, high contrast).
export const FIXED = {
  // frames official sign images, whose pale backgrounds clash with dark cards
  imageFrame: '#FFFFFF',
  // toggle knob: a surface-coloured knob vanished on dark tracks
  knob: '#FFFFFF',
  knobShadow: '0px 1px 3px rgba(0,0,0,0.25)',
  // faint pill on the navy hero panel
  heroTint: 'rgba(255,255,255,0.08)',
  // road signs keep their real colours in every theme
  signFace: '#FFFFFF',
  signInk: '#111111',
  // letterbox behind a DVSA video clip, black like any video player in every theme
  videoBg: '#000000',
} as const;

// Night Drive colours for the opening animation, which plays before the theme and settings load.
export const SPLASH = {
  navy: '#13203A',
  navyDeep: '#0B1428',
  skyline: '#1B2A4D',
  kerb: '#2A3A5E',
  amber: '#F2A516',
  paper: '#F4F1EA',
  muted: '#B9C1D6',
  // amber mixed into navy reads as grey, so the moon's halo is a cool moonlight blue
  moonlight: '#A9BCEB',
  lamp: '#FFD27A',
  crater: '#E8B34A',
} as const;

// Mission-complete confetti, in the Night Drive palette.
export const CONFETTI_COLORS = ['#F2A516', '#0F7C74', '#E8641B', '#F4F1EA', '#2FA398', '#FFD27A'] as const;

const PALETTES: Record<'light' | 'dark' | 'hc-light' | 'hc-dark', Palette> = {
  light: {
    bg: '#F4F1EA',
    surface: '#FFFFFF',
    text: '#13203A',
    textMuted: '#56607A',
    accent: '#13203A',
    onAccent: '#F4F1EA',
    accentSoft: '#13203A14',
    primary: '#F2A516',
    onPrimary: '#13203A',
    primarySoft: '#FCEBC8',
    success: '#0F7C74',
    successSoft: '#D9EFEC',
    danger: '#C2410C',
    dangerSoft: '#FBE4D8',
    warning: '#B45309',
    border: '#E4DFD4',
    lockedBg: '#EDE8DD',
    overlay: 'rgba(19,32,58,0.45)',
    hero: '#13203A',
    onHero: '#F4F1EA',
    heroMuted: '#B9C1D6',
    xp: '#F2A516',
    streak: '#E8641B',
    ...SIGNS,
  },
  dark: {
    bg: '#0B1428',
    surface: '#152139',
    text: '#F4F1EA',
    textMuted: '#B9C1D6',
    accent: '#F2A516',
    onAccent: '#13203A',
    accentSoft: '#F2A51624',
    primary: '#F2A516',
    onPrimary: '#13203A',
    primarySoft: '#F2A51629',
    success: '#4FC3B5',
    successSoft: '#4FC3B524',
    danger: '#F08A5D',
    dangerSoft: '#F08A5D24',
    warning: '#F2C14E',
    border: '#26345A',
    lockedBg: '#1B2742',
    overlay: 'rgba(0,0,0,0.6)',
    hero: '#1B2A4D',
    onHero: '#F4F1EA',
    heroMuted: '#B9C1D6',
    xp: '#F2A516',
    streak: '#F07B3A',
    ...SIGNS,
  },
  'hc-light': {
    bg: '#FFFFFF',
    surface: '#FFFFFF',
    text: '#000000',
    textMuted: '#2E3650',
    accent: '#0B1530',
    onAccent: '#FFFFFF',
    accentSoft: '#0B153014',
    primary: '#F2A516',
    onPrimary: '#000000',
    primarySoft: '#FCEBC8',
    success: '#0B5E57',
    successSoft: '#0B5E5714',
    danger: '#9A330A',
    dangerSoft: '#9A330A14',
    warning: '#7A3A00',
    border: '#3A3F55',
    lockedBg: '#E8E8E8',
    overlay: 'rgba(0,0,0,0.5)',
    hero: '#0B1530',
    onHero: '#FFFFFF',
    heroMuted: '#D6DAE4',
    xp: '#B45309',
    streak: '#9A330A',
    ...SIGNS,
  },
  'hc-dark': {
    bg: '#000000',
    surface: '#0B1020',
    text: '#FFFFFF',
    textMuted: '#D6DAE4',
    accent: '#FFC24A',
    onAccent: '#000000',
    accentSoft: '#FFC24A24',
    primary: '#FFC24A',
    onPrimary: '#000000',
    primarySoft: '#FFC24A29',
    success: '#6FE0D2',
    successSoft: '#6FE0D224',
    danger: '#FFA07A',
    dangerSoft: '#FFA07A24',
    warning: '#FFD27A',
    border: '#9AA3B8',
    lockedBg: '#151B2B',
    overlay: 'rgba(0,0,0,0.7)',
    hero: '#0B1530',
    onHero: '#FFFFFF',
    heroMuted: '#D6DAE4',
    xp: '#FFC24A',
    streak: '#FFA07A',
    ...SIGNS,
  },
};

const SHADOWS: Record<ColorScheme, Theme['shadow']> = {
  light: {
    card: '0px 1px 2px rgba(19,32,58,0.06), 0px 8px 24px rgba(19,32,58,0.08)',
    raised: '0px 2px 4px rgba(19,32,58,0.08), 0px 12px 32px rgba(19,32,58,0.12)',
    primary: '0px 6px 16px rgba(242,165,22,0.35)',
    sheet: '0px -4px 20px rgba(19,32,58,0.07)',
  },
  dark: {
    card: '0px 1px 2px rgba(0,0,0,0.3), 0px 8px 24px rgba(0,0,0,0.35)',
    raised: '0px 2px 4px rgba(0,0,0,0.35), 0px 12px 32px rgba(0,0,0,0.45)',
    primary: '0px 6px 16px rgba(242,165,22,0.25)',
    sheet: '0px -4px 20px rgba(0,0,0,0.35)',
  },
};

const SPACE = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
const RADIUS = { card: 20, control: 12, pill: 999 } as const;
const CORNER = { option: 16, sheet: 28 } as const;
const MOTION: Theme['motion'] = {
  fast: 120,
  base: 240,
  slow: 400,
  celebrate: 1200,
  easeOut: [0.2, 0.8, 0.2, 1],
  spring: {
    pop: { damping: 12, stiffness: 260, mass: 1 },
    gentle: { damping: 20, stiffness: 180, mass: 1 },
  },
};
const FONT_SIZES = { xs: 13, sm: 15, md: 17, lg: 22, xl: 28, xxl: 34 } as const;

function paletteKey(input: ThemeInput): keyof typeof PALETTES {
  if (input.highContrast) return input.scheme === 'dark' ? 'hc-dark' : 'hc-light';
  return input.scheme;
}

function buildTheme(input: ThemeInput): Theme {
  const colors = PALETTES[paletteKey(input)];
  const letterSpacing = input.dyslexiaFont ? 0.5 : 0;
  const lineHeightMultiplier = input.dyslexiaFont ? 1.5 : 1.35;
  // headings stay tighter than body copy; dyslexia mode opens them up too
  const displayLineHeight = input.dyslexiaFont ? 1.35 : 1.15;

  return {
    scheme: input.scheme,
    colors,
    space: SPACE,
    radius: RADIUS,
    corner: CORNER,
    // soft shadows vanish against high-contrast backgrounds: outline instead
    shadow: input.highContrast
      ? {
          card: `0px 0px 0px 2px ${colors.border}`,
          raised: `0px 0px 0px 2px ${colors.border}`,
          primary: `0px 0px 0px 2px ${colors.text}`,
          sheet: `0px -2px 0px 0px ${colors.border}`,
        }
      : SHADOWS[input.scheme],
    font: { ...FONT_SIZES, family: FONT_FAMILY.body.regular, letterSpacing, lineHeightMultiplier },
    motion: MOTION,
    text(size: number, weight: BodyWeight = 'regular') {
      return {
        fontSize: size,
        lineHeight: Math.round(size * lineHeightMultiplier),
        letterSpacing,
        fontFamily: FONT_FAMILY.body[weight],
      };
    },
    display(size: number, weight: DisplayWeight = 'bold') {
      return {
        fontSize: size,
        lineHeight: Math.round(size * displayLineHeight),
        letterSpacing: input.dyslexiaFont ? 0.3 : -0.2,
        fontFamily: FONT_FAMILY.display[weight],
      };
    },
  };
}

const THEME_CACHE = new Map<string, Theme>();
for (const scheme of ['light', 'dark'] as const) {
  for (const highContrast of [false, true]) {
    for (const dyslexiaFont of [false, true]) {
      const input: ThemeInput = { scheme, highContrast, dyslexiaFont };
      THEME_CACHE.set(cacheKey(input), buildTheme(input));
    }
  }
}

function cacheKey(input: ThemeInput): string {
  return `${input.scheme}:${input.highContrast ? 1 : 0}:${input.dyslexiaFont ? 1 : 0}`;
}

export function getTheme(input: ThemeInput): Theme {
  return THEME_CACHE.get(cacheKey(input))!;
}
