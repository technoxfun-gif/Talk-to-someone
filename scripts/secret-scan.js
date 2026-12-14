'use strict';
/* Secret scan: fails CI if a credential-shaped string is committed.
 * Reports file:line + pattern name only — never the matched value.
 * Run: node scripts/secret-scan.js */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'data']);
const SKIP_FILES = new Set(['secret-scan.js', 'security-smoke.js', 'package-lock.json']);
const BINARY_EXT = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp', '.ico', '.pdf', '.zip', '.mp3', '.mp4', '.woff', '.woff2']);
const PATTERNS = [
  ['private-key', /BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY/],
  ['aws-access-key', /\bAKIA[0-9A-Z]{16}\b/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ['telegram-bot-token', /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/],
  ['bearer-token', /Bearer\s+[A-Za-z0-9._-]{24,}/],
  ['assigned-secret', /(?:api[_-]?key|secret|password|passwd|auth[_-]?token|admin[_-]?token)\s*[:=]\s*["'][^"']{16,}["']/i],
];
// Lines that reference env vars or obvious placeholders are not secrets.
const ALLOW = /process\.env|example|placeholder|your[-_]|xxxx|test[-_]|dummy|not[-_]?real/i;

let findings = 0;
function scanFile(file) {
  const rel = path.relative(ROOT, file);
  if (path.basename(file) === '.env' || /^\.env\./.test(path.basename(file))) {
    console.error(`${rel}: env-file (must not be committed)`); findings++; return;
  }
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return; }
  text.split('\n').forEach((line, i) => {
    if (ALLOW.test(line)) return;
    for (const [name, re] of PATTERNS) {
      if (re.test(line)) { console.error(`${rel}:${i + 1}: ${name}`); findings++; }
    }
  });
}
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(path.join(dir, entry.name)); continue; }
    if (SKIP_FILES.has(entry.name)) continue;
    if (BINARY_EXT.has(path.extname(entry.name).toLowerCase())) continue;
    const file = path.join(dir, entry.name);
    try { if (fs.statSync(file).size > 2_000_000) continue; } catch { continue; }
    scanFile(file);
  }
}
walk(ROOT);
if (findings) { console.error(`secret-scan: ${findings} finding(s) — values withheld, rotate anything real`); process.exit(1); }
console.log('secret-scan: clean (no credential-shaped strings found)');
