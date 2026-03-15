# AI Multi-LLM Pipeline

An AI Software Factory that generates fully functional web applications from a single prompt — using 5 free AI models working together in an automated pipeline.

```
User Prompt → Planner → Code Gen → Review → Docker → Tests → Fix Loop
```

## How It Works

Each stage of the pipeline uses a different AI model optimized for that task:

| Stage | Model | Provider | Role |
|-------|-------|----------|------|
| **Planner** | DeepSeek V3 | CometAPI | Designs project architecture and file structure |
| **Backend Code Gen** | DeepSeek V3 | CometAPI | Generates Node.js + Express + MySQL backend |
| **Frontend Code Gen** | Gemini 2.5 Flash | CometAPI | Generates HTML + CSS + JS frontend |
| **Code Review** | GPT-5 Nano | CometAPI | Reviews code for bugs, security issues, and mismatches |
| **Test Generation** | Mistral Medium | Mistral AI | Generates Playwright end-to-end tests |

The pipeline automatically decides if a backend is needed. Simple apps (calculators, landing pages) get frontend-only generation. Complex apps (todo lists, dashboards with data) get full-stack with MySQL.

## Pipeline Flow

```
1. Planner analyzes the prompt and creates a structured plan
2. Code generators run in parallel (backend + frontend) or frontend-only
3. Reviewer checks all code for bugs and fixes them
4. Files are written to outputs/ with Dockerfile (or docker-compose.yml for backend apps)
5. Docker builds and runs the app (with MySQL if needed)
6. Playwright tests are generated and executed
7. If tests fail → errors sent back to code generators → rebuild → retest (max 3 retries)
```

## Features

- **Multi-Model Architecture** — 5 specialized AI models, each optimized for its role
- **Parallel Code Generation** — backend and frontend generate simultaneously
- **Auto Backend Detection** — skips backend when unnecessary (pure frontend apps)
- **Docker Compose** — auto-generates `docker-compose.yml` with MySQL for backend apps
- **Automated Code Review** — separate AI reviews and fixes code before execution
- **Self-Correction Loop** — if tests fail, errors are fed back to generators for auto-fix (up to 3 retries)
- **Containerized Execution** — every generated app runs in Docker
- **API Error Handling** — timeout, retry with exponential backoff on all LLM calls
- **Fast Mode** — skip review and tests with `--fast` flag for quick prototyping

## Requirements

- **Node.js** (v18+)
- **Docker** (running)

## Setup

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/multi-llm-pipeline.git
cd multi-llm-pipeline

# Install dependencies
npm install

# Add your API keys
cp .env.example .env
# Edit .env with your keys
```

### API Keys Needed

| Key | Provider | Used For |
|-----|----------|----------|
| `COMETAPI_KEY` | [CometAPI](https://api.cometapi.com) | DeepSeek V3, Gemini Flash, GPT-5 Nano |
| `MISTRAL_KEY` | [Mistral AI](https://console.mistral.ai) | Mistral Medium (test generation) |

## Usage

```bash
# Full pipeline (plan → generate → review → build → test → fix loop)
node src/pipeline.js "Build a todo app with add, complete, and delete functionality"

# Fast mode (skip review and tests — just plan, generate, build)
node src/pipeline.js "Build a calculator" --fast
```

The generated app will be:
- Written to `outputs/`
- Running in Docker at `http://localhost:3000`
- MySQL available at `localhost:3306` (for backend apps)

## Project Structure

```
src/
  pipeline.js          # Main orchestrator — chains all stages together
  llms/
    llm1.js            # Planner (DeepSeek V3)
    llm2.js            # Backend Code Gen (DeepSeek V3)
    llm3.js            # Frontend Code Gen (Gemini Flash)
    llm4.js            # Code Reviewer (GPT-5 Nano)
    llm5.js            # Test Generator (Mistral Medium)
    llm6.js            # GPT-5 Nano config (shared with llm4)
  execution/
    docker.js          # Docker/Compose build, run, health check, logs
    testRunner.js      # Playwright install and test execution
  utils/
    fileWriter.js      # File output, path normalization, Dockerfile/Compose generation
    llmCall.js         # Shared API caller with timeout, retry, and error handling
outputs/               # Generated app files (gitignored)
```

## Tech Stack

**Pipeline:** Node.js

**Generated apps use:**
- **Backend**: Node.js + Express.js + MySQL (mysql2)
- **Frontend**: HTML5 + CSS3 + Vanilla JavaScript
- **Container**: Docker / Docker Compose
- **Tests**: Playwright (Chromium)

## License

MIT
