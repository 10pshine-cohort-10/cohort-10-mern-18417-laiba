/*
 * Makes the coverage reports usable for SonarQube.
 *
 * c8 (backend) and Jest (frontend) write file paths relative to their own folder
 * and, on Windows, with backslashes, e.g. "SF:src\app.js". SonarQube resolves
 * paths from the repo root, so it would not find these files and show 0% coverage.
 * This rewrites them to "SF:backend/src/app.js" / "SF:frontend/src/App.jsx".
 * Safe to run more than once. Used by "npm run test:all".
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PROJECTS = ['backend', 'frontend'];

function toRootRelative(project, filePath) {
  const absolute = path.isAbsolute(filePath) ? filePath : path.join(ROOT, project, filePath);
  // Already fixed? ("backend/src/app.js" would otherwise become "backend/backend/...")
  const alreadyRootRelative = !path.isAbsolute(filePath) && filePath.replace(/\\/g, '/').startsWith(`${project}/`);
  const resolved = alreadyRootRelative ? path.join(ROOT, filePath) : absolute;
  return path.relative(ROOT, resolved).split(path.sep).join('/');
}

let failed = false;

for (const project of PROJECTS) {
  const lcovPath = path.join(ROOT, project, 'coverage', 'lcov.info');
  if (!fs.existsSync(lcovPath)) {
    console.error(`Missing ${project}/coverage/lcov.info - run "npm run test:coverage" in ${project}/ first.`);
    failed = true;
    continue;
  }

  const original = fs.readFileSync(lcovPath, 'utf8');
  let count = 0;
  const fixed = original.replace(/^SF:(.+)$/gm, (_line, filePath) => {
    count += 1;
    return `SF:${toRootRelative(project, filePath.trim())}`;
  });

  fs.writeFileSync(lcovPath, fixed);
  console.log(`${project}/coverage/lcov.info: ${count} file paths made relative to the repo root.`);
}

process.exitCode = failed ? 1 : 0;
