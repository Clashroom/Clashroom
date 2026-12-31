// Offline: use the same loader and policy evaluator as Backend/scripts/live-policy.test.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const { readFileSync } = require('node:fs');
const examples = require('./policy_examples.json');

process.chdir(path.resolve(__dirname, '../Backend'));
require('../Backend/scripts/register-ts.cjs');
const { loadSnapshot, evaluatePolicy } = require('../Backend/src/lib/livePolicy.ts');
const { createRequire } = require('node:module');
const { parse } = createRequire(path.resolve('package.json'))('csv-parse/sync');

async function main() {
  const snapshots = new Map();
  for (const version of ['V1', 'V2', 'V3', 'V4']) {
    snapshots.set(version, await loadSnapshot(version));
  }
  function evaluate(row, date, answers) {
    const snapshot = snapshots.get(row.version);
    const category = snapshot.categories.find(c => c.category_id === row.category_id);
    assert.ok(category, row.version + ': missing category ' + row.category_id);
    return evaluatePolicy(snapshot, category, row.taluka, new Date(date), answers);
  }
  const matrix = parse(readFileSync(path.join(__dirname, 'policy.csv')), {
    columns: true, bom: true, skip_empty_lines: true,
  });
  assert.deepEqual(matrix.map(row => row.version), [...snapshots.keys()]);
  for (const row of matrix) {
    const result = evaluate(row, row.submitted_utc, {});
    assert.equal(result.departmentId, row.department_id);
    assert.equal(result.slaDays, Number(row.sla_days));
    assert.equal(result.dueAt.toISOString(), new Date(row.due_utc).toISOString());
    assert.equal(result.questions.map(q => q.field_id).join('|'), row.required_fields);
    assert.equal(result.hours.join('|'), row.escalation_hours);
  }
  for (const sample of examples) {
    const result = evaluate(sample, sample.submitted_on, sample.answers);
    assert.deepEqual({
      department: result.departmentId, webhook: result.webhook,
      due: result.dueAt.toISOString().slice(0, 10),
      review: result.review, protect: result.protect,
      missing: result.missing, invalid: result.invalid,
      evidence: result.evidence, hours: result.hours,
    }, sample.expected, sample.test_id);
  }
  console.log(matrix.length + ' policy versions and ' + examples.length + ' independent examples matched.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
