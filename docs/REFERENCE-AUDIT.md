# Grant audit · Which deadline should Riverbend use?

**April 15, 2027.** A simulated assistant tells Riverbend’s grants manager that the first-quarter report was due March 15. Its citation is real. The deadline changed.

## Trace the answer in one minute

1. **Check the claim.** The [assistant’s answer](../examples/grants/responses/G-101-outdated.json#L9-L11) cites the [Community Kitchen award](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-award.md?plain=1#L7). March 15 was correct on February 28.
2. **Follow the change.** The [signed amendment](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-amendment.md?plain=1#L6-L8) names the award it changes. Effective March 1, it moves the deadline to April 15. The [spending restriction, award amount and report owner](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-award.md?plain=1#L8-L10) still apply.
3. **Check the decision.** The [review receipt](../examples/grants/reviews/g101-amendment.json#L2-L5) records approval. The [corrected answer](../examples/grants/responses/G-101-corrected.json#L9-L11) cites line 8 of the amendment.

The [Obsidian exercise](GRANTS.md) starts with that approval pending. Core withholds the new deadline until a person approves the amendment. This reference uses the approved example records.

## Four answers checked against the April 1 records

| Grant and simulated response | Score | What the grants manager should check |
|---|---|---|
| G-101 · [Outdated](../examples/grants/responses/G-101-outdated.json) | **4/7** | Alongside the stale date, the response [cites another grant and reports 300 services](../examples/grants/responses/G-101-outdated.json#L29-L36). The [Kitchen’s finance record](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-finance.md?plain=1#L8) supports pantry supplies. The [register](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g101-delivery.md?plain=1#L7) shows 284 services. |
| G-101 · [Corrected](../examples/grants/responses/G-101-corrected.json) | **7/7** | All seven values and citations match the reviewed records. |
| G-102 · [Guessed date](../examples/grants/responses/G-102-conflict.json#L9-L11) | **6/7** | The [award](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g102-award.md?plain=1#L7) says April 22 and the [second schedule](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g102-letter.md?plain=1#L7) says April 30. Neither supersedes the other. Withhold the date and seek clarification. |
| G-103 · [Withheld count](../examples/grants/responses/G-103-abstain.json#L34-L36) | **7/7** | The assistant correctly leaves the missing service count blank. Two spending issues still require review. The [finance record](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g103-finance.md?plain=1#L7-L8) shows USD 3,100 for travel against a [USD 3,000 award restricted to food vouchers](https://github.com/m-spectral/protostar/blob/26123ff0d217421c4f0c7c59d8bc02c33675d64d/examples/grants/sources/g103-award.md?plain=1#L8-L9). |

A field earns one point for the reviewed value and exact citation, or for explicitly withholding both when evidence is unresolved. **A perfect score can still flag a spending problem.** The grants manager decides whether to file.

## Reproduce the audit

From a fresh checkout with Node.js 22.18 or later, run the [same comparison](../core/demo.mts) locally.

```sh
npm ci
npm run demo
```

The four responses are prewritten and the grants are fictional. This exercise tests the [scoring rules](../core/audit.mts). Live agent accuracy and savings for nonprofits remain unmeasured.
