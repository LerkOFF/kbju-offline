import { useColorScheme } from 'react-native';

// Цвета как на сайте кбжу.online: зелёный акцент, белки красные, жиры жёлтые, углеводы синие
const light = {
  bg: '#e9f0eb',
  surface: '#ffffff',
  surface2: '#f1f6f3',
  ink: '#0f2a23',
  muted: '#5a6f68',
  line: '#d3dfd8',
  accent: '#0f6e52',
  accent2: '#dcefe5',
  accentInk: '#ffffff',
  prot: '#ef6257',
  fat: '#efad33',
  carb: '#4a8cf2',
  danger: '#d6434a',
  ok: '#1f9e69',
};

const dark: typeof light = {
  bg: '#0b1714',
  surface: '#12211c',
  surface2: '#1a2c26',
  ink: '#e6f0eb',
  muted: '#8ea59c',
  line: '#243a32',
  accent: '#41cf98',
  accent2: '#173429',
  accentInk: '#052219',
  prot: '#ff786c',
  fat: '#f5c04e',
  carb: '#6aa5ff',
  danger: '#ff6b6b',
  ok: '#41cf98',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const radius = { card: 22, field: 14, chip: 999 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
