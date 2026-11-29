export interface TourStep {
  id: string;
  targetTourId: string; // matches data-tour attribute (e.g. "hamburger-btn", "view-guru-presensi", etc.)
  targetSubTabId?: string; // matches sub-tab data-tour or id (e.g. "live", "riwayat", "rapor", "analitik")
  title: string;
  description: string;
  role: 'guru' | 'admin';
  placement?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  requiresSidebarOpen?: boolean;
  subTabs?: string[];
  activeSubTab?: string;
}

export const STORAGE_KEY_GURU = 'sipjam_onboarding_guru_done';
export const STORAGE_KEY_ADMIN = 'sipjam_onboarding_admin_done';

export const GURU_STEPS: TourStep[] = [
  {
    id: 'guru-step-1-dashboard',
    targetTourId: 'view-home',
    title: 'Dashboard Guru',
    description: 'Pantau ringkasan 4 langkah kerja harian, status kehadiran, akumulasi keterlambatan, jadwal mengajar hari ini, serta pengumuman sekolah.',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
  },
  {
    id: 'guru-step-2-presensi',
    targetTourId: 'view-guru-presensi',
    targetSubTabId: 'live',
    title: 'Presensi Datang & Pulang',
    description: 'Catat presensi harian mandiri (Hadir di Sekolah / Dinas Luar) dengan kamera 4:3, validasi radius GPS, serta fitur tunda pengingat (30-min snooze). Sub-tab "Riwayat" memudahkan pengecekan log kehadiran dan status pengajuan izin.',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Presensi Hari Ini', 'Riwayat Kehadiran & Status Izin'],
    activeSubTab: 'Presensi Hari Ini',
  },
  {
    id: 'guru-step-3-jurnal',
    targetTourId: 'view-guru-jurnal',
    targetSubTabId: 'input',
    title: 'Jurnal Pembelajaran',
    description: 'Isi catatan KBM harian, materi pokok, dan absensi siswa per jam mengajar dengan sinkronisasi gerbang serta deteksi otomatis siswa bolos. Sub-tab "Riwayat & Rekap Saya" mendukung cetak format 10 kolom bulanan.',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Input Jurnal KBM', 'Riwayat & Rekap Saya', 'Supervisi Kelas Binaan*'],
    activeSubTab: 'Input Jurnal KBM',
  },
  {
    id: 'guru-step-4-dokumen',
    targetTourId: 'view-dokumen',
    title: 'Perangkat Pembelajaran',
    description: 'Unggah, kelola, dan pantau status telaah dokumen perangkat ajar seperti Modul Ajar/RPP, ATP, Prota, Promes, dan LKPD secara terpusat.',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
  },
  {
    id: 'guru-step-5-asesmen-rapor',
    targetTourId: 'view-gradebook',
    targetSubTabId: 'rapor',
    title: 'Asesmen & Rapor Kurikulum Merdeka',
    description: 'Kelola Buku Nilai Mapel, asesmen/ujian siswa, serta cetak Rapor Kurikulum Merdeka ber-QR verifikasi (khusus Wali Kelas pada sub-tab Rapor).',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Buku Nilai Mapel', 'Ujian / Kuis Siswa', 'Rapor Kelas Binaan (Wali Kelas)'],
    activeSubTab: 'Buku Nilai Mapel',
  },
  {
    id: 'guru-step-6-kolaborasi-info',
    targetTourId: 'view-kolaborasi',
    title: 'Ruang Kolaborasi & Informasi',
    description: 'Berkomunikasi langsung dengan orang tua/wali murid di Ruang Kolaborasi dan pantau pengumuman resmi sekolah di menu Informasi Sekolah.',
    role: 'guru',
    placement: 'right',
    requiresSidebarOpen: true,
  },
];

export const ADMIN_STEPS: TourStep[] = [
  {
    id: 'admin-step-1-verif',
    targetTourId: 'view-admin-verif',
    targetSubTabId: 'presensi',
    title: 'Pusat Verifikasi & Supervisi',
    description: 'Pusat persetujuan harian satu pintu untuk validasi presensi, surat izin, jurnal guru, laporan piket, dan telaah perangkat pembelajaran.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Izin & Presensi Guru', 'Jurnal KBM Guru', 'Laporan Petugas Piket', 'Perangkat Pembelajaran'],
    activeSubTab: 'Izin & Presensi Guru',
  },
  {
    id: 'admin-step-2-piket',
    targetTourId: 'view-piket',
    targetSubTabId: 'scan',
    title: 'Kelola Piket & Presensi Gerbang',
    description: 'Atur jadwal petugas piket, pantau presensi gerbang QR siswa, buku tamu sekolah, dan laporan piket harian.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Presensi QR Gerbang', 'Buku Tamu', 'Laporan Piket'],
    activeSubTab: 'Presensi QR Gerbang',
  },
  {
    id: 'admin-step-3-master-data',
    targetTourId: 'view-admin-data',
    targetSubTabId: 'Data_Siswa',
    title: 'Master Data, Kalender & Sistem Blok',
    description: 'Kelola database pokok: data siswa, kenaikan kelas, data guru, mapel, jadwal KBM, kalender pendidikan, serta periode Sistem Blok.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Siswa & Rombel', 'Guru & Akun', 'Mata Pelajaran', 'Kalender Pendidikan', 'Jadwal Pelajaran', 'Sistem Blok', 'Wali Kelas'],
    activeSubTab: 'Siswa & Rombel',
  },
  {
    id: 'admin-step-4-analitik',
    targetTourId: 'view-admin-rekap',
    targetSubTabId: 'analitik',
    title: 'Laporan & Analitik Kinerja',
    description: 'Pantau performa kedisiplinan guru, tren kehadiran, kepatuhan jurnal, serta ekspor rekapitulasi akhir bulanan dan semester.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Analitik & Leaderboard', 'Tabel Rekapitulasi'],
    activeSubTab: 'Analitik & Leaderboard',
  },
  {
    id: 'admin-step-5-kesiswaan-rapor',
    targetTourId: 'view-rekap-siswa',
    title: 'Presensi Siswa & Asesmen Rapor',
    description: 'Monitor kehadiran siswa harian per kelas serta pantau pengelolaan nilai dan pencetakan Rapor Kurikulum Merdeka sekolah.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
  },
  {
    id: 'admin-step-6-sistem',
    targetTourId: 'view-admin-config',
    targetSubTabId: 'umum',
    title: 'Pengaturan Sistem & Database',
    description: 'Pengaturan parameter sekolah: tahun ajaran aktif, jam kerja, koordinat GPS, radius geofence, KOP/pejabat, serta pencadangan database.',
    role: 'admin',
    placement: 'right',
    requiresSidebarOpen: true,
    subTabs: ['Umum & Kalender', 'Jam Kerja & GPS', 'KOP & Pejabat', 'Kebijakan Guru', 'Pencadangan Database'],
    activeSubTab: 'Umum & Kalender',
  },
];

/**
 * Normalize role string to handle capitalization and spacing variations
 */
export function normalizeRole(role?: unknown): 'superadmin' | 'admin' | 'guru' | 'unknown' {
  if (!role || typeof role !== 'string') return 'unknown';
  const clean = role.toLowerCase().replace(/[\s_-]+/g, '');
  if (clean === 'superadmin') return 'superadmin';
  if (clean === 'admin') return 'admin';
  if (clean === 'guru' || clean === 'teacher') return 'guru';
  return 'unknown';
}

/**
 * Returns the relevant tour steps for a given user role.
 * Superadmin is exempt and receives an empty list.
 */
export function getStepsForRole(role?: string | null): TourStep[] {
  const norm = normalizeRole(role);
  if (norm === 'guru') return [...GURU_STEPS];
  if (norm === 'admin') return [...ADMIN_STEPS];
  return [];
}

/**
 * Check if the onboarding tutorial is completed for a role from localStorage
 */
export function isTutorialCompleted(role?: string | null): boolean {
  if (typeof window === 'undefined') return true;
  const norm = normalizeRole(role);
  if (norm === 'superadmin' || norm === 'unknown') return true;
  const key = norm === 'admin' ? STORAGE_KEY_ADMIN : STORAGE_KEY_GURU;
  return localStorage.getItem(key) === 'true';
}

/**
 * Check whether tutorial should be automatically displayed for the user
 */
export function shouldShowTutorial(role?: string | null): boolean {
  if (typeof window === 'undefined') return false;
  const norm = normalizeRole(role);
  if (norm === 'superadmin' || norm === 'unknown') return false;
  return !isTutorialCompleted(role);
}

/**
 * Set the tutorial completion flag in localStorage
 */
export function setTutorialCompleted(role?: string | null): void {
  if (typeof window === 'undefined') return;
  const norm = normalizeRole(role);
  if (norm === 'admin') {
    localStorage.setItem(STORAGE_KEY_ADMIN, 'true');
  } else if (norm === 'guru') {
    localStorage.setItem(STORAGE_KEY_GURU, 'true');
  }
}

/**
 * Reset tutorial state in localStorage (e.g. for "Lihat Tutorial Lagi")
 */
export function resetTutorial(role?: string | null): void {
  if (typeof window === 'undefined') return;
  const norm = normalizeRole(role);
  if (norm === 'admin') {
    localStorage.removeItem(STORAGE_KEY_ADMIN);
  } else if (norm === 'guru') {
    localStorage.removeItem(STORAGE_KEY_GURU);
  }
}
