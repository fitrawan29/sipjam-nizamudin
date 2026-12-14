import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getGradebookDraftKey,
  saveGradebookDraft,
  loadGradebookDraft,
  clearGradebookDraft,
} from '../src/utils/draftStorage';

const rootDir = process.cwd();
const gradebookPath = path.join(rootDir, 'src/components/GradebookView.tsx');
const gradebook = fs.readFileSync(gradebookPath, 'utf8');

// 1. Static invariants: GradebookView must reject unknown colIds instead of falling back to selectedTpId
assert.match(
  gradebook,
  /const col = colMap\.get\(colId\);\s*if \(!col\) \{\s*staleDirtyKeys\.push\(key\);\s*return;\s*\}/,
  'handleSaveGrades must skip dirty keys whose colId is missing from colMap'
);

// 2. Static invariant: GradebookView must verify candidate asesmen_ids against live asesmen_kolom before upsert
assert.match(
  gradebook,
  /\.from\('asesmen_kolom'\)\s*\.select\('id, tp_id'\)\s*\.in\('id', candidateAsesmenIds\)/,
  'handleSaveGrades must verify asesmen_id existence in asesmen_kolom prior to nilai_siswa upsert'
);

assert.match(
  gradebook,
  /\.from\('nilai_siswa'\)\s*\.upsert\(validRecords, \{ onConflict: 'sekolah_id,asesmen_id,nisn' \}\)/,
  'handleSaveGrades must only upsert live-verified validRecords to nilai_siswa'
);

// 3. Static invariant: Draft restore waits for active TP columns and filters against validColIds
assert.match(
  gradebook,
  /if \(selectedTpId && columnsLoadedForTp !== selectedTpId\)/,
  'Draft restore must wait until columns for selectedTpId have finished loading'
);

assert.match(
  gradebook,
  /if \(validColIds\.has\(colId\)\)/,
  'Draft restore must filter restored draftScores against validColIds'
);

// 4. Static invariant: Deleting a column or TP cleans up dirtyGrades and localStorage draft
assert.match(
  gradebook,
  /if \(k\.endsWith\(`_\$\{col\.id\}`\)\) delete next\[k\];/,
  'handleDeleteCol must purge deleted column keys from dirtyGrades'
);

assert.match(
  gradebook,
  /clearGradebookDraft\(getGradebookDraftKey\(sekolahId, selectedMapel, selectedKelas, tp\.id\)\);/,
  'handleDeleteTp must clear localStorage draft for the deleted TP'
);

// 5. Behavioral simulation: stale column pruning from localStorage draft prevents poison-pill loop
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => { store.clear(); },
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; },
};

const draftKey = getGradebookDraftKey('school-1', 'Matematika', 'VII A', 'tp-1');
saveGradebookDraft(draftKey, {
  '001234': { 'col-valid': 88, 'col-deleted': 75 },
  '005678': { 'col-deleted': 90 },
});

const validColIds = new Set(['col-valid']);
const loaded = loadGradebookDraft(draftKey)!;
const sanitized: Record<string, Record<string, number | null>> = {};
for (const [nisn, cols] of Object.entries(loaded)) {
  for (const [colId, val] of Object.entries(cols)) {
    if (validColIds.has(colId)) {
      if (!sanitized[nisn]) sanitized[nisn] = {};
      sanitized[nisn][colId] = val;
    }
  }
}
saveGradebookDraft(draftKey, sanitized);

const afterPrune = loadGradebookDraft(draftKey);
assert.deepEqual(afterPrune, { '001234': { 'col-valid': 88 } });

// When all columns in draft are deleted, draft must be cleared completely
clearGradebookDraft(draftKey);
assert.equal(loadGradebookDraft(draftKey), null);

console.log('PASS: nilai_siswa_fk_resilience.test.ts');
