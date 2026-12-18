import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit } from './audit.mts';
import { readWorkspace, decide } from './files.mts';
import { readSource, loadSources, makeReview } from './intake.mts';
import { parseView, scope } from './model.mts';
import { checks, resolve } from './resolve.mts';

const example = join(import.meta.dirname, '../examples/grants');
const query = scope('G-101', '2027-Q1', '2027-04-01');
const award = 'Grant: G-101\nPeriod: 2027-Q1\nEffective: 2027-01-01\nEvidence: award-agreement\n';
const documents = await readWorkspace(example);

test('the reviewed snapshot matches the published contract and keeps other fields of the original award', async () => {
  const expected: unknown = JSON.parse(await readFile(join(example, 'expected/G-101.json'), 'utf8'));
  const view = resolve(documents, query);
  assert.deepEqual(view, parseView(expected));
  assert.deepEqual(resolve([...documents].reverse(), query), view);
  const earlier = resolve(documents, {...query, asOf: '2027-02-28'});
  assert.equal(earlier.results[0]?.status === 'verified' && earlier.results[0].value, '2027-03-15');
  assert.equal(earlier.results.find(item => item.field === 'spent_on')?.status, 'missing');
  assert.ok(resolve(documents, {...query, period: '2027-Q2'}).results.every(item => item.status === 'missing'));
  assert.throws(() => scope('G-101', '2027-Q1', '2027-02-29'));
  assert.throws(() => parseView({...view, secret: 'other grant'}));
  assert.throws(() => parseView({...view, results: view.results.map(item => ({...item, status: 'pending'}))}));
});

test('one grant is blocked by inconsistent dates, another by spending and missing delivery evidence', async () => {
  const conflict = resolve(documents, {...query, grant: 'G-102'});
  assert.deepEqual(conflict.results[0], {field: 'report_due', status: 'conflict'});
  assert.doesNotMatch(JSON.stringify(conflict), /g101-|2027-04-22|2027-04-30/);
  const family = resolve(documents, {...query, grant: 'G-103'});
  assert.equal(checks(family).filter(item => item.startsWith('Flag')).length, 2);
  assert.deepEqual(family.results.find(item => item.field === 'delivered'), {field: 'delivered', status: 'missing'});
  const actual: unknown = JSON.parse(await readFile(join(example, 'responses/G-103-abstain.json'), 'utf8'));
  assert.equal(audit(family, actual).summary.abstained, 1);
});

test('suggestions require an exact passage, a valid type, and human approval', async () => {
  const text = award + 'The approved costs total 2,500 dollars.';
  const suggestion = {line: 5, field: 'award_usd', value: '2500'};
  const doc = await readSource('grant.md', text, [suggestion]);
  assert.equal(doc.facts[0]?.suggested, true);
  assert.deepEqual(resolve([doc], query).results[2], {field: 'award_usd', status: 'pending'});
  await assert.rejects(readSource('grant.md', text, [{...suggestion, value: '500'}]), /must quote/);
  await assert.rejects(readSource('grant.md', text, [{...suggestion, line: 1}]), /unmapped/);
  await assert.rejects(readSource('grant.md', award + 'Spent USD: 200'), /misplaced/);
  await assert.rejects(makeReview(doc, ' ', 'approve'), /reviewer/);
});

test('reviewed fields retain their original quote across equivalent dates and currency', async () => {
  const a = await readSource('a.md', award + '- Deadline: March 15, 2027\nAward USD: 1000.00\nRestricted use: Fund supports books');
  const b = await readSource('b.md', award + 'Reporting deadline: 2027-03-15\nAward USD: 1000');
  for (const s of [a, b]) s.review = await makeReview(s, 'Reviewer', 'approve');
  assert.equal(a.facts[0]?.quote, '- Deadline: March 15, 2027');
  assert.equal(a.facts[1]?.value, '1000');
  assert.equal(a.facts[2]?.value, 'Fund supports books');
  assert.deepEqual(resolve([a, b], query).results.slice(0, 3).map(item => item.status), ['verified','verified','verified']);
  assert.equal((await readSource('a.md', award + 'The rent is due 2027-06-01.')).facts.length, 0);
  await assert.rejects(readSource('a.md', award + 'Deadline: 2027-02-29'), /invalid/);
});

test('amendments cannot cross grants, periods or time order', async () => {
  const amendment = award.replace('01-01','02-01') + 'Amends: original.md\nDeadline: 2027-04-15';
  for (const bad of [amendment.replace('G-101','G-102'), amendment.replace('Q1','Q2'),
    amendment.replace('02-01','01-01'), amendment.replace('original.md','absent.md')]) {
    await assert.rejects(loadSources(['sources/original.md', 'sources/extension.md'], async path =>
      path.endsWith('original.md') ? award + 'Deadline: 2027-03-15' : bad), /Invalid amendment/);
  }
});

test('approval is exclusive and repeatable, rejected revisions preserve prior terms, altered evidence fails closed', async t => {
  const dir = await mkdtemp(join(import.meta.dirname, '.grant-test-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  await cp(join(example, 'sources'), join(dir, 'sources'), {recursive: true});
  const docs = await readWorkspace(dir);
  const original = docs.find(item => item.name === 'g101-award.md');
  const update = docs.find(item => item.name === 'g101-amendment.md');
  assert.ok(original && update);
  await decide(dir, original, 'Finance lead', 'approve');
  assert.deepEqual(resolve(await readWorkspace(dir), query).results[0], {field: 'report_due', status: 'pending'});
  const concurrent = await Promise.allSettled(['Alex', 'Casey'].map(name => decide(dir, update, name, 'reject')));
  assert.equal(concurrent.filter(item => item.status === 'fulfilled').length, 1);
  const reviewed = await readWorkspace(dir);
  const rejected = reviewed.find(item => item.name === update.name);
  assert.ok(rejected?.review);
  assert.deepEqual(await decide(dir, rejected, rejected.review.reviewer, 'reject'), rejected.review);
  const date = resolve(reviewed, query).results[0];
  assert.equal(date?.status === 'verified' && date.value, '2027-03-15');
  await writeFile(join(dir, 'sources', original.name), award + 'Deadline: 2027-05-01');
  await assert.rejects(readWorkspace(dir), /no longer matches/);
});

test('CLI reports failed checks separately from execution errors', () => {
  for (const [sample, code] of [['outdated', 2], ['corrected', 0], ['absent', 1]] as const) {
    const result = spawnSync(process.execPath, [join(import.meta.dirname, 'cli.mts'), 'audit', example,
      query.grant, query.period, query.asOf, join(example, 'responses/G-101-' + sample + '.json')], {encoding:'utf8'});
    assert.equal(result.status, code, result.stderr);
    if (sample === 'outdated') assert.match(result.stdout, /"failed": 3/);
    if (sample === 'corrected') assert.match(result.stdout, /"passed": true/);
  }
});
