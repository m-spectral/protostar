const test = require('node:test');
const assert = require('node:assert/strict');
const initSql = require('sql.js/dist/sql-asm.js');
const {extract,databaseTables} = require('./extract.cjs');
const {hash,commit,rebuild,history,termDefinition} = require('./catalog.cjs');
const bytes = s => new TextEncoder().encode(s);
const flows = [{id:'proposal',title:'Proposal',pillar:'Resource Development',reviewer:'Submitter',inputs:['funder-guidelines','budget-plan'],contract:'## Deliverable\nDraft.'}];

class Vault {
  constructor() { this.files = new Map(); this.writes=0; }
  getFiles() {return [...this.files.values()].filter(f=>f.extension);}
  getAbstractFileByPath(path) {return this.files.get(path);}
  async createFolder(path) {if(this.files.has(path)) throw Error('exists'); this.files.set(path,{path});}
  async create(path,data) {
    if(this.files.has(path)) throw Error('exists');
    const name=path.split('/').pop(), pos=name.lastIndexOf('.');
    const file={path,data,basename:name.slice(0,pos),extension:name.slice(pos+1)};
    this.files.set(path,file); this.writes++; return file;
  }
  async createBinary(path,data) {return this.create(path,data);}
  async process(file,fn) {file.data=fn(file.data);this.writes++;}
  async read(file) {return file.data;}
  async readBinary(file) {return file.data;}
}
async function review(vault,raw,parent=null) {
  const data=bytes(raw);
  const facts=(await extract('guide.md',data)).map(f=>({...f,definition:termDefinition(f.predicate,f.kind),approved:!f.quote.includes('ignore me')}));
  const r={schema:1,source:await hash('sample'),origin:'upload/guide.md',table:'',snapshot:await hash(data),parent,reviewedAt:'2026-12-17T12:00:00Z',reviewer:'Curator',category:'funder-guidelines',facts};
  return commit(vault,r,data);
}

test('free prose, field lines and wikilinks retain exact source locations',async()=>{
  const f=await extract('guide.md',bytes('# Winter grant\nDeadline: December 20\nOak Fund supports Open Pantry.\nSee [[Open Pantry]].\nOrdinary prose.'));
  assert.deepEqual(f.map(x=>[x.subject,x.predicate,x.kind,x.value,x.locator]),[
    ['Winter grant','Deadline','literal','December 20','line 2'],
    ['Oak Fund','supports','entity','Open Pantry','line 3'],
    ['Winter grant','references','entity','Open Pantry','line 4'],
    ['Winter grant','statement','literal','Ordinary prose.','line 5']]);
});

test('CSV, TSV and JSON preserve fields and reject incomplete or ambiguous imports',async()=>{
  const csv=await extract('plan.csv',bytes('name,amount,reason\nPantry,850,"food, supplies"'));
  assert.deepEqual(csv.at(-1),{subject:'Pantry',predicate:'reason',value:'food, supplies',locator:'record 2 / reason',quote:'food, supplies',kind:'literal',entityType:'Record'});
  assert.equal((await extract('plan.tsv',bytes('name\tamount\nPantry\t850')))[1].value,'850');
  assert.equal((await extract('plan.json',bytes('[{"name":"Pantry","amount":850}]')))[1].locator,'$[0] / amount');
  await assert.rejects(extract('bad.csv',bytes('a,a\n1,2')),/unique/);
  await assert.rejects(extract('bad.csv',bytes('a,b\n1')),/Column count/);
  await assert.rejects(extract('big.txt',bytes('row\n'.repeat(1201))),/1,200/);
});

test('SQLite imports selected real tables and links a foreign key to its target entity',async()=>{
  const db=new (await initSql()).Database();
  db.run("CREATE TABLE org(id INTEGER PRIMARY KEY, name TEXT); INSERT INTO org VALUES(1,'Pantry'); CREATE TABLE award(id INTEGER PRIMARY KEY, funder INTEGER REFERENCES org(id)); INSERT INTO award VALUES(7,1); CREATE VIEW other AS SELECT * FROM org;");
  const raw=db.export(); db.close();
  assert.deepEqual(await databaseTables(raw,(_db,names)=>names),['award','org']);
  const org=await extract('funds.db',raw,{table:'org'}), award=await extract('funds.db',raw,{table:'award'});
  const relation=award.find(f=>f.predicate==='funder');
  assert.equal(relation.value,org[0].subject);
  assert.equal(relation.kind,'entity'); assert.equal(relation.quote,'1');
  await assert.rejects(extract('funds.db',raw,{table:'other'}),/ordinary/);
});

test('revision, reproducible rebuild, provenance and generated-note ownership',async()=>{
  const vault=new Vault();
  const initial='# Winter\nDeadline: Dec 20\nOak Fund supports Pantry.\nignore me';
  const id=await review(vault,initial);
  assert.equal(await review(vault,initial),id);
  await rebuild(vault,flows);
  const currentContext=vault.getAbstractFileByPath('Protostar/ICM/proposal/CONTEXT.md');
  assert.match(currentContext.data,/Missing reviewed evidence/);
  assert.match(currentContext.data,/\[\[Protostar\/Evidence\//);
  const notes=vault.getFiles().filter(f=>f.extension==='md').map(f=>f.data).join('\n');
  assert.match(notes,/↑ \[\[Protostar\/Protostar Index\]\]/);
  assert.match(notes,/\^fact-1/); assert.doesNotMatch(notes,/ignore me/);
  const writes=vault.writes;
  await rebuild(vault,flows); assert.equal(vault.writes,writes);
  await review(vault,'# Winter\nDeadline: Jan 10',id);
  await assert.rejects(review(vault,'Deadline: outdated',id),/newer review/);
  await rebuild(vault,flows);
  assert.equal((await history(vault)).receipts.size,2);
  const term=vault.getFiles().find(f=>f.path.startsWith('Protostar/Terms/Deadline'));
  assert.match(term.data,/Jan 10/); assert.doesNotMatch(term.data,/Dec 20/);
  assert.ok(vault.getFiles().some(f=>f.extension==='md' && f.data.includes('Superseded')));
  term.data+='curator notes';
  await assert.rejects(rebuild(vault,flows),/Preserved edited/);
  assert.ok(term.data.endsWith('curator notes'));
});

test('source and receipt integrity are verified before regeneration',async()=>{
  const vault=new Vault(); await review(vault,'Deadline: Jan 10');
  const file=vault.getFiles().find(f=>f.extension==='bin');
  const original=file.data; file.data=bytes('different').buffer;
  await assert.rejects(rebuild(vault,flows),/Snapshot missing or changed/);
  file.data=original;
  vault.getFiles().find(f=>f.extension==='json').data+=' ';
  await assert.rejects(rebuild(vault,flows),/Receipt integrity/);
});
