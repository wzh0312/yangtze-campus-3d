import assert from 'node:assert/strict';
import * as east from '../web_explorer/east.js';
import * as example from '../web_explorer/courtyard.js';

for (const [scene, count] of [[east,16], [example,8]]) {
  const keys = Object.keys(scene.labels).sort();
  assert.equal(keys.length, count);
  assert.deepEqual(Object.keys(scene.LANDMARKS).sort(), keys);
  for (const key of keys) {
    const entry = scene.LANDMARKS[key];
    for (const a of [entry.pos, entry.target, entry.walk]) {
      assert.equal(a.length, 3);
      assert(a.every(Number.isFinite), key);
    }
    assert(Number.isFinite(entry.walkYaw) && Number.isFinite(entry.walkPitch));
  }
  for (const [key,v] of Object.entries(scene.PORTRAIT)) {
    assert(keys.includes(key));
    assert(v.pos.length===3 && v.target.length===3 && [...v.pos,...v.target].every(Number.isFinite));
  }
}


assert.equal(east.model, './assets/yangtze_east_campus_v15.glb');
assert.equal(example.model, './assets/courtyard.glb');

assert.deepEqual(Object.keys(east.anchors).sort(), Object.keys(east.labels).filter(k=>k!=="overview").sort());
for (const id of Object.values(east.anchors)) assert.equal(typeof id, "string");
console.log('Camera checks passed');
