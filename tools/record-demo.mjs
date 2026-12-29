import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const output = resolve(process.env.DEMO_OUTPUT ?? 'assets/demo.gif');
const port = Number(process.env.DEMO_PORT ?? 4173);
const frames = mkdtempSync(join(tmpdir(), 'micro-city-sim-frames-'));
let server;
let browser;

async function recordSequence(page) {
  // A simulated clock lets slow machines capture the same interaction timing.
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:02Z'));
  await page.goto(`http://127.0.0.1:${port}/?lang=en&seed=42&time=11&weather=clear&intensity=1&density=46&speed=2`, { waitUntil: 'networkidle' });
  await page.clock.runFor(500);
  let frame = 0;
  async function capture(count) {
    for (let i = 0; i < count; i++) {
      await page.clock.runFor(100);
      await page.screenshot({ path: join(frames, `${frame++}.png`) });
    }
  }

  await capture(14);
  await page.evaluate(() => document.querySelector('[data-sky="storm"]').click());
  await capture(17);
  await page.evaluate(() => {
    document.querySelector('[data-sky="snow"]').click();
    window.__MICRO_CITY_DEMO__.setTime(20);
  });
  await capture(18);
}

try {
  server = await preview({
    configFile: 'vite.config.ts',
    preview: { host: '127.0.0.1', port, strictPort: true },
  });
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
  browser = await chromium.launch(executablePath ? { executablePath } : { channel: 'chrome' });
  const page = await browser.newPage({
    viewport: { width: 1220, height: 862 },
    acceptDownloads: true,
    reducedMotion: 'no-preference',
    locale: 'en-US',
  });
  await recordSequence(page);
  execFileSync('ffmpeg', [
    '-loglevel', 'error', '-y', '-framerate', '10', '-i', join(frames, '%d.png'),
    '-vf', 'scale=850:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=192[p];[s1][p]paletteuse=dither=bayer:bayer_scale=4',
    '-loop', '0', output,
  ], { stdio: 'inherit' });
  console.log(`Recorded ${output}`);
} finally {
  await browser?.close();
  server?.httpServer.close();
  rmSync(frames, { recursive: true, force: true });
}
