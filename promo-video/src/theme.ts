export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const VIDEO_FPS = 30;
export const VIDEO_DURATION_FRAMES = 1140; // 38 seconds

export const COLORS = {
  bgDark: '#070E1A',
  bgSlate: '#0F172A',
  cardDark: '#132035',
  cardLight: '#FFFFFF',
  surfaceLight: '#F1F5F9',
  teal: '#0F766E',
  tealBright: '#14B8A6',
  tealGlow: '#2DD4BF',
  emerald: '#10B981',
  amber: '#F59E0B',
  rose: '#F43F5E',
  sky: '#38BDF8',
  textLight: '#F8FAFC',
  textMuted: '#94A3B8',
  textDark: '#0F172A',
  textSubtle: '#475569',
  borderDark: 'rgba(148, 163, 184, 0.18)',
  borderTeal: 'rgba(45, 212, 191, 0.35)',
} as const;

export const FONT_SANS =
  "'Manrope', 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif";
export const FONT_MONO =
  "'JetBrains Mono', 'Cascadia Code', Consolas, monospace";

export const SCENES = [
  { id: 'hook', from: 0, duration: 150 }, // 0-5s
  { id: 'presensi', from: 150, duration: 210 }, // 5-12s
  { id: 'jurnal', from: 360, duration: 210 }, // 12-19s
  { id: 'rapor', from: 570, duration: 210 }, // 19-26s
  { id: 'ecosystem', from: 780, duration: 180 }, // 26-32s
  { id: 'outro', from: 960, duration: 180 }, // 32-38s
] as const;
