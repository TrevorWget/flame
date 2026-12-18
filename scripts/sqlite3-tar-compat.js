'use strict';

// sqlite3 6.0.1 deps/extract.js calls tar.extract({ sync: true, file, cwd })
// and then deletes SQLite's VERSION file. tar 8 dropped that option and
// returns a promise, so the cleanup races the unpack and node-gyp 12 cannot
// stream Node headers through tar.extract(). This preload makes the old call
// synchronous on tar 8. node-gyp 13 uses tar 8's async API and does not set
// sync, so those calls pass through. npm loads this for lifecycle scripts
// (.npmrc node-options) before postinstall rewrites extract.js on disk.

const Module = require('module');

const originalRequire = Module.prototype.require;

Module.prototype.require = function requireWithSqlite3TarCompat(id) {
  const exported = originalRequire.apply(this, arguments);

  if (
    id !== 'tar' ||
    !exported ||
    typeof exported.extract !== 'function' ||
    exported.extract.sqlite3TarCompat ||
    typeof exported.extractSync !== 'function'
  ) {
    return exported;
  }

  const extract = exported.extract;
  const extractSync = exported.extractSync;

  function extractCompat(options, files) {
    if (options && options.sync === true && options.file) {
      const rest = { ...options };
      delete rest.sync;
      return extractSync(rest, files);
    }

    return extract(options, files);
  }

  extractCompat.sqlite3TarCompat = true;
  exported.extract = extractCompat;

  if (exported.x === extract) {
    exported.x = extractCompat;
  }

  return exported;
};
