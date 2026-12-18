const test = require('node:test');
const assert = require('node:assert/strict');
const {zipSync, strToU8} = require('fflate');
const {DOMParser} = require('@xmldom/xmldom');
const {extract} = require('./extract.cjs');
const {suggest, PILLARS} = require('./routing.cjs');
const {hash, render} = require('./catalog.cjs');
const bytes = strToU8;
const grant = [
  'The financial report is due March 15, 2027.',
  'The donor briefing must include the board vote.',
  'Schedule service visits for 20 participants.',
  'Ask staff about the grant.',
  'Send the newsletter in June.',
  'New employee onboarding begins Monday.'
].join('\n');
const domains = ['Finance, Legal and Operations','Resource Development','Governance and Strategy',
  'Programs and Impact','Communications and Advocacy','People and Culture'];

test('one grant, six pillar maps, exact citations and a persistent undecided passage', async () => {
  const facts = (await extract('Award.txt',bytes(grant))).map(f=>{
    const routing=suggest(f);
    return {...f,routing,approved:!routing.held,definition:f.predicate};
  });
  assert.equal(facts[0].predicate,'deadline');
  assert.equal(facts[0].value,'March 15, 2027');
  assert.deepEqual(facts[0].routing.pillars,[domains[0]]);
  assert.deepEqual(new Set(facts[1].routing.pillars),new Set(domains.slice(1,3)));
  assert.ok(facts[3].routing.held);
  assert.deepEqual(facts[3].routing.pillars,[]);
  assert.equal(facts[3].quote,'Ask staff about the grant.');
  const source = await hash('upload/Award.txt');
  const r = {origin:'upload/Award.txt',source,category:'award-agreement',snapshot:await hash(grant),
    reviewedAt:'2026-12-17T00:00:00Z',reviewer:'Demo reviewer',facts};
  const id=await hash(JSON.stringify(r));
  const state={receipts:new Map([[id,r]]),heads:new Map([[source,id]])};
  const flows=PILLARS.map((pillar,i)=>({pillar,id:'demo-'+i,title:'Example',inputs:['award-agreement'],contract:'',reviewer:'Lead'}));
  const pages=await render(state,flows);
  const pillarPage=(all,pillar)=>all.get('Protostar/Maps/Protostar '+pillar.replace(',','')+' MOC.md');
  for (const pillar of PILLARS) {
    const page=pillarPage(pages,pillar);
    assert.match(page,/#\^fact-\d+\|evidence/);
    assert.doesNotMatch(page,/Ask staff about the grant/);
  }
  assert.match(pillarPage(pages,domains[1]),/line 2.*#\^fact-2/);
  assert.match(pillarPage(pages,domains[2]),/line 2.*#\^fact-2/);
  assert.match(pages.get('Protostar/Maps/Protostar Review MOC.md'),/line 4.*Ask staff about the grant/);
  assert.match(pages.get('Protostar/Maps/Protostar Review MOC.md'),/#\^held-4\|upload\/Award.txt/);
  assert.ok([...pages.entries()].some(([p,body])=>p.includes('/Evidence/') && body.includes('^held-4')));
  const resolved=JSON.parse(JSON.stringify(r));
  resolved.facts[3].routing.pillars=[domains[1]];
  resolved.facts[3].routing.held=false;
  resolved.facts[3].approved=true;
  resolved.parent=id;
  const next=await hash(JSON.stringify(resolved));
  state.receipts.set(next,resolved);state.heads.set(source,next);
  const updated=await render(state,flows);
  assert.match(pillarPage(updated,domains[1]),/Ask staff about the grant/);
  assert.match(updated.get('Protostar/Maps/Protostar Review MOC.md'),/No held matches/);
  assert.deepEqual(updated,await render(state,flows));
});

test('reconstructing legacy decisions leaves accepted evidence intact and flags unrouted facts',async()=>{
  const [fact]=await extract('note.txt',bytes('Review tomorrow.'));
  const r={origin:'note.txt',snapshot:'demo',category:'general',reviewedAt:'today',reviewer:'A',
    facts:[{...fact,approved:true,definition:'Source statement'}]};
  const pages=await render({receipts:new Map([['abc',r]]),heads:new Map([['note','abc']])},[]);
  assert.match(pages.get('Protostar/Maps/Protostar Review MOC.md'),/Earlier receipt/);
  assert.match([...pages.values()].join('\n'),/\^fact-1/);
});

test('Word and Excel documents carry paragraph and sheet/cell references',async()=>{
  global.DOMParser=DOMParser;
  const docx=zipSync({'word/document.xml':bytes('<document xmlns="urn:w"><p><t>Board vote: Approved</t></p></document>')});
  const [motion]=await extract('minutes.docx',docx);
  assert.equal(motion.locator,'paragraph 1');assert.equal(motion.value,'Approved');
  const xlsx=zipSync({
    'xl/workbook.xml':bytes('<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="FY27" r:id="rId1"/></sheets></workbook>'),
    'xl/_rels/workbook.xml.rels':bytes('<Relationships><Relationship Id="rId1" Type="urn:doc/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
    'xl/sharedStrings.xml':bytes('<sst><si><t>Budget</t></si></sst>'),
    'xl/worksheets/sheet1.xml':bytes('<worksheet><sheetData><row><c r="B1" t="s"><v>0</v></c></row><row><c r="B2"><v>12000</v></c></row></sheetData></worksheet>')
  });
  const budget=(await extract('plan.xlsx',xlsx)).at(-1);
  assert.deepEqual([budget.predicate,budget.value,budget.locator],['Budget','12000','FY27!B2']);
  assert.deepEqual(suggest(budget).pillars,[domains[0]]);
});

test('email and caption evidence reference decoded body lines and original cue times',async()=>{
  const eml=bytes('Subject: Renewal\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n'+Buffer.from('The financial report is due March 15.').toString('base64'));
  const mail=await extract('notice.eml',eml);
  assert.equal(mail.at(-1).locator,'decoded message body, line 1');
  assert.equal(mail.at(-1).value,'March 15');
  const transcript={name:'meeting.mp3.vtt',text:'WEBVTT\n\n00:00:01.200 --> 00:00:04.000\nApprove the board resolution.'};
  const [cue]=await extract('meeting.mp3',bytes('media'),{transcript});
  assert.match(cue.locator,/meeting\.mp3\.vtt · cue 00:00:01.200/);
  assert.deepEqual(suggest(cue).pillars,[domains[2]]);
  await assert.rejects(extract('meeting.mp3',bytes('media')),/transcript/);
  const [ocr]=await extract('scan.pdf',bytes('original'),{transcript:{name:'scan.pdf.txt',text:'Budget: $200'}});
  assert.equal(ocr.locator,'scan.pdf.txt · line 1');
  await assert.rejects(extract('ledger.csv',bytes('Budget\n200'),{
    transcript:{name:'ledger.csv.txt',text:'Budget: 999'}}),/original PDF/);
  await assert.rejects(extract('notice.png',bytes('original'),{
    transcript:{name:'different.png.txt',text:'Unrelated evidence'}}),/named after/);
});

test('PDF pages supply page and extracted line, and preserve the source buffer',async()=>{
  const input=bytes('unchanged');
  const [fact]=await extract('agenda.pdf',input,{openPdf:async data=>{
    data.fill(0);
    return {numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:'Board vote: approved',hasEOL:true}]})}),destroy:async()=>{}};
  }});
  assert.equal(fact.locator,'page 1, line 1');assert.equal(fact.value,'approved');
  assert.equal(new TextDecoder().decode(input),'unchanged');
});

test('README reports the installed versions, workflow count and routing example', () => {
  const { readFileSync, readdirSync } = require('node:fs');
  const { execFileSync } = require('node:child_process');
  const { join } = require('node:path');
  const manifest = require('../manifest.json');
  const root = join(__dirname, '..');
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const workflows = readdirSync(join(root, 'workspace/workflows')).filter(name => name.endsWith('.md'));
  const example = execFileSync(process.execPath, [join(root, 'examples/intake/preview.cjs')], {encoding: 'utf8'});
  assert.ok(readme.includes(manifest.name + ' ' + manifest.version));
  assert.ok(readme.includes('Obsidian ' + manifest.minAppVersion + '+'));
  assert.ok(readme.includes(workflows.length + ' nonprofit workflows'));
  assert.equal(readme.split('```text\n')[1].split('```')[0], example);
});
