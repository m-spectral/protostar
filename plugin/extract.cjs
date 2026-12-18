const Papa = require('papaparse');
const { unzipSync, strFromU8 } = require('fflate');
const initSqlJs = require('sql.js/dist/sql-asm.js');
const EXTENSIONS = ['md', 'txt', 'csv', 'tsv', 'json', 'db', 'sqlite', 'sqlite3', 'pdf', 'docx', 'xlsx', 'eml', 'vtt', 'srt'];
const MEDIA = ['png','jpg','jpeg','tiff','webp','mp3','wav','m4a','ogg','mp4','mov','webm'];
const acceptsCompanion = name => ['pdf', ...MEDIA].includes(name.split('.').pop().toLowerCase());
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_FACTS = 1200;
let sqlite;

async function databaseTables(bytes, callback) {
  sqlite ||= initSqlJs();
  const db = new (await sqlite).Database(bytes);
  try {
    db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
    const tables = db.exec('PRAGMA table_list')[0].values
      .filter(([schema, name, kind]) => schema === 'main' && kind === 'table' && !name.startsWith('sqlite_'))
      .map(row => row[1]).sort();
    return callback(db, tables);
  } finally { db.close(); }
}

function parseXml(bytes) {
  const doc = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw Error('Invalid document XML.');
  return doc;
}

async function extract(name, bytes, options = {}) {
  if (!bytes.length || bytes.length > MAX_BYTES) throw Error('Choose a nonempty file of at most 32 MiB.');
  const ext = name.split('.').pop().toLowerCase();
  const title = name.split('/').pop().replace(/\.[^.]+$/, '');
  const facts = [];
  function add(subject, predicate, value, locator, quote, kind = 'literal', entityType = 'Document') {
    if (facts.length >= MAX_FACTS) throw Error('This selection exceeds 1,200 facts. Import a smaller document, table or export.');
    if ([subject, predicate, value, locator, quote].some(s => !s || s.length > 16000))
      throw Error('An evidence field is empty or exceeds 16,000 characters. Split the source into smaller records.');
    facts.push({subject, entityType, predicate, value, kind, locator, quote});
  }
  function row(record, location, type, identity, relations = new Map()) {
    const idKey = Object.keys(record).find(k => /^(name|title)$/i.test(k) && record[k] != null)
      || Object.keys(record).find(k => /^(id|.*_id)$/i.test(k) && record[k] != null);
    const subject = identity || (idKey ? String(record[idKey]) : title + ' ' + location);
    for (const [key, raw] of Object.entries(record)) {
      if (raw == null || raw === '' || raw instanceof Uint8Array) continue;
      const value = typeof raw === 'object' ? JSON.stringify(raw) : String(raw);
      const target = relations.get(key);
      add(subject, key, target ? target(value) : value, location + ' / ' + key, value, target ? 'entity' : 'literal', type);
    }
  }
  function prose(raw, locator, subject) {
    const line = raw.trim();
    if (!line) return;
    const field = line.match(/^[-*]?\s*([\p{L}][\p{L}\d _-]{0,60}):\s+(.+)$/u);
    const triple = line.match(/^(.{1,120}?)\s+(is funded by|funds|partners with|supports|operates|amends|belongs to|is part of)\s+(.+?)[.!]?$/i);
    const deadline = line.match(/\b(?:deadline is|due (?:on|by))\s+(.+?)[.!]?$/i);
    const due = line.match(/^(?:the )?(.{1,100}?) (?:is|are) due (?:on |by )?([^.!?]+)[.!]?$/i);
    const award = line.match(/^(.{1,100}?) awarded (.{1,100}?) (\$[\d,]+(?:\.\d{2})?)(?: for (.+?))?\.?$/i);
    const links = [...line.matchAll(/\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)];
    if (triple) add(triple[1], triple[2].toLowerCase(), triple[3], locator, raw, 'entity', 'Entity');
    else if (field) {
      const linked = field[2].match(/^\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]$/);
      add(subject, field[1], linked ? linked[1] : field[2], locator, raw, linked ? 'entity' : 'literal');
    } else if (due) add(due[1], 'deadline', due[2], locator, raw);
    else if (award) {
      add(award[1], 'awarded funding to', award[2], locator, raw, 'entity', 'Funder');
      add(award[2], 'award amount from ' + award[1], award[3], locator, raw);
    } else if (deadline) add(subject, 'deadline', deadline[1], locator, raw);
    else if (links.length) for (const match of links) add(subject, 'references', match[1], locator, raw, 'entity');
    else add(subject, 'statement', line, locator, raw);
  }

  if (options.transcript) {
    const {name: sidecar, text} = options.transcript;
    const originalName = name.split('/').pop();
    if (!acceptsCompanion(originalName) || !sidecar.startsWith(originalName + '.') ||
        !/^(txt|srt|vtt)$/i.test(sidecar.slice(originalName.length + 1)))
      throw Error('Use a text or caption companion named after its original PDF, image or recording.');
    if (ext==='pdf' && /\.txt$/i.test(sidecar) && text.includes('\f')) {
      text.split('\f').forEach((page,i)=>page.split(/\r?\n/).forEach((line,j)=>
        prose(line, sidecar+' · OCR page '+(i+1)+', line '+(j+1), title)));
      if (!facts.length) throw Error('OCR text contains no readable passages.');
      return facts;
    }
    const derived = await extract(sidecar,new TextEncoder().encode(text));
    return derived.map(f=>({...f,locator:sidecar+' · '+f.locator}));
  }
  if (MEDIA.includes(ext)) throw Error('Select the original together with its matching .txt, .srt or .vtt transcript/OCR file.');
  if (ext === 'eml') {
    const {default: PostalMime} = await import('postal-mime');
    const message = await PostalMime.parse(bytes);
    if (message.subject) add(title,'subject',message.subject,'Subject header',message.subject);
    const body = message.text || (message.html && new DOMParser().parseFromString(message.html,'text/html').body.textContent);
    if (body) body.split(/\r?\n/).forEach((line,i)=>prose(line,'decoded message body, line '+(i+1),message.subject || title));
  } else if (ext === 'srt' || ext === 'vtt') {
    const text = new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    for (const block of text.trim().split(/\r?\n[ \t]*\r?\n/)) {
      const lines=block.split(/\r?\n/);
      const timestamp=lines.findIndex(l=>/^\s*(?:\d+:)?\d{2}:\d{2}[.,]\d{3}\s+-->\s+(?:\d+:)?\d{2}:\d{2}[.,]\d{3}/.test(l));
      if (timestamp>=0) prose(lines.slice(timestamp+1).join(' '), 'cue '+lines[timestamp].trim(),title);
    }
  } else if (ext === 'xlsx') {
    let total=0;
    const files=unzipSync(bytes,{filter:entry=>{
      if (!/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(entry.name)) return false;
      total+=entry.originalSize;
      if (total>MAX_BYTES) throw Error('Workbook XML exceeds 32 MiB.');
      return true;
    }});
    const nodes=(element,tag)=>Array.from(element.getElementsByTagNameNS('*',tag));
    if (!files['xl/workbook.xml'] || !files['xl/_rels/workbook.xml.rels']) throw Error('Missing Excel workbook or relationships.');
    const sheets=nodes(parseXml(files['xl/workbook.xml']),'sheet');
    const relationships=new Map(nodes(parseXml(files['xl/_rels/workbook.xml.rels']),'Relationship')
      .filter(r=>r.getAttribute('Type').endsWith('/worksheet') && r.getAttribute('TargetMode')!=='External')
      .map(r=>[r.getAttribute('Id'),new URL(r.getAttribute('Target'),'https://local.invalid/xl/workbook.xml').pathname.slice(1)]));
    const strings=files['xl/sharedStrings.xml'] ? nodes(parseXml(files['xl/sharedStrings.xml']),'si')
      .map(si=>nodes(si,'t').map(t=>t.textContent).join('')) : [];
    for (const sheet of sheets) {
      const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id') || sheet.getAttribute('r:id');
      if (!relationships.has(id)) continue;
      const xml=files[relationships.get(id)], sheetName=sheet.getAttribute('name');
      if (!xml) throw Error('Missing worksheet: '+sheetName);
      const headers=new Map();
      for (const cell of nodes(parseXml(xml),'c')) {
        const coordinate=cell.getAttribute('r'), address=/^([A-Z]+)([1-9]\d*)$/.exec(coordinate);
        if (!address) throw Error('Missing Excel cell address.');
        const type=cell.getAttribute('t'), raw=nodes(cell,'v')[0]?.textContent;
        let value=raw;
        if (type==='s') value=strings[Number(raw)];
        if (type==='inlineStr') value=nodes(cell,'t').map(t=>t.textContent).join('');
        const formula=nodes(cell,'f')[0];
        if (formula && raw==null) value='='+formula.textContent;
        if (value==null || value==='') continue;
        const [,column,number]=address;
        const predicate=headers.get(column) || 'column '+column;
        if (number==='1' && ['s','inlineStr','str'].includes(type)) headers.set(column,value);
        add(sheetName+' row '+number,predicate,value,sheetName+'!'+coordinate,value,'literal','Spreadsheet row');
      }
    }
  } else if (['db', 'sqlite', 'sqlite3'].includes(ext)) {
    await databaseTables(bytes, (db, tables) => {
      if (!tables.includes(options.table)) throw Error('Choose an ordinary data table from a closed SQLite snapshot.');
      const table = '"' + options.table.replace(/"/g, '""') + '"';
      const identifier = field => '"' + field.replace(/"/g,'""') + '"';
      const primaryKeys = name => (db.exec('PRAGMA table_info(' + identifier(name) + ')')[0]?.values || [])
        .filter(column => column[5] > 0).sort((a,b) => a[5]-b[5]).map(column => column[1]);
      const keys = primaryKeys(options.table);
      const identity = (tableName, values) => name + ' · ' + tableName + ' ' + JSON.stringify(values);
      const foreign = db.exec('PRAGMA foreign_key_list(' + table + ')')[0]?.values || [];
      const relations = new Map();
      for (const [fk, ,dest,from,to] of foreign) {
        if (foreign.filter(row => row[0] === fk).length !== 1 || !tables.includes(dest)) continue;
        const pk = primaryKeys(dest);
        if (pk.length === 1 && (!to || to === pk[0])) relations.set(from, v => identity(dest,[v]));
      }
      const stmt = db.prepare('SELECT * FROM ' + table + ' LIMIT ' + (MAX_FACTS + 1));
      try {
        let n = 0;
        while (stmt.step()) {
          if (++n > MAX_FACTS) throw Error('Table exceeds the preview limit. Import a smaller export.');
          const record = stmt.getAsObject(null, {useBigInt:true});
          const hasKey = keys.length && keys.every(k => record[k] != null);
          const subject = identity(options.table, hasKey ? keys.map(k=>String(record[k])) : ['record',n]);
          row(record, options.table + ' record ' + n, options.table, subject, relations);
        }
      } finally { stmt.free(); }
    });
  } else if (ext === 'docx') {
    const contents = unzipSync(bytes, {filter: entry => {
      if (entry.name !== 'word/document.xml') return false;
      if (entry.originalSize > MAX_BYTES) throw Error('Document text exceeds 32 MiB.');
      return true;
    }});
    if (!contents['word/document.xml']) throw Error('Missing Word document body.');
    const doc = parseXml(contents['word/document.xml']);
    Array.from(doc.getElementsByTagNameNS('*', 'p')).forEach((p,i) => {
      const text = Array.from(p.getElementsByTagNameNS('*','t'), t => t.textContent).join('');
      prose(text, 'paragraph ' + (i + 1), title);
    });
  } else if (ext === 'pdf') {
    const pdf = await options.openPdf(bytes.slice());
    try {
      for (let page = 1; page <= pdf.numPages; page++) {
        const content = await (await pdf.getPage(page)).getTextContent();
        let line = '', n = 0;
        for (const item of content.items) {
          if (item.str === undefined) continue;
          line += (line ? ' ' : '') + item.str;
          if (item.hasEOL) { prose(line, 'page ' + page + ', line ' + (++n), title); line = ''; }
        }
        prose(line, 'page ' + page + ', line ' + (++n), title);
      }
    } finally { await pdf.destroy(); }
  } else {
    const text = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
    if (ext === 'csv' || ext === 'tsv') {
      const parsed = Papa.parse(text, {delimiter: ext === 'csv' ? ',' : '\t', skipEmptyLines:'greedy', preview: MAX_FACTS + 2});
      if (parsed.errors.length) throw Error('Invalid delimited table: ' + parsed.errors[0].message);
      if (parsed.meta.truncated) throw Error('Table exceeds the preview limit.');
      const [headers, ...records] = parsed.data;
      if (!headers?.length || headers.some(h => !h.trim()) || new Set(headers).size !== headers.length)
        throw Error('Each column needs a unique, nonempty header.');
      records.forEach((cells,i) => {
        if (cells.length !== headers.length) throw Error('Column count differs at record ' + (i+2));
        row(Object.fromEntries(headers.map((h,j) => [h,cells[j]])), 'record ' + (i+2), 'Record');
      });
    } else if (ext === 'json') {
      const data = JSON.parse(text);
      const records = Array.isArray(data) ? data : [data];
      records.forEach((record,i) => {
        if (!record || typeof record !== 'object' || Array.isArray(record)) throw Error('Expected a JSON object or array of objects.');
        row(record, Array.isArray(data) ? '$[' + i + ']' : '$', 'Record');
      });
    } else if (ext === 'md' || ext === 'txt') {
      let subject = title, fenced = '';
      text.split(/\r?\n/).forEach((line,i) => {
        const fence = line.match(/^\s*(`{3,}|~{3,})/);
        if (fence && !fenced) { fenced = fence[1]; return; }
        if (fenced) { if (line.trim().startsWith(fenced)) fenced = ''; return; }
        const heading = line.match(/^#{1,6}\s+(.+)/);
        if (heading) subject = heading[1].trim();
        else if (line.trim() !== '---') prose(line, 'line ' + (i+1), subject);
      });
    } else throw Error('Unsupported file type: ' + ext);
  }
  if (!facts.length) throw Error('No readable facts found. For a scanned PDF, import a text export with OCR.');
  return facts;
}
module.exports = {extract, databaseTables, EXTENSIONS, MEDIA, MAX_BYTES, acceptsCompanion};
