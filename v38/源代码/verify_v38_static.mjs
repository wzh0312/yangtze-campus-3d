
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url);
const v=req('D:/GTA VI/blender_studio_v29_photo_refine_20261223/cache/v15_work/verify/node_modules/gltf-validator');
const root=new URL('.',import.meta.url);
const load=async name=>import('data:text/javascript;base64,'+(await fs.readFile(new URL(name,root))).toString('base64'));
const b=await load('walk-nav.js.baseline.js'),n=await load('walk-nav.v38.mjs');
let points=0,groundChanges=0;
function cmp(x,y){
 const a=b.canWalk(x,-y),c=n.canWalk(x,-y);assert.equal(a,c);
 const q=n.walkGround(x,-y),p=b.walkGround(x,-y);
 if(Math.abs(q-p)>1e-8){assert.ok(x>=-250 && x<=-114 && y>=71.5 && y<=90.1);groundChanges++;}
 points++;
}
for(let x=-710;x<=550;x+=2.6)for(let y=-610;y<=710;y+=2.6)cmp(x,y);
for(let x=-256;x<=-108;x+=.17)for(let y=69;y<=92;y+=.17)cmp(x,y);
assert.ok(groundChanges>7000,groundChanges);
for(const [y,a,z] of [[73.10,-249.8,-115],[88.8,-249,-110]]){
 const q=n.moveWalker(a,-y,z-a,0);assert.ok(Math.abs(q[0]-z)<1e-7 && Math.abs(q[1]+y)<1e-7,q);
}
const bytes=await fs.readFile(new URL('yangtze_east_campus_v38.glb',root));
const validation=await v.validateBytes(new Uint8Array(bytes),{uri:'yangtze_east_campus_v38.glb',maxIssues:18});
assert.equal(validation.issues.numErrors,0,JSON.stringify(validation.issues));
assert.equal(validation.issues.numWarnings,0,JSON.stringify(validation.issues));
const out={sampled:points,heights_changed_only_in_rear_corridors:groundChanges,no_collision_change:true,both_paths_walkable:true,khronos_errors:validation.issues.numErrors,khronos_warnings:validation.issues.numWarnings};
await fs.writeFile(new URL('v38-static-qa.json',root),JSON.stringify(out,null,2));
console.log(JSON.stringify(out));

