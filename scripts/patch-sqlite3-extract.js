'use strict';

// Rewrites sqlite3's source-build unpack step so it stays synchronous on tar 8.
// See scripts/sqlite3-tar-compat.js for why the published extract.js is not enough.

const fs = require('fs');
const path = require('path');

const extractPath = path.join(__dirname, '../node_modules/sqlite3/deps/extract.js');

const OLD_CALL = `tar.extract({
    sync: true,
    file: tarball,
    cwd: dirname,
});`;

const NEW_CALL = `// tar 8 removed { sync: true }. extractSync keeps this synchronous so the
// VERSION cleanup below runs after the archive is unpacked. tar 7 has no
// extractSync and still honors sync.
if (typeof tar.extractSync === "function") {
    tar.extractSync({
        file: tarball,
        cwd: dirname,
    });
} else {
    tar.extract({
        sync: true,
        file: tarball,
        cwd: dirname,
    });
}`;

const source = fs.readFileSync(extractPath, 'utf8');

if (source.includes('tar.extractSync')) {
  process.exit(0);
}

if (!source.includes(OLD_CALL)) {
  console.error(`sqlite3 extract.js no longer matches the tar 7 call site: ${extractPath}`);
  process.exit(1);
}

fs.writeFileSync(extractPath, source.replace(OLD_CALL, NEW_CALL));
