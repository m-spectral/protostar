const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { suggest } = require('../../plugin/routing.cjs');

const brief = readFileSync(join(__dirname, 'Community grant brief.txt'), 'utf8');
const [title, ...lines] = brief.trimEnd().split(/\r?\n/);
const subject = title.slice(2);
const heading = suggest({ subject, predicate: '', quote: title });
const passages = lines.map(quote => suggest({ subject, predicate: '', quote }));

for (const [index, route] of passages.entries()) {
  console.log('Line ' + (index + 2) + ' | ' + (route.held ? 'Held for review' : route.pillars.join(' + ')));
}
for (const [label, routes] of [['Heading only', lines.map(() => heading)], ['By passage', passages]]) {
  const held = routes.filter(route => route.held).length;
  const pillars = new Set(routes.flatMap(route => route.pillars));
  console.log(label + ' | ' + (routes.length - held) + ' ready, ' + held + ' held, ' + pillars.size + ' pillars');
}
