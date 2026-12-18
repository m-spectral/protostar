# Contributing to Protostar

Describe the staff task, the smallest example that shows the problem, and what should happen after the change. Use fictional records and remove any real names, paths or credentials. Follow the [code of conduct](CODE_OF_CONDUCT.md) and report sensitive issues through the [security process](SECURITY.md).

## Find the source

| Change | Where to work |
|---|---|
| Grant evidence, date rules and agent audits | [Core scorer](core/audit.mts), [grant plugin](plugin/grants.cjs), [input format](docs/GRANTS.md#local-data-contract) and [test cases](docs/REFERENCE-AUDIT.md) |
| Import, review or note generation | [Plugin entry point](plugin/main.cjs), [extraction](plugin/extract.cjs), [routing](plugin/routing.cjs) and [catalog](plugin/catalog.cjs) |
| Required evidence, output or reviewer | [Workflow cards](workspace/Index.md) and [evidence register](workspace/guides/Evidence.md) |
| Monthly totals or approval checks | [Reporting architecture](reporting/ARCHITECTURE.md) and [input contracts](reporting/docs/INPUTS.md) |

## Check a change

Use Node.js 22.18 or later for Core and the plugins, plus Python 3.9 or later, a POSIX shell and an OpenSSL-compatible command line for reporting. Run these commands from the repository root.

```sh
npm ci
npm run verify
npm run build
git diff --stat -- main.js
```

For grant changes, compare `npm run demo` with the [reference audit](docs/REFERENCE-AUDIT.md) and [build a clean vault](docs/GRANTS.md#reproduce-locally).

The Workspace build embeds the workflow cards in `main.js`. Include the rebuilt bundle when the source or cards change. For changes to routing, compare `node examples/intake/preview.cjs` with a [review of the sample brief](docs/OBSIDIAN.md#try-a-multi-pillar-source) in an empty vault.

Submit a focused change with its test results and any change to existing review records or generated notes.
