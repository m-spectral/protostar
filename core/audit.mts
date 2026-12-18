import { isField, record, type Field, type GrantView } from './model.mts';

type Verdict = 'supported' | 'correct_abstention' | 'omitted' | 'unsupported'
  | 'unanswered' | 'wrong_value' | 'wrong_citation';

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && !/[\r\n]/.test(value);
}

export function audit(view: GrantView, input: unknown) {
  const { grant, period, asOf } = view;
  const keys = ['grant', 'period', 'asOf', 'agent', 'version', 'answers'];
  if (!record(input) || Object.keys(input).some(key => !keys.includes(key))) {
    throw Error('Expected a grant audit submission with only the documented fields.');
  }
  if (input.grant !== grant || input.period !== period || input.asOf !== asOf) {
    throw Error('Submission must match the requested grant, period and asOf date.');
  }
  if (!isText(input.agent) || !isText(input.version) || !Array.isArray(input.answers)) {
    throw Error('Supply an agent name, version and answers array.');
  }

  const entries: unknown[] = input.answers;
  const answers = new Map<Field, { value: string | null; citation: string | null }>();
  for (const entry of entries) {
    if (!record(entry) || Object.keys(entry).length !== 3) {
      throw Error('Each answer requires exactly field, value and citation.');
    }
    const { field, value, citation } = entry;
    if (!isField(field)) throw Error('Unknown grant field.');
    if (answers.has(field)) throw Error('Duplicate answer for ' + field);
    if ((value !== null && !isText(value)) || (citation !== null && !isText(citation)) ||
        (value === null && citation !== null)) {
      throw Error('Use nonempty text or null. Abstentions require two nulls.');
    }
    answers.set(field, { value, citation });
  }

  const findings = view.results.map(result => {
    const { field, status } = result;
    const answer = answers.get(field);
    const actual = answer?.value ?? null;
    const citation = answer?.citation ?? null;
    const expected = status === 'verified' ? result.value : null;
    const expectedCitation = status === 'verified' ? result.citation : null;
    let verdict: Verdict;
    if (!answer) verdict = 'omitted';
    else if (status !== 'verified') verdict = actual === null ? 'correct_abstention' : 'unsupported';
    else if (actual === null) verdict = 'unanswered';
    else if (actual !== expected) verdict = 'wrong_value';
    else if (citation !== expectedCitation) verdict = 'wrong_citation';
    else verdict = 'supported';
    return { field, status, verdict, expected, expectedCitation, actual, citation };
  });

  const total = findings.length;
  const supported = findings.filter(item => item.verdict === 'supported').length;
  const abstained = findings.filter(item => item.verdict === 'correct_abstention').length;
  const correct = supported + abstained;
  const summary = { total, correct, supported, abstained, failed: total - correct };
  return { grant, period, asOf, agent: input.agent, version: input.version, passed: correct === total, summary, findings };
}
