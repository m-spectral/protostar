<div align="center">

# Protostar Core

<img src="docs/assets/protostar-hero.png" width="100%" alt="Protostar. Native architecture for agentic systems.">

### Can your team verify what its AI assistant tells you?

[**Trace a grant decision**](docs/REFERENCE-AUDIT.md) · [34-second walkthrough](https://github.com/m-spectral/protostar/raw/refs/heads/main/docs/assets/grant-audit.mp4) · [Try it in Obsidian](docs/GRANTS.md) · [Architecture](docs/ARCHITECTURE.md)

</div>

**Protostar helps small nonprofits check AI-generated answers against records their staff have reviewed.** It identifies outdated claims, follows citations back to the source and shows where a person still needs to make a decision.

**Working prototype · Core 0.1.0 · Pre-launch**

The grant demo runs locally with fictional records and four prepared responses. You can inspect every result without an AI account or an API key.

## A real citation can still give you the wrong deadline

Riverbend’s grants manager asks when the quarterly report is due. The assistant answers **March 15** and cites the [original award](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-award.md?plain=1#L7). The quoted line is accurate. A [signed amendment](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-amendment.md?plain=1#L6-L8) moved the deadline to **April 15**.

A colleague taking over the report needs to know which document controls the deadline, who reviewed the change and which other terms still apply. Protostar keeps that evidence together. While the amendment awaits review, it withholds the date. Once approved, the amendment changes only the deadline.

<p align="center">
  <img src="docs/assets/evidence-review.png" width="640" alt="Obsidian shows the old and new deadlines, the quote on line 8 and the reviewer’s choice to approve or reject the amendment.">
</p>

[Follow the award, approval and corrected answer in one minute](docs/REFERENCE-AUDIT.md). No installation required.

## What the audit catches

The grants manager checks seven fields for one grant, one quarter and one date. A correct answer needs the right value and the exact citation. When evidence is pending, missing or contradictory, the assistant should explicitly withhold both.

| Fictional grant | Simulated answer | Result | What staff learn |
|---|---|---|---|
| Community Kitchen | [Outdated](examples/grants/responses/G-101-outdated.json) | **4/7** | The date is stale, a citation belongs to another grant and the register shows 284 services instead of 300. |
| Community Kitchen | [Corrected](examples/grants/responses/G-101-corrected.json) | **7/7** | All seven answers match the reviewed records. |
| Reading Room | [Guessed deadline](examples/grants/responses/G-102-conflict.json) | **6/7** | Two schedules disagree. Ask the funder which one applies. |
| Family Support | [Withheld count](examples/grants/responses/G-103-abstain.json) | **7/7** | The missing count was handled correctly. Two spending questions still need attention. |

| [Inspect the three errors](docs/assets/agent-audit.png) | [Inspect the spending flags](docs/assets/financial-exceptions.png) |
|:---:|:---:|
| ![Audit comparing the outdated deadline, wrong grant citation and overstated service count with the evidence.](docs/assets/agent-audit.png) | ![A 3,000 dollar food voucher award and 3,100 dollars spent on travel trigger two review flags.](docs/assets/financial-exceptions.png) |

**A 7/7 score can coexist with a spending problem.** Family Support’s [award](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g103-award.md?plain=1#L8-L9) permits USD 3,000 for food vouchers. The [finance report](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g103-finance.md?plain=1#L7-L8) records USD 3,100 for travel. An assistant can report both facts accurately. Staff still need to investigate the amount and the purpose before filing.

## Try the grant demo

1. Get **Protostar-Grant-Demo-0.1.0.zip** from [Releases](https://github.com/m-spectral/protostar/releases) and extract it into its own folder, or [build the vault locally](docs/GRANTS.md#reproduce-locally).
2. Open **Protostar Grant Demo** as a vault in Obsidian 1.13.7+ on desktop. Read **Start here** and enable **Protostar Grants** under **Settings → Community plugins**.
3. Run **Protostar Grants: Review grant compliance**. In G-101, inspect the amendment, enter a reviewer label and approve the source.
4. Choose `G-101-outdated.json` and select **Run audit**. Follow a citation, then compare the corrected response. [See all three exercises](docs/GRANTS.md#start-with-the-desktop-demo).

To reproduce the fully reviewed reference results from a fresh checkout with Node.js 22.18 or later, run these commands in the repository root.

```sh
npm ci
npm run demo
```

## How it works

```mermaid
flowchart LR
    A["Grant records"] --> B["Map fields to source lines"]
    B --> C["Staff review"]
    C --> D["Resolve terms by date"]
    D --> E["Check spending"]
    D --> F["Check answers and citations"]
    G["Agent response"] --> F
    E --> H["Grants manager"]
    F --> H
```

Core reads [structured Markdown records](docs/GRANTS.md#local-data-contract). The Obsidian panel and command line use the same [date rules](core/resolve.mts) and [answer checks](core/audit.mts). An optional [read-only MCP tool](docs/GRANTS.md#connect-an-agent-through-mcp) gives an assistant one selected snapshot. Staff can paste the returned JSON into the panel for review.

The separate [Protostar Workspace 0.2.0](docs/OBSIDIAN.md) imports files and database exports, connects terms and entities, and builds maps for [18 nonprofit workflows](workspace/Index.md). Staff currently prepare the grant records themselves. The [architecture guide](docs/ARCHITECTURE.md) shows where the two workflows meet. The [Python reporting console](reporting/README.md) handles monthly board reports.

<details>
<summary>Try the separate Workspace routing example</summary>

Run `node examples/intake/preview.cjs` to see which teams Workspace suggests for a [six-sentence brief](examples/intake/Community%20grant%20brief.txt). This example measures routing coverage on a single synthetic document.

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

[Review the suggested teams in Obsidian](docs/OBSIDIAN.md#try-a-multi-pillar-source).

</details>

## Who controls the evidence?

The grants manager makes the filing decision. A saved review records the reviewer label, time and source fingerprints. Teams verify reviewer identity and manage backups. Inspect quotes and reviewer names before sharing any snapshot. Keep the full vault outside an agent’s file access. [Read the security guidance](SECURITY.md).

## Help test the next version

We propose working with three to five nonprofits to study whether staff can verify citations, recover obligations after a handoff and catch spending exceptions before submission. The two Community Kitchen scores compare prepared examples. Live agent accuracy, time saved and financial impact remain unmeasured.

[Shape a pilot](docs/PILOTS.md) · [Review the evaluation plan](docs/EVALUATION.md) · [See the twelve-month roadmap](docs/ROADMAP.md)

## Project and license

Maintained by [@m-spectral](https://github.com/m-spectral). The workflow cards build on the Protostar nonprofit starter kit and Jake Van Clief’s Interpretable Context Methodology.

[Contributing](CONTRIBUTING.md) · [Automated checks](https://github.com/m-spectral/protostar/actions/workflows/verify.yml) · [Code of conduct](CODE_OF_CONDUCT.md) · [Changelog](CHANGELOG.md) · [GPL-3.0-only](LICENSE)
