import assert from 'node:assert/strict';
import {
  getDatabaseTargetsWithDiagnostics,
  parseClusterTargetsStrict,
  sanitizeErrorMessage,
  shouldSkipTransaction,
} from '../scripts/multi-db-migrator';

function runTests() {
  // 1. parseClusterTargetsStrict: valid JSON array with deduplication
  {
    const raw = JSON.stringify([
      { name: 'SMA Nizamudin', url: 'postgresql://postgres.a:secret1@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres' },
      { name: 'SIPJAM-SMANTUTUYAN', url: 'postgresql://postgres.b:secret2@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres' },
      { name: 'Duplicate', url: 'postgresql://postgres.a:secret1@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres' },
    ]);
    const res = parseClusterTargetsStrict(raw);
    assert.equal(res.configError, undefined);
    assert.equal(res.targets.length, 2);
    assert.equal(res.targets[0].name, 'SMA Nizamudin');
    assert.equal(res.targets[1].name, 'SIPJAM-SMANTUTUYAN');
  }

  // 2. parseClusterTargetsStrict: malformed JSON must produce configError (no silent pass)
  {
    const res = parseClusterTargetsStrict('[{"name":"Broken"');
    assert.ok(res.configError && res.configError.includes('Failed to parse SUPABASE_CLUSTER_DBS JSON'));
    assert.equal(res.targets.length, 0);
  }

  // 3. parseClusterTargetsStrict: non-array JSON must produce configError
  {
    const res = parseClusterTargetsStrict('{"name":"NotArray","url":"postgresql://u:p@h/db"}');
    assert.ok(res.configError && res.configError.includes('must be a JSON array'));
    assert.equal(res.targets.length, 0);
  }

  // 4. getDatabaseTargetsWithDiagnostics: merges SUPABASE_CLUSTER_DBS + DB_URL_* and deduplicates
  {
    const prevCluster = process.env.SUPABASE_CLUSTER_DBS;
    const prevSchool = process.env.DB_URL_TEST_SCHOOL;
    try {
      process.env.SUPABASE_CLUSTER_DBS = JSON.stringify([
        { name: 'Sekolah A', url: 'postgresql://u:p@host-a:5432/postgres' },
      ]);
      process.env.DB_URL_TEST_SCHOOL = 'postgresql://u:p@host-b:5432/postgres';

      const res = getDatabaseTargetsWithDiagnostics();
      assert.equal(res.configError, undefined);
      assert.ok(res.targets.some(t => t.name === 'Sekolah A' && t.url === 'postgresql://u:p@host-a:5432/postgres'));
      assert.ok(res.targets.some(t => t.name === 'TEST SCHOOL' && t.url === 'postgresql://u:p@host-b:5432/postgres'));
    } finally {
      if (prevCluster === undefined) delete process.env.SUPABASE_CLUSTER_DBS;
      else process.env.SUPABASE_CLUSTER_DBS = prevCluster;
      if (prevSchool === undefined) delete process.env.DB_URL_TEST_SCHOOL;
      else process.env.DB_URL_TEST_SCHOOL = prevSchool;
    }
  }

  // 5. sanitizeErrorMessage: masks database password in PostgreSQL connection URIs
  {
    const rawErr = 'connect ETIMEDOUT postgresql://postgres.abc:SuperSecretPass123!@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres';
    const sanitized = sanitizeErrorMessage(rawErr);
    assert.ok(!sanitized.includes('SuperSecretPass123!'));
    assert.ok(sanitized.includes('postgresql://postgres.abc:***@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres'));
  }

  // 6. shouldSkipTransaction: detects non-transactional DDL and explicit pragma
  {
    assert.equal(shouldSkipTransaction('CREATE INDEX CONCURRENTLY idx_x ON public.users(id);'), true);
    assert.equal(shouldSkipTransaction('DROP INDEX CONCURRENTLY IF EXISTS idx_x;'), true);
    assert.equal(shouldSkipTransaction("ALTER TYPE public.status_enum ADD VALUE 'archived';"), true);
    assert.equal(shouldSkipTransaction('-- no-transaction\nVACUUM ANALYZE public.users;'), true);
    assert.equal(shouldSkipTransaction('ALTER TABLE public.sekolah ADD COLUMN IF NOT EXISTS foo TEXT;'), false);
  }

  console.log('✅ All multi_db_migrator unit tests passed (6/6).');
}

runTests();
