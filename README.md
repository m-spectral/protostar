# Protostar

An auditable Markdown workspace for small nonprofits. Staff choose one of 18 workflows across six pillars, gather its required evidence, prepare the specified deliverable and route it to the named reviewer. A local reporting console supplies reproducible service counts and signed monthly reports.

## Use the workspace

Open the [workspace index](workspace/Index.md) on GitHub, or copy the `workspace/` directory into a private location and open it in Obsidian or a Markdown editor. The index and workflow cards work without plugins or a model.

| Pillar | Workflows |
|---|---|
| [Governance and Strategy](workspace/pillars/Governance%20and%20Strategy.md) | Board packets, minutes and resolutions, strategic plans and KPIs |
| [Resource Development](workspace/pillars/Resource%20Development.md) | Prospecting, proposals and letters of inquiry, stewardship |
| [Programs and Impact](workspace/pillars/Programs%20and%20Impact.md) | Partnership scoping, program playbooks, impact synthesis |
| [Communications and Advocacy](workspace/pillars/Communications%20and%20Advocacy.md) | Stories and newsletters, policy briefs, crisis response |
| [Finance, Legal and Operations](workspace/pillars/Finance%2C%20Legal%20and%20Operations.md) | Budget versus actuals, grant compliance and audit preparation, vendor contracts |
| [People and Culture](workspace/pillars/People%20and%20Culture.md) | Hiring kits, 90-day onboarding, handbook questions |

Start with the [synthetic board packet](workspace/examples/Board-packet.md). Follow each evidence link, compare its digest in the review record, and check the figures against the source. For a new task, copy the [workflow record](workspace/templates/Workflow-record.md) into the private workspace. Each workflow specifies the conditions that require a reviewer to hold the output.

## Run the reporting example

From the repository root, run:

```sh
sh reporting/demo.sh
```

The synthetic nonprofit example calculates 20 active participants, 28 completed services and eight repeat participants. It refuses unsigned export, verifies a detached signature and restores the same ledger checkpoint from backup. Its temporary signing key is for the demonstration. The [operator runbook](reporting/docs/RUNBOOK.md) describes independent reviewer custody for an operational installation.

## Verify a checkout

```sh
sh tools/verify.sh
```

Verification uses Python 3.9 or newer, a POSIX shell and an OpenSSL-compatible CLI. It needs no package installation, credentials, network connection or model. It checks the workflow catalog and links, recomputes the board example from the synthetic inputs, runs the reporting tests, and exercises the signed report and restore path. Input fixtures and metric definitions are versioned. Report IDs, signing keys and ledger timestamps are generated per run.

## Data handling

Keep identifying case records, donor details, personnel files, private keys and operational ledgers in their designated systems. Share only material cleared for everyone who can read the workspace. Workflow review is a staff procedure. The console enforces validation and signature verification for its own monthly exports. [Operating guide](workspace/guides/Operations.md) · [Reporting input contract](reporting/docs/INPUTS.md)

The workflow structure builds on the Protostar nonprofit starter kit and credits Jake Van Clief's Interpretable Context Methodology for stage contracts. The reporting implementation is Protostar Pilot 1.0.0.

## License

GPL-3.0-only. [GNU General Public License, version 3](LICENSE)
