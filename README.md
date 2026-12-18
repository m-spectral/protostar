<div align="center">

# Protostar Core

<img src="docs/assets/protostar-hero.png" alt="The Protostar name and orbit logo sit beside a blue and orange stellar cloud crossed by orbital paths. The caption reads “Native architecture for agentic systems.”" width="100%">

### Trace nonprofit decisions back to their sources

Local files → reviewed passages → linked Obsidian notes<br>
TypeScript grant reviews · Obsidian · 18 nonprofit workflows<br>
One citation can serve several teams

| Routing the sample grant brief | Passages ready | Held for a decision | Teams matched |
|:---|:---:|:---:|:---:|
| By passage | **5** | **1** | **6** |
| By heading alone | 0 | 6 | 0 |

[<kbd>Core 0.1.0</kbd>](docs/GRANTS.md) [<kbd>Protostar Workspace 0.2.0</kbd>](manifest.json) [<kbd>Obsidian 1.13.7+</kbd>](docs/OBSIDIAN.md#install-and-open) [<kbd>GPL-3.0-only</kbd>](LICENSE)

[Grant compliance demo](docs/GRANTS.md) · [Install](#install) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Benchmarks](#benchmarks) · [Documentation](#documentation)

</div>

```sh
node examples/intake/preview.cjs
```

```text
Line 2 | Finance, Legal and Operations
Line 3 | Governance and Strategy + Resource Development
Line 4 | Programs and Impact
Line 5 | Held for review
Line 6 | Communications and Advocacy
Line 7 | People and Culture
Heading only | 0 ready, 6 held, 0 pillars
By passage | 5 ready, 1 held, 6 pillars
```

A grant brief can set a deadline for finance and tell the fundraising team to include a board vote in a donor briefing.
When each team copies its own excerpt, a later correction can leave two versions in circulation.
How can both teams check the wording and see who reviewed it?
**Protostar** gives each team a map of content (MOC), a note that links related work.
Both maps can point to the same passage, its location in the file and the review that accepted it.

Run the preview from the repository root with Node.js 22 or later. It applies the plugin’s routing rules to a [synthetic brief](examples/intake/Community%20grant%20brief.txt) and prints suggestions.
The next step is a [review in Obsidian](docs/OBSIDIAN.md#try-a-multi-pillar-source).

## Protostar Core verifies grant obligations and tests agent answers

From the repository root with Node.js 22.18 or later, run the synthetic grant audit and create an Obsidian vault in a new sibling folder.

```sh
npm ci
npm run demo
npm run vault
```

| Case | Staff decision | Expected result |
|---|---|---|
| G-101 | Approve the amendment to the report deadline. | The outdated response scores 4/7. The corrected response scores 7/7. |
| G-102 | Review two schedules that disagree. | The deadline stays on hold. Guessing a date costs one point. |
| G-103 | Check actual spending and missing services. | Two spending exceptions remain visible even when the agent answers all seven checks correctly. |

Open **Protostar Grant Demo** as a vault and read **Start here**. This dedicated grant demo uses the same TypeScript engine as the command line. The 18-workflow Workspace plugin below is a separate application.
The [Core guide](docs/GRANTS.md) covers local approvals, the optional Model Context Protocol (MCP) connection, evidence formats and evaluation.

## Protostar and Omega Centauri share the same notes

| Project | What you do | What you see |
|---|---|---|
| **Protostar Workspace** | Import a source, check its meaning and choose who needs it. | Evidence, definitions, relationships and workflow notes in the vault. |
| [Omega Centauri](https://github.com/m-spectral/omega-centauri) | Enable **Omega Centaur** in the same desktop vault and open the globe. | The notes grouped by their maps, with lines between linked notes. |

The globe reads the links already in the vault. Follow the [globe setup guide](docs/OBSIDIAN.md#open-the-globe) to open it from Protostar.

## Highlights

| | |
|---|---|
| **Each fact has a location** | A date can point to a PDF page, a spreadsheet cell or a line in a note. [Input formats](docs/OBSIDIAN.md#inputs) |
| **Two teams share one citation** | The donor briefing on line 3 appears on two maps after review. [Sample brief](examples/intake/Community%20grant%20brief.txt) |
| **Unclear passages stay visible** | “Ask staff about the grant” stays in the queue until a reviewer chooses a team or dismisses it. [Review queue](docs/OBSIDIAN.md#routing-and-later-review) |
| **Edits keep their history** | The Evidence map distinguishes current reviews from earlier revisions. [Review records](docs/OBSIDIAN.md#what-the-plugin-writes) |
| **Every workflow names its reviewer** | The proposals workflow names the authorized submitter. The board packet goes to the board liaison. [All 18 workflows](workspace/Index.md) |
| **Missing inputs stay visible** | An award agreement can support grant compliance while the finance summary and delivery report remain open. [Grant compliance](workspace/workflows/grant-compliance.md) |

See [what the plugin writes](docs/OBSIDIAN.md#what-the-plugin-writes) for the files behind each link.

## Install

From the root of a fresh Git checkout on macOS or Linux, create a new sibling folder called `Protostar Demo` and check the installed copy.

```sh
git archive --prefix='Protostar Demo/.obsidian/plugins/protostar-workspace/' HEAD main.js manifest.json styles.css LICENSE | tar -xf - -C ..
diff -s main.js '../Protostar Demo/.obsidian/plugins/protostar-workspace/main.js'
```

In Obsidian 1.13.7 or later, choose **Open folder as vault** and select **Protostar Demo**.
Under **Settings → Community plugins**, enable **Protostar Workspace**. Open the command palette and run **Protostar Workspace: Open workspace**.

For an existing vault, use the [manual installation instructions](docs/OBSIDIAN.md#install-and-open).

## Quick start

Use the synthetic brief first. The plugin runs locally and includes its file readers. You can do the whole review offline.

```sh
cat 'examples/intake/Community grant brief.txt'
```

```text
# Community Services Award (synthetic example)
The financial report is due March 15, 2027.
The donor briefing must include the board vote.
Schedule service visits for 20 participants.
Ask staff about the grant.
Send the newsletter in June.
New employee onboarding begins Monday.
```

| In Obsidian | What to check |
|---|---|
| Run **Protostar Workspace: Import files or a SQLite database**. | Select `examples/intake/Community grant brief.txt` from this repository. |
| Enter a reviewer name and select **award-agreement**. | Use the brief as a stand-in for a signed award in this exercise. A real filing needs the executed agreement. |
| Inspect the six passages and choose **Select all ready facts**. | Five are selected. Line 5 stays on hold because the sentence leaves the owner unclear. |
| Choose **Commit review and build maps**. | Obsidian opens `Protostar/Protostar Index.md`. |
| Follow **Protostar Workflows MOC → Protostar Finance Legal and Operations MOC**. | Under **Reviewed facts**, find the financial report deadline. |
| Select **evidence** next to March 15, 2027. | Obsidian jumps to the sentence on line 2 in the reviewed copy. |

For a second exercise, [create a source note](docs/OBSIDIAN.md#first-review) and connect a funder to the program it supports.

## Use it from your agent

Give a file-reading assistant access to a vault cleared for its use. The Interpretable Context Methodology (ICM) organizes each task into evidence, procedure, deliverable and review criteria.

```text
Read Protostar/ICM/CONTEXT.md and follow Grant compliance and audit preparation.
List each obligation, its deadline and the evidence block supporting it.
Flag missing inputs and leave the filing decision to the grants manager.
```

Your assistant runs the task. Protostar supplies the [workflow notes and source links](docs/OBSIDIAN.md#what-the-plugin-writes).

## The plugin adds reviewed evidence to the workflow cards

The repository and a working vault have different starting points.

| If you open | What you can do there | What changes after a review |
|---|---|---|
| [`workspace/Index.md`](workspace/Index.md) in this repository | Browse the 18 original cards and read their requirements. | The cards remain reusable templates. |
| `Protostar/Protostar Index.md` in a vault | Browse the reviewed evidence, definitions, entities and team maps. | New facts appear on the maps you confirmed. |
| `Protostar/ICM/CONTEXT.md` in a vault | Pick a task and follow its input links. | The affected workflows list current sources under **Current inputs**. |

For example, the [grant compliance card](workspace/workflows/grant-compliance.md) lists three required types of evidence.
Open `Protostar/ICM/grant-compliance/CONTEXT.md` in the demo vault.
The award now has a link, while the other two inputs each say “Missing reviewed evidence.”

The [vault folder guide](docs/OBSIDIAN.md#what-the-plugin-writes) shows where to look after the first commit.

## Imports preserve the location of each passage

| Source | What Protostar extracts | How to find the original |
|---|---|---|
| Markdown or plain text | Fields, simple relationships, note links and other statements | Line number |
| PDF with selectable text | Text on each page | Page and extracted line |
| Word document | Main document text | Paragraph number |
| Excel workbook | Stored cell values | Sheet and cell address |
| Comma- or tab-separated table | Values under each column heading | Record number and column |
| JSON file | Fields of an object or an array of objects | Object position and field |
| SQLite backup | One selected table per review | Table, record and column |
| Email saved as `.eml` | Subject and decoded message | Header or body line |
| Caption file | Spoken text from each cue | Start and end time |
| Scan, image or recording | Text from a companion file | Companion name plus line, page or time |

For a recording called `meeting.mp3`, select it together with `meeting.mp3.vtt`.
For a scan, supply text from optical character recognition (OCR), which turns letters in an image into searchable text.

A review accepts up to 1,200 proposed facts from a source up to 32 MiB. Companion text is limited to 1 MiB.
The archive includes the **entire original file**, including unselected SQLite tables. Export only the rows that every reader of the vault may see.

The [input guide](docs/OBSIDIAN.md#inputs) covers file extensions, local OCR, transcription and database backups.

## A review decides where a passage belongs

A pillar is a team’s area of responsibility. A reviewer makes two decisions at different levels.

| Decision | Applies to | Example |
|---|---|---|
| **Pillar** | One passage | Line 3 mentions both the board vote and the donor briefing. Keep both suggested teams. |
| **Evidence type** | The whole source | Choose `award-agreement` when the document contains the executed terms of a grant. |

To see the effect of a decision, run **Resolve held pillar matches** and open the sample brief.
Assume the development team owns the follow-up on line 5.
Choose **Resource Development**, check **Include** and commit the review.

Open the Resource Development map again.
The follow-up now appears alongside the donor briefing, and the Review map has no remaining matches.
The Evidence map still links to the first review.

The [routing guide](docs/OBSIDIAN.md#routing-and-later-review) explains how to hold, dismiss or reassign a passage.

## Definitions and relationships answer different questions

The semantic layer is the set of definitions used to interpret each source.
The ontology records which people, organizations, documents and other things those definitions describe, and how they relate.

| Question | Open in the vault | Example |
|---|---|---|
| What does this word mean? | **Semantics → deadline** | The date or time by which the named action is due. |
| What is due? | **Ontology → financial report** | The report is due March 15, 2027. |
| Who funds this program? | **Ontology → Open Pantry** | An incoming link can point to Harbor Foundation. |
| Where did the answer come from? | **evidence** beside the claim | The exact passage and its location in the source. |

Try **Create and review a source note**. Name it **Winter Opportunity** and enter the following text.

```text
# Winter Opportunity
Deadline: March 12, 2027
Harbor Foundation funds Open Pantry.
```

Choose **funder-guidelines** for this mock opportunity. Confirm **Resource Development** and **Include** for both passages.
Under **Edit meaning and relationship**, check that the date is a **Literal value** and the recipient is a **Linked entity**.
After the review, the funder and recipient pages link to each other.

The [first review guide](docs/OBSIDIAN.md#first-review) walks through the resulting notes and a later correction.

## Eighteen workflows tell staff what to produce

Each workflow lists its required evidence, the work to perform, the deliverable and the reason to hold it for review.

| Team | Workflow | Who reviews the result |
|---|---|---|
| Governance and Strategy | [Board packet](workspace/workflows/board-packet.md) | Board liaison |
| Governance and Strategy | [Meeting minutes and resolutions](workspace/workflows/minutes.md) | Board secretary |
| Governance and Strategy | [Strategic plan and key performance indicators](workspace/workflows/strategic-kpis.md) | Strategy lead |
| Resource Development | [Funder and donor prospecting](workspace/workflows/prospecting.md) | Development director |
| Resource Development | [Proposal and letter of inquiry](workspace/workflows/proposal.md) | Authorized submitter |
| Resource Development | [Donor stewardship and briefings](workspace/workflows/stewardship.md) | Relationship manager |
| Programs and Impact | [Partnership scoping](workspace/workflows/partnerships.md) | Partnerships lead |
| Programs and Impact | [Program playbooks and materials](workspace/workflows/playbooks.md) | Program director |
| Programs and Impact | [Impact synthesis and lessons learned](workspace/workflows/impact.md) | Evaluation lead |
| Communications and Advocacy | [Impact stories and newsletters](workspace/workflows/stories.md) | Communications editor |
| Communications and Advocacy | [Policy and advocacy brief](workspace/workflows/policy-brief.md) | Policy director |
| Communications and Advocacy | [Crisis and rapid response](workspace/workflows/crisis.md) | Designated spokesperson |
| Finance, Legal and Operations | [Budget versus actuals](workspace/workflows/budget-actuals.md) | Finance lead |
| Finance, Legal and Operations | [Grant compliance and audit preparation](workspace/workflows/grant-compliance.md) | Grants manager |
| Finance, Legal and Operations | [Vendor and contract review](workspace/workflows/contracts.md) | Contract owner |
| People and Culture | [Hiring kits and volunteer role packs](workspace/workflows/hiring.md) | Hiring manager |
| People and Culture | [Role-based 90-day onboarding](workspace/workflows/onboarding.md) | Supervising manager |
| People and Culture | [Policy and handbook questions](workspace/workflows/handbook.md) | Policy owner |

For a proposal, open `Protostar/ICM/proposal/CONTEXT.md`.
The Winter Opportunity exercise supplies a link under **funder-guidelines**.
Staff still need an approved budget plan and a report of work already delivered.
Check that the guidance covers the right grant cycle before relying on the deadline.

Staff or their assistant draft the deliverable and record the decision in a [workflow record](workspace/templates/Workflow-record.md).
The [workflow input guide](docs/OBSIDIAN.md#routing-and-later-review) explains why each input appears.

## Earlier reviews keep the wording behind a decision

| File under `Protostar/` | What it preserves |
|---|---|
| `Inbox/` | Source notes staff wrote in the plugin |
| `Originals/` | The bytes of each archived source |
| `Receipts/` | The reviewer label, time, choices, quoted passages and previous review identifier |
| `Evidence/` | Readable notes with links to individual accepted and held passages |
| `Terms/` and `Entities/` | Definitions, properties, incoming links and outgoing links |
| `Maps/` | Team pages, current and prior evidence, and the queue |
| `ICM/` | The workflow index and the 18 sets of task instructions |

Change March 12 to March 19 in `Protostar/Inbox/Winter Opportunity.md`.
Run **Review an existing vault file**, choose that note again and review both passages.
The current deadline note shows March 19. The earlier review keeps March 12.

**Verify sources and rebuild maps** checks the stored SHA-256 fingerprints, which identify file contents, before rebuilding the notes.
A reviewer name records attribution. The reporting console below handles signatures for monthly reports.

For changed filenames, interrupted builds or manual edits, follow the [rebuild instructions](docs/OBSIDIAN.md#what-the-plugin-writes).

## The globe shows how teams share sources

| In the desktop vault | What to look for |
|---|---|
| Enable **Omega Centaur** and run **Protostar Workspace: Open Omega Centauri globe**. | The globe displays the vault’s linked Markdown notes. |
| Group by MOC. | Team maps sit under the Workflows map. Definitions and entities have their own maps. |
| Search for `financial report` and open the result. | The report note links to its deadline and the passage on line 2. |

To see why the donor briefing appears twice, follow the citations on the Governance and Resource Development maps.
Both open the same evidence block. The globe draws those connections from the notes themselves.

See [globe setup and controls](docs/OBSIDIAN.md#open-the-globe) for the desktop companion.

## The reporting console reproduces the board packet totals

The separate Python console calculates monthly totals and verifies a reviewer’s signature before export.
Run its synthetic example from the repository root with Python 3.9 or later, a POSIX shell and an OpenSSL-compatible command line.

```sh
sh reporting/demo.sh
```

```text
Verified that unsigned export was blocked.
Verified OK
Recovered the same ledger from backup.
```

| September 2026 measure | Actual | Target | Actual less target |
|---|---:|---:|---:|
| Active participants | 20 | 18 | +2 |
| Completed services | 28 | 30 | -2 |
| Repeat participants | 8 | 10 | -2 |

Compare those totals with the [sample board packet](workspace/examples/Board-packet.md).
A participant can receive more than one service. The packet separates the number of people reached from the number of services delivered.

The demo uses a temporary signing key. The [operator runbook](reporting/docs/RUNBOOK.md) describes separate reviewer custody and backup recovery.

## How it works

```mermaid
flowchart LR
    A[Source] --> B[Extract passages] --> C{Review}
    C -->|Hold| D[Review queue]
    D --> C
    C -->|Accept| E[Cited facts]
    E --> F[Terms and entities] --> G[Team maps]
    E --> H[Workflow inputs]
    G & H --> I[Globe]
```

1. **Read** the selected file and keep a location for each passage.
2. **Review** its meaning, suggested teams and evidence type.
3. **Save** the original and a receipt for the reviewer’s decisions.
4. **Build** linked notes for accepted facts and list open decisions in the queue.
5. **Follow** the links from a team map, a workflow or the globe to the [reviewed evidence](docs/OBSIDIAN.md#what-the-plugin-writes).

## Benchmarks

This comparison measures routing coverage on the six sentences in the [community grant brief](examples/intake/Community%20grant%20brief.txt).
The baseline assigns every sentence the result of checking the heading alone.
The second run checks each sentence separately using the same [routing rules](plugin/routing.cjs).

| Text checked | Passages with a proposed team | Passages held | Distinct teams proposed |
|---|---:|---:|---:|
| Heading alone | 0 of 6 | 6 of 6 | 0 of 6 |
| Each passage | 5 of 6 | 1 of 6 | 6 of 6 |

A passage counts as ready when the rules find at least one distinctive phrase.
Two matches on line 3 count as one ready passage and two teams.
The preview prints the results and writes no files.

```sh
node examples/intake/preview.cjs
```

**Known limits.** One of the six passages, “Ask staff about the grant,” has only general cues.
The exercise measures suggestions on one synthetic English document. It gives no estimate of accuracy on other organizations’ files.
Review the [held passage in Obsidian](docs/OBSIDIAN.md#try-a-multi-pillar-source) to decide where it belongs.

## Documentation

| Page | What it covers |
|---|---|
| [Core grant guide](docs/GRANTS.md) | Three-grant demo, review format, agent access and audit results |
| [Obsidian guide](docs/OBSIDIAN.md) | Install, import, review, source history, globe controls and reproducible builds |
| [Workspace index](workspace/Index.md) | Six pillars and 18 workflow cards |
| [Evidence register](workspace/guides/Evidence.md) | Accepted sources and the distinction between actuals and projections |
| [Definitions](workspace/guides/Definitions.md) | Counts, rates and reporting units |
| [Operations](workspace/guides/Operations.md) | Staff responsibilities, casework boundaries and entity names |
| [Reporting console](reporting/README.md) | Run the monthly example and prepare a pilot |
| [Reporting architecture](reporting/ARCHITECTURE.md) | Components and deployment requirements |
| [Input contracts](reporting/docs/INPUTS.md) | Event and plan fields, Markdown inputs and domain rules |
| [Operator runbook](reporting/docs/RUNBOOK.md) | Approval, export and recovery |
| [Validation record](reporting/docs/VALIDATION.md) | Pilot checks and their limits |
| [Security](SECURITY.md) | Handling source material and reporting a problem privately |
| [Code of conduct](CODE_OF_CONDUCT.md) | Participation and handling concerns |

The workflows build on the Protostar nonprofit starter kit and Jake Van Clief’s Interpretable Context Methodology.
For local development, follow the [build and verification steps](docs/OBSIDIAN.md#build-and-verify).

## License

[GNU General Public License, version 3 only](LICENSE) permits commercial use under its terms. The plugin bundle includes notices for sql.js, Papa Parse, fflate and PostalMime.
[Contributing](CONTRIBUTING.md) covers changes and tests. The [changelog](CHANGELOG.md) records version history.
