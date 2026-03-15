// Utility — writes generated files to the output directory
const fs = require('fs');
const path = require('path');

function normalizeFilePath(filePath, needsBackend) {
  // If path already starts with backend/ or frontend/ or tests/, keep it
  if (/^(backend|frontend|tests)\//.test(filePath)) return filePath;

  // Determine folder by file extension and context
  const ext = path.extname(filePath).toLowerCase();
  const frontendExts = ['.html', '.css'];
  const name = path.basename(filePath).toLowerCase();

  // Known backend files
  if (name === 'server.js' || name === 'db.js' || name === 'init-db.js' || name === 'schema.sql') {
    return `backend/${filePath}`;
  }
  if (name === 'package.json' && needsBackend) return `backend/${filePath}`;

  // Frontend files
  if (frontendExts.includes(ext)) return `frontend/${filePath}`;

  // JS files that aren't backend-specific go to frontend when no backend
  if (ext === '.js' && !needsBackend) return `frontend/${filePath}`;

  // Default: put in frontend
  return `frontend/${filePath}`;
}

function writeFiles(outputDir, files, needsBackend) {
  const written = [];
  for (const file of files) {
    const normalized = needsBackend !== undefined ? normalizeFilePath(file.path, needsBackend) : file.path;
    const fullPath = path.join(outputDir, normalized);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.content, 'utf-8');
    written.push(normalized);
  }
  return written;
}

function generateDockerfile(outputDir, needsBackend) {
  let dockerfile;

  if (needsBackend) {
    dockerfile = `FROM node:20-alpine

WORKDIR /app

COPY backend/package*.json ./backend/
RUN cd backend && npm install

COPY backend/ ./backend/
COPY frontend/ ./frontend/

EXPOSE 3000

CMD ["node", "backend/server.js"]
`;
  } else {
    // Static frontend only — use a simple http server
    dockerfile = `FROM node:20-alpine

WORKDIR /app

RUN npm init -y && npm install serve

COPY frontend/ ./frontend/

EXPOSE 3000

CMD ["npx", "serve", "frontend", "-l", "3000", "-s"]
`;
  }

  const dockerPath = path.join(outputDir, 'Dockerfile');
  fs.writeFileSync(dockerPath, dockerfile, 'utf-8');
  return dockerPath;
}

function generateDockerCompose(outputDir) {
  const compose = `services:
  db:
    image: mysql:8.0
    restart: unless-stopped
    environment:
      MYSQL_ROOT_PASSWORD: root
      MYSQL_DATABASE: appdb
    ports:
      - "3306:3306"
    volumes:
      - db_data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 5s
      timeout: 5s
      retries: 10

  app:
    build: .
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      DB_HOST: db
      DB_USER: root
      DB_PASSWORD: root
      DB_NAME: appdb
    depends_on:
      db:
        condition: service_healthy

volumes:
  db_data:
`;

  const composePath = path.join(outputDir, 'docker-compose.yml');
  fs.writeFileSync(composePath, compose, 'utf-8');
  return composePath;
}

function cleanOutput(outputDir) {
  if (fs.existsSync(outputDir)) {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
  fs.mkdirSync(outputDir, { recursive: true });
}

module.exports = { writeFiles, generateDockerfile, generateDockerCompose, cleanOutput };
