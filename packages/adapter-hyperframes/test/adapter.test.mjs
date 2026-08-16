import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import adapter from '../dist/index.js';

test('adapter exposes the declared Hyperframes production capabilities', () => {
  assert.equal(adapter.id, 'hyperframes');
  assert.equal(adapter.capabilities.maxResolution.width, 3840);
  assert.equal(adapter.capabilities.outputFormats.includes('mp4'), true);
  assert.equal(adapter.capabilities.renderTarget.includes('local-chromium'), true);
});

test('validate accepts an existing Hyperframes source and rejects engine mismatch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'html-video-hyperframes-validate-'));
  const sourcePath = join(root, 'frame.html');
  await writeFile(sourcePath, '<!doctype html><body>ok</body>', 'utf8');

  assert.equal(adapter.validate({ engine: 'hyperframes', sourcePath }).ok, true);
  const mismatch = adapter.validate({ engine: 'remotion', sourcePath });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.errors[0]?.code, 'engine-mismatch');
});

test('renderToHtml injects variables and escapes poster text', async () => {
  const root = await mkdtemp(join(tmpdir(), 'html-video-hyperframes-preview-'));
  const sourcePath = join(root, 'frame.html');
  const workDir = join(root, 'output');
  await writeFile(sourcePath, '<!doctype html><body><main>frame</main></body>', 'utf8');

  const output = await adapter.renderToHtml(
    {
      template: { id: 'safe-preview', engine: 'hyperframes', sourcePath },
      variables: { title: '<Safety & UX>' },
      config: {
        duration: 3,
        resolution: { width: 1920, height: 1080 },
        fps: 60,
        outputPath: join(root, 'unused.mp4'),
      },
    },
    { workDir },
  );

  assert.equal(output.durationSec, 3);
  assert.match(await readFile(output.htmlPath, 'utf8'), /window\.__HV_DURATION__ = 3/);
  assert.match(await readFile(output.posterPath, 'utf8'), /&lt;Safety &amp; UX&gt;/);
});
