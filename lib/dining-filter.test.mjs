import assert from 'node:assert/strict';
import test from 'node:test';
import { diningIsHidden } from './dining-filter.ts';
import { mealQuestion, roleQuestions } from './example-questions.ts';

const ROLES = ['current_student', 'incoming_student', 'alumni', 'staff_faculty', 'parent', 'other'];

test('the site follows the switch in the readiness of the Brain', async (t) => {
  const asked = [];
  let answer = () => Response.json({ status: 'ready', dining_filter: true });
  t.mock.method(globalThis, 'fetch', async (url) => { asked.push(url); return answer(); });
  assert.equal(await diningIsHidden('https://brain.test'), true);
  assert.deepEqual(asked, ['https://brain.test/readiness']);
  // An older Brain does not name the switch, and a broken one must not take the page down.
  for (const other of [
    () => Response.json({ status: 'ready' }),
    () => Response.json({ status: 'ready', dining_filter: false }),
    () => new Response('<html>', { status: 502 }),
    () => { throw new Error('down'); },
  ]) {
    answer = other;
    assert.equal(await diningIsHidden('https://brain.test'), false);
  }
  assert.equal(await diningIsHidden(null), false);
});

test('with the switch on, no example asks for a menu or for hours of a dining place', () => {
  const examples = [...ROLES.flatMap((role) => roleQuestions(role, true)), ...[8, 12, 18, 23].map((hour) => mealQuestion(hour, true))];
  for (const question of examples) assert.doesNotMatch(question, /menu|birch|specials|cafe hours|open rn|breakfast|dinner/i);
});

test('with the switch off, the home screen asks for the next meal', () => {
  assert.deepEqual([8, 12, 18, 23].map((hour) => mealQuestion(hour, false)), [
    "What's for breakfast at Birch today?",
    "What's for lunch at Birch today?",
    "What's for dinner at Birch tonight?",
    "What's for lunch at Birch tomorrow?",
  ]);
  assert.equal(roleQuestions('current_student', false)[0], "yo what's on the menu at birch today");
});
