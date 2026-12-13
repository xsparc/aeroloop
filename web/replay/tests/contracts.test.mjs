import test from "node:test";
import assert from "node:assert/strict";
import { Quaternion, Vector3 } from "three";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import {
  displayPeaks,
  enuToView,
  sampleAt,
  slerp,
  validateIndex,
  validateRecording,
  validateWindPair,
  tiltDegrees,
} from "../dist/contracts.js";
import { evidenceBase, readVerified } from "../dist/load.js";
import { ReplayViewer } from "../dist/index.js";
const samples = [
  {
    time_s: 0,
    position_m: [0, 0, 1],
    target_m: [0, 0, 1],
    quaternion_wxyz: [1, 0, 0, 0],
  },
  {
    time_s: 1,
    position_m: [1, 0, 1],
    target_m: [0, 1, 1],
    quaternion_wxyz: [Math.SQRT1_2, 0, 0, Math.SQRT1_2],
  },
];

test("wind recordings require version 3 and comparisons reject mismatched wind or provenance", () => {
  // Synthetic protocol fixtures only; measured PhysX data is exercised separately.
  function fixture(scenario) {
    const entry = {
      run_id: `isaac-${scenario}-0-123456789abc`,
      scenario,
      seed: 0,
      status: "passed",
    };
    const replay = {
      schema_version: 3,
      kind: "recorded_simulation",
      run_id: entry.run_id,
      samples: samples.map((s, i) => ({
        ...s,
        rotor_thrust_n: [2, 2, 2, 2],
        wind_velocity_m_s: [i, 0, 0],
        external_force_n: [i * 0.1, 0, 0],
        external_moment_nm: [0, i * 0.003, 0],
      })),
    };
    const manifest = {
      ...entry,
      schema_version: 3,
      fixture: false,
      kind: "recorded_simulation",
      experiment: "isaac-quadrotor",
      model: "quadrotor-x-wind-v1",
      controller: "rate-pid-v1",
      world_frame: "ENU",
      body_frame: "FLU",
      quaternion_order: "wxyz",
      units: "SI",
      source_commit: "a".repeat(40),
      source_dirty: false,
      failure_reason: null,
      source_tree_sha256: "b".repeat(64),
      controller_binary_sha256: "c".repeat(64),
      lock_sha256: "d".repeat(64),
    };
    const metrics = {
      position_rmse_m: 0.1,
      samples: 2,
      measurement_window_s: [0, 1],
      turbulence: {
        wind_position_rmse_m: 0.1,
        peak_tilt_deg: 10,
        recovery_time_s: null,
        recovery_band_m: 0.1,
        recovery_dwell_s: 2,
      },
    };
    return { entry, replay, manifest, metrics };
  }
  const a = fixture("turbulence-hold"),
    b = fixture("turbulence-attitude-only");
  const read = (f) =>
    validateRecording(f.entry, f.replay, f.manifest, f.metrics, []);
  const held = read(a),
    reference = read(b);
  validateWindPair(held, reference);
  assert.deepEqual(sampleAt(held.samples, 0.5).wind_velocity_m_s, [0.5, 0, 0]);
  assert.deepEqual(sampleAt(held.samples, 0.5).external_force_n, [0.05, 0, 0]);
  assert.equal(tiltDegrees([1, 0, 0, 0]), 0);
  assert.ok(
    Math.abs(tiltDegrees([Math.SQRT1_2, Math.SQRT1_2, 0, 0]) - 90) < 1e-10,
  );
  for (const change of [
    (f) => {
      f.replay.schema_version = 2;
    },
    (f) => {
      f.manifest.model = "quadrotor-x-v1";
    },
    (f) => {
      f.replay.samples[0].wind_velocity_m_s = [13, 0, 0];
    },
    (f) => {
      delete f.replay.samples[0].external_moment_nm;
    },
    (f) => {
      f.metrics.turbulence.recovery_time_s = -1;
    },
  ]) {
    const f = structuredClone(a);
    change(f);
    assert.throws(() => read(f));
  }
  for (const change of [
    (r) => {
      r.manifest.source_tree_sha256 = "e".repeat(64);
    },
    (r) => {
      r.entry.seed = 1;
    },
    (r) => {
      r.samples[1].wind_velocity_m_s[0] = 2;
    },
    (r) => {
      r.samples[0].position_m[0] = 1;
    },
  ]) {
    const r = structuredClone(reference);
    change(r);
    assert.throws(() => validateWindPair(held, r));
  }
});

test("rotor replay requires the Isaac schema, backend and bounded thrust", () => {
  // Synthetic protocol data; this test is not physics evidence.
  const entry = {
    run_id: "isaac-hover-0-123456789abc",
    scenario: "hover",
    seed: 0,
    status: "passed",
  };
  const checksums = Object.fromEntries(
    ["replay", "manifest", "metrics", "events", "config", "samples"].map(
      (name) => [`${entry.run_id}/${name}.json`, "a".repeat(64)],
    ),
  );
  const index = {
    schema_version: 2,
    kind: "recorded_simulation",
    release_status: "research_preview",
    learning_validated: false,
    runs: [entry],
    checksums,
  };
  validateIndex(index);
  assert.throws(() =>
    validateIndex({ ...index, schema_version: 1, isaac_validated: false }),
  );
  assert.throws(() => validateIndex({ ...index, isaac_validated: true }));
  const replay = {
    schema_version: 2,
    kind: "recorded_simulation",
    run_id: entry.run_id,
    samples: samples.map((s) => ({ ...s, rotor_thrust_n: [1, 2, 3, 4] })),
  };
  const manifest = {
    ...entry,
    schema_version: 2,
    fixture: false,
    kind: "recorded_simulation",
    experiment: "isaac-quadrotor",
    model: "quadrotor-x-v1",
    controller: "rate-pid-v1",
    world_frame: "ENU",
    body_frame: "FLU",
    quaternion_order: "wxyz",
    units: "SI",
    source_commit: "a".repeat(40),
    source_dirty: false,
    failure_reason: null,
  };
  const metrics = {
    position_rmse_m: 0.1,
    samples: 2,
    measurement_window_s: [0, 1],
  };
  const result = validateRecording(entry, replay, manifest, metrics, []);
  assert.deepEqual(sampleAt(result.samples, 0.5).rotor_thrust_n, [1, 2, 3, 4]);
  for (const bad of [
    { ...manifest, experiment: "cpu-rigid-body" },
    { ...manifest, schema_version: 1 },
    { ...manifest, fixture: true },
  ])
    assert.throws(() => validateRecording(entry, replay, bad, metrics, []));
  for (const thrust of [undefined, [1, 2, 3], [1, 2, 3, 6], [1, 2, 3, NaN]])
    assert.throws(() =>
      validateRecording(
        entry,
        {
          ...replay,
          samples: samples.map((s) => ({ ...s, rotor_thrust_n: thrust })),
        },
        manifest,
        metrics,
        [],
      ),
    );
});
test("frame basis preserves gravity, north and body-to-world yaw", () => {
  assert.deepEqual(enuToView([1, 2, 3]), [1, 3, -2]);
  const basis = new Quaternion().setFromAxisAngle(
    new Vector3(1, 0, 0),
    -Math.PI / 2,
  );
  const yaw = new Quaternion(0, 0, Math.SQRT1_2, Math.SQRT1_2);
  assert.ok(
    new Vector3(1, 0, 0)
      .applyQuaternion(basis.clone().multiply(yaw))
      .distanceTo(new Vector3(0, 0, -1)) < 1e-12,
  );
  const roll = new Quaternion(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
  assert.ok(
    new Vector3(0, 0, 1)
      .applyQuaternion(basis.clone().multiply(roll))
      .distanceTo(new Vector3(0, 0, 1)) < 1e-12,
  );
});
test("interpolation clamps endpoints, holds target steps and takes shortest quaternion arc", () => {
  const mid = sampleAt(samples, 0.5);
  assert.deepEqual(mid.position_m, [0.5, 0, 1]);
  assert.deepEqual(mid.target_m, [0, 0, 1]);
  assert.ok(Math.abs(mid.quaternion_wxyz[0] - Math.cos(Math.PI / 8)) < 1e-12);
  assert.deepEqual(sampleAt(samples, 1).target_m, [0, 1, 1]);
  assert.deepEqual(sampleAt(samples, -5).position_m, [0, 0, 1]);
  assert.deepEqual(sampleAt(samples, 9).position_m, [1, 0, 1]);
  assert.deepEqual(slerp([1, 0, 0, 0], [-1, 0, 0, 0], 0.5), [1, 0, 0, 0]);
  assert.throws(() => sampleAt(samples, NaN));
});
test("SSR renders a paused accessible shell without browser or GPU access", () => {
  const html = renderToString(
    createElement(ReplayViewer, {
      baseUrl: "/evidence/",
      indexSha256: "a".repeat(64),
    }),
  );
  assert.match(html, /RECORDED SIMULATION/);
  assert.match(html, /Play replay/);
  assert.doesNotMatch(html, /<canvas/);
});
test("evidence paths stay same-origin without credentials or redirection", () => {
  assert.equal(
    evidenceBase("/evidence/", "https://example.org/work/").href,
    "https://example.org/evidence/",
  );
  const credentialUrl = new URL("https://example.org/");
  credentialUrl.username = "name";
  for (const path of [
    "https://example.net/",
    "//example.net/",
    "/evidence?x=y",
    "/evidence/#hash",
    credentialUrl.href,
  ])
    assert.throws(() => evidenceBase(path, "https://example.org/"));
  assert.throws(() =>
    validateIndex({ schema_version: 1, runs: [{ run_id: "../private" }] }),
  );
});
test("streaming reader rejects oversized and changed content", async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("12345");
    await assert.rejects(
      readVerified(
        new URL("https://example.org/"),
        "a".repeat(64),
        new AbortController().signal,
        4,
      ),
      /size limit/,
    );
    await assert.rejects(
      readVerified(
        new URL("https://example.org/"),
        "a".repeat(64),
        new AbortController().signal,
        20,
      ),
      /checksum mismatch/,
    );
  } finally {
    globalThis.fetch = previous;
  }
});

test("contact mission requires version 4, preserves discrete support readings and rejects invalid fields", () => {
  // Synthetic protocol data; browser checks use separately retained PhysX recordings.
  const entry = {
    run_id: "isaac-ground-mission-0-123456789abc",
    scenario: "ground-mission",
    seed: 0,
    status: "passed",
  };
  const replay = {
    schema_version: 4,
    kind: "recorded_simulation",
    run_id: entry.run_id,
    samples: samples.map((s, i) => ({
      ...s,
      rotor_thrust_n: [0, 0, 0, 0],
      mission_phase: i ? "takeoff" : "grounded",
      contact_normal_force_n: [0, 0, i ? 0 : 9.8],
      support_clearance_m: i ? 0.1 : 0,
    })),
  };
  const manifest = {
    ...entry,
    schema_version: 4,
    fixture: false,
    kind: "recorded_simulation",
    experiment: "isaac-quadrotor",
    model: "quadrotor-x-contact-v1",
    controller: "rate-pid-v1",
    world_frame: "ENU",
    body_frame: "FLU",
    quaternion_order: "wxyz",
    units: "SI",
    source_commit: "a".repeat(40),
    source_dirty: false,
    failure_reason: null,
    source_tree_sha256: "b".repeat(64),
    controller_binary_sha256: "c".repeat(64),
    lock_sha256: "d".repeat(64),
  };
  const metrics = {
    position_rmse_m: 0.1,
    samples: 2,
    measurement_window_s: [0, 1],
    mission: {
      liftoff_time_s: 3,
      touchdown_time_s: 44,
      landed_time_s: 44.1,
      touchdown_descent_speed_m_s: 0.05,
      waypoint_reached_s: [7, 15, 23, 31],
      max_penetration_m: 0,
      peak_tilt_deg: 2,
    },
  };
  const events = [
    { time_s: 0, type: "grounded" },
    { time_s: 1, type: "takeoff" },
  ];
  const recording = validateRecording(entry, replay, manifest, metrics, events);
  assert.equal(sampleAt(recording.samples, 0.5).mission_phase, "grounded");
  assert.deepEqual(
    sampleAt(recording.samples, 0.5).contact_normal_force_n,
    [0, 0, 9.8],
  );
  assert.equal(sampleAt(recording.samples, 1).mission_phase, "takeoff");
  const index = {
    schema_version: 4,
    learning_validated: false,
    kind: "recorded_simulation",
    release_status: "research_preview",
    runs: [entry],
    checksums: Object.fromEntries(
      ["replay", "manifest", "metrics", "events", "config", "samples"].map(
        (k) => [`${entry.run_id}/${k}.json`, "a".repeat(64)],
      ),
    ),
  };
  validateIndex(index);
  assert.throws(() => validateIndex({ ...index, schema_version: 3 }));
  for (const mutate of [
    (f) => (f.replay.schema_version = 3),
    (f) => (f.manifest.model = "quadrotor-x-v1"),
    (f) => (f.replay.samples[0].mission_phase = "cruise"),
    (f) => (f.replay.samples[0].contact_normal_force_n = [0, 0, -1]),
    (f) => delete f.replay.samples[0].support_clearance_m,
    (f) => (f.metrics.mission.waypoint_reached_s = [7]),
    (f) => (f.events[0].type = "wind_start"),
  ]) {
    const f = structuredClone({ replay, manifest, metrics, events });
    mutate(f);
    assert.throws(() =>
      validateRecording(entry, f.replay, f.manifest, f.metrics, f.events),
    );
  }
});

test("turbulent contact replay requires both evidence families and mission-specific metrics", () => {
  const entry = {
    run_id: "isaac-ground-mission-wind-0-123456789abc",
    scenario: "ground-mission-wind",
    seed: 0,
    status: "passed",
  };
  const replay = {
    schema_version: 5,
    kind: "recorded_simulation",
    run_id: entry.run_id,
    samples: samples.map((s, i) => ({
      ...s,
      rotor_thrust_n: [0, 0, 0, 0],
      wind_velocity_m_s: [2, 0, 0.1],
      external_force_n: [0.1, 0, 0.01],
      external_moment_nm: [0, 0.003, 0],
      mission_phase: i ? "landed" : "grounded",
      contact_normal_force_n: [0, 0, 9.8],
      support_clearance_m: 0,
    })),
  };
  const manifest = {
    ...entry,
    schema_version: 5,
    fixture: false,
    kind: "recorded_simulation",
    experiment: "isaac-quadrotor",
    model: "quadrotor-x-contact-wind-v1",
    controller: "rate-pid-v1",
    world_frame: "ENU",
    body_frame: "FLU",
    quaternion_order: "wxyz",
    units: "SI",
    source_commit: "a".repeat(40),
    source_dirty: false,
    failure_reason: null,
    source_tree_sha256: "b".repeat(64),
    controller_binary_sha256: "c".repeat(64),
    lock_sha256: "d".repeat(64),
  };
  const metrics = {
    position_rmse_m: 0.1,
    samples: 2,
    measurement_window_s: [0, 1],
    mission: {
      liftoff_time_s: 3,
      touchdown_time_s: 44,
      landed_time_s: 44.1,
      touchdown_descent_speed_m_s: 0.05,
      touchdown_horizontal_speed_m_s: 0.1,
      waypoint_band_m: 0.35,
      waypoint_reached_s: [7, 15, 23, 31],
      max_penetration_m: 0,
      peak_tilt_deg: 8,
      initial_support: { mean_vertical_balance_error_n: 0 },
      final_support: { mean_vertical_balance_error_n: 0 },
    },
  };
  const events = [
    { time_s: 0, type: "grounded" },
    { time_s: 0, type: "wind_start" },
  ];
  const result = validateRecording(entry, replay, manifest, metrics, events);
  assert.equal(result.manifest.model, "quadrotor-x-contact-wind-v1");
  assert.deepEqual(
    sampleAt(result.samples, 0.5).wind_velocity_m_s,
    [2, 0, 0.1],
  );
  const index = {
    schema_version: 5,
    learning_validated: false,
    kind: "recorded_simulation",
    release_status: "research_preview",
    runs: [entry],
    checksums: Object.fromEntries(
      ["replay", "manifest", "metrics", "events", "config", "samples"].map(
        (k) => [`${entry.run_id}/${k}.json`, "a".repeat(64)],
      ),
    ),
  };
  validateIndex(index);
  assert.throws(() => validateIndex({ ...index, schema_version: 4 }));
  for (const mutate of [
    (f) => (f.manifest.model = "quadrotor-x-contact-v1"),
    (f) => delete f.replay.samples[0].wind_velocity_m_s,
    (f) => delete f.replay.samples[0].mission_phase,
    (f) => (f.metrics.mission.waypoint_band_m = 0.15),
    (f) =>
      (f.metrics.mission.final_support.mean_vertical_balance_error_n =
        Infinity),
    (f) => (f.metrics.turbulence = {}),
    (f) => f.events.push({ time_s: 1, type: "wind_end" }),
  ]) {
    const f = structuredClone({ replay, manifest, metrics, events });
    mutate(f);
    assert.throws(() =>
      validateRecording(entry, f.replay, f.manifest, f.metrics, f.events),
    );
  }
});

test("peak navigation respects target, measurement endpoints, ties and missing captures", () => {
  const track = [
    { ...samples[0], position_m: [90, 0, 0] },
    { ...samples[1], position_m: [3, 5, 1] },
    { ...samples[1], time_s: 2, position_m: [3, 5, 1], quaternion_wxyz: [0, 1, 0, 0] },
    { ...samples[1], time_s: 3, position_m: [99, 5, 1] },
  ];
  assert.deepEqual(displayPeaks(track, [1, 2]), {
    position: 5, positionTime: 1, tiltTime: 2, tilt: 180,
  });
  assert.equal(displayPeaks(track, [0.2, 0.8]), null);
  assert.equal(displayPeaks([], [0, 1]), null);
  assert.equal(displayPeaks(samples, [0, 0]).positionTime, 0);
});
