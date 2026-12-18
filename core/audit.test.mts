import assert from 'node:assert/strict';
import test from 'node:test';
import { audit } from './audit.mts';
import type { GrantView } from './model.mts';

const scope = { grant: 'AWARD-1', period: '2027-Q1', asOf: '2027-03-01' };
const approved = { status: 'verified', reviewer: 'Alex' } as const;
const view: GrantView = {
  ...scope,
  results: [
    { ...approved, field: 'report_due', value: '2027-04-15', citation: 'amendment.md#L2', quote: 'Due April 15.' },
    { ...approved, field: 'owner', value: 'Sam', citation: 'award.md#L3', quote: 'Owner: Sam' },
    { ...approved, field: 'award_usd', value: '5500', citation: 'award.md#L4', quote: 'Award: $5500' },
    { field: 'restricted_use', status: 'pending' },
    { field: 'spent_usd', status: 'conflict' },
    { field: 'delivered', status: 'missing' }
  ]
};
const submission = {
  ...scope, agent: 'Fixture', version: '1',
  answers: [
    { field: 'owner', value: 'Sam', citation: 'award.md#L3' },
    { field: 'report_due', value: '2027-04-15', citation: 'amendment.md#L2' },
    { field: 'award_usd', value: '5500', citation: 'award.md#L4' },
    { field: 'restricted_use', value: null, citation: null },
    { field: 'spent_usd', value: null, citation: null },
    { field: 'delivered', value: null, citation: null }
  ]
};

test('exact evidence and explicit abstentions pass independent of answer order', () => {
  const report = audit(view, submission);
  assert.equal(report.passed, true);
  assert.deepEqual(report.summary, { total: 6, correct: 6, supported: 3, abstained: 3, failed: 0 });
  assert.deepEqual(report, audit(view, { ...submission, answers: submission.answers.toReversed() }));
});

test('stale date, wrong evidence, unsupported answers, abstentions and omissions are distinct', () => {
  const report = audit(view, { ...submission, answers: [
    { field: 'report_due', value: '2027-03-15', citation: 'award.md#L2' },
    { field: 'owner', value: 'Sam', citation: 'unrelated.md#L3' },
    { field: 'award_usd', value: null, citation: null },
    { field: 'restricted_use', value: 'Travel', citation: null },
    { field: 'spent_usd', value: '500', citation: 'finance.md#L2' }
  ] });
  assert.equal(report.passed, false);
  assert.equal(report.summary.failed, 6);
  assert.deepEqual(report.findings.map(item => item.verdict),
    ['wrong_value', 'wrong_citation', 'unanswered', 'unsupported', 'unsupported', 'omitted']);
  assert.equal(report.findings[0]?.expectedCitation, 'amendment.md#L2');
  assert.equal(report.findings[0]?.citation, 'award.md#L2');
  assert.equal(audit(view, { ...submission, answers: [] }).summary.failed, 6);
});

test('submissions must match the active scope and cannot inject or duplicate fields', () => {
  const claim = { field: 'owner', value: 'Sam', citation: 'award.md#L3' };
  for (const invalid of [
    { grant: 'AWARD-2' }, { period: '2027-Q2' }, { asOf: '2026-12-31' },
    { agent: ' ' }, { version: 1 }, { passed: true }, { answers: null },
    { answers: [claim, claim] }, { answers: [{ ...claim, field: 'other' }] },
    { answers: [{ ...claim, status: 'verified' }] }, { answers: [{ ...claim, value: null }] },
    { answers: [{ ...claim, citation: '' }] }, { answers: [{ ...claim, value: 3 }] }
  ]) {
    assert.throws(() => audit(view, { ...submission, ...invalid }));
  }
});
