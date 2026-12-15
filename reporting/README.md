# Protostar 1.0.0

Run a supervised monthly report on one private macOS or Linux host. The example needs Python 3.9 or later, an OpenSSL-compatible command line and a POSIX shell. Use a maintained Python release such as 3.12 for deployments. There are no packages to install and no network or AI service is required.

## Start with synthetic data

Open a terminal in the extracted `Protostar` folder and run the following commands.

```sh
sh demo.sh
sh demo.sh education
python3 -B -m unittest discover -s tests -v
```

Each demo creates a disposable private directory and a temporary signing key, calculates five measures, tests a blocked export, signs and verifies a report, checks a restored backup, prints the result and removes temporary state. Signing on the same device is restricted to the demo. The expected figures are 20 active subjects, 28 completed events, 14 remote, 14 onsite and 8 repeat subjects. The expected release check is `Verified OK`.

If you have multiple Python installations, select one with `PYTHON=python3.12 sh demo.sh`. Use the same interpreter for the test suite.

## Move to a persistent pilot

1. Read [the architecture and deployment gates](ARCHITECTURE.md) and [operator runbook](docs/RUNBOOK.md).
2. Isolate the operator environment, confirm the data classification and arrange a separate reviewer key.
3. Select one approved pack. Prepare complete inputs against [the data contract](docs/INPUTS.md).
4. Run through the signing and recovery procedure using synthetic data before introducing an approved export.

The included synthetic records are fictional. The demo deliberately removes its state. Persistent deployments keep their state outside this folder. Do not use identifiable records, share the operator account with agents, or turn this console into a public API.

## Package map

| Location | Purpose |
|---|---|
| `protostar.py` | Operator console. Run with `--help` for commands. |
| `core/compute.py` | Strict input checks, three metric operations, disclosure checks, context and reference notes |
| `core/vault.py` | Staged Markdown import with manifest verification |
| `core/state.py` | Pinned configuration, serialized lifecycle, report rendering and signature validation |
| `packs/` | Nonprofit and education packs in JSON-compatible YAML |
| `examples/` | Synthetic event and plan exports plus a synthetic Markdown exporter |
| `reference/` | Generated nonprofit knowledge index and metric notes for inspection |
| `tests/` | Behavioral and failure-path tests |
| `docs/VALIDATION.md` | Checks run against this distribution and remaining limitations |

For a reusable, independent key, follow the runbook. No private key, database or credential ships with the package.
