import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERDICTS, answeredCount, byType, createProductApi, productMessage, safeLinks, tally } from '../src/lib/productReview.js';
import { ROUTE_PATHS } from '../src/lib/routes.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const client = (result, calls = []) => ({ calls, rpc: async (name, args) => (calls.push([name, args]), result) });

test('reads are null while the migration is not live, and other errors surface', async () => {
  const missing = createProductApi(client({ error: { code: 'PGRST202', message: 'x' }, status: 404 }));
  assert.equal(await missing.list(), null);
  assert.equal(await missing.adminList(), null);
  await assert.rejects(missing.save('1', { verdict: 'list', note: '' }));
  const refused = createProductApi(client({ error: { code: 'P0001', message: 'not a reviewer' }, status: 400 }));
  await assert.rejects(refused.list(), /approved Eiger reviewers/);
});

test('save sends empty values as null, so clearing an answer removes it', async () => {
  const c = client({ data: null });
  await createProductApi(c).save('1', { verdict: null, note: '  ' });
  await createProductApi(c).save('1', { verdict: 'warn', note: ' hi ' });
  assert.deepEqual(c.calls, [
    ['save_product_answer', { p_item_id: '1', p_verdict: null, p_note: null }],
    ['save_product_answer', { p_item_id: '1', p_verdict: 'warn', p_note: 'hi' }],
  ]);
});

test('only a verdict counts as answered', () => {
  assert.equal(answeredCount([{ verdict: 'list' }, { verdict: null, note: 'x' }, {}]), 1);
  assert.equal(answeredCount(null), 0);
});

test('groups keep the server order', () => {
  const g = byType([{ id: 1, item_type: 'b', type_name: 'B' }, { id: 2, item_type: 'a', type_name: 'A' }, { id: 3, item_type: 'b', type_name: 'B' }]);
  assert.deepEqual(g.map((x) => [x.name, x.items.map((i) => i.id)]), [['B', [1, 3]], ['A', [2]]]);
});

test('only https links reach the page', () => {
  assert.deepEqual(safeLinks([['Shop', 'https://a.co/x'], ['Bad', 'javascript:alert(1)'], ['Plain', 'http://a.co'], ['Broken', 'nope'], ['', 'https://a.co']]), [['Shop', 'https://a.co/x']]);
  assert.deepEqual(safeLinks(null), []);
});

test('tally follows the button order and skips zeros', () => {
  assert.deepEqual(tally([{ verdict: 'unsure' }, { verdict: 'list' }, { verdict: 'list' }, { verdict: null }]), [['Yes, list it', 2], ['Not sure', 1]]);
  assert.equal(VERDICTS.length, 4);
});

test('server refusals read as plain copy', () => {
  assert.match(productMessage('this product is closed for review'), /was not saved/);
  assert.equal(productMessage('something new'), 'something new');
});

test('the page is routed, gated and renders notes as text', () => {
  assert.ok(ROUTE_PATHS.includes('/review/products'));
  assert.match(read('src/App.jsx'), /path="products" element={<ReviewProducts \/>}/);
  assert.match(read('src/pages/review/ReviewProducts.jsx'), /<RequireReviewer>/);
  for (const f of ['ReviewProducts', 'ReviewProductAnswers']) assert.doesNotMatch(read(`src/pages/review/${f}.jsx`), /dangerouslySetInnerHTML|innerHTML/);
});
