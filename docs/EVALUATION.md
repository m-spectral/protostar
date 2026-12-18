# How to evaluate a grant audit

## What the example proves

Run `npm run demo` after [setup](GRANTS.md#reproduce-locally). The [reference audit](REFERENCE-AUDIT.md) checks four prepared responses against three fictional grants. The G-101 scores of 4/7 and 7/7 come from two different files. Core makes no model calls during this test.

The [scorer](../core/audit.mts) awards one point for an exact value and citation, or for explicitly withholding both when evidence is missing, pending or conflicting. An omitted field fails. G-103 earns 7/7 while [two spending checks](../core/resolve.mts) flag excess spending and a category mismatch. A perfect score establishes agreement with the reviewed record only.

## Proposed field comparison

Before testing, reviewers agree on the correct obligations, citations and exceptions. Compare the team's usual process with Protostar on matched cases of similar difficulty. Alternate which process comes first and use different cases for each handoff to limit recall.

| Outcome | Measure |
|---|---|
| Accuracy | Verified fields answered with the correct value and citation divided by all verified fields. Report correct abstentions separately over all unresolved fields. |
| Knowledge retention | Obligations a colleague correctly recovers with evidence after a handoff divided by all agreed obligations. Record elapsed minutes. |
| Financial risk | Confirmed exceptions found before submission divided by all known exceptions. Count false alerts separately. Flagged dollars do not establish savings. |

Report counts alongside rates for each process. Leave rates undefined when there are no eligible cases. Publish sample sizes and limitations with any approved results. No live-agent accuracy or organizational impact has been measured.
