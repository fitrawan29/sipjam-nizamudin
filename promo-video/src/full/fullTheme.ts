export const FULL_VIDEO_DURATION_FRAMES = 1980; // 66 seconds @ 30fps

export const FULL_SCENES = [
  { id: 'hook', from: 0, duration: 180 }, // 0-6s
  { id: 'presensi', from: 180, duration: 270 }, // 6-15s
  { id: 'jurnal', from: 450, duration: 270 }, // 15-24s
  { id: 'rapor', from: 720, duration: 270 }, // 24-33s
  { id: 'analitik', from: 990, duration: 270 }, // 33-42s
  { id: 'smart', from: 1260, duration: 240 }, // 42-50s
  { id: 'ecosystem', from: 1500, duration: 240 }, // 50-58s
  { id: 'outro', from: 1740, duration: 240 }, // 58-66s
] as const;
