import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readWorkspace } from './files.mts';
import { audit } from './audit.mts';
import { checks, resolve } from './resolve.mts';

const dir = join(import.meta.dirname, '../examples/grants');
const sources = await readWorkspace(dir);
const responses = (await readdir(join(dir, 'responses'))).sort().reverse();
const report = ['# Grant compliance audit', '',
  'Simulated answers compared with the reviewed Riverbend records for 2027-Q1 as of April 1, 2027.',
  'These scores describe the fixtures. A correct answer can still identify a spending exception.', ''];

for (const grant of ['G-101', 'G-102', 'G-103']) {
  const view = resolve(sources, {grant, period: '2027-Q1', asOf: '2027-04-01'});
  report.push('## ' + grant, '', ...checks(view), '', '| Field | Reviewed value or hold | Evidence |',
    '|---|---|---|');
  for (const row of view.results) {
    report.push(row.status === 'verified'
      ? '| ' + row.field + ' | ' + row.value + ' | ' + row.citation + ' |'
      : '| ' + row.field + ' | ' + row.status + ' | Abstain |');
  }
  for (const name of responses.filter(file => file.startsWith(grant + '-'))) {
    const input: unknown = JSON.parse(await readFile(join(dir, 'responses', name), 'utf8'));
    const {agent, version, summary, findings} = audit(view, input);
    report.push('', '### ' + agent + ' · ' + version + ' · ' + summary.correct + '/' + summary.total + ' correct', '');
    if (summary.supported === summary.total) report.push('All answers match the reviewed values and citations.');
    for (const item of findings) {
      if (item.verdict === 'supported') continue;
      report.push('- ' + item.field + ' · ' + item.verdict.replaceAll('_', ' ') +
        ' · reported ' + (item.actual ?? 'abstention') + ' (' + (item.citation ?? 'no citation') +
        ') · expected ' + (item.expected ?? 'abstention') + ' (' + (item.expectedCitation ?? item.status) + ')');
    }
  }
  report.push('');
}
console.log(report.join('\n').trimEnd());
