// Test runner — installs Playwright and runs the generated tests
const { execSync } = require('child_process');
const path = require('path');

function installTests(outputDir) {
  const testsDir = path.join(outputDir, 'tests');
  console.log('[Tests] Installing test dependencies...');
  execSync('npm install', { cwd: testsDir, stdio: 'inherit' });
  execSync('npx playwright install chromium', { cwd: testsDir, stdio: 'inherit' });
  console.log('[Tests] Dependencies installed.');
}

function runTests(outputDir) {
  const testsDir = path.join(outputDir, 'tests');
  console.log('[Tests] Running Playwright tests...');
  try {
    const result = execSync('npx playwright test --reporter=list', {
      cwd: testsDir,
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 120000
    });
    console.log(result);
    console.log('[Tests] All tests passed!');
    return { passed: true, output: result };
  } catch (err) {
    const output = (err.stdout || '') + '\n' + (err.stderr || '');
    console.log('[Tests] Some tests failed.');
    console.log(output);
    return { passed: false, output };
  }
}

module.exports = { installTests, runTests };
