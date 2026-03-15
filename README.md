# AI Multi-LLM Pipeline

An AI Software Factory that generates fully functional web applications from a single prompt — using multiple specialized language models working together.

```
User Prompt → Planner → Code Gen → Review → Docker → Tests → Fix Loop
```

## How It Works

Each stage of the pipeline uses a different AI model optimized for that task:

| Stage | Model | Role |
|-------|-------|------|
| **Planner** | DeepSeek V3 | Designs project architecture and file structure |
| **Backend Code Gen** | DeepSeek V3 | Generates Node.js + Express + MySQL backend |
| **Frontend Code Gen** | Gemini 2.5 Flash | Generates HTML + CSS + JS frontend |
| **Code Review** | GPT-5 Nano | Reviews code for bugs, security issues, and mismatches |
| **Test Generation** | Mistral Medium | Generates Playwright end-to-end tests |

The pipeline automatically decides if a backend is needed. Simple apps (calculators, landing pages) get frontend-only generation. Complex apps (todo lists, dashboards with data) get full-stack generation.

## Pipeline Flow

```
1. Planner analyzes the prompt and creates a structured plan
2. Code generators run in parallel (backend + frontend) or frontend-only
3. Reviewer checks all code for bugs and fixes them
4. Files are written to outputs/ and a Dockerfile is generated
5. Docker builds and runs the app
6. Playwright tests are generated and executed
7. If tests fail → errors are sent back to code generators → rebuild → retest (max 3 retries)
```

## Requirements

- **Node.js** (v18+)
- **Docker** (running)

## Setup

```bash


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
# Full pipeline (plan → generate → review → build → test → fix)
node src/pipeline.js "Build a todo app with add, complete, and delete functionality"

# Fast mode (skip review and tests — just plan, generate, build)
node src/pipeline.js "Build a calculator" --fast
```

The generated app will be:
- Written to `outputs/`
- Running in Docker at `http://localhost:3000`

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
  execution/
    docker.js          # Docker build, run, health check
    testRunner.js      # Playwright install and test execution
  utils/
    fileWriter.js      # File output, path normalization, Dockerfile generation
outputs/               # Generated app files (gitignored)
```

## Tech Stack Generated

The pipeline generates apps using:
- **Backend**: Node.js + Express.js + MySQL
- **Frontend**: HTML5 + CSS3 + Vanilla JavaScript
- **Container**: Docker
- **Tests**: Playwright

## License

MIT
