# Pilot validation record

**14 December 2026 · Runtime 1.0.0 · Synthetic inputs only**

The release candidate was extracted into a fresh temporary location for each run. All test signatures, state, backup copies and inputs created during the run were disposable. The reviewer role was simulated with a separate key directory on the same host.

| macOS environment | Unit and integration suite | Both example packs | Staged notes and signed revision | Backup and restore |
|---|---|---|---|---|
| Python 3.9.6 and LibreSSL 3.3.6 | 31 passed | Pass | Pass | Pass |
| Python 3.12.16 and OpenSSL 3.5.9 | 31 passed | Pass | Pass | Pass |

The exercise checked the packaged reference directory against a fresh compilation. A 30-note synthetic export produced the same five metrics as the JSON fixture. A focus change from active subjects to onsite services created a new draft. The verifier accepted the new report with a temporary encrypted 3072-bit RSA key, and the export matched the signed review copy byte for byte. The revision exercise produced four lifecycle events. The restored checkpoint matched the original.

Negative tests include malformed snapshots, unexpected fields, invalid pack operations, small cohorts, small nonzero complements, duplicate event IDs, unknown focus choices, changed report bytes, stale signatures, concurrent drafts, interrupted transactions, directory permissions, altered ledger history, altered notes, symlinks and unexpected files. The demos also check that an unsigned report cannot be exported through the release command.

To reproduce the automated suite and demos, follow [README.md](../README.md). Use [the runbook](RUNBOOK.md) with the Markdown input and optional focus change to exercise reviewer handoff and restoration.

**Boundary of this evidence.** No Linux host, remote model, live organization, managed identity, independent reviewer workstation, external distribution, adversarial security assessment, regulatory assessment or production load test was involved. A successful pilot depends on independent reconciliation and correct key custody. No expected accuracy gain from a model is claimed.
