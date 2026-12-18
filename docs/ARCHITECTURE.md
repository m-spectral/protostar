# From a source line to an audited answer

A nonprofit can repeat the same check when an assistant changes. Keep the reviewed evidence, the instructions and the returned answers together. A colleague can then inspect a disagreement without access to the model that produced it.

## What runs today

Two Obsidian plugins serve different tasks. **Workspace** organizes existing files for staff. **Grants** runs a focused check on seven fields using the same TypeScript code as the command line. Staff prepare the grant records using a documented Markdown format. Automating that handoff is [planned](ROADMAP.md).

```mermaid
flowchart TD
    files["Local files or database export"] --> workspace["Workspace · extract cited passages"]
    workspace --> staff["Staff review meanings and relationships"]
    staff --> notes["Terms, linked entities, maps and workflow notes"]
    notes -. "Staff prepare grant records" .-> records
    records["Grant records in Markdown"] --> intake["Core · map fields and preserve source lines"]
    intake --> review["Reviewer approves or rejects each source"]
    review --> resolve["Resolve one grant, quarter and effective date"]
    resolve --> checks["Check spending and restrictions"]
    resolve --> snapshot["Reviewed fields and unresolved statuses"]
    snapshot --> audit["Compare values and citations"]
    snapshot -. "Optional read-only MCP tool" .-> agent["External assistant"]
    agent -. "Staff supply response" .-> audit
    samples["Prepared answers in the demo"] --> audit
    checks --> manager["Grants manager decides what to investigate"]
    audit --> manager
```

## Follow one amendment

| Step | What happens to G-101 | Implementation |
|---|---|---|
| Read | Core keeps the line number and original text of the [amendment](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-amendment.md?plain=1#L6-L8). | [Extraction](../plugin/extract.cjs) |
| Interpret | The phrase “financial report is due” maps to `report_due`. The amendment names the award it changes. | [Intake](../core/intake.mts) |
| Review | The reviewer sees both deadlines and the quote. The [receipt](../examples/grants/reviews/g101-amendment.json) records the decision, label, time and fingerprints. | [Obsidian panel](../plugin/grants.cjs) |
| Resolve | Once approved, the amendment replaces the deadline from March 1 onward. Other terms survive. The date filter uses the reviews available today. | [Resolution](../core/resolve.mts) |
| Audit | The scorer compares a response with the reviewed fields. March 15 fails even with a real citation to the original award. | [Scoring](../core/audit.mts) |

## What readers and agents receive

**Workspace.** A definition explains what a deadline means. A relationship connects a particular report to its deadline. Maps of content (MOCs) let staff browse those links. The Interpretable Context Methodology (ICM) organizes task instructions and evidence requirements. See the [vault layout](OBSIDIAN.md#what-the-plugin-writes) and [18 workflow cards](../workspace/Index.md).

**Grant demo.** [Start here](../examples/grants/Start%20here.md) maps the exercise. The [agent instructions](../examples/grants/CONTEXT.md) specify the answer format and when to abstain. The four responses are scripted examples from one simulated assistant. The “04 AGENTS” lettering in the banner is artwork. The demo runs no AI models.

**Optional agent connection.** The [MCP server](../core/mcp.mts) reads one explicitly selected JSON file at startup. Its only tool returns that snapshot. It accepts no arguments and offers no write operation. The snapshot can contain quotes and reviewer names. Check the recipient, scope and client permissions before sharing. Export again and restart the server after a change. [Connection instructions](GRANTS.md#connect-an-agent-through-mcp)

## What a review establishes

A fingerprint check can identify a mismatch in retained files. The reviewer label is self-reported. Keep independent backups and verify authority through the organization’s own process. The [separate reporting console](../reporting/README.md) uses signatures for monthly exports. Those signatures do not apply to grant receipts.

The [reference audit](REFERENCE-AUDIT.md) illustrates the difference between agreement with the records and a decision to file. See [security guidance](../SECURITY.md) before using organizational material.
