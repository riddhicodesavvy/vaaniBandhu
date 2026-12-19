# Local Graphify analysis — 18 December 2026

Installed `graphifyy==0.9.130` with CPython 3.12.16 and checksum-verified uv 0.14.0 in `artifacts/production-release-20261218/graphify-tooling/venv`. VaaniBandhu dependencies were not replaced. Official repository branch `v8` was observed at `eb02e19fdc098cae53fec3b65788902c29dd61a1`; this is a separately observed source revision, not a claim that the PyPI wheel is byte-identical to that moving branch.

Commands executed by `scripts/release/run-local-graphify.mjs`:

```powershell
# python denotes the isolated venv/Scripts/python.exe
python -m graphify --version
python -m graphify install --platform codex --project
python -m graphify extract <allowlisted-source-snapshot> --code-only --no-dedup --max-workers 2 --out <analysis-directory> --timing
python -m graphify cluster-only <analysis-directory> --no-label
```

All four steps exited 0. The project-scoped Codex integration was installed into a separate ignored integration directory, without changing the project's existing Codex configuration or contaminating the analysis input. The reproducible runner preserves exact arguments, logs, Git checkpoint and SHA256 source manifest. The first exploratory graph included generated integration configuration; it is preserved as analysis001 and superseded by analysis002.

Analysis002 scanned 195 allowlisted application TypeScript/TSX files: 1,166 nodes, 4,286 edges and 46 communities; 0 input/output model tokens. No SQL/database introspection, documents, records, fixtures, credentials, dependencies, backup contents or test artifacts were inputs. No paid/model-assisted extraction or project upload was enabled. Provider environment keys were removed from child processes; extraction used `--code-only`, deduplication was disabled and community naming used `--no-label`.

Outputs, relative to repository root:

- `artifacts/production-release-20261218/graphify-analysis-002/graphify-out/graph.html`
- `artifacts/production-release-20261218/graphify-analysis-002/graphify-out/GRAPH_REPORT.md`
- `artifacts/production-release-20261218/graphify-analysis-002/graphify-out/graph.json`
- Exact command results: `artifacts/production-release-20261218/graphify-analysis-002/commands.json` and the adjacent step logs.
- Provenance: `artifacts/production-release-20261218/graphify-tooling/source-provenance.json`, `uv-provenance.json`, `installed.txt`.

Useful navigation findings:

- `requireCondition`, `transaction` and `createApi` are major hubs, supporting focused investigation of authorization, transaction boundaries and API checks rather than isolated utterance patches.
- Conversation persistence, canonical dispatch and provider budgeting are connected. Following those source links diagnosed obsolete atomic persistence SQL mocks and retired provider-tool fixtures in the failing acceptance suite. Updating persistence mocks alone did not close any failures; 18/26 remain failed, now at the interpretation contract/budget boundary. These are mocked state-machine tests, not live language acceptance.
- Reported import cycles span domain services and voice/translation. They are investigation leads; type-only and lazy imports require source review before treating a reported cycle as a runtime defect. No speculative refactoring was performed merely to improve the graph.

Limitations: two entrypoints (`server/worker.ts`, `web/src/main.tsx`) yielded no symbols. The report includes 26 INFERRED edges with average confidence 0.85; they are not verified call relationships. Community names are deterministic placeholders. Excluded SQL/RLS, actual records, browser behavior, external services, concurrency and language quality are not certified by this graph. Graph generation is not proof of application correctness or production readiness.
