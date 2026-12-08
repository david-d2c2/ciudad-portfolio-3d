// Rooftop emblems: one recognisable glowing object per project, built from primitives.
// Each is centred on the origin, about 1.5 units wide, and faces +z.
import * as THREE from 'three';

const extrude = (shape, depth = 0.22) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -depth / 2);

function gear(radius, teeth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth * 4; i++) {
    const angle = (i / (teeth * 4)) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : radius * 0.76;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, radius * 0.32, 0, Math.PI * 2, true));
  return extrude(shape);
}

// A decorative QR-like grid: finder squares in three corners, noise elsewhere
function qrTexture(color) {
  const cells = 21;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = (cells + 2) * 8;
  const c = canvas.getContext('2d');
  c.fillStyle = '#0b1026';
  c.fillRect(0, 0, canvas.width, canvas.height);
  const fill = (x, y, w, h, style) => {
    c.fillStyle = style;
    c.fillRect((x + 1) * 8, (y + 1) * 8, w * 8, h * 8);
  };
  let seed = 11;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      seed = (seed * 16807) % 2147483647;
      if (seed % 100 < 48) fill(x, y, 1, 1, color);
    }
  }
  for (const [x, y] of [[0, 0], [14, 0], [0, 14]]) {
    fill(x - 1, y - 1, 9, 9, '#0b1026');
    fill(x, y, 7, 7, color);
    fill(x + 1, y + 1, 5, 5, '#0b1026');
    fill(x + 2, y + 2, 3, 3, color);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

const EMBLEMS = {
  // Speech bubble with three dots
  chat(add) {
    const shape = new THREE.Shape()
      .moveTo(-0.55, -0.35).lineTo(-0.3, -0.35).lineTo(-0.55, -0.75).lineTo(0.1, -0.35)
      .lineTo(0.55, -0.35).quadraticCurveTo(0.8, -0.35, 0.8, -0.1).lineTo(0.8, 0.35)
      .quadraticCurveTo(0.8, 0.6, 0.55, 0.6).lineTo(-0.55, 0.6).quadraticCurveTo(-0.8, 0.6, -0.8, 0.35)
      .lineTo(-0.8, -0.1).quadraticCurveTo(-0.8, -0.35, -0.55, -0.35);
    for (const x of [-0.38, 0, 0.38]) shape.holes.push(new THREE.Path().absarc(x, 0.12, 0.11, 0, Math.PI * 2, true));
    add(extrude(shape));
  },
  // Two meshed gears: the automation machine
  gears(add) {
    add(gear(0.62, 10), -0.25, 0).userData.spin = 0.6;
    add(gear(0.38, 7), 0.55, 0.45).userData.spin = -0.9;
  },
  megaphone(add) {
    const horn = new THREE.CylinderGeometry(0.58, 0.16, 1.15, 24, 1, true).rotateZ(-Math.PI / 2);
    add(horn, 0.1, 0).material.side = THREE.DoubleSide;
    add(new THREE.TorusGeometry(0.58, 0.07, 8, 32).rotateY(Math.PI / 2), 0.68, 0);
    add(new THREE.BoxGeometry(0.3, 0.32, 0.32), -0.6, 0);
    add(new THREE.BoxGeometry(0.14, 0.45, 0.14), -0.4, -0.35);
  },
  play(add) {
    add(new THREE.TorusGeometry(0.78, 0.08, 10, 48));
    add(extrude(new THREE.Shape().moveTo(-0.25, -0.4).lineTo(0.45, 0).lineTo(-0.25, 0.4).closePath()));
  },
  // A core with agents on two orbits
  agents(add) {
    add(new THREE.IcosahedronGeometry(0.3, 0));
    for (const [tilt, speed] of [[0.5, 0.9], [-0.7, -0.6]]) {
      const ring = add(new THREE.TorusGeometry(0.75, 0.025, 6, 48));
      ring.rotation.set(Math.PI / 2 + tilt, 0, 0);
      ring.userData.orbit = speed;
      for (const x of [0.75, -0.75]) {
        const agent = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), ring.material);
        agent.position.x = x;
        ring.add(agent);
      }
    }
  },
  // Graduation cap
  cap(add) {
    add(new THREE.BoxGeometry(1.15, 0.1, 1.15).rotateY(Math.PI / 4).rotateX(0.35), 0, 0.15);
    add(new THREE.CylinderGeometry(0.36, 0.42, 0.4, 20), 0, -0.1);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), 0.7, -0.1);
    add(new THREE.ConeGeometry(0.1, 0.25, 8), 0.7, -0.45);
  },
  qr(add, color) {
    const plate = add(new THREE.PlaneGeometry(1.5, 1.5));
    plate.material.map = qrTexture('#ffffff');
    plate.material.color.set(color);
    plate.material.side = THREE.DoubleSide;
  },
  // Monogram ring for the headquarters
  star(add) {
    const shape = new THREE.Shape();
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.22 : 0.78;
      shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * r, Math.sin(angle) * r);
    }
    add(extrude(shape));
  },
};

// Returns the emblem group (or null for an unknown name) and its animation step
export function createEmblem(name, color) {
  if (!EMBLEMS[name]) return null;
  const object = new THREE.Group();
  const add = (geometry, x = 0, y = 0) => {
    // Brighter than white-point on purpose: this is what the bloom pass picks up
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5) });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, 0);
    object.add(mesh);
    return mesh;
  };
  EMBLEMS[name](add, new THREE.Color(color).multiplyScalar(1.5));
  return {
    object,
    update(time) {
      // Sway around the camera direction so the shape stays readable
      object.rotation.y = Math.PI / 4 + Math.sin(time * 0.6) * 0.45;
      for (const part of object.children) {
        if (part.userData.spin) part.rotation.z = time * part.userData.spin;
        if (part.userData.orbit) part.rotation.z = time * part.userData.orbit;
      }
    },
  };
}
