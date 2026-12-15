import test from "node:test";
import assert from "node:assert/strict";
import {replayRms,sampleAt,validateReplay} from "./viewer.js";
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
