// Docker execution — builds and runs the generated project container
const { execSync } = require('child_process');
const http = require('http');

const IMAGE_NAME = 'ai-factory-app';
const CONTAINER_NAME = 'ai-factory-app-run';

let useCompose = false;
let composeDir = null;

function setComposeMode(outputDir) {
  useCompose = true;
  composeDir = outputDir;
}

function buildImage(outputDir) {
  if (useCompose) {
    console.log('[Docker] Building with docker-compose...');
    execSync('docker-compose build', { cwd: outputDir, stdio: 'inherit' });
    console.log('[Docker] Images built successfully.');
  } else {
    console.log('[Docker] Building image...');
    execSync(`docker build -t ${IMAGE_NAME} .`, { cwd: outputDir, stdio: 'inherit' });
    console.log('[Docker] Image built successfully.');
  }
}

function stopContainer() {
  if (useCompose && composeDir) {
    try {
      execSync('docker-compose down -v', { cwd: composeDir, stdio: 'ignore' });
    } catch (_) {}
  } else {
    try {
      execSync(`docker rm -f ${CONTAINER_NAME}`, { stdio: 'ignore' });
    } catch (_) {}
  }
}

function runContainer() {
  stopContainer();
  if (useCompose) {
    console.log('[Docker] Starting services with docker-compose...');
    execSync('docker-compose up -d', { cwd: composeDir, stdio: 'inherit' });
    console.log('[Docker] Services running (app + MySQL) on http://localhost:3000');
  } else {
    console.log('[Docker] Starting container...');
    execSync(
      `docker run -d --name ${CONTAINER_NAME} -p 3000:3000 ${IMAGE_NAME}`,
      { stdio: 'inherit' }
    );
    console.log('[Docker] Container running on http://localhost:3000');
  }
}

function checkHealth() {
  return new Promise((resolve) => {
    const req = http.get('http://localhost:3000', (res) => {
      resolve(res.statusCode >= 200 && res.statusCode < 400);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForReady(timeoutMs = 30000) {
  console.log('[Docker] Waiting for app to be ready...');
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    // Check if container is still running
    try {
      const status = execSync(`docker inspect -f "{{.State.Running}}" ${CONTAINER_NAME}`, {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe']
      }).trim();
      if (status !== 'true') {
        const logs = getContainerLogs();
        console.log('[Docker] Container stopped unexpectedly. Logs:\n' + logs);
        throw new Error('[Docker] Container exited before becoming ready.');
      }
    } catch (err) {
      if (err.message.includes('Container exited')) throw err;
    }

    const ready = await checkHealth();
    if (ready) {
      console.log('[Docker] App is ready.');
      return true;
    }
    await sleep(1000);
  }
  throw new Error('[Docker] App did not become ready within timeout.');
}

function getContainerLogs() {
  try {
    if (useCompose && composeDir) {
      return execSync('docker-compose logs --no-color', { cwd: composeDir, encoding: 'utf-8' });
    }
    return execSync(`docker logs ${CONTAINER_NAME}`, { encoding: 'utf-8' });
  } catch (_) {
    return '';
  }
}

module.exports = { buildImage, runContainer, stopContainer, waitForReady, getContainerLogs, setComposeMode };
