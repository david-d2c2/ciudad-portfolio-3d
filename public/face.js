// The android's own head: skull, dark visor and a face made of light (eyes, brows, mouth).
// Built around its centre, facing +z, in the avatar's model units.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const { damp } = THREE.MathUtils;
const SKULL = new THREE.Vector3(0.115, 0.138, 0.137);

export function createFace(shell, joint) {
  const object = new THREE.Group();
  const visor = new THREE.MeshStandardMaterial({ color: '#04060c', metalness: 0.3, roughness: 0.25 });
  const glow = new THREE.MeshBasicMaterial();

  const add = (geometry, material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    object.add(mesh);
    return mesh;
  };
  const bar = (w, h) => new RoundedBoxGeometry(w, h, 0.005, 3, Math.min(w, h) / 2.2);

  add(new THREE.SphereGeometry(1, 40, 28), shell).scale.copy(SKULL);
  add(new THREE.SphereGeometry(1, 48, 28, Math.PI / 2 - 1.15, 2.3, 0.85, 1.4), visor).scale.copy(SKULL).multiplyScalar(1.03);
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 24), joint, side * 0.112).rotation.z = Math.PI / 2;
    add(new THREE.TorusGeometry(0.023, 0.004, 8, 24), glow, side * 0.129).rotation.y = Math.PI / 2;
  }

  // A light lying on the visor surface, tilted to follow its curve
  function onVisor(geometry, x, y) {
    const a = SKULL.x * 1.05, b = SKULL.y * 1.05, c = SKULL.z * 1.05;
    const z = c * Math.sqrt(1 - (x / a) ** 2 - (y / b) ** 2);
    const mesh = add(geometry, glow, x, y, z);
    mesh.rotation.y = Math.atan2(x / (a * a), z / (c * c));
    mesh.userData.home = mesh.position.clone();
    return mesh;
  }

  const arc = new THREE.TorusGeometry(0.019, 0.0055, 8, 20, Math.PI);
  const eyes = [-1, 1].map((side) => ({
    side,
    open: onVisor(bar(0.03, 0.034), side * 0.04, 0.01),
    happy: onVisor(arc, side * 0.04, 0.004),
    brow: onVisor(bar(0.036, 0.007), side * 0.041, 0.052),
  }));
  const mouth = [-3, -2, -1, 0, 1, 2, 3].map((i) => ({ i, mesh: onVisor(bar(0.01, 0.007), i * 0.0105, -0.05) }));

  let smile = 0;
  let raise = 0;

  return {
    object,
    // mood: 'neutral', 'happy' or 'alert'
    update(dt, t, level, look, mood, accent) {
      glow.color.copy(accent).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(1.15);
      smile = damp(smile, mood === 'happy' ? 1 : 0.35, 8, dt);
      raise = damp(raise, mood === 'alert' ? 1 : level * 0.7, 8, dt);
      const blink = t % 4.1 > 3.96 ? 0.12 : 1;

      for (const { side, open, happy, brow } of eyes) {
        open.visible = mood !== 'happy';
        happy.visible = !open.visible;
        open.scale.set(1, blink * (mood === 'alert' ? 1.15 : 1 - level * 0.12), 1);
        // The eyes follow the visitor's pointer
        open.position.x = open.userData.home.x + look.x * 0.007;
        open.position.y = open.userData.home.y + look.y * 0.005;
        brow.position.y = brow.userData.home.y + raise * 0.01;
        brow.rotation.z = side * (mood === 'happy' ? -0.18 : 0.04 - raise * 0.14);
      }
      for (const { i, mesh } of mouth) {
        // Corners lift with the smile; bars grow with the voice
        mesh.position.y = mesh.userData.home.y + i * i * 0.0017 * smile;
        mesh.scale.y = 1 + level * (1.2 + 2.2 * Math.abs(Math.sin(t * 13 + i * 1.9))) * (1 - Math.abs(i) / 5);
      }
    },
  };
}
