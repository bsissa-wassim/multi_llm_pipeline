// Main Pipeline Orchestrator
// User Prompt → Plan → Code Gen → Review → Build → Docker → Tests → Fix Loop
const path = require('path');
const { plan } = require('./llms/llm1');
const { generateBackend } = require('./llms/llm2');
const { generateFrontend } = require('./llms/llm3');
const { review } = require('./llms/llm4');
const { generateTests } = require('./llms/llm5');
const { writeFiles, generateDockerfile, generateDockerCompose, cleanOutput } = require('./utils/fileWriter');
const { buildImage, runContainer, stopContainer, waitForReady, getContainerLogs, setComposeMode } = require('./execution/docker');
const { installTests, runTests } = require('./execution/testRunner');

const OUTPUT_DIR = path.resolve(__dirname, '..', 'outputs');
const MAX_FIX_RETRIES = 3;

async function run(userPrompt) {
  console.log('='.repeat(60));
  console.log('AI SOFTWARE FACTORY');
  console.log('='.repeat(60));
  console.log(`\nPrompt: "${userPrompt}"\n`);

  // ── Step 1: Planning ──
  console.log('[Step 1/6] Planning project architecture...');
  const projectPlan = await plan(userPrompt);
  console.log(`Project: ${projectPlan.projectName}`);
  console.log(`Needs backend: ${projectPlan.needsBackend}`);
  console.log(`Files planned: ${projectPlan.files.length}`);

  // ── Step 2: Code Generation ──
  let backendResult = null;
  let frontendResult = null;

  if (projectPlan.needsBackend) {
    console.log('\n[Step 2/6] Generating code (backend + frontend in parallel)...');
    [backendResult, frontendResult] = await Promise.all([
      generateBackend(projectPlan),
      generateFrontend(projectPlan)
    ]);
    console.log(`Backend files: ${backendResult.files.length}`);
    console.log(`Frontend files: ${frontendResult.files.length}`);
  } else {
    console.log('\n[Step 2/6] Generating frontend code (no backend needed)...');
    frontendResult = await generateFrontend(projectPlan);
    console.log(`Frontend files: ${frontendResult.files.length}`);
  }

  // ── Step 3: Code Review ──
  let allFiles = [];
  if (backendResult && backendResult.files) allFiles.push(...backendResult.files);
  if (frontendResult && frontendResult.files) allFiles.push(...frontendResult.files);

  if (!FAST_MODE) {
    console.log('\n[Step 3/6] Reviewing code for issues...');
    const reviewResult = await review(projectPlan, backendResult, frontendResult);
    const issueCount = reviewResult.issues ? reviewResult.issues.length : 0;
    console.log(`Issues found: ${issueCount}`);
    if (reviewResult.issues) {
      for (const issue of reviewResult.issues) {
        console.log(`  [${issue.severity}] ${issue.file}: ${issue.description}`);
      }
    }
    allFiles = reviewResult.files;
  } else {
    console.log('\n[Step 3/6] Skipping code review (--fast mode)');
  }

  // ── Step 4: Build Project ──
  console.log('\n[Step 4/6] Writing project files to disk...');
  cleanOutput(OUTPUT_DIR);
  const writtenFiles = writeFiles(OUTPUT_DIR, allFiles, projectPlan.needsBackend);
  generateDockerfile(OUTPUT_DIR, projectPlan.needsBackend);
  if (projectPlan.needsBackend) {
    generateDockerCompose(OUTPUT_DIR);
    setComposeMode(OUTPUT_DIR);
    console.log('Docker Compose: enabled (app + MySQL)');
  }
  console.log(`Files written: ${writtenFiles.length}`);
  writtenFiles.forEach(f => console.log(`  → ${f}`));

  // ── Step 5: Docker Build + Run ──
  console.log('\n[Step 5/6] Building and running Docker container...');
  buildImage(OUTPUT_DIR);
  runContainer();
  await waitForReady();

  // ── Step 6: Generate and Run Tests ──
  if (!FAST_MODE) {
    console.log('\n[Step 6/6] Generating and running tests...');
    const testResult = await generateTests(allFiles);
    writeFiles(OUTPUT_DIR, testResult.files);
    installTests(OUTPUT_DIR);
    let testRun = runTests(OUTPUT_DIR);

    // ── Fix Loop ──
    let retries = 0;
    while (!testRun.passed && retries < MAX_FIX_RETRIES) {
      retries++;
      console.log(`\n[Fix Loop] Attempt ${retries}/${MAX_FIX_RETRIES}...`);

      const containerLogs = getContainerLogs();
      const errorContext = `TEST FAILURES:\n${testRun.output}\n\nCONTAINER LOGS:\n${containerLogs}`;

      // Send errors back to code generators for fixing
      console.log('[Fix Loop] Sending errors to code generators...');
      if (projectPlan.needsBackend) {
        [backendResult, frontendResult] = await Promise.all([
          generateBackend({ ...projectPlan, fixErrors: errorContext }),
          generateFrontend({ ...projectPlan, fixErrors: errorContext })
        ]);
      } else {
        frontendResult = await generateFrontend({ ...projectPlan, fixErrors: errorContext });
      }

      // Re-review
      console.log('[Fix Loop] Re-reviewing fixed code...');
      const reviewResult = await review(projectPlan, backendResult, frontendResult);

      // Rebuild
      console.log('[Fix Loop] Rebuilding project...');
      cleanOutput(OUTPUT_DIR);
      writeFiles(OUTPUT_DIR, reviewResult.files, projectPlan.needsBackend);
      generateDockerfile(OUTPUT_DIR, projectPlan.needsBackend);
      if (projectPlan.needsBackend) generateDockerCompose(OUTPUT_DIR);

      stopContainer();
      buildImage(OUTPUT_DIR);
      runContainer();
      await waitForReady();

      // Re-generate and re-run tests
      const newTests = await generateTests(reviewResult.files);
      writeFiles(OUTPUT_DIR, newTests.files);
      installTests(OUTPUT_DIR);
      testRun = runTests(OUTPUT_DIR);
    }

    // ── Done ──
    console.log('\n' + '='.repeat(60));
    if (testRun.passed) {
      console.log('SUCCESS — Application built and all tests passed!');
      console.log('App running at http://localhost:3000');
    } else {
      stopContainer();
      console.log(`FAILED — Tests still failing after ${MAX_FIX_RETRIES} fix attempts.`);
    }
    console.log(`Output directory: ${OUTPUT_DIR}`);
    console.log('='.repeat(60));
    return { success: testRun.passed, outputDir: OUTPUT_DIR };
  } else {
    console.log('\n[Step 6/6] Skipping tests (--fast mode)');
    console.log('\n' + '='.repeat(60));
    console.log('SUCCESS — Application built (fast mode, no review/tests).');
    console.log('App running at http://localhost:3000');
    console.log(`Output directory: ${OUTPUT_DIR}`);
    console.log('='.repeat(60));
    return { success: true, outputDir: OUTPUT_DIR };
  }
}

// Run from CLI: node src/pipeline.js "Build a todo app" [--fast]
const args = process.argv.slice(2);
const FAST_MODE = args.includes('--fast');
const userPrompt = args.filter(a => a !== '--fast').join(' ');
if (!userPrompt) {
  console.error('Usage: node src/pipeline.js "Your app description here" [--fast]');
  console.error('  --fast  Skip code review and tests');
  process.exit(1);
}

run(userPrompt).catch(err => {
  console.error('\n[FATAL]', err.message);
  stopContainer();
  process.exit(1);
});
