import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, process.env.DEMO_OUTPUT ?? 'assets/demo.gif');
const port = Number(process.env.DEMO_PORT ?? 4173);
const baseUrl = `http://127.0.0.1:${port}`;
const videoDir = mkdtempSync(join(tmpdir(), 'micro-city-video-'));
let server;

async function waitForServer(url, timeoutMs = 30_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`App did not start at ${url}`);
}

async function recordSequence(page) {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.locator('canvas').waitFor();
  await page.waitForTimeout(800);
  await page.selectOption('[data-weather-select]', 'rain');
  await page.locator('#time').evaluate((element) => {
    element.value = '18.4';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#density').evaluate((element) => {
    element.value = '48';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(2_200);
  await page.selectOption('[data-weather-select]', 'storm');
  await page.waitForTimeout(1_200);
  await page.selectOption('[data-weather-select]', 'snow');
  await page.locator('#time').evaluate((element) => {
    element.value = '22.2';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.waitForTimeout(1_800);
}

function makeGif(videoPath) {
  execFileSync('ffmpeg', [
    '-y', '-ss', '0.5', '-i', videoPath,
    '-vf', 'fps=24,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=160[p];[s1][p]paletteuse',
    '-loop', '0', output,
  ], { stdio: 'inherit' });
}

try {
  server = spawn('npm', ['run', 'dev', '--', '--port', String(port)], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  server.stdout.on('data', (chunk) => process.stdout.write(chunk));
  server.stderr.on('data', (chunk) => process.stderr.write(chunk));
  await waitForServer(baseUrl);

  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const video = page.video();
  await recordSequence(page);
  await page.close();
  await context.close();
  const videoPath = await video.path();
  await browser.close();
  makeGif(videoPath);
  console.log(`Recorded ${output}`);
} finally {
  server?.kill('SIGTERM');
  rmSync(videoDir, { recursive: true, force: true });
}
