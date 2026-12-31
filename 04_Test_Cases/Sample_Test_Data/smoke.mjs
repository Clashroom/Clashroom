// Anonymous checks only: no OTP generation, credentials, uploads or valid writes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = new URL(process.argv[2] ?? 'http://localhost:5173');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  && base.protocol === 'http:' && !base.username && !base.password,
  'Use an HTTP loopback origin, not a remote portal');
const samples = JSON.parse(readFileSync(new URL('./requests.json', import.meta.url), 'utf8'));
const checks = [
  ['health', 200, null, d => d.status === 'ok'],
  ['health/ready', 200, null, d => d.capabilities.manualFiling === true],
  ['auth/me', 200, null, d => d.user === null],
  ['locations', 200, null, d => d.localitiesByTaluka.Nanded.includes('Itwara')],
  ['categories?taluka=Nanded&include=departments', 200, null, d =>
    d.categories.some(c => c.category_id === 'C001' &&
      d.departments.some(dept => dept.department_id === c.responsible_department_id))],
  ['public/civic-pulse', 200, null, d => d.reportingWindowDays === 7 &&
    Array.isArray(d.alerts) && Array.isArray(d.hotspots)],
  ['track', 400],
  ['officer/workspace', 401],
  ['admin/health', 401],
  ['notifications', 401],
  ['postal/items', 403],
  ['citizen/otp/request', 400, samples.invalidCitizen],
  ['callbacks', 400, samples.invalidCallback],
  ['grievances', 400, samples.short],
  ['grievances', 400, samples.unknown],
  ['grievances', 409, samples.stale],
];
let passed = 0;
for (const [path, status, body, validate] of checks) {
  const method = body ? 'POST' : 'GET';
  const label = method + ' /api/' + path + (body?.categoryId ? ' (' + body.categoryId + ')' : '');
  try {
    const response = await fetch(base.origin + '/api/' + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(90000),
      ...(body && { headers: { 'Content-Type': 'application/json', Origin: base.origin },
        body: JSON.stringify(body) }),
    });
    assert.equal(response.status, status, 'expected ' + status + ', got ' + response.status);
    const json = await response.json();
    assert.ok(validate ? validate(json.data) : json.error, 'unexpected response shape');
    console.log('PASS', label, status);
    passed++;
  } catch (error) {
    console.error('FAIL', label, error.message);
    process.exitCode = 1;
  }
}
console.log(passed + '/' + checks.length + ' checks passed');
