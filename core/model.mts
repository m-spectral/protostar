export const fields = ['report_due', 'restricted_use', 'award_usd', 'spent_usd', 'spent_on', 'delivered', 'owner'] as const;
export type Field = typeof fields[number];

export interface Scope {
  grant: string;
  period: string;
  asOf: string;
}

export type Result =
  | { field: Field; status: 'verified'; value: string; citation: string; quote: string; reviewer: string }
  | { field: Field; status: 'missing' | 'conflict' | 'pending' };

export interface GrantView extends Scope {
  results: Result[];
}

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isField(value: unknown): value is Field {
  return fields.some(field => field === value);
}

function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(value);
}

export function scope(grant: unknown, period: unknown, asOf: unknown): Scope {
  if (typeof grant !== 'string' || !/^[A-Z][A-Z0-9-]{1,39}$/.test(grant) ||
      typeof period !== 'string' || !/^\d{4}-Q[1-4]$/.test(period) || !isDate(asOf)) {
    throw Error('Expected a grant ID, reporting quarter and effective date, e.g. G-101 2027-Q1 2027-04-01.');
  }
  return { grant, period, asOf };
}

export function validValue(field: Field, value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 500 || /[\r\n]/.test(value)) return false;
  switch (field) {
    case 'report_due': return isDate(value);
    case 'award_usd':
    case 'spent_usd': return /^(0|[1-9]\d{0,11})(\.\d{2})?$/.test(value);
    case 'delivered': return /^(0|[1-9]\d{0,8})$/.test(value);
    default: return true;
  }
}

export function parseView(input: unknown): GrantView {
  if (!record(input) || Object.keys(input).length !== 4 || !Array.isArray(input.results) ||
      input.results.length !== fields.length) throw Error('Invalid grant view.');
  const results: Result[] = [];
  for (const row of input.results) {
    if (!record(row) || !isField(row.field) || results.some(item => item.field === row.field)) {
      throw Error('Unexpected or duplicate grant field.');
    }
    const {field, status, value, citation, quote, reviewer} = row;
    if (status === 'verified' && Object.keys(row).length === 6 && validValue(field, value) &&
        typeof citation === 'string' && /^[a-z0-9-]+\.md#L[1-9]\d*$/.test(citation) &&
        typeof quote === 'string' && quote.trim() && !/[\n\r]/.test(quote) &&
        typeof reviewer === 'string' && reviewer.trim() && !/[\n\r]/.test(reviewer)) {
      results.push({field, status, value, citation, quote, reviewer});
    } else if (Object.keys(row).length === 2 && (status === 'conflict' || status === 'pending' || status === 'missing')) {
      results.push({field, status});
    } else {
      throw Error('Invalid or uncleared content for ' + field);
    }
  }
  return {...scope(input.grant, input.period, input.asOf), results};
}
