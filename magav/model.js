/* Bidirectional floor squeegee (מגב דו-כיווני): the 3D model.
   three.js r147. Units are metres. The floor is y = 0, "forward" is -z and the user stands at +z.
   Works in the browser (window.buildMagav) and in Node (module.exports), so the page and the STL
   exporter share one geometry. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.buildMagav = factory;
})(typeof self !== 'undefined' ? self : this, function (THREE) {
  const deg = Math.PI / 180;
  const D = {
    headW: 0.55,       // head length along the blades
    pinY: 0.072,       // pivot pin height above the floor
    bladeZ: 0.024,     // blade roots, each side of the centre
    bladeRootY: 0.0276,
    bladeH: 0.028, bladeT: 0.004, bladeW: 0.54,
    splay: 10 * deg,   // each blade leans 10 degrees outward
    tiltMax: 5 * deg,  // the tilt stops
    alpha: 50 * deg    // resting handle angle from the floor
  };
  D.tipZ = D.bladeZ + D.bladeH * Math.sin(D.splay);
  D.lift = 2 * D.tipZ * Math.sin(D.tiltMax);

  const std = (o) => new THREE.MeshStandardMaterial(o);
  const mat = {
    head: new THREE.MeshPhysicalMaterial({ color: 0xe5392b, roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    cap: std({ color: 0x2a2f34, roughness: 0.75 }),
    rubber: std({ color: 0x18191b, roughness: 0.8 }),
    fork: std({ color: 0x31383e, roughness: 0.5 }),
    steel: std({ color: 0xe3e6e9, metalness: 0.8, roughness: 0.25 }),
    alu: std({ color: 0xd3d8dc, metalness: 0.55, roughness: 0.32 }),
    grip: std({ color: 0x25292d, roughness: 0.92 }),
    ballast: std({ color: 0x737b82, metalness: 0.75, roughness: 0.42 }),
    wood: std({ color: 0xc58a48, roughness: 0.72 }),
    woodPale: std({ color: 0xdcb27a, roughness: 0.7 })
  };

  function mesh(geo, m, part) {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = true;
    o.receiveShadow = true;
    o.userData.part = part;
    return o;
  }

  function xCyl(r, len, seg) {
    const g = new THREE.CylinderGeometry(r, r, len, seg || 24);
    g.rotateZ(Math.PI / 2);
    return g;
  }

  // Head cross-section in (z, y), metres; g grows it for the end caps.
  function profile(g) {
    const s = new THREE.Shape();
    s.moveTo(-0.034, 0.024 - g);
    s.lineTo(0.034, 0.024 - g);
    s.quadraticCurveTo(0.038 + g, 0.024 - g, 0.038 + g, 0.029);
    s.lineTo(0.036 + g, 0.044);
    s.bezierCurveTo(0.031 + g, 0.06 + g, -0.031 - g, 0.06 + g, -0.036 - g, 0.044);
    s.lineTo(-0.038 - g, 0.029);
    s.quadraticCurveTo(-0.038 - g, 0.024 - g, -0.034, 0.024 - g);
    return s;
  }

  // A strip that bends: its tip moves along z by `amt`, its root stays put.
  function strip(w, h, t, m, part) {
    const g = new THREE.BoxGeometry(w, h, t, 1, 10, 1);
    g.translate(0, -h / 2, 0);
    const o = mesh(g, m, part);
    const holder = new THREE.Group();
    holder.add(o);
    return { holder, mesh: o, geo: g, base: g.attributes.position.array.slice(), h, amt: null };
  }
  function bend(b, amt) {
    if (b.amt !== null && Math.abs(b.amt - amt) < 1e-5) return;
    b.amt = amt;
    const p = b.geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = b.base[i * 3 + 1], t = -y / b.h, q = t * t;
      p.array[i * 3 + 1] = y + Math.abs(amt) * q * 0.25;
      p.array[i * 3 + 2] = b.base[i * 3 + 2] + amt * q;
    }
    p.needsUpdate = true;
    b.geo.computeVertexNormals();
  }

  function buildNew() {
    const rig = new THREE.Group();
    rig.name = 'magav';
    const pin = new THREE.Group();          // sits on the pin axis
    rig.add(pin);
    const head = new THREE.Group();         // tilts about the pin
    pin.add(head);
    const body = new THREE.Group();         // floor coordinates inside the head
    body.position.y = -D.pinY;
    head.add(body);

    const len = D.headW - 0.016;
    const hg = new THREE.ExtrudeGeometry(profile(0), { depth: len, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 3, curveSegments: 18 });
    hg.translate(0, 0, -len / 2);
    hg.rotateY(Math.PI / 2);
    const shell = mesh(hg, mat.head, 'head');
    body.add(shell);
    const fin = mesh(new THREE.BoxGeometry(0.05, 0.022, 0.016), mat.head, 'head');
    fin.position.y = 0.061;
    body.add(fin);
    const boss = mesh(xCyl(0.011, 0.05, 28), mat.head, 'head');
    boss.position.y = D.pinY;
    body.add(boss);

    const ballast = mesh(new THREE.BoxGeometry(0.5, 0.008, 0.014), mat.ballast, 'ballast');
    body.add(ballast);

    const capG = new THREE.ExtrudeGeometry(profile(0.0025), { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 18 });
    capG.rotateY(Math.PI / 2);
    const capX = len / 2 + 0.004;
    const capL = mesh(capG, mat.cap, 'caps');
    const capR = mesh(capG, mat.cap, 'caps');
    body.add(capL, capR);

    const front = strip(D.bladeW, D.bladeH, D.bladeT, mat.rubber, 'bladeFront');
    const rear = strip(D.bladeW, D.bladeH, D.bladeT, mat.rubber, 'bladeRear');
    front.holder.rotation.x = D.splay;      // tip leans to -z
    rear.holder.rotation.x = -D.splay;      // tip leans to +z
    body.add(front.holder, rear.holder);

    const pinM = new THREE.Group();
    pinM.add(mesh(xCyl(0.003, 0.074, 12), mat.steel, 'pin'));
    for (const sx of [-1, 1]) {
      const c = mesh(xCyl(0.0055, 0.0025, 18), mat.steel, 'pin');
      c.position.x = sx * 0.0355;
      pinM.add(c);
    }
    pin.add(pinM);

    const arm = new THREE.Group();          // turns freely about the pin; +y runs up the handle
    pin.add(arm);
    const fork = new THREE.Group();
    arm.add(fork);
    for (const sx of [-1, 1]) {
      const plate = mesh(new THREE.BoxGeometry(0.005, 0.05, 0.024), mat.fork, 'fork');
      plate.position.set(sx * 0.0295, 0.025, 0);
      const disc = mesh(xCyl(0.012, 0.005, 28), mat.fork, 'fork');
      disc.position.x = sx * 0.0295;
      fork.add(plate, disc);
    }
    const bridge = mesh(new THREE.BoxGeometry(0.064, 0.012, 0.026), mat.fork, 'fork');
    bridge.position.y = 0.056;
    const sock = mesh(new THREE.CylinderGeometry(0.0165, 0.0175, 0.05, 28), mat.fork, 'fork');
    sock.position.y = 0.087;
    fork.add(bridge, sock);

    const stick = new THREE.Group();
    arm.add(stick);
    const tube = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.2, 28), mat.alu, 'handle');
    tube.position.y = 0.7;
    const grip = mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.24, 28), mat.grip, 'handle');
    grip.position.y = 1.18;
    const tip = mesh(new THREE.CylinderGeometry(0.012, 0.0155, 0.022, 28), mat.head, 'handle');
    tip.position.y = 1.311;
    stick.add(tube, grip, tip);

    // p: { tilt (rad, + = rear blade down), alpha (handle angle), bendFront, bendRear (m), explode 0..1 }
    function pose(p) {
      const e = p.explode || 0;
      const t = (p.tilt || 0) * (1 - e);
      head.rotation.x = t;
      const yF = -D.pinY * Math.cos(t) + D.tipZ * Math.sin(t);
      const yR = -D.pinY * Math.cos(t) - D.tipZ * Math.sin(t);
      pin.position.y = -Math.min(yF, yR) - 0.0012 + 0.17 * e;
      const a = (p.alpha === undefined ? D.alpha : p.alpha) * (1 - e) + 62 * deg * e;
      arm.rotation.x = Math.PI / 2 - a;
      fork.position.y = 0.05 * e;
      stick.position.y = 0.21 * e;
      pinM.position.x = 0.15 * e;
      ballast.position.set(0, 0.037 + 0.07 * e, -0.11 * e);
      front.holder.position.set(0, D.bladeRootY - 0.04 * e, -D.bladeZ - 0.05 * e);
      rear.holder.position.set(0, D.bladeRootY - 0.04 * e, D.bladeZ + 0.05 * e);
      capL.position.x = -capX - 0.008 - 0.06 * e;
      capR.position.x = capX + 0.06 * e;
      bend(front, (p.bendFront || 0) * (1 - e));
      bend(rear, (p.bendRear || 0) * (1 - e));
    }
    pose({});

    return {
      group: rig, pose,
      parts: { tube, bridge, pinM, shell, ballast, front: front.mesh, rear: rear.mesh, capR },
      groups: { pin, head, arm }
    };
  }

  // An ordinary squeegee for comparison: one blade, handle screwed in at a fixed angle.
  function buildClassic() {
    const rig = new THREE.Group();
    rig.name = 'classic';
    const tiltG = new THREE.Group();
    rig.add(tiltG);
    const s = new THREE.Shape();
    const r = 0.006, w = 0.042, hgt = 0.032;
    s.moveTo(-w / 2 + r, 0);
    s.lineTo(w / 2 - r, 0);
    s.quadraticCurveTo(w / 2, 0, w / 2, r);
    s.lineTo(w / 2, hgt - r);
    s.quadraticCurveTo(w / 2, hgt, w / 2 - r, hgt);
    s.lineTo(-w / 2 + r, hgt);
    s.quadraticCurveTo(-w / 2, hgt, -w / 2, hgt - r);
    s.lineTo(-w / 2, r);
    s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
    const bg = new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: false, curveSegments: 6 });
    bg.translate(0, 0.028, -0.225);
    bg.rotateY(Math.PI / 2);
    tiltG.add(mesh(bg, mat.wood, 'classic'));
    const blade = strip(0.44, 0.031, 0.005, mat.rubber, 'classic');
    blade.holder.position.y = 0.0305;
    tiltG.add(blade.holder);
    const arm = new THREE.Group();
    arm.position.y = 0.06;
    arm.rotation.x = Math.PI / 2 - D.alpha;
    tiltG.add(arm);
    const boss = mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.03, 24), mat.wood, 'classic');
    boss.position.y = 0.004;
    const pole = mesh(new THREE.CylinderGeometry(0.0115, 0.0115, 1.26, 24), mat.woodPale, 'classic');
    pole.position.y = 0.64;
    const tip = mesh(new THREE.CylinderGeometry(0.0115, 0.013, 0.02, 24), mat.head, 'classic');
    tip.position.y = 1.28;
    arm.add(boss, pole, tip);
    // p: { lift (m), tilt (rad), bend (m) }
    function pose(p) {
      tiltG.position.y = p.lift || 0;
      tiltG.rotation.x = p.tilt || 0;
      bend(blade, p.bend || 0);
    }
    pose({});
    return { group: rig, pose };
  }

  return { D, buildNew, buildClassic, materials: mat };
});
