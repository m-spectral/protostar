# Protostar | Deployment architecture

**Version 1.0.0 · 14 December 2026 · Single-organization pilot**

## Deployment decision

Deploy one reporting workflow on a private host under a dedicated operator account. Keep the knowledge vault human-readable. Restrict the reporting process to approved exports. A second person signs the exact internal report on a separate device. The first release opens no network port, requires no model credentials and makes no external calls.

The supported use is a supervised trial with synthetic or approved de-identified information. The operator, host, pack curator and source custodian are trusted. A model is an optional adviser with no access to the operator account. Reduce scope or stop if these assumptions fail. A shared assistant with direct access to the operator's files falls outside this design.

The reporting console supplies aggregate program-delivery evidence to the nonprofit workspace. The 18 staff workflows have their own contracts in the [workspace index](../workspace/Index.md). A signed monthly report can support a board packet, an impact synthesis or a grant progress report when the unit, period and audience match.

## 1. Trust boundaries and data flow

```mermaid
flowchart TD
    A["Custodian and source systems"] --> B["Frozen event export and target file"]
    B --> C["Strict import and reconciliation"]
    P["Pinned domain pack"] --> C
    P --> V["Generated Markdown index and definitions"]
    C --> D["Full-month metric calculation"]
    D --> E{"Cohort checks pass?"}
    E -->|No| X["Withhold entire report"]
    E -->|Yes| F["Pending report in private ledger"]
    F --> G["Optional aggregate context"]
    G --> H["Isolated adviser"]
    H -->|Operator validates metric ID| I["Replacement draft"]
    I --> F
    F --> J["Reviewer on separate device"]
    J --> K{"Valid signature over exact bytes?"}
    K -->|No| L["Keep pending or withdraw"]
    K -->|Yes| M["Record approval and signed bytes"]
    M --> N["Export internally and verify"]
```

**Deploy as one modular program.** The separation in the diagram describes responsibilities. The operating system isolates the operator account. A separate signing device supplies the independent release decision. The CLI performs validation and storage inside one trusted process. There is no web service, remote database or agent framework to administer.

| Boundary | May read | May change | Explicit limit |
|---|---|---|---|
| Source custodian | Operational records and approved plan | Frozen exports and manifest | Must reconcile population and identity upstream |
| Pack curator | Definitions, policies and target schema | Reviewed pack before initialization | Cannot add executable expressions through the pack |
| Operator | Staging, pinned configuration and ledger | Drafts, withdrawals, verification, local copies and backups | Does not possess reviewer private key |
| Optional adviser | Limited internal aggregate JSON | A proposed focus metric | No filesystem, network credentials, shell or approval interface supplied |
| Reviewer | Exact draft and independently obtained reconciliation totals | Detached signature | Never shares private key |
| Recipient | Report, signature and independently verified public key | Acceptance decision | Reject unsigned files and untrusted keys |

A trusted operator can still copy an unsigned draft or falsify an input. Signature verification by the recipient and independent source reconciliation by the reviewer are essential. The software cannot prevent host administrators from reading local files.

## 2. Sources of authority and dependency rules

| Concern | Authority in this release | Derived forms |
|---|---|---|
| Organizational evidence | Frozen, custodian-approved exports retained outside the ledger | SHA-256 digests, source identifiers and UTC extraction times |
| Vocabulary and metric selection | One versioned pack stored as exact bytes at initialization | Governed Index, metric notes, report labels and definitions |
| Metric behavior | Reviewed implementation of `unique`, `events` and `repeat` in `core/compute.py` | Numeric results and explanatory text |
| Workflow | `core/state.py` and the CLI commands | Human-readable stage contract below |
| Approval | Pinned public key and signature over exact Markdown bytes | Exported signature and report pair |
| State | Versioned SQLite ledger, persisted event order | Status, audit summaries and backups |
| Supporting narrative | Original, access-controlled vault | Excluded from calculations and agent context |

Pack files use the JSON subset of YAML. The parser rejects duplicate keys, unfamiliar fields and unapproved operations. The sample schemas describe one event related to exactly one subject. A person identifier is distinct from a role. A future household is an independent entity with time-bounded membership. No inference across household members or roles is permitted in this release.

The six nonprofit pillars remain an organizational design choice. The reporting pack is owned by Programs and Impact. The second pack demonstrates the same event contract in academic support. This tests vocabulary substitution within one workflow. It does not establish general support for every industry or ontology.

## 3. Executable reporting contract

**Inputs.** A single closed UTC calendar month, one complete event snapshot, one separate plan snapshot and one pinned pack. The source custodian resolves identities, deduplicates upstream aliases, certifies completeness and retains the source versions. A self-declared completeness flag is checked for consistency. It cannot establish truth.

**Process.** Reject invalid or duplicate event IDs, unexpected fields, bad dates and unknown status codes. Exclude cancellations and tests. Calculate the whole approved population in one pass over the accepted data followed by count operations. Apply the disclosure check before a draft or context becomes available. Compute variance as actual less target using integers.

| Metric ID | Counted unit | Synthetic actual | Target | Variance |
|---|---|---:|---:|---:|
| `active` | Distinct eligible subjects | 20 | 18 | +2 |
| `delivered` | Eligible events | 28 | 30 | -2 |
| `remote` | Eligible remote events | 14 | 12 | +2 |
| `onsite` | Eligible onsite events | 14 | 18 | -4 |
| `repeat` | Subjects with at least two eligible events that month | 8 | 10 | -2 |

**Independent check.** In the fixture, 20 people receive one service each, eight receive one additional service, one record is cancelled and one is a test. The 14 remote plus 14 onsite services reconcile to 28. For the sample pack, require delivery totals to reconcile before signing. The reviewer must also check the assumptions in the definitions against organizational policy.

**Outputs.** A pending report contains the exact Markdown, five metric rows, approved targets, provenance, report ID and pack digest. An exported report is a byte-for-byte copy of the signed document paired with its detached signature. Export creates local files only. External distribution is outside this program.

### Agent contract

The advisory input contains the month, trusted labels, metric IDs, aggregate actuals, targets, variances and a fixed instruction. The canonical JSON payload is capped at 2,048 bytes before the terminal newline. It excludes note bodies, record identifiers, source identifiers and paths. Treat it as internal information.

The only permitted answer is a known metric ID. The operator may ignore it. Refocusing closes the pending draft and creates a fresh ID in one transaction, retaining the same numbers and evidence. The previous signature cannot authorize this version. No generated prose, tool commands, hyperlinks or calculations enter the report. An isolated model can be evaluated later with the same contract. No model inference or autonomous action is bundled.

### State transitions

```mermaid
stateDiagram-v2
    [*] --> Pending: validated draft
    Pending --> Withdrawn: withdraw or replace
    Pending --> Released: signature verified and committed
    Withdrawn --> [*]
    Released --> [*]
```

At most one pending or released record exists for a month in one deployment. A replacement creates a new record. Withdrawal never removes history. A release marks authorization for internal export. The ledger does not attest delivery. An export failure can be retried in a fresh directory. A released month cannot be silently amended. A formal correction workflow is required before deployments that routinely restate numbers.

## 4. Privacy, reliability and operations

**Input controls.** Export to a private staging area with opaque IDs. Never point the importer at a live vault. The optional note importer checks exact directory membership, filenames, SHA-256 digests, header keys and scalar types. Narrative bodies contribute to evidence digests but never enter the calculation or model context. A source identifier is printed in the report and must be non-personal. The importer reads local files, so staging locations and paths must be operator-controlled.

**Disclosure controls.** The minimum in each example is five distinct contributing subjects per metric. A nonempty complement within the active population must also meet the threshold. A failure blocks the whole output. This is a screening rule. It cannot establish anonymity or prevent all inferences across overlapping groups, prior releases, extreme values or auxiliary information. Prohibit public release and arbitrary slicing. Have the data owner review cumulative disclosure risk. Do not assume one threshold satisfies all organizational requirements.

**State controls.** Commands serialize writes through SQLite transactions. A pending report is durable before its ID is printed. Any failed state transition rolls back. History entries are chained by hash and protected against normal updates and deletions. The chain starts from the pack and reviewer public key. Checkpoints kept independently help detect replacement or truncation. A privileged actor could rebuild a local hash chain. The reviewer signature remains independently verifiable.

**Operational scope.** One local disk, one active deployment per organization and pack, one trusted operator identity and one pinned reviewer key. Fixed limits are 16 MB per JSON input, 100,000 event rows, 10,000 Markdown notes per export, 64 KiB per note and 16 MB combined notes. These are input guards, not throughput guarantees. Ledger reconstruction reads all events. Establish observed performance before raising any limit.

**Recovery.** Back up after initialization and each change of approval state. Preserve ledger checkpoints, original exports, application version, public key fingerprint and pack separately. Verify recovery into a clean directory against the independent checkpoint. Never resume operations on two copies. On signature mismatch, missing evidence, stale pack or suspected key compromise, halt release and investigate.

## 5. Deployment gates and expansion

| Stage | Evidence required to proceed | Decision owner |
|---|---|---|
| Local demonstration | Both packs pass, unsigned export fails, signed bytes match, backup restores | Engineer |
| Supervised pilot | Dedicated accounts, independent reviewer key, approved data classification, source reconciliation, restricted staging and tested restore | Operations lead and data owner |
| Repeat internal use | Two reconciled monthly cycles, all calculations exact, zero unauthorized releases, documented retention and a correction procedure | Reporting owner |
| Sensitive or multi-user operations | Identity provider, scoped retrieval, independently enforced authorization, managed keys and revocation, encrypted storage, protected external audit, privacy review and independent security testing | Security and data owners |
| Additional agent workflows | Separate action contracts, per-action approval rules, negative tests, rollback and measured value versus a deterministic baseline | Workflow owner |

**Stop conditions.** Any incorrect total, leaked identifier, unauthorized release, unexplained audit gap, failed restore or ambiguous scope blocks rollout. Report approval time and correction rate alongside accuracy. A passing software suite does not establish source fidelity or model performance.

**Future work in order.** Add controlled corrections and key rotation, then independently authenticated per-user actions. Expand ontology relationships only when a held-out set of organizational questions demonstrates a measurable improvement. Introduce a durable service and database if multi-user concurrency or tenant isolation becomes a requirement. Keep the source vault readable without any runtime.

## Engineering references

- [OWASP guidance on excessive agency](https://genai.owasp.org/llm2026/llm032026-excessive-agency/) informs separation of model suggestions from authorization.
- [SQLite backup API](https://sqlite.org/backup.html) describes the snapshot primitive used for backup.
- [OpenSSL digest and signature operations](https://docs.openssl.org/3.0/man1/openssl-dgst/) describes detached signing and verification.
- [U.S. Census Bureau disclosure avoidance brief](https://www.census.gov/content/dam/Census/library/working-papers/2020/demo/disclosure_avoidance_and_the_census_brief.pdf) describes disclosure risks from combinations of results.

Benchmark results from other systems are excluded from the deployment acceptance criteria. The release is evaluated against its own executable contracts.
