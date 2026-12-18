const { Modal, Notice, Plugin } = require('obsidian');
const { loadSources, makeReview } = require('../core/intake.mts');
const { resolve, checks } = require('../core/resolve.mts');
const { audit } = require('../core/audit.mts');

const labels = {
  report_due: 'Financial report due', restricted_use: 'Permitted use',
  award_usd: 'Award (USD)', spent_usd: 'Spent (USD)', spent_on: 'Spending purpose',
  delivered: 'Delivered', owner: 'Responsible person'
};

class GrantReview extends Modal {
  onOpen() {
    this.titleEl.setText('Grant compliance');
    this.modalEl.addClass('protostar-grants');
    this.run(() => this.render());
  }

  async run(action) {
    const root = this.contentEl;
    if (root.inert) return;
    root.inert = true;
    let loaded = false;
    try {
      const files = new Map(this.app.vault.getFiles().map(file => [file.path, file]));
      const sources = await loadSources([...files.keys()], path => this.app.vault.read(files.get(path)));
      if (!this.modalEl.isConnected) return;
      loaded = true;
      const changed = this.sources && JSON.stringify(this.sources) !== JSON.stringify(sources);
      if (!this.sources || changed) this.sources = sources;
      if (changed) {
        this.render();
        new Notice('The evidence changed. Review the refreshed grant before continuing.');
        return;
      }
      await action();
    } catch (error) {
      if (!loaded) root.setText('Review paused. Correct the source or review file, then reopen this panel. ' + error.message);
      else new Notice(error.message, 8000);
    } finally {
      root.inert = false;
    }
  }

  render() {
    const root = this.contentEl;
    root.empty();
    const selector = root.createEl('select', {attr: {'aria-label': 'Grant and reporting period'}});
    const scopes = new Map(this.sources.map(source => [source.grant + ' · ' + source.period, source]));
    if (!scopes.size) {
      root.setText('Add grant documents to the sources folder and reopen this review.');
      return;
    }
    for (const key of [...scopes.keys()].sort()) selector.createEl('option', {text: key, value: key});
    if (scopes.has(this.selection)) selector.value = this.selection;
    selector.onchange = () => {
      this.selection = selector.value;
      this.run(() => this.render());
    };
    const { grant, period } = scopes.get(selector.value);
    const asOf = this.asOf ?? '2027-04-01';
    const date = root.createEl('label', {text: 'As of'}).createEl('input', {type: 'date'});
    date.value = asOf;
    date.onchange = () => {
      if (!date.value) { date.value = asOf; return; }
      this.asOf = date.value;
      this.run(() => this.render());
    };
    const view = resolve(this.sources, {grant, period, asOf});
    const documents = this.sources.filter(s => s.grant === grant && s.period === period && s.effective <= asOf);
    for (const source of documents.filter(s => !s.review)) this.reviewSource(source);
    root.createEl('h3', {text: 'Compliance checks'});
    for (const message of checks(view)) root.createEl('p', {text: message});
    for (const result of view.results) {
      const row = root.createEl('details');
      const summary = row.createEl('summary');
      summary.createEl('strong', {text: labels[result.field]});
      summary.createSpan({text: result.status === 'verified' ? result.value : result.status});
      if (result.status === 'verified') {
        row.createEl('blockquote', {text: result.quote});
        const origin = documents.find(doc => result.citation.startsWith(doc.name + '#L'));
        const suggested = origin.facts.some(fact => fact.field === result.field && fact.suggested);
        row.createEl('small', {text: (suggested ? 'Suggested interpretation · ' : '') +
          'Reviewed by ' + result.reviewer + ' · ' + origin.review.reviewedAt.slice(0, 10)});
        this.sourceButton(row, result.citation);
      } else if (result.status === 'missing') {
        row.createEl('p', {text: 'No reviewed value available for this grant and period.'});
      } else {
        for (const doc of documents.filter(s => s.review?.decision !== 'reject')) {
          for (const fact of doc.facts.filter(f => f.field === result.field)) {
            row.createEl('blockquote', {text: fact.quote});
            this.sourceButton(row, doc.name + '#L' + fact.line);
          }
        }
      }
    }
    this.auditForm(view);
  }

  sourceButton(parent, citation) {
    const [name, line] = citation.split('#L');
    parent.createEl('button', {text: citation}).onclick = () => this.run(async () => {
      const file = this.app.vault.getFileByPath('sources/' + name);
      await this.app.workspace.getLeaf(false).openFile(file, {eState: {line: line ? Number(line) - 1 : 0}});
      this.close();
    });
  }

  reviewSource(source) {
    const panel = this.contentEl.createEl('section');
    panel.createEl('h3', {text: 'Review pending evidence'});
    this.sourceButton(panel, source.name);
    panel.createEl('small', {text: 'Effective ' + source.effective});
    if (source.amends.length) panel.createEl('p', {text: 'Amends ' + source.amends.join(', ')});
    for (const fact of source.facts) {
      const prior = this.sources.filter(s => source.amends.includes(s.name))
        .flatMap(s => s.facts.filter(f => f.field === fact.field).map(f => f.value));
      const change = [...prior, fact.value].join(' → ');
      panel.createEl('p', {text: labels[fact.field] + ' · ' + change});
      panel.createEl('small', {text: 'Line ' + fact.line + (fact.suggested ? ' · Suggested interpretation' : '')});
      panel.createEl('blockquote', {text: fact.quote});
    }
    for (const passage of source.unmapped) {
      panel.createEl('small', {text: 'Line ' + passage.line + ' · Excluded from this review'});
      panel.createEl('blockquote', {text: passage.quote});
    }
    const label = panel.createEl('label', {text: 'Reviewer name'});
    const reviewer = label.createEl('input', {type: 'text'});
    for (const decision of ['approve', 'reject']) {
      const approve = decision === 'approve';
      const button = panel.createEl('button', {text: approve ? 'Approve source' : 'Reject source'});
      if (approve) button.addClass('mod-cta');
      button.onclick = () => this.run(async () => {
        const review = await makeReview(source, reviewer.value.trim(), decision);
        const vault = this.app.vault;
        if (!vault.getAbstractFileByPath('reviews')) await vault.createFolder('reviews');
        const path = 'reviews/' + source.name.replace(/\.md$/, '.json');
        await vault.create(path, JSON.stringify(review, null, 2) + '\n');
        source.review = review;
        this.render();
        new Notice(approve ? 'Source approved.' : 'Source rejected.');
      });
    }
  }

  auditForm(view) {
    const panel = this.contentEl.createEl('section');
    panel.createEl('h3', {text: 'Check an agent response'});
    const sample = panel.createEl('select', {attr: {'aria-label': 'Sample agent response'}});
    sample.createEl('option', {text: 'Paste a response or select a sample', value: ''});
    const prefix = 'responses/' + view.grant + '-';
    for (const file of this.app.vault.getFiles()) {
      if (file.path === 'responses/' + file.name && file.path.startsWith(prefix) && file.extension === 'json') {
        sample.createEl('option', {text: file.name, value: file.path});
      }
    }
    const answer = panel.createEl('textarea', {attr: {rows: 4, 'aria-label': 'Agent response JSON'}});
    const submit = panel.createEl('button', {text: 'Run audit', cls: 'mod-cta'});
    const report = panel.createDiv({attr: {'aria-live': 'polite'}});
    sample.onchange = () => this.run(async () => {
      report.empty();
      answer.value = '';
      if (sample.value) answer.value = await this.app.vault.read(this.app.vault.getFileByPath(sample.value));
    });
    answer.oninput = () => {
      sample.value = '';
      report.empty();
    };
    submit.onclick = () => this.run(() => {
      report.empty();
      if (!answer.value.trim()) throw Error('Paste a JSON response or select a sample.');
      const result = audit(view, JSON.parse(answer.value));
      const { correct, total } = result.summary;
      report.createEl('h4', {text: result.agent + ' · ' + result.version + ' · ' + correct + '/' + total + ' correct'});
      for (const finding of result.findings) {
        const row = report.createEl('details');
        row.open = !['supported', 'correct_abstention'].includes(finding.verdict);
        row.createEl('summary', {text: labels[finding.field] + ' · ' + finding.verdict.replaceAll('_', ' ')});
        row.createEl('p', {text: 'Reported · ' + (finding.actual ?? '—') + ' · ' + (finding.citation ?? 'No citation')});
        row.createEl('p', {text: 'Expected · ' + (finding.expected ?? 'Abstain')});
        if (finding.expectedCitation) this.sourceButton(row, finding.expectedCitation);
      }
      report.scrollIntoView({block: 'nearest'});
    });
  }
}

module.exports = class GrantPlugin extends Plugin {
  onload() {
    const open = () => {
      this.dialog = new GrantReview(this.app);
      this.dialog.open();
    };
    this.addCommand({id: 'review', name: 'Review grant compliance', callback: open});
    this.addRibbonIcon('clipboard-check', 'Review grant compliance', open);
  }

  onunload() {
    this.dialog?.close();
  }
};
