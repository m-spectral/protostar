import { readFile } from 'node:fs/promises';
import { audit } from './audit.mts';
import { decide, readWorkspace } from './files.mts';
import { scope } from './model.mts';
import { checks, resolve } from './resolve.mts';

const usage = [
  'node core/cli.mts inspect WORKSPACE',
  'node core/cli.mts review WORKSPACE SOURCE.md approve|reject "Reviewer name"',
  'node core/cli.mts view WORKSPACE GRANT QUARTER YYYY-MM-DD',
  'node core/cli.mts audit WORKSPACE GRANT QUARTER YYYY-MM-DD RESPONSE.json'
].join('\n');

async function main(args: string[]) {
  const [action, root, first, second, third, response] = args;
  if (!root) throw Error(usage);
  const sources = await readWorkspace(root);
  if (action === 'inspect' && args.length === 2) return sources;
  if (action === 'review' && first && (second === 'approve' || second === 'reject') && third && args.length === 5) {
    const source = sources.find(item => item.name === first);
    if (!source) throw Error('Unknown source. Inspect this workspace before reviewing.');
    return decide(root, source, third, second);
  }
  const viewing = action === 'view' && args.length === 5;
  const auditing = action === 'audit' && args.length === 6 && response;
  if (!viewing && !auditing) throw Error(usage);
  const query = scope(first, second, third);
  if (!sources.some(item => item.grant === query.grant && item.period === query.period)) {
    throw Error('No documents for this grant and period.');
  }
  const view = resolve(sources, query);
  if (!response) return view;
  const input: unknown = JSON.parse(await readFile(response, 'utf8'));
  const report = audit(view, input);
  if (!report.passed) process.exitCode = 2;
  return {...report, checks: checks(view)};
}

try {
  console.log(JSON.stringify(await main(process.argv.slice(2)), null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
