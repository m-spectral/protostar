# Reporting input contracts

## Event and plan snapshots

Use [events.json](../examples/events.json) and [targets.json](../examples/targets.json) as working templates. Each snapshot is UTF-8 JSON containing exactly these fields.

| Field | Contract |
|---|---|
| `period` | Closed UTC month in YYYY-MM format, same on both inputs |
| `source_id` | Non-personal source version label of 1 to 48 ASCII letters, digits, underscores or hyphens. Distinct for events and targets. Printed in report. |
| `as_of` | Extraction timestamp in UTC, e.g. `2026-10-02T09:00:00Z`. Later than the reporting month and no later than the system clock. |
| `complete` | Literal boolean true, asserted by the source custodian |
| `records` | Array of events or object mapping each metric ID to its approved nonnegative integer target, with no additional keys |

All date conversion to the reporting calendar happens upstream. Never use incomplete, user-filtered views as organizational totals. The source custodian checks the original record count and independently reconciles excluded rows. Retain a unique archived export per source ID. Hashing binds exact bytes, including whitespace. It does not prove who supplied the source.

| Event field | Accepted values |
|---|---|
| `id` | Unique opaque event ID within this snapshot |
| `subject` | Stable opaque subject ID across every service in the month |
| `date` | Valid YYYY-MM-DD in the month |
| `status` | `completed` or `cancelled` |
| `test` | JSON boolean |
| `mode` | `remote` or `onsite` |

IDs are case-sensitive and restricted to 1 to 64 ASCII letters, digits, hyphens and underscores. Resolve duplicate people upstream. Never substitute an email, phone number or meaningful personal identifier. Pseudonymization alone does not establish safe use. Reject exports with mixed subject grains, unresolved aliases, repeated events under distinct IDs or missing channels.

## Markdown alternative

Use a dedicated, frozen directory containing only `manifest.json` and one note per event. A simple demonstration generates it from the sample events.

```sh
python3 -B examples/make_vault.py demo-notes
```

Supply `demo-notes` in place of `examples/events.json` in the draft command. The actuals digest then represents the raw manifest bytes. The manifest uses the event envelope above, replacing its records with a mapping from case-distinct, filesystem-safe event IDs to the lowercase SHA-256 hex digest of each full note. The note filename must be the ID followed by `.md`. The exporter includes all records, including excluded ones. Keep the manifest separately with the original notes. Use a clean, private staging directory. Hidden files and unrelated notes cause rejection.

Example of a note named `E001.md` using the deliberately limited frontmatter grammar.

```markdown
---
id: "E001"
subject: "S001"
date: "2026-09-01"
status: "completed"
test: false
mode: "onsite"
---

Free text is ignored by the calculation.
```

Each header line must contain a plain key, a colon, a space and a JSON scalar. Arbitrary YAML syntax, comments, nested values and additional keys are unsupported. Narrative content is excluded from the context. Avoid including sensitive narratives in staging in the first place. The importer does not scan a live Obsidian vault or modify notes.

## Domain pack approval

Select a reviewed copy of [nonprofit.yaml](../packs/nonprofit.yaml) or [education.yaml](../packs/education.yaml). The filenames use YAML and the contents are strictly JSON. Define between one and ten metric entries. A trusted curator assigns a unique lowercase metric ID, a non-personal label, one of the three operations and a delivery mode of `all`, `remote` or `onsite`. The owner approves that each label agrees with its executable definition. Never place expressions, account information or external instructions in the pack.

The cohort threshold is an integer from 5 to 1,000. Increase it only as part of an approved deployment change. Review cross-report inferences separately. Context has a 2 KiB limit, so keep names short. The pinned pack cannot be edited through the console. A change requires a new version, a clean qualification run and an explicit cutover between closed periods. Preserve the existing deployment for read-only verification.
