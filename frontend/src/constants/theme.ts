import { Category, ThemeMode } from '../types';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceElevated: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderActive: string;
  accent: string;
  warningSoft: string;
  bufferBg: string;
  bufferText: string;
}

export const THEME_PALETTES: Record<ThemeMode, ThemeColors> = {
  light: {
    background: '#F7F5F0',      // Warm off-white (Never pure #FFF)
    surface: '#EFECE6',         // Soft stone card surface
    surfaceElevated: '#E6E2DA', // Slightly deeper warm surface
    textPrimary: '#2C2A29',     // Warm charcoal (Never pure #000)
    textSecondary: '#5C5854',   // Muted earth brown-gray
    textMuted: '#8C8680',       // Quiet label gray
    border: '#DCD7CE',          // Soft structural border
    borderActive: '#4A5D4E',    // High-contrast deep sage for "Now" anchor
    accent: '#6B8E78',          // Calm botanical accent
    warningSoft: '#D99C78',     // Gentle terracotta notice (Never alarming red)
    bufferBg: '#EAE6DF',        // Transition buffer background
    bufferText: '#6E6A64'       // Transition buffer text
  },
  dark: {
    background: '#1C1C1E',      // Warm dark gray (Never pure #000)
    surface: '#262629',         // Soft dark slate card surface
    surfaceElevated: '#303034', // Elevated warm dark surface
    textPrimary: '#E8E6E1',     // Soft parchment white (Never pure #FFF)
    textSecondary: '#B0ACA5',   // Muted warm silver
    textMuted: '#78746E',       // Quiet dark mode label
    border: '#38383C',          // Soft dark border
    borderActive: '#9CAF88',    // Glowing sage border for "Now" anchor
    accent: '#9CAF88',          // Sage green accent
    warningSoft: '#D99C78',     // Gentle terracotta notice
    bufferBg: '#222225',        // Transition buffer dark background
    bufferText: '#9A9690'       // Transition buffer dark text
  },
  high_contrast: {
    background: '#F2EFEB',      // Slightly deeper parchment
    surface: '#FFFFFF',         // Crisp clean surface for maximum readability in direct sunlight
    surfaceElevated: '#E2DCD5', // Defined elevation
    textPrimary: '#141414',     // Deepest charcoal for WCAG AAA contrast
    textSecondary: '#33312E',   // High readability secondary
    textMuted: '#595550',       // Accessible label tone
    border: '#2C2A29',          // Bold, crisp outline
    borderActive: '#1D4A27',    // Deep Forest Pine for active Now anchor
    accent: '#1D4A27',          // High-contrast Botanical Forest
    warningSoft: '#9E4416',     // Deep Terracotta (accessible contrast)
    bufferBg: '#E5DFD7',        // High contrast buffer
    bufferText: '#262422'       // High contrast buffer text
  }
};

export interface CategoryMeta {
  label: string;
  description: string;
  pastelColor: string;
  darkText: string;
  mutedOpacity: number;
}

export const CATEGORY_CONFIG: Record<Category, CategoryMeta> = {
  FOCUS: {
    label: 'Focus (Deep Work)',
    description: 'High cognitive effort',
    pastelColor: '#9CAF88', // Sage Green
    darkText: '#232E1E',
    mutedOpacity: 0.72
  },
  ADMIN: {
    label: 'Admin (Chores)',
    description: 'Routine logistics and errands',
    pastelColor: '#B5A6C9', // Muted Lavender
    darkText: '#2A2236',
    mutedOpacity: 0.72
  },
  MEETINGS: {
    label: 'Meetings (Social)',
    description: 'Calls and synchronous interaction',
    pastelColor: '#D99C78', // Warm Terracotta
    darkText: '#362115',
    mutedOpacity: 0.72
  },
  REST: {
    label: 'Rest (Recovery)',
    description: 'Decompression and survival routines',
    pastelColor: '#A8C6D9', // Pale Sky Blue
    darkText: '#1C2D38',
    mutedOpacity: 0.72
  }
};

export interface MetaphorConfig {
  id: 'SPOONS' | 'ENERGY' | 'FUEL';
  name: string;
  symbol: string;
  unit: string;
  description: string;
  defaultBudget: number;
  presets: ReadonlyArray<{ value: number; label: string; description: string }>;
}

export const CAPACITY_METAPHORS: Record<'SPOONS' | 'ENERGY' | 'FUEL', MetaphorConfig> = {
  SPOONS: {
    id: 'SPOONS',
    name: 'Spoon Theory',
    symbol: '🥄',
    unit: 'Spoons',
    description: 'The neurodivergent gold standard: each task draws from your finite daily spoons.',
    defaultBudget: 12,
    presets: [
      { value: 6, label: '6 Spoons', description: 'Low Spoon Day. Basic survival routines only.' },
      { value: 10, label: '10 Spoons', description: 'Gentle Pace Day. Essential priorities.' },
      { value: 14, label: '14 Spoons', description: 'Good Day. Steady focus and routine.' },
      { value: 18, label: '18 Spoons', description: 'High Energy Day. Ready for creative output.' }
    ]
  },
  ENERGY: {
    id: 'ENERGY',
    name: 'Energy Battery',
    symbol: '⚡',
    unit: 'Energy',
    description: 'A clean, somatic body charge meter inspired by health wearables.',
    defaultBudget: 20,
    presets: [
      { value: 10, label: '10 Energy', description: 'Low battery. Conserve charge.' },
      { value: 15, label: '15 Energy', description: 'Balanced energy pace.' },
      { value: 20, label: '20 Energy', description: 'Full charge day.' },
      { value: 30, label: '30 Energy', description: 'Supercharged day.' }
    ]
  },
  FUEL: {
    id: 'FUEL',
    name: 'Focus Fuel',
    symbol: '💧',
    unit: 'Drops',
    description: 'An organic fuel reservoir: manage your cognitive fuel tank mindfully.',
    defaultBudget: 16,
    presets: [
      { value: 8, label: '8 Drops', description: 'Low fuel reservoir.' },
      { value: 12, label: '12 Drops', description: 'Half tank pace.' },
      { value: 16, label: '16 Drops', description: 'Full tank.' },
      { value: 24, label: '24 Drops', description: 'Extended reservoir.' }
    ]
  }
};

export const RAM_PRESETS = CAPACITY_METAPHORS.SPOONS.presets;
