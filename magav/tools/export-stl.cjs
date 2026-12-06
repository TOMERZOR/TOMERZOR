// Writes the squeegee from ../model.js as binary STL files in ../model (millimetres, Z up):
// one file per part, with the handle upright, and the whole squeegee assembled at its 50° working angle.
// Run: cd magav/tools && npm install && npm run stl
const THREE = require('three');
const fs = require('fs');
const path = require('path');
const build = require('../model.js');

const M = build(THREE);
const out = path.join(__dirname, '..', 'model');
fs.mkdirSync(out, { recursive: true });

function triangles(root, keep) {
  const v = [];
  root.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || !o.visible || !keep(o.userData.part)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).multiplyScalar(1000);
      v.push(p.x, -p.z, p.y); // three.js is Y up; STL tools expect Z up
    }
  });
  return v;
}

function writeStl(name, v) {
  const n = v.length / 9;
  const buf = Buffer.alloc(84 + n * 50);
  buf.write(('magav ' + name).padEnd(80, ' ').slice(0, 80), 0, 'ascii');
  buf.writeUInt32LE(n, 80);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), nn = new THREE.Vector3();
  let o = 84;
  for (let t = 0; t < n; t++) {
    a.fromArray(v, t * 9); b.fromArray(v, t * 9 + 3); c.fromArray(v, t * 9 + 6);
    nn.subVectors(b, a).cross(e.subVectors(c, a)).normalize();
    for (const q of [nn, a, b, c]) { buf.writeFloatLE(q.x, o); buf.writeFloatLE(q.y, o + 4); buf.writeFloatLE(q.z, o + 8); o += 12; }
    o += 2;
  }
  fs.writeFileSync(path.join(out, name + '.stl'), buf);
  console.log(name + '.stl', n, 'triangles');
}

const PARTS = [
  ['1-handle', ['handle']],
  ['2-fork', ['fork']],
  ['3-pin', ['pin']],
  ['4-head', ['head']],
  ['5-ballast', ['ballast']],
  ['6-blade-front', ['bladeFront']],
  ['7-blade-rear', ['bladeRear']],
  ['8-end-caps', ['caps']]
];

const sq = M.buildNew();
sq.pose({ alpha: Math.PI / 2 });
for (const [name, parts] of PARTS) writeStl(name, triangles(sq.group, (p) => parts.includes(p)));
sq.pose({});
writeStl('squeegee-assembled', triangles(sq.group, () => true));
