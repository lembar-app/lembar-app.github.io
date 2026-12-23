import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isHigher } from '../scripts/check-version.mjs';
import { makeData } from '../scripts/gen-test-data.mjs';
import { APP_VERSION } from '../app/version.js';
import { buildBackup, parseBackup, planImport } from '../app/js/logic/backup.js';

const text = f => readFile(new URL(`../${f}`, import.meta.url), 'utf8');

test('versions are compared as numbers', () => {
  assert.ok(isHigher('1.0.0', '0.9.9') && isHigher('0.10.0', '0.9.0') && isHigher('1.0.1', '1.0.0'));
  assert.ok(!isHigher('1.0.0', '1.0.0') && !isHigher('0.9.9', '1.0.0') && !isHigher('1.9.0', '1.10.0'));
});

test('app, package.json and CHANGELOG.md name the same version', async () => {
  assert.equal(JSON.parse(await text('package.json')).version, APP_VERSION);
  assert.equal((await text('CHANGELOG.md')).match(/^## \[([\d.]+)\]/m)?.[1], APP_VERSION);
});

test('the pipeline uses only official actions and no secrets', async () => {
  const yml = await text('.github/workflows/deploy.yml');
  for (const [, action] of yml.matchAll(/uses: (\S+)/g)) assert.match(action, /^actions\/[\w-]+@v\d+$/);
  assert.doesNotMatch(yml, /secrets\./);
});

test('made-up data is accepted by the import without a single skip', () => {
  const data = makeData({ books: 40, readings: 60, sessions: 800, quotes: 100 });
  const file = parseBackup(JSON.stringify(buildBackup(data, { schemaVersion: 1, appVersion: '0' })), { schemaVersion: 1 });
  const plan = planImport({ books: [], readings: [], sessions: [], quotes: [], lists: [], longReviews: [] }, file, { newId: () => 'x' });
  assert.deepEqual(plan.skipped, []);
  assert.deepEqual(plan.added, { books: 40, readings: 60, sessions: 800, quotes: 100, lists: 0, longReviews: 0 });
});
