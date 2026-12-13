# AeroLoop replay component

For the ten-feature landing contact lab, see the
[operator guide](../../docs/landing-contact-lab.md). Open `/contact.html` after
exporting the retained descent matrix. It adds horizontal maps, controller and
momentum budgets, contact episodes and an offline readiness audit beside paired 3D.

For the ten-feature recorded flight diagnosis workspace, see the
[operator guide](../../docs/flight-diagnosis.md). Build the demo and open
`/diagnosis.html` after exporting the retained quality matrix. It provides
same-quality paired 3D, original 200 Hz plots and numeric window CSV.

A read-only React 19 / Three.js 0.185 viewer for validated AeroLoop CPU and
Isaac quadrotor flight-control recordings, with explicit backend labels.
React, React DOM and Three.js remain peer dependencies; the package does not bundle
another React runtime. The TypeScript build preserves the client boundary and
loads the Three renderer only after the visitor enables 3D.

```tsx
import { ReplayViewer } from "@aeroloop/replay";
import "@aeroloop/replay/style.css";

<ReplayViewer baseUrl="/evidence/aeroloop/" indexSha256={reviewedIndexHash} />
```

The host must obtain `reviewedIndexHash` from its reviewed, immutable export,
not from the same untrusted network response. Supply a same-origin directory
ending in `/`. Mount each viewer independently; it does not alter URL fragments
or global controls. HTTPS or localhost is needed for Web Crypto.

The index loads on first visibility. Only the selected run's replay, manifest,
events and metrics load. Full-resolution sample downloads are not automatic.
The loader bounds bytes while streaming, verifies SHA-256 before parsing,
validates frames and values, rejects redirects and omits credentials. A trusted
index pins integrity, not the truth of a simulation; the exporter validates raw
recordings and recomputes full-resolution metrics before publication.

The schematic shows position; the optional original 3D mesh also shows recorded
attitude and trajectory. Orbit with the pointer or choose top, side and orbit
camera presets with the keyboard. Version 2 rotor recordings include thrust
meters and scaled thrust arrows on an X configuration. Body FLU coordinates
rotate into ENU using body-to-world wxyz quaternions,
then into the Y-up view basis `(east, up, -north)`. Quaternion interpolation follows
the shortest arc. Target steps are held until their recorded timestamp.

Playback starts paused, including under reduced motion. Hiding or scrolling away
pauses playback without automatic resume. The component cancels pending requests
and animation frames and disposes renderer, geometry and material resources on
unmount. WebGL failure retains the schematic, text and keyboard controls.

## Local demo

Build the native core first, then record hover, position-step and force-pulse runs
with `python tools/aeroloop simulate`. Prepare the ignored demo directory once:

```sh
python tools/replay_demo.py runs/<hover-run> runs/<step-run> runs/<pulse-run>
cd web/replay
npm ci --ignore-scripts
npm test
npx playwright install chromium
npm run test:browser
npm run dev
```

Open the printed loopback address. `npm run build` emits library modules and
declarations in `dist`; `npm run demo:build` emits the standalone site in
`demo-dist`. Neither output is committed. Choose a new export location or remove
only your generated demo evidence before preparing another recording set.

Use `--name <new-name>` with `tools/replay_demo.py` to retain previous bundles.
See the [Isaac drone workflow](../../docs/drone-development.md) to produce rotor
recordings through physics execution. No policy training is implied by a rotor replay.

CPU and Isaac flight-control replay are distinct from the hover training summary. No simulator
executes in the browser, and these simplified models do not validate physical flight.
This source uses the repository's Apache-2.0 license and original schematic geometry.
# Turbulence comparison

Version 3 Isaac wind recordings expose sampled wind, drag and pressure-centre
moment alongside rotor thrust. Use **Compare reference** on a held recording
when its same-seed attitude-only reference is in the bundle. It verifies matched
wind, initial position and provenance before showing the reference error curve.
The camera follows each selected drone; the SVG view fits the full trajectory.
See [the wind workflow](../../docs/turbulence.md) for measured-recording commands.

## Ground-contact mission

Version 4 recordings show takeoff, waypoint flight and contact-latched landing.
The white box represents the physical collider; the gold route marks the commanded
waypoints. Pink indicates measured normal support, excluding friction. Phase and
contact readings hold their last measured sample while pose and thrust interpolate.
Events expose liftoff, touchdown and disarm. See the
[mission workflow](../../docs/ground-mission.md). For the full browser suite, prepare
three runs: a mission first, then a retained position-step and force-pulse recording.
CPU CI skips the GPU-specific mission and wind checks explicitly.

Version 5 combines contact and wind fields for `ground-mission-wind`. Its route
camera stays fixed while wind, drag and support vectors remain visible together.
The 0.35 m waypoint band, pre-impact horizontal speed and final vertical force
balance are shown explicitly. Prepare this mission first, then retained step and
force-pulse runs to exercise the measured turbulent-mission browser check. See
the [turbulent mission workflow](../../docs/wind-mission.md).

The [flight evaluation explorer](../../docs/flight-evaluation.md) adds a complete seed/frequency matrix,
individual acceptance gates, guided mission chapters and synchronized paired 3D.
It reuses verified PhysX recordings and preserves the open numerical findings.


The standalone `outage.html` demo compares held and predictive feedback across
five capture-outage profiles and three seeds. It uses a separate pinned export,
shared timeline, optional paired 3D, full-rate outcome tables and explicit raw
capture/predictor state. See the [export and launch workflow](../../docs/predictive-feedback.md).
Recorded physics data are required; test fixtures are not demonstration evidence.


The [landing capture demo](../../docs/landing-guard.md) uses `landing.html` and
an ignored `public/landing-config.json` pin. The dedicated version-two index
binds 18 comparisons across fixed regression and unseen-seed cohorts. Version-nine
recordings supply guard commands separately from original scoring targets;
version-five live telemetry displays the same distinction. Older outage bundles
and replay schemas remain supported. Physics failures stay visible in every view.

The [axis availability demo](../../docs/axis-availability.md) uses `axis.html`
and an ignored `axis-config.json`. It shares bounded paired playback and adds
fresh-channel selection with actual applied-feedback errors.

## Landing response workspace

`/response.html` reuses `approach-config.json` and its verified bundle to compare
four flights per seed. It adds matched windows, gain/outage contrasts, work and
acceleration accounting, radial diagnostics, a nine-seed comparison and full-rate
review exports. See [operator guidance](../../docs/landing-response-lab.md).
After `npm run build`, `node tools/response_report.mjs` from the repository root
reproduces numeric reports from an explicitly pinned bundle.

## Inspect the worst recorded attitude and tracking error

After selecting a flight, use the position error or tilt button to pause at
the earliest maximum in its inclusive measurement window. The buttons use
the selected flight's verified display captures, including its changing
target. They disappear if the window contains no capture. Full-rate metrics
may include larger excursions between display captures. The optional reference
flight follows the same cursor and does not determine either peak.
