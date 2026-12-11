import { Client } from 'pg';
import { getDatabaseTargets, DatabaseTarget } from './multi-db-migrator';
import { buildDriveFolderPath } from '../src/lib/driveUpload';

const DRIVE_WEBHOOK_URL =
  process.env.NEXT_PUBLIC_DRIVE_UPLOAD_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbxYQXyTxV2DPiOQ5WDYSs_vgYuxHobCSTTrxIuE7WxUqfi6IgWGEsWYgZq6T6hxRNc/exec';

interface ColumnTarget {
  table: string;
  idCol: string;
  col: string;
  schoolCol?: string;
  ownerCol?: string;
  folder: string;
  prefix: string;
  extraWhere?: string;
}

const TARGET_COLUMNS: ColumnTarget[] = [
  { table: 'users', idCol: 'id', col: 'avatar', schoolCol: 'sekolah_id', ownerCol: 'nama', folder: 'Avatar_Profil', prefix: 'Avatar' },
  { table: 'presensi_guru', idCol: 'id', col: 'link_bukti', schoolCol: 'sekolah_id', ownerCol: 'nama_guru', folder: 'Presensi_Guru', prefix: 'Presensi' },
  { table: 'jurnal_pembelajaran', idCol: 'id', col: 'foto_kegiatan', schoolCol: 'sekolah_id', ownerCol: 'nama_guru', folder: 'Jurnal_KBM', prefix: 'Jurnal' },
  { table: 'jurnal_pembelajaran', idCol: 'id', col: 'link_bukti_foto', schoolCol: 'sekolah_id', ownerCol: 'nama_guru', folder: 'Jurnal_KBM', prefix: 'Jurnal' },
  { table: 'jurnal_bk', idCol: 'id', col: 'link_dokumen', schoolCol: 'sekolah_id', ownerCol: 'nama_guru', folder: 'Jurnal_BK', prefix: 'BK' },
  { table: 'sekolah', idCol: 'id', col: 'logo_url', schoolCol: 'id', ownerCol: 'nama', folder: 'Branding_Sekolah', prefix: 'Logo' },
  { table: 'sekolah', idCol: 'id', col: 'logo_kiri_url', schoolCol: 'id', ownerCol: 'nama', folder: 'Branding_Sekolah', prefix: 'LogoKiri' },
  { table: 'sekolah', idCol: 'id', col: 'logo_kanan_url', schoolCol: 'id', ownerCol: 'nama', folder: 'Branding_Sekolah', prefix: 'LogoKanan' },
  { table: 'pengaturan', idCol: 'id', col: 'value', schoolCol: 'sekolah_id', ownerCol: 'key', folder: 'Branding_Sekolah', prefix: 'SettingLogo' },
];

function parseCliArgs() {
  const args = process.argv.slice(2);
  let dryRun = false;
  let schoolFilter = '';
  for (const a of args) {
    if (a === '--dry-run') dryRun = true;
    else if (a.startsWith('--school=')) schoolFilter = a.slice('--school='.length).trim().toLowerCase();
  }
  return { dryRun, schoolFilter };
}

function detectExtAndMime(dataUrl: string): { mime: string; ext: string } {
  const m = dataUrl.match(/^data:([^;]+);base64,/i);
  const mime = (m?.[1] || 'image/jpeg').toLowerCase();
  if (mime.includes('png')) return { mime, ext: 'png' };
  if (mime.includes('webp')) return { mime, ext: 'webp' };
  if (mime.includes('gif')) return { mime, ext: 'gif' };
  return { mime, ext: 'jpg' };
}

async function uploadBase64ToDrive(
  dataUrl: string,
  ownerName: string,
  folder: string,
  prefix: string,
  rowId: string,
  targetEmail?: string
): Promise<string> {
  const { mime, ext } = detectExtAndMime(dataUrl);
  const { rootFolder, folderFitur, guruFolder, folderPath } = buildDriveFolderPath(folder, ownerName || 'Umum');
  const payload: Record<string, any> = {
    filename: `${prefix}_migrated_${rowId}.${ext}`,
    mimeType: mime,
    base64Data: dataUrl,
    rootFolder,
    namaGuru: guruFolder,
    guruFolder,
    subFolder: guruFolder,
    folderFitur,
    folderPath,
  };
  if (targetEmail) {
    payload.targetEmail = targetEmail;
    payload.email_tujuan_upload = targetEmail;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const res = await fetch(DRIVE_WEBHOOK_URL, {
      method: 'POST',
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const raw = await res.text();
    let json: any = {};
    try {
      json = JSON.parse(raw);
    } catch {
      const match = raw.match(/https:\/\/drive\.google\.com\/[^\s"']+/);
      if (match) json = { success: true, url: match[0] };
    }
    if (json.success && json.url && String(json.url).startsWith('http')) {
      return String(json.url);
    }
    throw new Error(json.error || json.message || 'Drive webhook did not return a valid URL');
  } finally {
    clearTimeout(timeout);
  }
}

async function loadTargetEmailsBySchool(client: Client): Promise<{ bySchool: Map<string, string>; fallbackEmail?: string }> {
  const bySchool = new Map<string, string>();
  let fallbackEmail: string | undefined;
  try {
    const { rows } = await client.query(`
      SELECT sekolah_id, key, value, email_tujuan_upload
      FROM public.pengaturan
      WHERE key = 'email_tujuan_upload' OR (email_tujuan_upload IS NOT NULL AND email_tujuan_upload <> '')
    `);
    for (const r of rows) {
      const email = (r.email_tujuan_upload || (r.key === 'email_tujuan_upload' ? r.value : '') || '').trim();
      if (!email) continue;
      if (r.sekolah_id) {
        bySchool.set(String(r.sekolah_id), email);
      }
      if (!fallbackEmail) fallbackEmail = email;
    }
  } catch (err: any) {
    console.warn('  [warn] Unable to query pengaturan.email_tujuan_upload:', err.message);
  }
  return { bySchool, fallbackEmail };
}

async function migrateDatabase(target: DatabaseTarget, dryRun: boolean) {
  console.log(`\n=== Processing Database: ${target.name} ===`);
  const client = new Client({ connectionString: target.url, ssl: { rejectUnauthorized: false } });
  await client.connect();

  let scanned = 0;
  let migrated = 0;
  let failed = 0;

  try {
    const { bySchool, fallbackEmail } = await loadTargetEmailsBySchool(client);
    console.log(`  Target Drive emails found: ${bySchool.size} scoped, fallback=${fallbackEmail || '(none - GAS default)'}`);

    for (const cfg of TARGET_COLUMNS) {
      // Check if table and column exist in this database
      const colCheck = await client.query(
        `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
        [cfg.table, cfg.col]
      );
      if (colCheck.rowCount === 0) continue;

      const selectCols = [cfg.idCol, cfg.col];
      if (cfg.schoolCol && cfg.schoolCol !== cfg.idCol) selectCols.push(cfg.schoolCol);
      if (cfg.ownerCol && cfg.ownerCol !== cfg.col) selectCols.push(cfg.ownerCol);

      const { rows } = await client.query(
        `SELECT ${selectCols.join(', ')} FROM public.${cfg.table} WHERE ${cfg.col} LIKE 'data:image/%'`
      );
      if (!rows || rows.length === 0) continue;

      console.log(`  [${cfg.table}.${cfg.col}] Found ${rows.length} base64 image row(s)`);
      for (const row of rows) {
        scanned++;
        const rowId = String(row[cfg.idCol]);
        const dataUrl = String(row[cfg.col]);
        const schoolId = cfg.schoolCol ? row[cfg.schoolCol] : null;
        const ownerName = cfg.ownerCol ? String(row[cfg.ownerCol] || 'Umum') : 'Umum';
        const targetEmail = (schoolId && bySchool.get(String(schoolId))) || fallbackEmail;

        if (dryRun) {
          console.log(`    [DRY-RUN] Would migrate ${cfg.table}.${cfg.col} id=${rowId} (${Math.round(dataUrl.length / 1024)} KB) -> email=${targetEmail || 'default'}`);
          continue;
        }

        try {
          const driveUrl = await uploadBase64ToDrive(dataUrl, ownerName, cfg.folder, cfg.prefix, rowId, targetEmail);
          await client.query(`UPDATE public.${cfg.table} SET ${cfg.col} = $1 WHERE ${cfg.idCol} = $2`, [driveUrl, row[cfg.idCol]]);
          migrated++;
          console.log(`    [OK] ${cfg.table}.${cfg.col} id=${rowId} -> ${driveUrl}`);
        } catch (err: any) {
          failed++;
          console.error(`    [FAIL] ${cfg.table}.${cfg.col} id=${rowId}: ${err.message}`);
        }
      }
    }
  } finally {
    await client.end();
  }

  console.log(`  Summary (${target.name}): scanned=${scanned}, migrated=${migrated}, failed=${failed}`);
}

async function main() {
  const { dryRun, schoolFilter } = parseCliArgs();
  let targets = getDatabaseTargets();
  if (schoolFilter) {
    targets = targets.filter(t => t.name.toLowerCase().includes(schoolFilter));
  }
  if (targets.length === 0) {
    console.log('No database targets found in environment (.env.local / SUPABASE_CLUSTER_DBS / DB_URL_* / DATABASE_URL).');
    return;
  }
  console.log(`Starting Base64 -> Google Drive migration (dryRun=${dryRun}) for ${targets.length} database(s)...`);
  for (const target of targets) {
    await migrateDatabase(target, dryRun);
  }
}

main().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
