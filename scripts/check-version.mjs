// Release check (docs/design/10): when app/ changed since the last release, APP_VERSION must be higher.
// Usage: node scripts/check-version.mjs <base commit> [head]
// Without a base that git knows (first push) there is nothing to compare, and the check passes.
// Adapted from Cinescope 2.2.1.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function isHigher(after, before) {
  const [a, b] = [after, before].map(v => v.split('.').map(Number));
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [, , base, head = 'HEAD'] = process.argv;
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const known = sha => { try { git('cat-file', '-e', `${sha}^{commit}`); return true; } catch { return false; } };
  const version = ref => git('show', `${ref}:app/version.js`).match(/APP_VERSION = '(\d+\.\d+\.\d+)'/)?.[1];

  if (!/^[0-9a-f]{7,40}$/.test(base ?? '') || /^0+$/.test(base) || !known(base)) { console.log('LULUS: belum ada rilis pembanding.'); process.exit(0); }
  const changed = git('diff', '--name-only', base, head, '--', 'app/').split('\n').filter(Boolean).length;
  if (!changed) { console.log('LULUS: isi app/ tidak berubah.'); process.exit(0); }
  const [before, after] = [version(base), version(head)];
  if (!after || (before && !isHigher(after, before))) {
    console.error(`GAGAL: ${changed} file app/ berubah, tetapi versinya ${before} lalu ${after}. Naikkan APP_VERSION di app/version.js, lalu jalankan npm run gen:sw.`);
    process.exit(1);
  }
  console.log(`LULUS: versi ${before} naik ke ${after} (${changed} file app/ berubah).`);
}
