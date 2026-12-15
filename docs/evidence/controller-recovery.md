# AL-030 controller recovery evidence

Baseline: `f60372d9480a1930d7034d5ce58b28f38308923a`. Audit: 9 December 2026.
There were no open PRs or issues to reconcile. The default branch's last hosted
run passed, but the evidence review deadline had expired and the Python/native
rejection mismatch was reproducible. Repairing the control boundary and its
verification foundation takes priority over another physics experiment.

The baseline retained 0.05 roll effort after a NaN sensor sample was rejected by
Python, then a zero-error sample was accepted. The corrected bridge resets that
state and produces exactly zero on recovery. Valid control-law gains and the
existing physics acceptance thresholds are unchanged.

Native tests link the real shared library and cover each null array pointer,
invalid intervals and armed values, explicit reset, zeroed rejected output and
null handle operations. Python tests cover fourteen invalid input categories,
repeated recovery, independent handles, idempotent live resets and closed use.
They exercise exported functions rather than mocked controller responses.

Verification commands:

```sh
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
python tools/aeroloop check-lock
python tools/check_evidence.py --as-of 2026-12-09
python tools/check_public.py
python tools/aeroloop test --suite cpu
python tools/aeroloop regress
node --test web/viewer.test.mjs
```

Observed locally: all three native CTests passed; the CPU suite ran 167 tests
with one existing skip; all fifteen fresh CPU flight regressions passed. The
standalone viewer passed three Node tests. In `web/replay`, `npm test` passed
the TypeScript build and 59 Node tests, `npm run test:browser` passed 58 checks
with four existing evidence-dependent skips, and `npm run demo:build` succeeded
with existing bundle-size and client-directive warnings. No formatter or Python
linter is configured; native compilation retains strict warning flags.

The existing Isaac
physics and learning evidence remains historical; those workloads were not rerun
by this CPU controller recovery milestone. Reviewing the evidence index refreshes
its traceability deadline and does not renew the individual historical research
records or resolve the open contact/yaw findings.

[Decision](../architecture/decisions/027-controller-rejection-recovery.md).

The two-handle regression primes independent native instances, rejects two
successive time steps on one instance and checks both next outputs. The
affected instance returns to zero and can accumulate fresh effort. The
other retains its original effort throughout. This covers simulation only.
