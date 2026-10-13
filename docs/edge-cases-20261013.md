# Edge-case verification — 2026-10-13 — packet-journey

LOCAL ONLY. Parent integrates/releases. No commit, push, deployment, sibling change or new server. Main loopback server remains running. Baseline tracked tree was clean; starting HEAD: b36be6f.

## Results and reproducible commands

- NEW ordinary Node tests: **8** in `test/edge-20261013.test.js`. E01 etc. below mean declaration order in that file.
- Initial new regression batch: **3 actual failures** on unchanged production modules; remaining initial cases passed on baseline and are coverage additions, not RED_GREEN. 
- Confirmed defect groups: **2** (group repeated write/delete manifestations by the boundary described below). 
- Full `npm test`: **61/61 PASS**. `npm run check` and `git diff --check`: PASS.
- NEW browser B: `tools/browser-edge-20261013.mjs`, local Chrome, fresh isolated contexts, muted audio, 1440/390/320 pixels, real keyboard and mobile-emulated taps. Full results in `output/playwright/edge-20261013/browser.json`. No uncaught page exceptions; no horizontal overflow.
- CI: new Node file is automatically discovered by existing `node --test` / `npm test` in `.github/workflows/pages.yml`. Workflow unchanged. Browser script is repeatable optional tooling, **NOT in ordinary CI** (Playwright is an existing local QA dependency). Remote CI and LIVE: **NOT_RUN**.

Run from this repository:
```powershell
node --test test/edge-20261013.test.js
npm test
npm run check
node tools/browser-edge-20261013.mjs
git diff --check
```

Browser defaults: existing sibling-root `../output/playwright/implement-20261012/package.json` (Playwright 1.61.1), Chrome `C:/Program Files/Google/Chrome/Application/chrome.exe`, URL `http://127.0.0.1:59540/packet-journey/`. Overrides: `PLAYWRIGHT_PACKAGE`, `CHROME_PATH`, `EDGE_BASE_URL`; `EDGE_FIXTURES_ONLY=1` runs just the injected fixture group. Dependencies are read only; evidence is written only within this owned repo. Script closes its own browser/contexts and never controls the shared server.

## Actual red / green evidence

E01 durable private completion incorrectly reported summary:true after a silent aggregate write; E02 failed private deletion reported success and erased its summary; E03 failed aggregate deletion reported full success. Readback checks now distinguish these outcomes.

Production edits: `dist/src/progress.js`. Test doubles are explicit bounded in-memory fixtures, not real device denial/quota measurements or external validation. Readback confirms the value observed immediately afterward; it cannot make two localStorage keys transactional or prevent future concurrent writes.

- `output/playwright/edge-20261013/red.tap`: original new tests before production edits.
- `output/playwright/edge-20261013/green.tap`: same regression tests after minimal changes.
- `output/playwright/edge-20261013/full-test.txt`, `check.txt`: full suite and static check.

Evidence folder is ignored. Red logs are preserved, not reconstructed by reverting code. Previously documented 2026-10-13 bugs are existing work and are not counted here.

## Feature/control matrix

| Feature/control | Concrete test / command | Result and boundary |
| --- | --- | --- |
| Six base cases / four operations / hints / budgets | Existing missions, operations and interface tests; 24 operation configurations | PASS full npm test; source selection partial, no new scoring rules |
| Cache age / exact max-age / 304 vs 200 | NEW E04 age 0,999,1000,1001 and invalid numeric types; B completes unaided 304, then faulted 200 branch | PASS; existing diagnostics overlap exact expiry, new type/immutability sweep supplements it |
| Retry timeout equality / FIFO / determinism | NEW E05 service=1 timeout=3 vs 4; E06 service 1/1000 timeout 1/10000, FIFO/drain, <=27 jobs, invalid types | PASS; preserves deadline-is-late rule |
| Terminal repeated decisions / replay | NEW E07 terminal rejection with unchanged history; B keyboard replay | PASS; no duplicate achievements or model time replay |
| Rapid mode switching / stale timer / offline | NEW B playback-to-mode switch, 1s late callback observation; offline+DNS negative | PASS at all three widths |
| Durable IDs / quota retry / repeat clear / peer | NEW E08 quota retry, dedup ID, peer preservation; B quota fixture | PASS; no fabricated durable completion |
| Summary/private deletion readback | NEW E01–03 silent storage fixtures | RED_GREEN 3 tests; synchronous readback is not multi-tab atomicity |
| Malformed/oversize storage / type/NaN/empty | Existing progress.test.js catalog/summary/private strict validation; NEW cache/retry numeric sweep | PASS; no file interchange feature |
| Import/export / undo | No file import/export or undo control | N/A; replay/reset/retry controls covered |

B = the new browser command above. Existing tests are explicitly marked; running them again does not make them new coverage. No source-string-only test was added.

## Source accounting

- **VERIFIED**: `architecture.md`, `README.md`, `docs/decisions.md` read with authority precedence. `api-spec.md`, `requirements.md` absent in this repo (N/A, not silently skipped).
- **VERIFIED**: modified production modules `dist/src/progress.js`, added executable test/browser files, `package.json`, `.gitattributes`, `.gitignore`, and Pages workflow.
- **PARTIAL**: whole `dist/`, `test/`, `tools/`, `docs/` source review. Inventoried first; inspected applicable storage, model, UI lifecycle and existing regression files. All ordinary tests executed, but this is not a claim of full line-by-line review of every renderer, historical verification note or optional browser script.
- Existing `docs/verification.md` receives a new top link; old LOCAL/CI/LIVE claims remain historical.
- **NOT_INSPECTED / out of scope**: siblings' implementation and private files. No .env/credential values read or printed.

Inventory at intake (repository files, excluding .git/dependencies/output; inventory is not full-file review):

```text
.gitattributes
README.md
architecture.md
package.json
.gitignore
dist\styles.css
docs\verification.md
tools\serve.mjs
tools\check.mjs
docs\decisions.md
tools\browser-audit-20261013.js
dist\index.html
.github\workflows\pages.yml
dist\src\progress.js
dist\src\model.js
dist\src\missions.js
dist\src\diagnostics.js
dist\src\app.js
test\progress.test.js
test\operations.test.js
test\model.test.js
test\missions.test.js
test\interface.test.js
test\diagnostics.test.js
```

## Capture and limitations

`output/playwright/edge-20261013/viewport-1440.png`, `viewport-390.png`, `viewport-320.png` and injected storage-error capture. Narrow captures inspected for clipping/overlap; no layout/CSS redesign was made. Browser validation covers Chrome emulation, not a physical touchscreen, screen reader, Firefox/WebKit or all OS lifecycle behavior. No actual clinical/audio/photometric or real-world traffic/biology measurement. Concurrency fixtures are deterministic schedules, not exhaustive races. 

See [decision log](decisions.md) for D17. Preserve existing scientific model, game rules, safety and retention boundaries.
