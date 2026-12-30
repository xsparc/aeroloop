import test from "node:test";
import assert from "node:assert/strict";
import {adjacentTarget,recordingLoader,replayRms,sampleAt,validateReplay} from "./viewer.js";
const samples=[{time_s:0,position_m:[0,0,1],target_m:[0,0,1],quaternion_wxyz:[1,0,0,0]},{time_s:1,position_m:[1,0,1],target_m:[1,0,1],quaternion_wxyz:[1,0,0,0]}];
const replay=()=>({schema_version:1,kind:"recorded_simulation",run_id:"cpu-hover-0-123456abcdef",samples:structuredClone(samples)});
test("interpolates position without anticipating a target step",()=>{assert.deepEqual(sampleAt(samples,.5).position,[.5,0,1]);assert.deepEqual(sampleAt(samples,.5).target,[0,0,1]);assert.deepEqual(sampleAt(samples,1).target,[1,0,1]);});
test("bounds endpoints",()=>{assert.deepEqual(sampleAt(samples,-1).position,[0,0,1]);assert.deepEqual(sampleAt(samples,10).position,[1,0,1]);});
test("validates timestamps, finite vectors and unit quaternion",()=>{validateReplay(replay());for(const change of [r=>r.samples[1].time_s=0,r=>r.samples[0].position_m[0]=NaN,r=>r.samples[0].quaternion_wxyz=[0,0,0,0],r=>r.run_id="../../private"]){const r=replay();change(r);assert.throws(()=>validateReplay(r));}});

test("integrates irregular intervals without anticipating setpoint changes", () => {
  const point = (time_s,x,target) => ({time_s,position_m:[x,0,0],target_m:[target,0,0]});
  const path = [point(2,0,0),point(3,3,3),point(6,3,100)];
  assert.ok(Math.abs(replayRms(path) - Math.sqrt(3/4)) < 1e-12);
  path.splice(1,0,point(2.5,1.5,0));
  assert.ok(Math.abs(replayRms(path) - Math.sqrt(3/4)) < 1e-12);
  assert.equal(replayRms([point(1,-2,0),point(2,2,0)]),Math.sqrt(4/3));
  assert.throws(() => replayRms([]));
  assert.throws(() => replayRms([path[0],path[0]]));
  assert.throws(() => replayRms([point(0,0,0),point(1,Number.MAX_VALUE,0)]));
});

test("changing recording ignores both late files and late checksum failures", async () => {
  for (const broken of [false, true]) {
    const pending = [];
    const load = recordingLoader(path => path.startsWith("old/")
      ? new Promise((resolve,reject) => pending.push({resolve,reject})) : path);
    const seen = [];
    const publish = files => seen.push(files);
    const fail = error => seen.push(error.message);
    const old = load("old",publish,fail);
    await load("new",publish,fail);
    for (const file of pending) {
      if (broken) file.reject(Error("old checksum"));
      else file.resolve("old");
    }
    await old;
    assert.deepEqual(seen,[["new/replay.json","new/metrics.json","new/events.json","new/manifest.json"]]);
  }
});

test("a current failed recording blocks publication and allows a retry", async () => {
  const load = recordingLoader(path => {
    if (path === "bad/events.json") throw Error("checksum");
    return path;
  });
  const seen = [];
  const fail = error => seen.push(error.message);
  await load("bad", () => seen.push("partial"), fail);
  await load("wrong", () => { throw Error("identity"); }, fail);
  await load("retry", files => seen.push(files[0]), fail);
  assert.deepEqual(seen,["checksum","identity","retry/replay.json"]);
});

test("target seeks land on the held value, including the final sample",()=>{
  const point=(time_s,target_m)=>({time_s,target_m,position_m:[0,0,0]});
  const path=[point(0,[0,0,1]),point(.1,[0,0,1]),point(.117,[1,2,1]),
              point(.4,[1,2,1]),point(1,[1,2,0])];
  assert.equal(adjacentTarget(path,0,-1),null);
  const first=adjacentTarget(path,0,1);
  assert.equal(first,.117);
  assert.deepEqual(sampleAt(path,first).target,[1,2,1]);
  assert.equal(adjacentTarget(path,first,-1),null);
  assert.equal(adjacentTarget(path,first,1),1);
  assert.equal(adjacentTarget(path,1,-1),first);
  assert.equal(adjacentTarget(path,1,1),null);
  assert.equal(adjacentTarget(path.slice(0,2),0,1),null);
  assert.throws(()=>adjacentTarget(path,NaN,1));
  assert.throws(()=>adjacentTarget(path,0,0));
});
