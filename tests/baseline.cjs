// Only for checking an unmodified handoff, intentionally kept out of npm test.
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const hashes = {
  'dist/index.html': '7fd8d96db9d38070b40091f7336f31101a8a6d4704e0f06862ea37cb5cf7412e',
  'play/CloudIsland.html': 'f9158db4f7b5a72ae94f54be39608745424136147567b7eb3a200c249123bd0d'
};
for (const [file, expected] of Object.entries(hashes)) {
  const digest = createHash('sha256').update(fs.readFileSync(path.join(__dirname, '..', file))).digest('hex');
  assert.equal(digest, expected, file + ' differs from the original v2 release');
  console.log('PASS original v2', file, digest);
}
