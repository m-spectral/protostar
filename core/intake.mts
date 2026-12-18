import { extract } from '../plugin/extract.cjs';
import { hash } from '../plugin/catalog.cjs';
import { isField, record, scope, validValue, type Field } from './model.mts';

const categories = {
  'award-agreement': ['report_due', 'restricted_use', 'award_usd', 'owner'],
  'finance-summary': ['spent_usd', 'spent_on'],
  'delivery-report': ['delivered']
};
const terms = new Map<string, Field>([
  ['deadline', 'report_due'], ['report due', 'report_due'], ['reporting deadline', 'report_due'],
  ['financial report deadline', 'report_due'], ['financial submission date', 'report_due'],
  ['restricted use', 'restricted_use'], ['permitted costs', 'restricted_use'],
  ['award usd', 'award_usd'], ['spent usd', 'spent_usd'], ['spent on', 'spent_on'],
  ['completed services', 'delivered'], ['delivered', 'delivered'], ['owner', 'owner'], ['report owner', 'owner'], ['responsible officer', 'owner']
]);
const headers = new Set(['grant', 'period', 'effective', 'evidence', 'amends']);
const sourceName = /^[a-z0-9][a-z0-9-]{0,79}\.md$/;

interface Fact {
  field: Field;
  value: string;
  line: number;
  quote: string;
  suggested: boolean;
}

export interface Source {
  name: string;
  grant: string;
  period: string;
  effective: string;
  evidence: string;
  amends: string[];
  facts: Fact[];
  unmapped: {line: number; quote: string}[];
  digest: string;
  review?: { reviewer: string; decision: 'approve' | 'reject'; reviewedAt: string; fingerprint: string };
}

export async function readSource(name: string, text: string, suggestions: unknown = []): Promise<Source> {
  if (!sourceName.test(name)) throw Error('Use a lowercase filename like g101-award.md.');
  if (!Array.isArray(suggestions)) throw Error('Expected a list of suggestions for ' + name);
  const metadata = new Map<string, string>();
  const unmapped: Source['unmapped'] = [];
  const facts: Fact[] = [];
  const rows: unknown[] = await extract(name, new TextEncoder().encode(text));
  for (const row of rows) {
    if (!record(row) || typeof row.predicate !== 'string' || typeof row.value !== 'string' ||
        typeof row.quote !== 'string' || typeof row.locator !== 'string') throw Error('Invalid extracted passage.');
    const line = Number(row.locator.slice(5));
    const quoted = row.quote.trim().replace(/^[-*]\s*/, '');
    const colon = quoted.indexOf(':');
    const label = colon > 0 ? quoted.slice(0, colon).trim().toLowerCase().replace(/[_-]/g, ' ') : '';
    // A labeled value can itself contain a relationship verb such as "supports".
    const explicit = headers.has(label) || terms.has(label);
    const term = explicit ? label : row.predicate.toLowerCase().trim().replace(/[_-]/g, ' ');
    const content = explicit ? quoted.slice(colon + 1).trim() : row.value.trim();
    if (headers.has(term)) {
      if (metadata.has(term)) throw Error('Duplicate ' + term + ' in ' + name);
      metadata.set(term, content);
      continue;
    }
    const field = terms.get(term);
    const otherDeadline = term === 'deadline' && !/^(?:deadline:\s+|(?:the )?financial report (?:is due |deadline is ))/i.test(quoted);
    if (!field || otherDeadline) {
      unmapped.push({line, quote: row.quote});
      continue;
    }
    let value = content;
    if (field === 'report_due') {
      const date = /^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})$/.exec(value);
      if (date) {
        const month = new Date(date[1] + ' 1, 2000 UTC').toISOString().slice(5, 7);
        value = date[3] + '-' + month + '-' + date[2]?.padStart(2, '0');
      }
    }
    facts.push({field, value, line, quote: row.quote, suggested: false});
  }
  for (const suggestion of suggestions) {
    if (!record(suggestion) || Object.keys(suggestion).length !== 3 ||
        !isField(suggestion.field) || !validValue(suggestion.field, suggestion.value)) {
      throw Error('Expected line, field and a typed value in each suggestion.');
    }
    const index = unmapped.findIndex(item => item.line === suggestion.line);
    const passage = unmapped[index];
    if (!passage) throw Error('A suggestion must refer to an unmapped passage in ' + name);
    const numeric = /^(award_usd|spent_usd|delivered)$/.test(suggestion.field);
    const tokens = passage.quote.match(/[+-]?\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
    const grounded = numeric ? tokens.some(token => token.replaceAll(',', '') === suggestion.value)
      : passage.quote.includes(suggestion.value);
    if (!grounded) {
      throw Error('A suggestion must quote an unmapped passage in ' + name);
    }
    facts.push({...passage, field: suggestion.field, value: suggestion.value, suggested: true});
    unmapped.splice(index, 1);
  }
  const { grant, period, asOf: effective } = scope(metadata.get('grant'), metadata.get('period'), metadata.get('effective'));
  const evidence = metadata.get('evidence');
  const allowed = Object.entries(categories).find(([key]) => key === evidence)?.[1];
  if (!evidence || !allowed) throw Error('Unknown evidence type in ' + name);
  const amends = metadata.get('amends')?.split(',').map(item => item.trim()) ?? [];
  if (amends.some(target => !sourceName.test(target)) || new Set(amends).size !== amends.length) {
    throw Error('Invalid amendment references in ' + name);
  }
  const seen = new Set<Field>();
  for (const fact of facts) {
    const {field, value, line} = fact;
    if (seen.has(field) || !allowed.includes(field) || !validValue(field, value)) {
      throw Error('Duplicate, misplaced or invalid ' + field + ' in ' + name + ' line ' + line);
    }
    if (field === 'award_usd' || field === 'spent_usd') fact.value = value.replace(/\.00$/, '');
    seen.add(field);
  }
  return { name, grant, period, effective, evidence, amends, facts, unmapped, digest: await hash(text) };
}

export async function makeReview(source: Source, reviewer: string, decision: 'approve' | 'reject', reviewedAt = new Date().toISOString()) {
  if (typeof reviewer !== 'string' || !reviewer.trim() || reviewer.length > 100 || /[\r\n]/.test(reviewer)) {
    throw Error('Enter the reviewer name.');
  }
  if (decision !== 'approve' && decision !== 'reject') throw Error('Choose approve or reject.');
  if (decision === 'approve' && !source.facts.length) throw Error('No mapped fields to approve in ' + source.name);
  const {name, digest, facts} = source;
  const fingerprint = await hash(JSON.stringify([name, digest, facts, reviewer.trim(), decision, reviewedAt]));
  return {reviewer: reviewer.trim(), decision, reviewedAt, fingerprint};
}

export async function loadSources(names: string[], read: (path: string) => Promise<string>): Promise<Source[]> {
  const files = new Set(names);
  const documents: Source[] = [];
  for (const path of names.filter(p => /^sources\/[^/]+\.md$/.test(p)).sort()) {
    const name = path.slice('sources/'.length);
    const stem = name.slice(0, -3);
    const suggestion = 'suggestions/' + stem + '.json';
    const review = 'reviews/' + stem + '.json';
    const proposals: unknown = files.has(suggestion) ? JSON.parse(await read(suggestion)) : [];
    const source = await readSource(name, await read(path), proposals);
    if (files.has(review)) {
      const data: unknown = JSON.parse(await read(review));
      if (!record(data) || Object.keys(data).length !== 4 || typeof data.reviewer !== 'string' ||
          typeof data.reviewedAt !== 'string' || !Number.isFinite(Date.parse(data.reviewedAt)) ||
          (data.decision !== 'approve' && data.decision !== 'reject')) throw Error('Invalid decision in ' + review);
      const checked = await makeReview(source, data.reviewer, data.decision, data.reviewedAt);
      if (checked.fingerprint !== data.fingerprint) throw Error('Review no longer matches ' + name);
      source.review = checked;
    }
    documents.push(source);
  }
  for (const file of files) {
    const match = /^(?:reviews|suggestions)\/([^/]+)\.json$/.exec(file);
    if (match && !files.has('sources/' + match[1] + '.md')) throw Error('Missing source for ' + file);
  }
  for (const doc of documents) {
    for (const name of doc.amends) {
      const prior = documents.find(other => other.name === name);
      if (!prior || prior.grant !== doc.grant || prior.period !== doc.period ||
          prior.evidence !== doc.evidence || prior.effective >= doc.effective ||
          !doc.facts.some(f => prior.facts.some(p => p.field === f.field))) {
        throw Error('Invalid amendment target ' + name + ' in ' + doc.name);
      }
    }
  }
  return documents;
}
