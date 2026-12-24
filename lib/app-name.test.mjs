import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { APP_NAME } from './app-name.ts';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the installed app has the same name as the pages', () => {
  const manifest = JSON.parse(read('public/manifest.json'));
  assert.equal(manifest.short_name, APP_NAME);
  assert.ok(manifest.name.startsWith(`${APP_NAME} `));
});

test('no other file writes the name itself', () => {
  const code = ['app', 'components', 'lib'].flatMap((folder) =>
    readdirSync(new URL(`../${folder}`, import.meta.url), { recursive: true }).map((file) => `${folder}/${file}`));
  // The list of versions tells the past, with the name of that day.
  const holds = code.filter((path) => /\.tsx?$/.test(path) && path !== 'lib/versions.ts' && read(path).includes(APP_NAME));
  assert.deepEqual(holds, ['lib/app-name.ts']);
});
