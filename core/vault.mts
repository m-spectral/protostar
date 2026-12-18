import { cpSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import metadata from '../package.json' with { type: 'json' };
import workspace from '../manifest.json' with { type: 'json' };

const root = join(import.meta.dirname, '..');
const example = join(root, 'examples/grants');
const dest = resolve(process.argv[2] ?? '../Protostar Grant Demo');
if (existsSync(dest)) throw Error('Choose a new vault folder to preserve prior reviews: ' + dest);
const draft = mkdtempSync(join(dirname(dest), '.protostar-'));
try {
  for (const folder of ['sources', 'suggestions', 'responses', 'reviews']) {
    cpSync(join(example, folder), join(draft, folder), {
      recursive: true,
      filter: file => !file.endsWith('g101-amendment.json')
    });
  }
  const settings = join(draft, '.obsidian');
  const plugin = join(settings, 'plugins/protostar-grants');
  mkdirSync(plugin, {recursive: true});
  execFileSync(process.execPath, [join(root, 'plugin/build.cjs'), '--grants', plugin]);
  cpSync(join(root, 'plugin/grants.css'), join(plugin, 'styles.css'));
  cpSync(join(root, 'LICENSE'), join(plugin, 'LICENSE'));
  const manifest = {id: 'protostar-grants', name: 'Protostar Grants', version: metadata.version,
    author: workspace.author, minAppVersion: workspace.minAppVersion, isDesktopOnly: true,
    description: 'Review grant evidence and test agent responses against the Riverbend example.'};
  writeFileSync(join(plugin, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  cpSync(join(root, 'docs/assets/protostar-hero.png'), join(draft, 'Media/protostar-hero.png'));
  cpSync(join(example, 'Start here.md'), join(draft, 'Start here.md'));
  cpSync(join(example, 'CONTEXT.md'), join(draft, 'ICM/grant-compliance/CONTEXT.md'));
  writeFileSync(join(draft, 'Reference audit.md'), execFileSync(process.execPath, [join(root, 'core/demo.mts')]));
  const start = {id: 'start', type: 'leaf', state: {type: 'markdown', state: {file: 'Start here.md', mode: 'preview'}}};
  const main = {id: 'main', type: 'split', direction: 'vertical', children: [{id: 'tabs', type: 'tabs', children: [start]}]};
  writeFileSync(join(settings, 'workspace.json'), JSON.stringify({main, active: 'start'}, null, 2));
  renameSync(draft, dest);
  console.log('Open folder as vault: ' + dest);
} catch (error) {
  rmSync(draft, {recursive: true, force: true});
  throw error;
}
