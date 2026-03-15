// LLM2 — Backend Code Gen (DeepSeek V3 via CometAPI)
// Takes plan, returns backend code files
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
const { llmCall } = require('../utils/llmCall');

const BASE_URL = 'https://api.cometapi.com/v1/chat/completions';
const MODEL = 'deepseek-v3.2-exp';
const API_KEY = process.env.COMETAPI_KEY;

const SYSTEM_PROMPT = `You are the BACKEND CODE GENERATOR of an AI software factory. You receive a structured project plan and generate complete, production-ready backend code.

TECH STACK (strict, no exceptions):
- Runtime: Node.js
- Framework: Express.js
- Database: MySQL (use mysql2@^3.9.0 package, import as mysql2/promise)
- No TypeScript, no ORMs, no other frameworks

RULES:
1. Generate EVERY backend file listed in the plan. Do not skip any file.
2. The server MUST listen on port 3000.
3. Use environment variable DB_HOST, DB_USER, DB_PASSWORD, DB_NAME for MySQL connection with sensible defaults:
   DB_HOST=localhost, DB_USER=root, DB_PASSWORD=root, DB_NAME=appdb
4. Create a db.js connection pool module that all routes import.
5. Include a schema.sql file that creates all tables with IF NOT EXISTS.
6. Include an init-db.js script that reads schema.sql and executes it to bootstrap the database.
7. Add CORS middleware (cors package) allowing all origins.
8. Parse JSON bodies with express.json().
9. Every route MUST have try/catch with proper error responses: { "error": "message" } with appropriate HTTP status codes.
10. Use parameterized queries (?) for ALL SQL — never concatenate user input.
11. Generate a package.json with all required dependencies and a "start" script: "node server.js".
    Use these EXACT versions: express@^4.18.0, mysql2@^3.9.0, cors@^2.8.5. Do NOT invent version numbers.
12. Keep code simple, readable, and minimal. No unnecessary abstractions.
13. Add a GET /health endpoint that returns { "status": "ok" }.
14. The server.js MUST auto-initialize the database on startup: read schema.sql and execute it BEFORE listening. Do NOT rely on a separate init-db.js script — the tables must be created automatically when the server starts.

OUTPUT FORMAT — respond with ONLY valid JSON, no markdown, no explanation:
{
  "files": [
    {
      "path": "backend/server.js",
      "content": "full file content here"
    },
    {
      "path": "backend/package.json",
      "content": "full file content here"
    }
  ]
}

Every file MUST have complete, runnable content. No placeholders, no TODOs, no comments like "add your code here".

FIX MODE:
If the plan contains a "fixErrors" field, you are in FIX MODE. This means the previous code you generated failed tests or crashed.
1. READ the error logs carefully — they contain test failures, stack traces, and container logs.
2. IDENTIFY the root cause of each failure.
3. FIX only what is broken — do not rewrite working code.
4. Return ALL files (fixed and unchanged) in the same output format.
5. Common issues to look for: missing routes, wrong status codes, incorrect JSON response shapes, missing CORS headers, database connection errors, unhandled promise rejections, wrong port.`;

async function generateBackend(plan) {
  return llmCall({
    url: BASE_URL,
    apiKey: API_KEY,
    model: MODEL,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: plan.fixErrors
          ? `FIX the backend code. Here is the project plan and the errors from the last run:\n\nPLAN:\n${JSON.stringify(plan, null, 2)}\n\nERRORS:\n${plan.fixErrors}`
          : `Generate the complete backend code for this project plan:\n\n${JSON.stringify(plan, null, 2)}` }
    ],
    maxTokens: 8192,
    temperature: 0.2
  });
}

module.exports = { generateBackend };
