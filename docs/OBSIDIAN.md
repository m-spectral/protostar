# Protostar Workspace for Obsidian

## Install and open

For the three-grant audit, follow the [Protostar Grants demo](GRANTS.md). This guide covers the separate Workspace plugin and its 18 workflow cards.

Use Obsidian 1.13.7 or later. Create `<vault>/.obsidian/plugins/protostar-workspace/` and copy `main.js`, `manifest.json`, `styles.css` and `LICENSE` from the repository root into that folder. Open the vault in Obsidian. In **Settings → Community plugins**, turn on community plugins if prompted, then enable **Protostar Workspace** under **Installed plugins**. Choose the orbit ribbon icon or run **Protostar Workspace: Open workspace**. [Obsidian community plugin settings](https://obsidian.md/help/community-plugins)

A vault is a folder that Obsidian opens as a workspace. Each vault has its own plugins. If the command is missing, check the active vault and look for `main.js` directly inside `.obsidian/plugins/protostar-workspace/`. Reopen the vault after copying the files. [Open an existing folder as a vault](https://obsidian.md/help/vault)

If you see the original workflow cards, open **Protostar Workspace: Open workspace → Open maps and workflow contexts**. The plugin opens `Protostar/Protostar Index.md` in the active vault. A new vault has empty maps until you commit a review.

The plugin runs in the vault. It bundles its database and document readers. It needs no Python runtime, API key, model, backend or network connection. The separate reporting console has its own installation and signing procedure.

## First review

1. Choose **Create a source note**. Name it **Winter Opportunity** and enter these lines.

   ```text
   # Winter Opportunity
   Deadline: March 12, 2027
   Harbor Foundation funds Open Pantry.
   ```

2. Name the reviewer, select the **funder-guidelines** evidence type and inspect both passages. For a held passage, choose **Resource Development** if the passage concerns this funding opportunity, then check **Include**. Confirm the selected pillars on the other facts you include. Expand **Edit meaning and relationship** to change the subject, its type, a term, its definition, or the value. A linked entity produces a directed relationship.
3. Choose **Commit review and build maps**. Open the Semantics map to inspect the meaning of *deadline*. Open the Ontology map to follow *Harbor Foundation → funds → Open Pantry*. The evidence link at each assertion leads to its reviewed passage and source locator.
4. In the Workflows map, open Resource Development and the proposal contract. Its funder-guidelines input now links to the source. Its other required evidence types stay marked missing until reviewed inputs exist.
5. Edit the authored note in `Protostar/Inbox/`. Choose **Review an existing vault file** and select that same note. After a new review, current maps use its new assertions. The Evidence map retains the prior review, original bytes and reviewer attribution.

## Inputs

Choose external files with **Import files or a SQLite database**, choose existing vault content with **Review an existing vault file**, or write Markdown directly with **Create a source note**. External selection can include multiple files. Each gets a separate preview and commit.

| Format | Extracted content | Evidence locator |
|---|---|---|
| Markdown and UTF-8 text | Headings establish subjects. Fields, wikilinks and simple relationship sentences produce typed candidates. Other prose becomes a quoted statement for manual interpretation. Fenced code blocks are skipped. | Line number |
| CSV and TSV | Unique header names become properties. Name, title or ID identifies a record when available. | Logical record number including the header, plus column |
| JSON | A top-level object or array of objects. Nested field values retain their JSON representation. | Array position or root, plus field |
| SQLite `db`, `sqlite`, `sqlite3` | One selected ordinary table per review. Primary keys identify records. Single-column foreign keys to primary keys produce links. Views, BLOB fields and virtual tables are excluded. | Table, record ordinal and column within the saved snapshot |
| DOCX | Paragraph text from the main document body. | Body paragraph number |
| PDF | Embedded text using the PDF reader supplied by Obsidian. Scans need an OCR text export. | Page and extracted line |
| XLSX | Each populated worksheet cell retains its stored value. Row-one text supplies column labels. A cached value is used when present. Uncached formulas remain expressions and Excel date serials retain their stored representation. | Sheet name and cell address |
| EML | Decoded subject and message body. Import attachments separately. | Subject header or line in decoded body |
| SRT and VTT | Caption cue text. | Start and end time |
| Scans, images and recordings with a companion text file | Select the original and a UTF-8 OCR export or transcript together, for example `notice.png` + `notice.png.txt`, `meeting.mp3` + `meeting.mp3.vtt`, or `scan.pdf` + `scan.pdf.txt`. A matching companion in the same vault folder is also recognized. The receipt binds the derived text to its digest and the archived original. | Companion filename and line or caption time range |

For raw scans and recordings the optional local helper produces the named companion. From the repository root run `python3 tools/prepare_source.py notice.png` (Tesseract), `python3 tools/prepare_source.py scan.pdf` (Poppler and Tesseract), or `python3 tools/prepare_source.py meeting.mp3 --model /path/to/ggml-base.bin` (FFmpeg and whisper.cpp with an installed model). Then select both files. PDF OCR preserves page numbers through form-feed separators. You may also supply an existing UTF-8 OCR export or timestamped VTT/SRT transcript. The companion limit is 1 MiB. Check derived words and numbers against the original before approval.

Use a closed, self-contained SQLite backup. The **entire selected file**, including other tables, is archived on commit. For a database that must stay restricted, export only the cleared records as CSV or JSON and import that file. Each input is limited to 32 MiB and each review to 1,200 candidate facts. Larger collections can be split into named exports. General prose extraction is deterministic and conservative. Reviewers supply meanings that the parser cannot infer.

## Routing and later review

Routing uses the words in **each fact**. A sentence about donor stewardship and a board vote can appear in Resource Development and Governance and Strategy, with one source receipt. Broad words such as *grant* or *staff* alone can name candidate pillars but require a decision. Staff can override the suggestions, select additional pillars, keep a fact held, or dismiss it. The source's evidence type controls which workflow input slot it can fill. A pillar assignment alone does not establish that a file satisfies a workflow requirement.

Commit to save decisions and the outstanding queue. Open **Resolve held pillar matches**, choose the source, check one or more pillars and select **Include**. The next receipt supersedes the previous review. The Review MOC lists outstanding passages. The six pillar MOCs under **Workflows** contain accepted, current assertions with links to the exact evidence blocks. A dismissed or held passage is excluded from those lists. Agents can start at `Protostar/Protostar Index.md` and follow the path-qualified links. All material inside a single vault shares the same filesystem access boundary.

## What the plugin writes

| Vault location under `Protostar/` | Role |
|---|---|
| `Originals/` | Exact source bytes named by SHA-256 with a neutral `.bin` extension. Copy an archived file and restore the original extension to open it in its original application. |
| `Receipts/` | JSON named by the hash of its contents. Each receipt records the logical source, snapshot digest, table, reviewer label, time, category, candidates, decisions, quotes, locators and previous review ID. |
| `Evidence/` | Human-readable reviews with a stable block link per accepted fact. Current and superseded revisions are distinguished. |
| `Terms/` | Reviewed term definitions scoped by evidence category, with links to supporting assertions. Competing definitions are shown together for review. |
| `Entities/` | Subject types, literal properties and outgoing or incoming links. Identical reviewed entity names share a page. Disambiguate unrelated names in the review form. |
| `Maps/` and `Protostar Index.md` | The knowledge navigation tree for people, Obsidian and the globe. |
| `ICM/CONTEXT.md` | Agent entry point linking all workflow contracts by pillar. |
| `ICM/<workflow>/CONTEXT.md` | The 18 workflow contracts, compiled from the nonprofit workspace cards. Agents can follow current input links, cite evidence blocks, identify gaps and draft for the named reviewer. |
| `Inbox/` | Staff-authored notes created in the plugin. |

A source revision is keyed by vault path or uploaded filename plus the selected SQLite table. Reimport through the same entry point and name to revise it. Give unrelated uploads distinct filenames. An amendment with a different name is a separate source. Staff review its effect on prior assertions. Sources with the evidence type **general** appear in the catalog and can be reclassified in a later review.

**Verify sources and rebuild maps** checks receipt and snapshot hashes and rebuilds the derived pages. An edit to a generated page is preserved and reported. Move the edited note aside, then rebuild to regenerate the catalog version. If a build is interrupted after the receipt is saved, rerun the command. Agent contexts have the same filesystem access boundaries as the vault. Keep confidential sources in a vault accessible only to the intended readers. A reviewer label records attribution. The independently signed monthly report is handled by the reporting console.

## Open the globe

On desktop, install and enable **Omega Centaur** (`omega-centaur`) in the same vault. Choose **Protostar Workspace: Open Omega Centauri globe** and use MOC grouping. Protostar emits `type: moc`, path-qualified `moc` links and parent breadcrumbs. Omega draws those links and groups the nodes. [Omega Centauri installation and controls](https://github.com/m-spectral/omega-centauri)

## Build and verify

Use Node.js 22.18 or later. Run the checks and rebuild Workspace from the repository root.

```sh
npm ci
npm run verify
npm run build
```

The lockfile pins build inputs. The build embeds the workflow cards and dependency notices in `main.js`. The installable bundle is committed for offline installation. GitHub Actions checks that a fresh build matches it. To reproduce the installable ZIP from a release commit, run:

```sh
git archive --format=zip --prefix=protostar-workspace/ -o protostar-workspace.zip HEAD LICENSE main.js manifest.json styles.css
```

## Try a multi-pillar source

Import the [synthetic community grant brief](../examples/intake/Community%20grant%20brief.txt). The donor briefing sentence suggests both Resource Development and Governance and Strategy. Confirm the suggestions you accept with **Select all ready facts**, enter a reviewer name and commit. Open the six pillar maps under **Workflows**, then open the **Review** map. “Ask staff about the grant” stays there until a person chooses where it belongs or dismisses it. Use **Resolve held pillar matches** to make that decision without uploading the original again.
