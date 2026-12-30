# AeroLoop

For live physics-based controller testing, see the [flight test monitor](docs/live-flight-tests.md).

A physics-based flight-control and learning laboratory with a C++ controller,
repeatable simulation experiments and recorded browser replay.

[Portfolio case study: architecture, evidence and current limitations](https://louijiecompo.com/work/aeroloop/).

**Simulation-only MVP implemented.** CPU control, Isaac Sim physics, Isaac Lab
training and the reviewed website replay are validated in the
[MVP audit](docs/evidence/mvp-audit.md). Hosted website validation remains blocked
by its Actions budget; a versioned release is pending. PX4 flight execution is
outside scope. No physical-flight claims are made.

For continued drone development, use the [Isaac flight-control and 3D workflow](docs/drone-development.md).
It runs the C++ controller with four bounded rotors and motor lag in PhysX, then
opens the measured trajectory and attitude in an interactive local 3D replay.
The [turbulence demonstration](docs/turbulence.md) adds seeded wind and drag,
with a matching reference that makes the effect of position hold visible.
The [ground-contact mission](docs/ground-mission.md) adds calm takeoff, waypoint
flight and measured landing with motor shutdown on a physical floor.
The [turbulent mission](docs/wind-mission.md) tracks that route with wind throughout
takeoff and landing, including a descent gust and continuing wind after shutdown.
The [physics accuracy suite](docs/physics-accuracy.md) checks isolated forces,
motor lag and ground impact against analytical references at three timesteps.

Python 3.11+ runs the dependency-free CPU tooling directly from a checkout:

```sh
python tools/aeroloop doctor
python tools/aeroloop check-lock
cmake -S . -B build
cmake --build build --config Release
ctest --test-dir build -C Release --output-on-failure
python tools/aeroloop test --suite cpu
python tools/aeroloop simulate --scenario hover --seed 0
python tools/aeroloop regress
```

On Windows use a Visual Studio developer terminal with CMake on PATH. Build tools
can be installed in an isolated environment with `pip install cmake==3.31.6 ninja==1.11.1.4`.
No command installs a simulator, accepts licenses or changes drivers.

Simulation writes checksummed runs under ignored `runs/`. Each trial runs the native
C++ controller against a CPU rigid body at 200 Hz; `regress` retains five seeds for
each of three scenarios. See [model assumptions](docs/physics-model.md). These CPU
results do not satisfy the separate Isaac physics or training gates.

The Python/native controller [resets accumulated effort on rejected samples](docs/evidence/controller-recovery.md).
`RateController.reset()` also clears state explicitly; rebuild the native library
after updating so the reset export is available. The C ABI is declared in
`firmware/control_core/rate_api.h` and has a shared-library regression test.

The optional [Isaac workflow](docs/isaac-next-stage.md) uses an isolated, pinned
environment. Headless GPU physics and actual PPO training have run successfully:
the saved policy passed 20/20 held-out hover trials after a fresh-process reload,
versus 0/20 for the untrained policy. See [measured evidence](docs/evidence/isaac-validation.md)
and the [task contract](docs/architecture/decisions/002-isaac-hover-task.md).

Export one or more run directories printed by `simulate` or `regress`, then open
the loopback URL printed by `showcase`:

```sh
python tools/aeroloop verify-run runs/<run-id>
python tools/aeroloop export runs/<run-id> --output showcase/preview
python tools/aeroloop showcase --bundle showcase/preview
node --test web/viewer.test.mjs
python tools/check_public.py
```

Use a new output directory for each export. The exporter rejects fixtures, unknown
metadata, changed checksums and metrics that disagree with full-resolution samples.
Failed trials remain exportable and visibly labeled. The preview offers playback,
keyboard scrubbing, event jumps, experiment selection and static outcome summaries.
It loads no external scripts, assets or analytics. Press Ctrl+C to stop the preview.

The [reusable React/Three.js viewer](web/replay/README.md) adds optional 3D attitude,
verified selected-run loading, offscreen pause and a standalone demo. Hosts pin an
immutable evidence index. A [clean-checkout audit](docs/evidence/reproduction.md)
reproduced all fifteen CPU trials and the saved Isaac policy evaluation. The
[website integration checkpoint](docs/evidence/website-preview.md) records local
and served-site validation, with the remaining hosted-check limitation.

See the [MVP plan](docs/DESIGN_AND_MVP_PLAN.md), [roadmap](docs/roadmap/implementation-roadmap.md),
[architecture](docs/architecture/overview.md), [compatibility](docs/compatibility.md) and
[security policy](SECURITY.md). Original code is licensed under Apache-2.0.

The [flight evaluation explorer](docs/flight-evaluation.md) adds a complete seed/frequency matrix,
individual acceptance gates, guided mission chapters and synchronized paired 3D.
It reuses verified PhysX recordings and preserves the open numerical findings.

The [yaw diagnostic workflow](docs/yaw-diagnostics.md) investigates orientation
error with constant-spin and torque experiments and independent pose reads.

The [CUDA arithmetic study](docs/yaw-arithmetic.md) compares the yaw drift with
fast and library trigonometry while preserving the open physics accuracy gate.

The [observation robustness study](docs/observation-robustness.md) measures seeded
position/velocity noise and 40 ms delay in turbulent flight, with a live 3D truth
view and independently reconstructed feedback. [Twelve measured missions](docs/evidence/isaac-observation-validation.md)
pass the unchanged mission gates and all nine paired robustness checks.

The [recorded observation explorer](docs/observation-evaluation.md) compares all
four profiles in paired 3D, with separate truth and held-feedback readouts,
288 mission gates and the original full-rate study results.

The [capture timing study](docs/observation-timing.md) tests 50 Hz feedback and
250 ms sensor outages while physics/control remain at 200 Hz. All twelve fresh
PhysX missions pass; the [measured results](docs/evidence/isaac-timing-validation.md)
retain capture ages, paired differences, post-outage dwell checks and wall lag.

The [outage duration study](docs/outage-recovery.md) measures sustained recovery
under 250/500/1000/2000 ms missing-capture windows. Its [fifteen verified flights](docs/evidence/isaac-outage-validation.md)
preserve failures: all 500 ms cases pass, while 1/2-second outages expose landing
and recovery limits. The live 3D monitor displays each profile's actual windows.

The [predictive feedback demo](docs/predictive-feedback.md) compares held captures
with an opt-in motion predictor in synchronized recorded 3D. It offers five
outage profiles, three seeds, guided chapters, full-rate gates and a verified
study download. [Measured results](docs/evidence/isaac-predictor-validation.md)
preserve exact no-outage behavior and improve one-second mission completion;
long-outage failures remain visible and prediction stays opt-in.


The [landing guard demo](docs/landing-guard.md) adds separate regression and
previously unseen seed cohorts, commanded versus scheduled altitude, and guard
transition chapters across 18 measured paired flights. Its [24 fresh physics
trials](docs/evidence/isaac-landing-guard-validation.md) preserve every failure:
the opt-in descent guard does not improve mission pass counts, and two-second
outages remain outside the tested robustness limits.

The [axis availability demo](docs/axis-availability.md) compares fresh altitude
and horizontal feedback during two-second outages using an explicit synthetic
50 Hz channel and unchanged controller/physics gates. In
[24 new PhysX flights](docs/evidence/isaac-axis-validation.md), fresh horizontal
feedback passed all six two-second-outage missions; fresh altitude and the
retained baseline passed none. Only one of six paired comparisons passed, so
this remains an opt-in availability experiment, not a robustness qualification.


The [horizontal feedback quality study](docs/horizontal-quality.md) adds fixed
noise and 40 ms transport delay to the extra 50 Hz horizontal channel. It compares
ideal, noise-only, delay-only and combined captures with unchanged control and
physics gates. The paired demo exposes delivered age and applied feedback error.
[Twenty-four measured flights](docs/evidence/isaac-quality-validation.md) passed
23 of 24 missions; combined noise and delay caused one final support-position
failure. All qualities retain paired and recovery failures, so the channel stays
experimental. The demo preserves those results and explains post-disarm drift.

The [flight diagnosis workspace](docs/flight-diagnosis.md) adds ten tools over
those 24 retained flights: case filtering, same-quality paired 3D, full-rate
plots, event jumps, phase error summaries, feedback overlays, gate headroom,
recovery inspection, provenance and numeric CSV. Every plot uses the original
200 Hz samples, with contact and motors-off drift distinguished from airborne
descent. This is recorded analysis; the original failures and limits remain.

The [landing contact lab](docs/landing-contact-lab.md) adds ten tools for inspecting
horizontal drift, rotor lag, contact episodes and disarm readiness across the
retained physics flights. Paired 3D, full-rate momentum budgets and review exports
keep original failures visible. Offline readiness is descriptive and does not
simulate another controller or change acceptance.

The [descent comparison workspace](docs/descent-comparison.md) tests an opt-in
vertical disturbance predictor with ten related physics and evaluation features.
The candidate remains experimental; original mission and recovery gates apply.

The [approach gain study](docs/approach-gain-study.md) adds an opt-in horizontal
landing-control schedule and ten related monitoring/evaluation features. Paired
3D, tracking/demand curves and original-gate scorecards expose tradeoffs across
regression, known stress and predeclared additional seed cohorts.

The [landing response lab](docs/landing-response-lab.md) compares all four gain/outage
combinations for each seed. Shared phase windows, work/energy accounting, radial
motion and full-rate interval exports explain retained failures without changing
the controller or original acceptance gates.


The [contact physics lab](docs/contact-physics-lab.md) adds measured ground
friction, momentum closure, translational work, slip diagnostics, 3D force replay,
live monitoring and timestep comparison. Its [19-flight study](docs/evidence/contact-friction-validation.md)
retains 18 verified recordings and one rejected finest-step capture. Original
mission failures and the unresolved normal-force anomaly remain visible.

The [liftoff contact probe](docs/liftoff-contact-probe.md) resolves that anomaly
to individual reported contact impulses. Twelve fresh three-second captures
compare timestep, external-force integration and repeatability. The 3D workspace
shows contact points, friction anchors, signed normals, momentum balance and
reported points outside the collider. This is diagnostic evidence; the original
flight rejection remains in force.

### Reading tracking error in the static viewer

The summary reports time-weighted RMS target error over the displayed
replay interval. It integrates the squared distance along each linear
position segment while holding the earlier target until its next step.
This makes irregular sample spacing explicit. Use the separate recorded
full-resolution measurement window for controller comparisons. Display
samples can omit fast movement.

### Switching recordings while loading

The static viewer clears event jumps and pauses playback while checking the
selected recording. A late file or checksum failure from an earlier selection
cannot replace the current replay or rewrite its shared time link. Errors in
the selected recording still disable playback. Select another recording to
retry. The viewer can finish earlier network requests in the background.

### Inspecting target changes

In the static recording viewer, Previous target and Next target pause at
the nearest earlier or later sample where any target coordinate changed.
The URL preserves the sample time, including sub-centisecond transitions.
An unchanged hover has no jumps. For a moving reference these controls
step through recorded changes, independent of the event log.
