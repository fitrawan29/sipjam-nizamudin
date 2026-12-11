import { supabase } from './supabaseClient';

const DRIVE_WEBHOOK_URL =
  process.env.NEXT_PUBLIC_DRIVE_UPLOAD_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbxYQXyTxV2DPiOQ5WDYSs_vgYuxHobCSTTrxIuE7WxUqfi6IgWGEsWYgZq6T6hxRNc/exec';

const TARGET_EMAIL_CACHE_TTL_MS = 10 * 60 * 1000;
const cachedTargetEmailBySchool = new Map<string, { email: string; ts: number }>();

/**
 * Retrieves the configured target email from settings with per-school in-memory TTL caching
 */
async function getTargetEmail(sekolahId?: string): Promise<string | undefined> {
  let effectiveSekolahId = sekolahId;
  if (!effectiveSekolahId && typeof window !== 'undefined') {
    try {
      const rawUser = window.localStorage?.getItem('sipjam_user');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        if (parsed?.sekolah_id) effectiveSekolahId = String(parsed.sekolah_id);
      }
    } catch {}
  }
  const cacheKey = effectiveSekolahId || 'global';
  const now = Date.now();
  const cached = cachedTargetEmailBySchool.get(cacheKey);
  if (cached && now - cached.ts < TARGET_EMAIL_CACHE_TTL_MS) {
    return cached.email;
  }
  try {
    if (effectiveSekolahId) {
      const { data: scoped } = await supabase
        .from('pengaturan')
        .select('key, value, email_tujuan_upload')
        .eq('sekolah_id', effectiveSekolahId)
        .or('key.eq.email_tujuan_upload,email_tujuan_upload.not.is.null')
        .limit(1);

      if (scoped && scoped.length > 0) {
        const email =
          scoped[0].email_tujuan_upload ||
          (scoped[0].key === 'email_tujuan_upload' ? scoped[0].value : null);
        if (email) {
          cachedTargetEmailBySchool.set(cacheKey, { email, ts: now });
          return email;
        }
      }
    }

    const { data } = await supabase
      .from('pengaturan')
      .select('key, value, email_tujuan_upload')
      .or('key.eq.email_tujuan_upload,email_tujuan_upload.not.is.null')
      .limit(1);

    if (data && data.length > 0) {
      const email =
        data[0].email_tujuan_upload ||
        (data[0].key === 'email_tujuan_upload' ? data[0].value : null);
      if (email) {
        cachedTargetEmailBySchool.set(cacheKey, { email, ts: now });
        return email;
      }
    }
  } catch {
    // Non-blocking fallback if offline or during local testing
  }
  return undefined;
}

/**
 * Converts a compressed base64 data URL into a File instance for Google Drive upload.
 */
export function dataUrlToFile(dataUrl: string, filename: string): File {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(b64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], filename, { type: mime, lastModified: Date.now() });
}


export function detectMimeType(file: File): string {
  const rawType = (file.type || '').trim().toLowerCase().split(';')[0];
  const name = (file.name || '').trim().replace(/\.+$/, '').toLowerCase();

  // If name has known extension, prioritize matching MIME to prevent spoofed/generic MIME
  if (name.endsWith('.pdf')) return 'application/pdf';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.jfif') || name.endsWith('.pjpeg')) return 'image/jpeg';
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.heic')) return 'image/heic';
  if (name.endsWith('.heif')) return 'image/heif';
  if (name.endsWith('.bmp')) return 'image/bmp';
  if (name.endsWith('.tif') || name.endsWith('.tiff')) return 'image/tiff';
  if (name.endsWith('.doc')) return 'application/msword';
  if (name.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (name.endsWith('.odt')) return 'application/vnd.oasis.opendocument.text';
  if (name.endsWith('.rtf')) return 'application/rtf';
  if (name.endsWith('.txt')) return 'text/plain';

  if (rawType && rawType !== 'application/octet-stream') {
    return rawType;
  }
  return rawType || 'application/octet-stream';
}

export function isImageFile(file: File): boolean {
  const mime = detectMimeType(file);
  if (mime === 'image/svg+xml') return false;
  if (mime.startsWith('image/')) return true;
  return /\.(jpe?g|jfif|pjpeg|png|webp|bmp|gif|heic|heif|tiff?)$/i.test(file.name || '');
}

export interface PresensiFileValidationResult {
  valid: boolean;
  mimeType: string;
  error?: string;
}

export function validatePresensiFile(file: File | null | undefined): PresensiFileValidationResult {
  if (!file) {
    return { valid: false, mimeType: '', error: 'Berkas tidak ditemukan.' };
  }
  if (file.size === 0) {
    return { valid: false, mimeType: '', error: 'Ukuran berkas kosong (0 KB).' };
  }
  const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB
  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, mimeType: detectMimeType(file), error: 'Ukuran berkas melebihi batas maksimal 25 MB.' };
  }

  const name = (file.name || '').trim().replace(/\.+$/, '').toLowerCase();
  const FORBIDDEN_EXTENSIONS = [
    '.exe', '.bat', '.cmd', '.sh', '.vbs', '.js', '.apk', '.msi',
    '.scr', '.jar', '.com', '.pif', '.ps1', '.py', '.php', '.phtml',
    '.html', '.htm', '.hta', '.vbe', '.wsf', '.wsh', '.reg', '.svg'
  ];
  if (FORBIDDEN_EXTENSIONS.some(ext => name.endsWith(ext) || name.includes(`${ext}.`))) {
    return {
      valid: false,
      mimeType: detectMimeType(file),
      error: 'Format berkas executable/skrip tidak diizinkan demi keamanan.',
    };
  }

  const mime = detectMimeType(file);
  const validExtensions = [
    '.pdf',
    '.jpg',
    '.jpeg',
    '.jfif',
    '.pjpeg',
    '.png',
    '.webp',
    '.heic',
    '.heif',
    '.bmp',
    '.gif',
    '.tif',
    '.tiff',
    '.doc',
    '.docx',
    '.odt',
    '.rtf',
    '.txt',
  ];
  const hasValidExt = validExtensions.some(ext => name.endsWith(ext));
  const hasValidMime =
    (mime.startsWith('image/') && mime !== 'image/svg+xml') ||
    mime === 'application/pdf' ||
    mime === 'application/msword' ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.oasis.opendocument.text' ||
    mime === 'application/rtf' ||
    mime === 'text/plain';

  // If the file name specifies an extension, it MUST be one of the supported document/image extensions
  if (name.includes('.') && !hasValidExt) {
    return {
      valid: false,
      mimeType: mime,
      error: 'Format berkas tidak didukung. Harap unggah dokumen PDF, Word, atau gambar (JPG/PNG).',
    };
  }

  // If the file has no extension (e.g. camera blob), it must have a valid MIME type
  if (!hasValidExt && !hasValidMime) {
    return {
      valid: false,
      mimeType: mime,
      error: 'Format berkas tidak didukung. Harap unggah dokumen PDF, Word, atau gambar (JPG/PNG).',
    };
  }

  return { valid: true, mimeType: mime };
}

async function compressImage(file: File, maxWidth = 1600, quality = 0.7): Promise<File> {
  if (!isImageFile(file)) return file;
  
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        // Force 'image/jpeg' so canvas compresses reliably (PNG ignores quality in canvas.toBlob)
        const targetType = 'image/jpeg';
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = (file.name || 'image').replace(/\.[^/.]+$/, "");
          const newName = `${baseName}.jpg`;
          const compressedFile = new File([blob], newName, {
            type: targetType,
            lastModified: Date.now(),
          });
          resolve(compressedFile);
        }, targetType, quality);
      };
      img.onerror = () => resolve(file);
    };
    reader.onerror = () => resolve(file);
  });
}

export const SIPJAM_ROOT_FOLDER = 'SIPJAM';

export const SIPJAM_FEATURE_FOLDERS = [
  'Presensi_Guru',
  'Presensi_DinasLuar',
  'Jurnal_KBM',
  'Jurnal_Kegiatan',
  'Laporan_Piket',
  'Perangkat_Pembelajaran',
] as const;

export function normalizeDriveFeatureFolder(rawFitur: string): string {
  const clean = (rawFitur || 'Umum').trim();
  if (!clean) return 'Umum';
  const lower = clean.toLowerCase().replace(/[\s_-]+/g, '_');
  if (lower === 'presensi' || lower === 'presensi_guru' || lower === 'izin' || lower === 'sakit') return 'Presensi_Guru';
  if (lower === 'presensi_dinasluar' || lower === 'presensi_dinas_luar' || lower === 'dinas_luar') return 'Presensi_DinasLuar';
  if (lower === 'jurnal_kbm' || lower === 'jurnal') return 'Jurnal_KBM';
  if (lower === 'jurnal_kegiatan') return 'Jurnal_Kegiatan';
  if (lower === 'piket' || lower === 'laporan_piket') return 'Laporan_Piket';
  if (lower === 'dokumen' || lower === 'perangkat_pembelajaran' || lower === 'bank_dokumen') return 'Perangkat_Pembelajaran';
  return clean.replace(/\s+/g, '_');
}

export function normalizeDriveTeacherFolder(rawNama: string): string {
  let clean = (rawNama || 'Guru_Umum')
    .replace(/(?:^|[\\/])\.\.(?=[\\/]|$)/g, '')
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/(?:^|\s)\.+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean || 'Guru_Umum';
}

export function buildDriveFolderPath(folderFitur: string, namaGuru: string) {
  const normalizedFitur = normalizeDriveFeatureFolder(folderFitur);
  const normalizedGuru = normalizeDriveTeacherFolder(namaGuru);
  return {
    rootFolder: SIPJAM_ROOT_FOLDER,
    folderFitur: normalizedFitur,
    guruFolder: normalizedGuru,
    // [FIX]: Struktur folder: SIPJAM/TeacherName/Category
    folderPath: `${SIPJAM_ROOT_FOLDER}/${normalizedGuru}/${normalizedFitur}`,
  };
}

export async function uploadToDrive(
  originalFile: File,
  namaGuru: string,
  folderFitur: string,
  prefix: string = 'Upload',
  targetEmail?: string,
  onProgress?: (percent: number, status: string) => void,
  sekolahId?: string
): Promise<string> {
  onProgress?.(10, 'Menyiapkan berkas untuk diunggah...');
  let resolvedEmail = targetEmail;
  onProgress?.(25, isImageFile(originalFile) ? 'Mengoptimalkan ukuran gambar...' : 'Menyiapkan berkas dokumen...');
  const file = typeof window !== 'undefined' ? await compressImage(originalFile) : originalFile;
  if (!resolvedEmail) {
    resolvedEmail = await getTargetEmail(sekolahId);
  }

  const { rootFolder, folderFitur: normalizedFitur, guruFolder, folderPath } = buildDriveFolderPath(folderFitur, namaGuru);

  return new Promise((resolve, reject) => {
    onProgress?.(45, 'Membaca data berkas...');
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64Data = reader.result as string;
      const timestamp = new Date().getTime();
      const filename = `${prefix}_${timestamp}_${file.name}`;

      const effectiveMime = detectMimeType(file);

      try {
        const payload: Record<string, any> = {
          filename: filename,
          mimeType: effectiveMime,
          base64Data: base64Data,
          rootFolder: rootFolder,
          namaGuru: guruFolder,
          guruFolder: guruFolder,
          subFolder: guruFolder,
          folderFitur: normalizedFitur,
          folderPath: folderPath,
        };

        // Include target email in payload for Google Apps Script routing
        if (resolvedEmail) {
          payload.targetEmail = resolvedEmail;
          payload.email_tujuan_upload = resolvedEmail;
        }

        onProgress?.(65, `Mengunggah berkas ke Google Drive (${folderPath})...`);

        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 60000) : null;

        let response: Response;
        try {
          response = await fetch(DRIVE_WEBHOOK_URL, {
            method: 'POST',
            mode: 'cors',
            body: JSON.stringify(payload),
            signal: controller?.signal,
          });
        } finally {
          if (timeoutId) clearTimeout(timeoutId);
        }

        onProgress?.(90, 'Memverifikasi respons Google Drive...');
        const rawText = await response.text();
        let json: any = {};
        try {
          json = JSON.parse(rawText);
        } catch {
          const match = rawText.match(/https:\/\/drive\.google\.com\/[^\s"']+/);
          if (match) {
            json = { success: true, url: match[0] };
          }
        }

        if (json.success && json.url) {
          onProgress?.(100, 'Unggahan berhasil!');
          resolve(json.url);
        } else {
          console.error('[driveUpload] Server response error:', json);
          reject(new Error(json.error || json.message || 'Gagal mengupload file ke Google Drive.'));
        }
      } catch (err: any) {
        console.error('[driveUpload] Exception:', err);
        reject(new Error('Koneksi terputus saat mengupload file: ' + err.message));
      }
    };
    reader.onerror = (error) => reject(error);
  });
}