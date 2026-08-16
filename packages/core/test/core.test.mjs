import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
  AssetStore,
  EngineRegistry,
  HtmlVideoError,
  ProjectStore,
  resolveMinimaxCredentials,
} from '../dist/index.js';

test('EngineRegistry registers, lists, and rejects unknown engines', () => {
  const registry = new EngineRegistry();
  const adapter = { id: 'hyperframes' };
  registry.register(adapter);

  assert.equal(registry.has('hyperframes'), true);
  assert.equal(registry.get('hyperframes'), adapter);
  assert.deepEqual(registry.list(), [adapter]);
  assert.throws(
    () => registry.get('missing'),
    (error) => error instanceof HtmlVideoError && error.code === 'engine-not-registered',
  );
});

test('AssetStore persists inline data by content hash without duplication', async () => {
  const root = await mkdtemp(join(tmpdir(), 'html-video-core-assets-'));
  const store = new AssetStore({ projectRoot: root });

  const first = await store.addInlineAsset('project-1', '{"ok":true}', 'data');
  const second = await store.addInlineAsset('project-1', '{"ok":true}', 'data');

  assert.equal(first.id, second.id);
  assert.equal(first.path, second.path);
  assert.equal(first.metadata.mimeType, 'application/json');
  assert.equal(await readFile(first.path, 'utf8'), '{"ok":true}');
});

test('ProjectStore round-trips and removes a project', async () => {
  const root = await mkdtemp(join(tmpdir(), 'html-video-core-project-'));
  const store = new ProjectStore(root);
  const project = {
    id: 'project-1',
    name: 'Core regression',
    createdAt: '2026-08-16T00:00:00.000Z',
    updatedAt: '2026-08-16T00:00:00.000Z',
    frames: [],
  };

  await store.save(project);
  assert.equal((await store.load(project.id)).name, project.name);
  assert.equal((await store.list()).length, 1);
  await store.remove(project.id);
  await assert.rejects(
    store.load(project.id),
    (error) => error instanceof HtmlVideoError && error.code === 'project-not-found',
  );
});

test('MiniMax credentials stay optional and normalize the configured base URL', () => {
  assert.equal(resolveMinimaxCredentials({}), null);
  assert.deepEqual(
    resolveMinimaxCredentials({
      MINIMAX_API_KEY: '  local-test-key  ',
      MINIMAX_BASE_URL: 'https://example.invalid/v1/',
    }),
    { apiKey: 'local-test-key', baseUrl: 'https://example.invalid/v1' },
  );
});
