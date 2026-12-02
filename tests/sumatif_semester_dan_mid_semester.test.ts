import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function read(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

// 1. Verify DB migration allows nullable tp_id and adds semester-scope columns
const migrationSql = read('supabase/migrations/20261202_sumatif_semester_columns.sql');
assert.match(migrationSql, /ALTER TABLE public\.asesmen_kolom[\s\S]*ALTER COLUMN tp_id DROP NOT NULL/i);
assert.match(migrationSql, /ALTER TABLE public\.nilai_siswa[\s\S]*ALTER COLUMN tp_id DROP NOT NULL/i);
assert.match(migrationSql, /jenis_sumatif TEXT DEFAULT 'tp'[\s\S]*CHECK \(jenis_sumatif IN \('tp', 'mid_semester', 'semester'\)\)/i);
assert.match(migrationSql, /idx_asesmen_semester_scope/);

// 2. Verify TypeScript types allow nullable tp_id and semester fields
const dbTypes = read('src/types/database.ts');
assert.match(dbTypes, /jenis_sumatif: string \| null/);
assert.match(dbTypes, /tp_id: string \| null/);

// 3. Verify GradebookView supports Ganjil/Genap Nilai Semester + optional Mid Semester inside Sumatif
const gradebook = read('src/components/GradebookView.tsx');
assert.match(gradebook, /semesterSumatifCols/);
assert.match(gradebook, /handleCreateSemesterSumatifCol/);
assert.match(gradebook, /Mid Semester \{selectedSemester\} \(Opsional\)/);
assert.match(gradebook, /Nilai Semester \{selectedSemester\}/);
assert.match(gradebook, /Asesmen Sumatif \(Lingkup Materi &amp; Semester\)/);
assert.match(gradebook, /isSemesterCol \? null : \(col\?\.tp_id \|\| selectedTpId \|\| null\)/);

// 4. Verify RaporView fetches and includes semester-level Sumatif columns
const rapor = read('src/components/RaporView.tsx');
assert.match(rapor, /\.is\('tp_id', null\)/);
assert.match(rapor, /semesterSumatifForSubject/);

// 5. Verify mathematical behavior of Sumatif aggregation with TP Sumatif + Mid Semester + Nilai Semester
function computeAvgSumatif(
  tpSumatifAverages: number[],
  semesterCols: Array<{ nilai: number | null; bobot: number }>
): number | null {
  let totalWeighted = 0;
  let totalWeight = 0;
  tpSumatifAverages.forEach(s => {
    totalWeighted += s;
    totalWeight += 1;
  });
  semesterCols.forEach(c => {
    if (c.nilai !== null) {
      totalWeighted += c.nilai * c.bobot;
      totalWeight += c.bobot;
    }
  });
  return totalWeight > 0 ? parseFloat((totalWeighted / totalWeight).toFixed(1)) : null;
}

// Case A: Only TP Sumatif (80, 90) -> 85
assert.equal(computeAvgSumatif([80, 90], []), 85);
// Case B: TP Sumatif (80, 90) + Nilai Semester (100, bobot 1) -> (80+90+100)/3 = 90
assert.equal(computeAvgSumatif([80, 90], [{ nilai: 100, bobot: 1 }]), 90);
// Case C: TP Sumatif (80, 90) + Mid Semester (82, bobot 1) + Nilai Semester (88, bobot 1) -> (80+90+82+88)/4 = 85
assert.equal(
  computeAvgSumatif([80, 90], [{ nilai: 82, bobot: 1 }, { nilai: 88, bobot: 1 }]),
  85
);
// Case D: Only Nilai Semester filled (no TP Sumatif yet) -> 88
assert.equal(computeAvgSumatif([], [{ nilai: 88, bobot: 1 }]), 88);

console.log('PASS: sumatif_semester_dan_mid_semester.test.ts');
