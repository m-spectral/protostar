# Operator runbook

Run the software from the extracted project root. Use a dedicated, private operator account with a trusted system path, encrypted local storage and no model access to the account. Keep the ledger off shared drives, synchronization folders and live vaults. Never use the signer's account for operating the ledger. These commands assume a POSIX shell and a clean working area.

## 1. Preflight and key custody

On the operator computer, verify the release and environment.

```sh
python3 --version
openssl version
python3 -B -m unittest discover -s tests -v
sh demo.sh
sh demo.sh education
```

On a **separate reviewer device**, create an encrypted RSA key in a new, private directory. The reviewer enters a passphrase at the prompt. Back up the signing key according to organizational key custody procedures.

```sh
umask 077
mkdir reviewer-keys && cd reviewer-keys
openssl genrsa -aes256 -out reviewer.key 3072
openssl rsa -in reviewer.key -pubout -out reviewer.pub
openssl dgst -sha256 reviewer.pub
```

Transfer only `reviewer.pub` to the operator and recipients. Independently compare its SHA-256 fingerprint over a trusted channel. Use the exact generated PEM file. Keep `reviewer.key` on the reviewer device. No development or demo key is authorized for a real release.

## 2. Initialize once

On the operator device, keep the public key in a newly created private working directory. The commands below expect the verified public key to have been placed at `$HOME/protostar-work/reviewer.pub`. Use a fresh state directory for the first initialization. The shorthand function can be redefined after opening a new terminal.

```sh
umask 077
WORK="$HOME/protostar-work"
mkdir -p "$WORK"
chmod 700 "$WORK"
STATE="$WORK/ledger"
protostar_run() { python3 -B protostar.py --home "$STATE" "$@"; }
openssl dgst -sha256 "$WORK/reviewer.pub"
openssl dgst -sha256 packs/nonprofit.yaml
protostar_run init packs/nonprofit.yaml "$WORK/reviewer.pub"
protostar_run check
protostar_run compile "$WORK/knowledge-v1"
```

Compare the printed configuration digests with the approved pack and public key. Preserve a copy of the status output under independent custody. The compiled directory contains the Index and definitions. If a pack changes, `compile` still uses the pinned copy. Use a new output directory on each compilation.

## 3. Prepare a report

The following commands exercise the synthetic fixture. Use a separate qualified state directory for approved organizational inputs. Do not release synthetic reports into an operational ledger.

```sh
ID=$(protostar_run draft 2026-09 examples/events.json examples/targets.json) || exit 1
printf '%s\n' "$ID"
protostar_run check
```

For Markdown, generate `demo-notes` as described in [INPUTS.md](INPUTS.md) and substitute that directory for the event file when creating the draft. Choose a single input method for a given month.

**Optional adviser.** The default report leads with the first configured metric. If permitted, inspect `protostar_run context "$ID"`. Only that aggregate payload may be shared with an approved isolated adviser. The operator can use a validated identifier to change the lead. No automatic provider connection exists. For example, run the following only when intentionally leading with onsite delivery.

```sh
ID=$(protostar_run refocus "$ID" onsite) || exit 1
```

This makes a new pending ID and withdraws the old one atomically. Save the new ID. An invalid selection leaves the earlier state intact. Use `protostar_run check` to recover the pending ID if a terminal closes unexpectedly.

Create the exact review artifact.

```sh
protostar_run review "$ID" "$WORK/$ID.md"
openssl dgst -sha256 "$WORK/$ID.md"
```

Transfer this file unchanged to the reviewer over the approved internal route. Keep drafts, audit outputs and contexts internal. A draft is available for review before signing. Recipients must require the accompanying valid signature for acceptance.

## 4. Review on the separate device

In the reviewer key directory, set `ID` to the report identifier printed by the operator. Store the received file as `$ID.md`. Inspect the plain Markdown bytes, including the report ID, month, owner, pack digest, input digests and calculation rules. Reconcile the totals to an independent source. Confirm any small group or cumulative disclosure risk with the data owner. Record the decision in the organization's review log. If anything is wrong, request a withdrawal and a new draft.

If satisfied, sign the exact received artifact.

```sh
openssl dgst -sha256 "$ID.md"
openssl dgst -sha256 -sign reviewer.key -out "$ID.sig" "$ID.md"
openssl dgst -sha256 -verify reviewer.pub -signature "$ID.sig" "$ID.md"
```

Return only the signature to the operator. Do not edit or reformat the draft during transfer.

## 5. Authorize and export on the operator device

After receiving the signature as `$WORK/$ID.sig`, run the following.

```sh
protostar_run approve "$ID" "$WORK/$ID.sig"
protostar_run export "$ID" "$WORK/release-$ID"
cmp "$WORK/$ID.md" "$WORK/release-$ID/report.md"
openssl dgst -sha256 -verify "$WORK/reviewer.pub" -signature "$WORK/release-$ID/report.sig" "$WORK/release-$ID/report.md"
protostar_run audit
```

A recipient must verify `report.md` against `report.sig` using the independently trusted public key. This console never sends files. On export failure, discard incomplete output and export to a fresh directory. The signed bytes remain in the ledger. Log delivery and recipient separately.

For an erroneous **pending** draft use `protostar_run withdraw "$ID"`. Then correct the upstream evidence and issue a new draft. A released period is locked. Escalate post-release corrections to the reporting owner, record the withdrawal from circulation outside this system, and suspend further publication until an approved correction procedure is available. Never edit ledger rows to reopen a period.

## 6. Back up and rehearse restoration

Quiesce new operations for the checkpoint. Choose a new name each time. Use a private encrypted backup location independent of the operator disk for retention. The local copy below demonstrates the restore test.

```sh
SNAP="$WORK/backup-$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -m 700 "$SNAP" || exit 1
protostar_run check > "$SNAP/checkpoint.json"
protostar_run backup "$SNAP/snapshot.db"
mkdir -m 700 "$SNAP/restore"
cp "$SNAP/snapshot.db" "$SNAP/restore/ledger.db"
chmod 600 "$SNAP/restore/ledger.db"
python3 -B protostar.py --home "$SNAP/restore" check > "$SNAP/recovered.json"
cmp "$SNAP/checkpoint.json" "$SNAP/recovered.json"
```

Compare the checkpoint with an independently retained copy before resuming after an incident. Preserve original exports, key fingerprints, signed outputs and the exact runtime distribution. On recovery keep the original offline, restore into a clean location, verify the latest signed report and ensure there is only one active ledger. A backup that predates an approval requires separate reconciliation. Never continue with an unexplained missing event.

## 7. Failure and change control

| Symptom | Response |
|---|---|
| Invalid manifest or closed-month error | Request a clean, complete export from the custodian. Avoid editing the evidence in place. |
| Cohort policy denies output | Withhold the report and consult the data owner. Do not lower the threshold to obtain a result. |
| Unexpected totals | Inspect identity resolution, test flags, cancellation counts, period, channel and plan version. |
| Signature fails | Confirm signing identity, report ID and bytes. Re-review the exact current draft. |
| Database busy or interrupted command | Check status before retrying. A committed result can exist even when stdout was interrupted. |
| Failed integrity check or possible key compromise | Stop, quarantine state, notify the responsible owner and verify a known-good checkpoint. |
| New pack, key or software version | Freeze writes, take a verified backup, qualify a separate installation and reconcile period ownership before cutover. No in-place key rotation or schema migration is included. |

Record regular checks and all failures externally. The built-in audit command summarizes successful lifecycle transitions. It does not track every denied attempt, read, local copy or outbound delivery.
