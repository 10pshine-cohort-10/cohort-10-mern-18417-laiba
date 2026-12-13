/*
 * Runs the SonarQube Cloud analysis: "npm run sonar".
 *
 * - Settings come from sonar-project.properties (repo root).
 * - The token comes ONLY from the SONAR_TOKEN environment variable; it is never
 *   written to a file or printed.
 * - The current git branch is sent as sonar.branch.name, so a feature branch is
 *   analysed as that branch instead of overwriting the main branch results.
 *   (Done in Node, so it works the same in Windows cmd, PowerShell and bash.)
 * - @sonar/scan downloads its own Java runtime, so Java doesn't need to be installed.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LCOV_FILES = ['backend/coverage/lcov.info', 'frontend/coverage/lcov.info'];

function currentGitBranch() {
  try {
    const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
    return branch && branch !== 'HEAD' ? branch : null; // "HEAD" = detached, no branch name
  } catch {
    return null;
  }
}

async function main() {
  if (!process.env.SONAR_TOKEN) {
    console.error('SONAR_TOKEN is not set.');
    console.error('In cmd run:  set SONAR_TOKEN=<your token>   (then run "npm run sonar" again in the same window)');
    process.exitCode = 1;
    return;
  }

  const missing = LCOV_FILES.filter((file) => !fs.existsSync(path.join(ROOT, file)));
  if (missing.length > 0) {
    console.warn(`Warning: coverage report(s) not found: ${missing.join(', ')}`);
    console.warn('Run "npm run test:all" first, otherwise SonarQube shows 0% coverage.');
  }

  const options = {};
  const branch = currentGitBranch();
  if (branch) {
    options['sonar.branch.name'] = branch;
    console.log(`Analysing git branch "${branch}"...`);
  } else {
    console.log('No git branch detected; analysing as the main branch...');
  }

  // @sonar/scan is an ES module; import() loads it from CommonJS.
  const { scan } = await import('@sonar/scan');
  await scan({ options });
  console.log('Analysis sent. Open https://sonarcloud.io to see the results (it can take a minute).');
}

main().catch((error) => {
  console.error(`SonarQube analysis failed: ${error?.message ?? error}`);
  process.exitCode = 1;
});
