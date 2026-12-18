const {Plugin, Modal, Notice, FuzzySuggestModal, TFile, loadPdfJs} = require('obsidian');
const {extract, databaseTables, EXTENSIONS, MEDIA, MAX_BYTES, acceptsCompanion} = require('./extract.cjs');
const {ROOT, INDEX, hash, history, folder, rebuild, commit, termDefinition} = require('./catalog.cjs');
const {suggest, PILLARS} = require('./routing.cjs');
const workflows = PROTOSTAR_WORKFLOWS;
const supported = [...EXTENSIONS, ...MEDIA];
const categories = ['general', ...new Set(workflows.flatMap(w=>w.inputs).sort())];

class VaultSourcePicker extends FuzzySuggestModal {
  constructor(app, choose) { super(app); this.choose = choose; this.setPlaceholder('Select a source note, file or database'); }
  getItems() { return this.app.vault.getFiles().filter(f => supported.includes(f.extension.toLowerCase()) &&
    (!f.path.startsWith(ROOT+'/') || f.path.startsWith(ROOT+'/Inbox/'))); }
  getItemText(file) { return file.path; }
  onChooseItem(file) { this.choose(file); }
}

function input(parent,label,value) {
  const wrapper = parent.createEl('label');
  wrapper.createSpan({text:label});
  return wrapper.createEl('input',{type:'text',value});
}

class Capture extends Modal {
  constructor(app,save) { super(app); this.save = save; }
  onOpen() {
    this.titleEl.setText('Create a source note');
    this.contentEl.addClass('protostar-form');
    const title = input(this.contentEl,'Note title','');
    const body = this.contentEl.createEl('textarea',{attr:{'aria-label':'Source text',rows:10,placeholder:'Enter the original text.'}});
    const button = this.contentEl.createEl('button',{text:'Create and review', cls:'mod-cta'});
    button.onclick = async () => {
      try {
        button.disabled = true;
        const name = title.value.trim();
        if (!name || name.length > 100 || /[\\/:*?"<>|#^[\]\x00-\x1f]/.test(name) || name.startsWith('.') || name.endsWith('.'))
          throw Error('Enter a short note title without path or link characters.');
        if (!body.value.trim()) throw Error('Enter source text.');
        await this.save(name, body.value);
        this.close();
      } catch (e) { new Notice(e.message,7000); } finally { button.disabled = false; }
    };
  }
}

class TablePicker extends Modal {
  constructor(app,tables,done) { super(app); this.tables=tables; this.done=done; }
  onOpen() {
    this.titleEl.setText('Choose a SQLite table');
    this.contentEl.createEl('p',{text:'Extract one table from a closed database backup. Committing the review archives the complete database file in this vault.'});
    const select = this.contentEl.createEl('select', {attr:{'aria-label':'Table'}});
    for (const table of this.tables) select.createEl('option',{text:table,value:table});
    this.contentEl.createEl('button',{text:'Preview table'}).onclick = () => { this.selected=select.value; this.close(); };
  }
  onClose() { this.done(this.selected); }
}

class HeldSourcePicker extends FuzzySuggestModal {
  constructor(app, items, choose) { super(app); this.items=items; this.choose=choose; }
  getItems() { return this.items; }
  getItemText(item) { return item.origin + (item.table ? ' · ' + item.table : ''); }
  onChooseItem(item) { this.choose(item); }
}

class Review extends Modal {
  constructor(app,review,done,prior) { super(app); this.review=review; this.done=done; this.prior=prior; this.page=0; }
  onOpen() {
    this.titleEl.setText('Review extracted evidence');
    const root = this.contentEl;
    root.addClass('protostar-form');
    const r = this.review;
    root.createEl('p',{text:r.origin + (r.table ? ' · '+r.table : '') + ' · '+r.facts.length+' candidate facts'});
    root.createEl('small',{text:'Committing saves the entire original file and a review receipt inside this vault. Readers of the vault can access both.'});
    if (this.prior) root.createEl('p',{text:'This source already has a reviewed revision. A new review will replace its current facts and preserve its history.'});
    const reviewer = input(root,'Reviewer name',r.reviewer);
    reviewer.oninput=()=>{r.reviewer=reviewer.value.trim();};
    const category = root.createEl('label',{text:'Evidence type for workflow routing'}).createEl('select');
    for (const c of categories) category.createEl('option',{value:c,text:c});
    category.value=r.category;
    category.onchange=()=>{r.category=category.value;};
    const controls=root.createDiv({cls:'protostar-actions'});
    controls.createEl('button',{text:'Select all ready facts'}).onclick=()=>{r.facts.forEach(f=>{if (!f.routing.held && f.routing.pillars.length) f.approved=true;}); this.rows();};
    controls.createEl('button',{text:'Clear selection'}).onclick=()=>{r.facts.forEach(f=>f.approved=false); this.rows();};
    this.list=root.createDiv();
    this.foot=root.createDiv({cls:'protostar-actions'});
    this.rows();
    root.createEl('button',{text:'Commit review and build maps',cls:'mod-cta'}).onclick=()=>{
      if (!r.reviewer || !r.reviewer.trim()) {new Notice('Enter the name to record on the review.'); return;}
      for (const f of r.facts) {
        if (f.approved && [f.subject,f.entityType,f.predicate,f.value,f.definition].some(v=>!v.trim())) {
          new Notice('Fill all fields on selected facts.'); return;
        }
      }
      if (!r.facts.some(f=>f.approved) && !window.confirm('Record a revision with zero approved facts?')) return;
      this.accepted=true; this.close();
    };
  }
  rows() {
    this.list.empty(); this.foot.empty();
    const facts=this.review.facts, start=this.page*10;
    for (const f of facts.slice(start,start+10)) {
      const box=this.list.createDiv({cls:'protostar-fact'});
      const label=box.createEl('label'), checkbox=label.createEl('input',{type:'checkbox'});
      checkbox.checked=f.approved;
      label.createSpan({text:'Include · '+f.locator});
      const summary=box.createEl('p',{text:f.subject+' → '+f.predicate+' → '+f.value});
      box.createEl('blockquote',{text:f.quote});
      const route=f.routing;
      box.createEl('small',{text:(route.held ? 'Held for review · ' : '') + route.reason +
        (route.held && route.suggested.length ? ' Candidates: ' + route.suggested.join(', ') : '')});
      const routes=box.createDiv({cls:'protostar-routes'});
      for (const pillar of PILLARS) {
        const option=routes.createEl('label'), choice=option.createEl('input',{type:'checkbox'});
        option.createSpan({text:pillar});
        choice.checked=route.pillars.includes(pillar);
        choice.onchange=()=>{
          route.pillars=PILLARS.filter(p=>p===pillar ? choice.checked : route.pillars.includes(p));
          if (!route.pillars.length) { route.held=true; f.approved=false; }
          this.rows();
        };
      }
      checkbox.onchange=()=>{
        if (checkbox.checked && !route.pillars.length) {checkbox.checked=false;new Notice('Choose at least one pillar.');return;}
        f.approved=checkbox.checked;
        if (f.approved) route.held=false;
        this.rows();
      };
      box.createEl('button',{text:route.held ? 'Dismiss from queue' : 'Hold for review'}).onclick=()=>{
        f.approved=false;
        route.held=!route.held;
        if (!route.held) route.pillars=[];
        this.rows();
      };
      const edit=box.createEl('details');
      edit.createEl('summary',{text:'Edit meaning and relationship'});
      for (const [key,title] of Object.entries({subject:'Subject name',entityType:'Subject type',predicate:'Term or relation',value:'Value or target',definition:'Meaning in this evidence category'})) {
        const el=input(edit,title,f[key]);
        el.oninput=()=>{f[key]=el.value.trim(); summary.setText(f.subject+' → '+f.predicate+' → '+f.value);};
      }
      const kind=edit.createEl('label',{text:'Value type'}).createEl('select');
      kind.createEl('option',{value:'literal',text:'Literal value'}); kind.createEl('option',{value:'entity',text:'Linked entity'});
      kind.value=f.kind; kind.onchange=()=>{f.kind=kind.value;};
    }
    const prev=this.foot.createEl('button',{text:'Previous'}), next=this.foot.createEl('button',{text:'Next'});
    prev.disabled=this.page===0; next.disabled=start+10>=facts.length;
    prev.onclick=()=>{this.page--;this.rows();}; next.onclick=()=>{this.page++;this.rows();};
    this.foot.createSpan({text:'Page '+(this.page+1)+' of '+Math.ceil(facts.length/10)});
    this.count=this.foot.createSpan({text:facts.filter(f=>f.approved).length+' selected · '+facts.filter(f=>f.routing.held).length+' held'});
  }
  onClose() { this.done(Boolean(this.accepted)); }
}

module.exports = class Protostar extends Plugin {
  onload() {
    this.active=true;
    const action=(id,name,fn)=>this.addCommand({id,name,callback:()=>this.run(fn)});
    this.addRibbonIcon('orbit','Protostar workspace',()=>this.run(()=>this.home()));
    action('import','Import files or a SQLite database',()=>this.pickFiles());
    action('vault-source','Review an existing vault file',()=>this.vaultPicker());
    action('capture','Create and review a source note',()=>this.capture());
    action('workspace','Open workspace',()=>this.home());
    action('resolve','Resolve held pillar matches',()=>this.heldPicker());
    action('rebuild','Verify sources and rebuild maps',async()=>{const n=await rebuild(this.app.vault,workflows);new Notice(n+' generated pages verified.');});
    action('open-globe','Open Omega Centauri globe',()=>this.globe());
  }
  onunload() { this.active=false; this.dialog?.close(); }
  async run(fn) {
    if (this.busy) { new Notice('Finish the current Protostar operation first.'); return; }
    this.busy=true;
    try { await fn(); } catch(e) { new Notice(e.message || String(e),9000); } finally { this.busy=false; }
  }
  globe() {
    if (!this.app.commands.executeCommandById('omega-centaur:open'))
      new Notice('Install and enable Omega Centaur on desktop to open its globe. The maps also open as Markdown.',8000);
  }
  async showIndex() {
    const file=this.app.vault.getAbstractFileByPath(INDEX+'.md');
    if (file instanceof TFile) await this.app.workspace.getLeaf(false).openFile(file);
  }
  home() {
    const modal=new Modal(this.app); this.dialog=modal;
    modal.titleEl.setText('Protostar workspace');
    const panel=modal.contentEl.createDiv({cls:'protostar-form'});
    for (const [name,action] of [
      ['Import files or database',()=>this.pickFiles()],['Select a vault file',()=>this.vaultPicker()],
      ['Resolve held pillar matches',()=>this.heldPicker()],['Create a source note',()=>this.capture()],['Open maps and workflow contexts',async()=>{await rebuild(this.app.vault,workflows);await this.showIndex();}],
      ['Open Omega Centauri globe',()=>this.globe()]]) {
      panel.createEl('button',{text:name}).onclick=()=>{modal.close();this.run(action);};
    }
    modal.open();
  }
  pickFiles() {
    const picker=document.createElement('input');
    picker.type='file'; picker.multiple=true; picker.accept=supported.map(x=>'.'+x).join(',');
    picker.onchange=()=>this.run(async()=>{
      const selected=Array.from(picker.files);
      const byName=new Map(selected.map(f=>[f.name,f]));
      if (byName.size!==selected.length) throw Error('Import same-named files separately from distinct vault paths.');
      for (const file of selected) {
        if (!this.active) break;
        const original=file.name.replace(/\.(txt|srt|vtt)$/,'');
        if (original!==file.name && acceptsCompanion(original) && byName.has(original)) continue;
        const companions=acceptsCompanion(file.name) ? ['txt','srt','vtt'].map(ext=>byName.get(file.name+'.'+ext)).filter(Boolean) : [];
        if (companions.length>1) throw Error('Choose one OCR text or transcript for '+file.name);
        const sidecar=companions[0];
        if (file.size > MAX_BYTES || (sidecar && sidecar.size>1024*1024)) throw Error('Source or transcript exceeds its size limit.');
        const transcript=sidecar ? await this.transcript(sidecar.name,await sidecar.arrayBuffer()) : null;
        if (!await this.ingest('upload/'+file.name,new Uint8Array(await file.arrayBuffer()),transcript)) break;
      }
    });
    picker.click();
  }
  vaultPicker() {
    this.dialog=new VaultSourcePicker(this.app,file=>this.run(async()=>{
      if (file.stat.size > MAX_BYTES) throw Error('Source exceeds 32 MiB.');
      const companions=acceptsCompanion(file.name) ? ['txt','srt','vtt'].map(ext=>this.app.vault.getAbstractFileByPath(file.path+'.'+ext)).filter(Boolean) : [];
      if (companions.length>1) throw Error('Keep one matching OCR text or transcript beside the source.');
      const sidecar=companions[0];
      if (sidecar && sidecar.stat.size>1024*1024) throw Error('Transcript exceeds 1 MiB.');
      const transcript=sidecar ? await this.transcript(sidecar.name,await this.app.vault.readBinary(sidecar)) : null;
      await this.ingest('vault/'+file.path,new Uint8Array(await this.app.vault.readBinary(file)),transcript);
    }));
    this.dialog.open();
  }
  capture() {
    this.dialog=new Capture(this.app,async(name,body)=>{
      const bytes=new TextEncoder().encode(body);
      if (bytes.length > MAX_BYTES) throw Error('Source exceeds 32 MiB.');
      const path=ROOT+'/Inbox/'+name+'.md';
      await folder(this.app.vault,ROOT+'/Inbox');
      await this.app.vault.create(path,body);
      this.run(()=>this.ingest('vault/'+path,bytes));
    });
    this.dialog.open();
  }
  async transcript(name,bytes) {
    return {name, text:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes), digest:await hash(bytes)};
  }
  async heldPicker() {
    const {heads, receipts} = await history(this.app.vault);
    const items = [...heads.values()].map(id=>receipts.get(id)).filter(r =>
      r.facts.some(f=>f.routing?.held || (!f.routing && f.approved)));
    if (!items.length) {new Notice('No held pillar matches.');return;}
    this.dialog=new HeldSourcePicker(this.app,items,r=>this.run(async()=>{
      const file=this.app.vault.getAbstractFileByPath(ROOT+'/Originals/'+r.snapshot+'.bin');
      const bytes=new Uint8Array(await this.app.vault.readBinary(file));
      await this.reviewFacts(r.origin,bytes,r.table,r.facts,heads.get(r.source),r,true,r.transcript);
    }));
    this.dialog.open();
  }
  async ingest(origin,bytes,transcript) {
    let table='';
    if (/\.(sqlite3?|db)$/i.test(origin)) {
      const tables=await databaseTables(bytes,(_db,names)=>names);
      if (!tables.length) throw Error('No ordinary tables found.');
      table=await new Promise(done=>{this.dialog=new TablePicker(this.app,tables,done);this.dialog.open();});
      if (!table) return false;
    }
    const facts=await extract(origin,bytes,{table,transcript,openPdf:async data=>(await loadPdfJs()).getDocument({
      data,isEvalSupported:false,useSystemFonts:false
    }).promise});
    const source=await hash(JSON.stringify([origin,table]));
    const {heads,receipts}=await history(this.app.vault), parent=heads.get(source)||null, prior=receipts.get(parent);
    return this.reviewFacts(origin,bytes,table,facts,parent,prior,false,transcript);
  }
  async reviewFacts(origin,bytes,table,facts,parent,prior,resolving,transcript) {
    const source=await hash(JSON.stringify([origin,table])), snapshot=await hash(bytes);
    const review={schema:1,source,origin,table,snapshot,parent,reviewer:prior?.reviewer||'',
      category:prior?.category||'general',facts:facts.map((f,i)=>{
        const old=prior?.facts[i];
        if (prior?.snapshot===snapshot && prior?.transcript?.digest===transcript?.digest &&
            old?.quote===f.quote && old?.locator===f.locator) {
          if (old.routing) return {...old,routing:{...old.routing,pillars:[...old.routing.pillars]}};
          const routing=suggest(old);
          return {...old,approved:false,routing:{...routing,held:old.approved || routing.held}};
        }
        return {...f,definition:termDefinition(f.predicate,f.kind),approved:false,routing:suggest(f)};
      })};
    if (transcript) review.transcript=transcript;
    const accepted=await new Promise(done=>{
      this.dialog=new Review(this.app,review,done,prior);
      if (resolving) this.dialog.page=Math.max(0,Math.floor(review.facts.findIndex(f=>f.routing.held)/10));
      this.dialog.open();
    });
    if (!accepted || !this.active) return false;
    review.reviewedAt=new Date().toISOString();
    await commit(this.app.vault,review,bytes);
    await rebuild(this.app.vault,workflows);
    new Notice('Review saved. Maps and agent contexts are ready.');
    await this.showIndex();
    return true;
  }
};
