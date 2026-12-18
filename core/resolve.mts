import { fields, type GrantView, type Result, type Scope } from './model.mts';
import type { Source } from './intake.mts';

export function resolve(sources: Source[], query: Scope): GrantView {
  const relevant = sources.filter(doc => doc.grant === query.grant && doc.period === query.period &&
    doc.effective <= query.asOf && doc.review?.decision !== 'reject');
  const results = fields.map((field): Result => {
    const claims = relevant.flatMap(doc => doc.facts.filter(f => f.field === field).map(fact => ({doc, fact})));
    if (!claims.length) return {field, status: 'missing'};
    if (claims.some(({doc}) => !doc.review)) return {field, status: 'pending'};
    // Replacement is limited to the fields actually present in the amendment.
    const replaced = new Set(claims.flatMap(({doc}) => doc.amends));
    const active = claims.filter(({doc}) => !replaced.has(doc.name));
    if (new Set(active.map(({fact}) => fact.value)).size !== 1) return {field, status: 'conflict'};
    const latest = active.sort((a, b) => b.doc.effective.localeCompare(a.doc.effective) ||
      a.doc.name.localeCompare(b.doc.name))[0];
    if (!latest?.doc.review) throw Error('No reviewed source for ' + field);
    return {field, status: 'verified', value: latest.fact.value, citation: latest.doc.name + '#L' + latest.fact.line,
      quote: latest.fact.quote, reviewer: latest.doc.review.reviewer};
  });
  return {grant: query.grant, period: query.period, asOf: query.asOf, results};
}

export function checks(view: GrantView): string[] {
  const values = new Map(view.results.filter(item => item.status === 'verified').map(item => [item.field, item.value]));
  const award = values.get('award_usd');
  const spent = values.get('spent_usd');
  const allowed = values.get('restricted_use');
  const use = values.get('spent_on');
  const messages: string[] = [];
  if (!award || !spent) messages.push('Award limit check needs verified amounts.');
  else if (Number(spent) > Number(award)) messages.push('Flag for review. Spending exceeds the award.');
  else messages.push('Reported spending is within the award limit.');
  if (!allowed || !use) messages.push('Restriction check needs verified spending and permitted categories.');
  else if (allowed !== use) messages.push('Flag for review. Reported use differs from the permitted category.');
  else messages.push('Reported use matches the permitted category.');
  return messages;
}
