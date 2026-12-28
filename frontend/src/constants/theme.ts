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
    background: 'oklch(96.5% 0.008 85)',      // Warm calm off-white canvas
    surface: 'oklch(93.8% 0.010 85)',         // Soft stone card surface
    surfaceElevated: 'oklch(90.5% 0.012 85)', // Slightly deeper elevated warm surface
    textPrimary: 'oklch(26.0% 0.008 55)',     // Warm legible charcoal (never pure black)
    textSecondary: 'oklch(45.0% 0.010 60)',   // Muted earth brown-gray
    textMuted: 'oklch(60.0% 0.010 65)',       // Quiet label tone
    border: 'oklch(86.5% 0.010 85)',          // 1px subtle boundary border
    borderActive: 'oklch(48.0% 0.055 145)',   // Botanical forest accent for "Now" anchor
    accent: 'oklch(56.0% 0.058 145)',         // Single flat botanical accent for CTAs
    warningSoft: 'oklch(70.0% 0.085 55)',     // Gentle terracotta notice (never alarming red)
    bufferBg: 'oklch(91.5% 0.010 85)',        // Transition buffer background
    bufferText: 'oklch(50.0% 0.010 65)'       // Transition buffer text
  },
  dark: {
    background: 'oklch(22.0% 0.006 280)',     // Warm sensory dark slate (never pure black)
    surface: 'oklch(26.5% 0.008 280)',        // Step 1: Card surface
    surfaceElevated: 'oklch(31.5% 0.010 280)',// Step 2: Elevated surface (depth via lightness)
    textPrimary: 'oklch(92.0% 0.008 85)',     // Soft parchment white (never pure #FFF)
    textSecondary: 'oklch(72.0% 0.010 85)',   // Muted warm silver
    textMuted: 'oklch(54.0% 0.008 85)',       // Quiet dark mode label
    border: 'oklch(34.0% 0.008 280)',         // 1px translucent dark border
    borderActive: 'oklch(72.0% 0.075 142)',   // Luminous sage border for "Now" anchor
    accent: 'oklch(72.0% 0.075 142)',         // Sage green accent
    warningSoft: 'oklch(70.0% 0.085 55)',     // Gentle terracotta notice
    bufferBg: 'oklch(24.5% 0.006 280)',       // Transition buffer dark background
    bufferText: 'oklch(66.0% 0.008 85)'       // Transition buffer dark text
  },
  high_contrast: {
    background: 'oklch(94.5% 0.008 85)',      // Parchment backdrop
    surface: 'oklch(100% 0 0)',               // Crisp clean surface for maximum readability in direct sunlight
    surfaceElevated: 'oklch(88.5% 0.010 85)', // Defined elevation
    textPrimary: 'oklch(14.0% 0 0)',          // Deepest charcoal for WCAG AAA contrast
    textSecondary: 'oklch(28.0% 0.008 60)',   // High readability secondary
    textMuted: 'oklch(42.0% 0.010 65)',       // Accessible label tone
    border: 'oklch(22.0% 0.008 60)',          // Bold, crisp outline
    borderActive: 'oklch(35.0% 0.085 145)',   // Deep Forest Pine for active Now anchor
    accent: 'oklch(35.0% 0.085 145)',         // High-contrast Botanical Forest
    warningSoft: 'oklch(50.0% 0.12 45)',      // Deep Terracotta (accessible contrast)
    bufferBg: 'oklch(90.0% 0.010 85)',        // High contrast buffer
    bufferText: 'oklch(18.0% 0.008 60)'       // High contrast buffer text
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
    pastelColor: 'oklch(72.0% 0.075 142)', // Sage Green
    darkText: 'oklch(24.0% 0.035 145)',
    mutedOpacity: 0.72
  },
  ADMIN: {
    label: 'Admin (Chores)',
    description: 'Routine logistics and errands',
    pastelColor: 'oklch(74.0% 0.055 310)', // Muted Lavender
    darkText: 'oklch(24.0% 0.030 310)',
    mutedOpacity: 0.72
  },
  MEETINGS: {
    label: 'Meetings (Social)',
    description: 'Calls and synchronous interaction',
    pastelColor: 'oklch(72.0% 0.085 55)',  // Warm Terracotta
    darkText: 'oklch(26.0% 0.040 50)',
    mutedOpacity: 0.72
  },
  REST: {
    label: 'Rest (Recovery)',
    description: 'Decompression and survival routines',
    pastelColor: 'oklch(79.0% 0.055 225)', // Pale Sky Blue
    darkText: 'oklch(24.0% 0.030 230)',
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
