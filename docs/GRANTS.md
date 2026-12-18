# Protostar Core · Grant compliance

Core 0.1.0 resolves seven fields for one grant, reporting quarter and date. The working example uses fictional records from Riverbend. The standalone Obsidian adapter and the local command line share the same review, date, spending and scoring rules.

## Start with the Desktop demo

[Follow the evidence on GitHub](REFERENCE-AUDIT.md) without installing anything. To try the review yourself, download **Protostar-Grant-Demo-0.1.0.zip** from [Releases](https://github.com/m-spectral/protostar/releases) and extract it into a new folder. If the preview is unavailable, [build the same vault from source](#reproduce-locally).

Use the folder containing `Start here.md` and the hidden `.obsidian` directory. Keep this fictional exercise separate from your work vault.

Open the **Protostar Grant Demo** folder as a vault in Obsidian 1.13.7 or later on desktop. The prepared vault includes the plugin. Under **Settings → Community plugins**, enable **Protostar Grants** and run **Protostar Grants: Review grant compliance** from the command palette. Follow **Start here**.

| Case | What to do | Expected result |
|---|---|---|
| G-101 | Set the date to February 28, 2027, then April 1, 2027. | The first date shows March 15. Once the amendment takes effect on March 1 the pending date is withheld. |
| G-101 | Inspect the quote and prior value. Enter a reviewer name and approve the source. | April 15 becomes current. Original award terms remain in effect. Open the citation to see line 8 of the amendment. |
| G-101 | Select the outdated response and run the audit. Repeat with the corrected response. | The first has a stale date, another grant’s citation and an incorrect service count. The second matches all seven reviewed fields. |
| G-102 | Compare the award with the second schedule. | Core withholds the deadline because the schedules conflict. An agent guessing one scores 6/7. |
| G-103 | Read the finance exceptions and run the abstention sample. | Spending of USD 3,100 exceeds the USD 3,000 award. Travel differs from the approved food vouchers category. The agent correctly withholds the missing service count. |

**Reference audit.md** is a fixed, fully reviewed example. The live panel reads your own reviews. The demo has no dependency on the globe or the original Workspace plugin.

## Reproduce locally

Use Node.js 22.18+ with npm. From the project root on a fresh checkout, install the pinned packages once. All demo commands then work offline.

```sh
npm ci
npm run demo
npm run vault -- "../Riverbend practice"
```

The console prints the reference audit. The vault command creates a new folder, withholding the G-101 amendment review for the exercise. It refuses to replace an existing folder. Use a fresh path to repeat the exercise.

## Review on the command line

Use the new **Riverbend practice** folder from the previous step. Inspect the quotes, fields, source digests and amendment targets. Then assign your own reviewer label. A decision covers all mapped fields in one source.

```sh
node core/cli.mts inspect "../Riverbend practice"
node core/cli.mts review "../Riverbend practice" g101-amendment.md approve "Demo reviewer"
node core/cli.mts view "../Riverbend practice" G-101 2027-Q1 2027-04-01
```

Use `reject` to dismiss a pending source. Each source can receive one decision. For a correction, supply a new dated source with a distinct filename and an explicit reference to the affected document. A changed source, interpretation or decision that fails fingerprint verification stops the review. Preserve the original files and receipts together.

## Local data contract

Start from the [award](../examples/grants/sources/g101-award.md), [amendment](../examples/grants/sources/g101-amendment.md), [finance summary](../examples/grants/sources/g101-finance.md) and [service record](../examples/grants/sources/g101-delivery.md). One workspace represents one organization. Use a separate directory per organization.

| Input | Rule |
|---|---|
| `sources/*.md` | UTF-8 Markdown, a unique lowercase filename using letters, numbers and hyphens. One grant and quarter per file. |
| Grant and Period | Stable grant ID such as `G-101` and a quarter such as `2027-Q1`. |
| Evidence and Effective | A supported evidence type below and an ISO calendar date such as `2027-03-01`. |
| Amends | Comma-separated filenames of earlier sources of the same grant, quarter and evidence type. A later date alone cannot replace a term. |
| `suggestions/<stem>.json` | Optional proposed mappings for passages the rules left unmapped. |
| `reviews/<stem>.json` | Reviewer label, decision, timestamp and fingerprint of the decision, source digest and mapped passages. |
| `responses/*.json` | Agent submissions in the [sample answer format](../examples/grants/responses/G-101-corrected.json). The panel lists sample files beginning with the selected grant ID and a hyphen. |

| Evidence type | Example labels | Fields |
|---|---|---|
| `award-agreement` | Financial report deadline, Restricted use, Award USD, Report owner | `report_due`, `restricted_use`, `award_usd`, `owner` |
| `finance-summary` | Spent USD, Spent on | `spent_usd`, `spent_on` |
| `delivery-report` | Completed services | `delivered` |

Amounts are nonnegative decimal strings with up to 12 whole digits and either zero or two decimal places. Core drops a trailing `.00`. Dates use `YYYY-MM-DD`. Counts are whole numbers. Compare one cumulative amount and one exact spending category per grant and quarter. A mismatch flags a question for the grants manager.

Core uses the reviewed records effective on or before the query date. It preserves historical terms when a different field changes. Conflicting values require an approved correction naming all affected sources. Unreviewed claims withhold the affected fields. The date selector reconstructs effective terms using the reviews available today. Reviewer labels provide attribution. Fingerprints detect changes to retained records, while identity verification and independent backups remain operational responsibilities.

## Optional assisted interpretation

A person or an external assistant can supply a proposed field for an unmapped line. Give the assistant only the cleared passage and line number. For example, line 10 of the [Reading Room agreement](../examples/grants/sources/g102-award.md) describes who is responsible in prose. Ask for the exact role as a JSON mapping.

```json
[{"line": 10, "field": "owner", "value": "Literacy coordinator"}]
```

Save the returned list in `suggestions/g102-award.json` before review. The [included suggestion](../examples/grants/suggestions/g102-award.json) simulates this exchange. Core checks the source location, value, allowed field and duplicate mappings. The reviewer decides whether the quoted passage actually supports the interpretation. Only approved mappings can enter a verified result. Core makes no model calls.

## Connect an agent through MCP

First create a cleared snapshot for one grant. Run the command after approval and inspect the output before connecting a client.

```sh
node core/cli.mts view "../Riverbend practice" G-101 2027-Q1 2027-04-01 > "../Riverbend practice/G-101-cleared.json"
```

Configure a local stdio server in your MCP client. Set its working directory to the Core project and use the command below, or use absolute paths for the two arguments.

```sh
node core/mcp.mts "../Riverbend practice/G-101-cleared.json"
```

The server exposes one read-only tool, `get_grant_context`, with no arguments. It reads the selected file at startup. Export again and restart after a review. Give the client access only to the cleared view. Keep the original workspace outside its file access. Review the quoted lines and reviewer names for the intended audience.

Use the [agent instructions](../examples/grants/CONTEXT.md). Paste the resulting JSON into **Check an agent response**, or save it locally and run the audit against the source workspace. The reference workspace already includes the amendment approval.

```sh
node core/cli.mts audit examples/grants G-101 2027-Q1 2027-04-01 examples/grants/responses/G-101-corrected.json
```

The result lists each reported and expected value, both citations and a verdict. Each correct value and exact citation earns one point. An explicit pair of nulls earns a point when the field is missing, pending or conflicted. Omitted answers fail. Exit codes are 0 for matching responses, 2 for discrepancies, and 1 for invalid input or execution errors. The score measures agreement with reviewed evidence. Spending exceptions are reported separately.

## Scope and verification

This first workflow uses one financial report per grant and quarter and a documented Markdown input format. The [original Workspace plugin](OBSIDIAN.md) still handles broader file ingestion and the 18 workflow cards. Staff prepare the scoped grant records from cleared material. The [evaluation plan](EVALUATION.md) distinguishes the synthetic test results from the outcomes that require organizational pilots.

Run `npm run verify` for strict TypeScript checks, adapter syntax, Node tests, Python tests and the reporting demonstration. The grant tests include MCP isolation, competing reviews, dated replacements and modified evidence.
