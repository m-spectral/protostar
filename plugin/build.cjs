const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'workspace/workflows');
const workflows = fs.readdirSync(dir).sort().map(name => {
  const text = fs.readFileSync(path.join(dir, name), 'utf8');
  const field = key => text.match(new RegExp('^' + key + ': (.+)$', 'm'))[1];
  return { id: field('id'), pillar: field('pillar'), reviewer: field('reviewer'),
    inputs: JSON.parse(field('inputs')), title: text.match(/^# (.+)$/m)[1],
    contract: text.slice(text.indexOf('## Required evidence'), text.indexOf('Record the evidence, decision')).trim() };
});
const licenses = ['sql.js', 'papaparse', 'fflate', 'postal-mime'].map(name =>
  name + '\n' + fs.readFileSync(path.join(root, 'node_modules', name, name==='postal-mime' ? 'LICENSE.txt' : 'LICENSE'), 'utf8'));
const grants = process.argv[2] === '--grants';
esbuild.buildSync({absWorkingDir: root, entryPoints: [grants ? 'plugin/grants.cjs' : 'plugin/main.cjs'],
  tsconfigRaw: grants ? undefined : {},
  outfile: grants ? path.join(process.argv[3], 'main.js') : 'main.js',
  bundle: true, minifyWhitespace: true, platform: 'browser', format: 'cjs', target: 'es2020', external: ['obsidian','fs','path','crypto'],
  define: { PROTOSTAR_WORKFLOWS: JSON.stringify(workflows) }, legalComments: 'inline',
  banner: {js: '/* SPDX-License-Identifier: GPL-3.0-only\n' + licenses.join('\n') + '\n*/'}});
