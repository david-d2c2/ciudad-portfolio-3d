// Everything above the city: moon, stars, flying traffic and a blimp.
// The camera looks down, so "the sky" is whatever sits low and far behind the city.
import * as THREE from 'three';

const BACK = new THREE.Vector3(-1, 0, -1).normalize();
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();

function canvasTexture(width, height, draw) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  draw(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createSky(scene, banner = [], compact = false) {
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const behind = (depth, side, height) => BACK.clone().multiplyScalar(depth).addScaledVector(RIGHT, side).setY(height);

  // Moon and its halo
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe6c8').multiplyScalar(0.85) }));
  moon.position.copy(behind(36, 15, 5));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTexture(128, 128, (c) => {
      const gradient = c.createRadialGradient(64, 64, 8, 64, 64, 64);
      gradient.addColorStop(0, 'rgba(255,230,200,0.35)');
      gradient.addColorStop(1, 'rgba(255,230,200,0)');
      c.fillStyle = gradient;
      c.fillRect(0, 0, 128, 128);
    }),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.scale.setScalar(11);
  moon.add(halo);
  scene.add(moon);

  const stars = [];
  for (let i = 0; i < 260; i++) stars.push(behind(27 + random() * 30, (random() - 0.5) * 90, 3 + random() * 10));
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(stars),
    new THREE.PointsMaterial({ color: '#dfe6ff', size: compact ? 1.5 : 2, sizeAttenuation: false, transparent: true, opacity: 0.8 })));

  // Flying traffic: lanes only behind and beside the city
  const flyers = Array.from({ length: compact ? 8 : 16 }, (_, i) => ({
    alongX: i % 2 === 0,
    lane: (i % 4 < 2 ? -10.5 : -17.5) + (random() - 0.5),
    height: 4.2 + random() * 3,
    way: i % 3 ? 1 : -1,
    speed: 3 + random() * 4,
    offset: random() * 56,
    color: new THREE.Color(['#8fd8ff', '#ffb35c', '#ff6fae', '#b6ff7a'][i % 4]),
  }));
  const bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.14, 0.22), new THREE.MeshBasicMaterial(), flyers.length);
  const trails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.05, 0.07),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), flyers.length);
  flyers.forEach((flyer, i) => {
    bodies.setColorAt(i, flyer.color.clone().multiplyScalar(2));
    trails.setColorAt(i, flyer.color);
  });
  bodies.frustumCulled = trails.frustumCulled = false;
  scene.add(bodies, trails);

  // Blimp with the owner's name, drifting from side to side behind the city
  const blimp = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#8b93b8', metalness: 0.4, roughness: 0.4 });
  const part = (geometry, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, skin);
    mesh.position.set(x, y, z);
    blimp.add(mesh);
    return mesh;
  };
  part(new THREE.SphereGeometry(1, 32, 20)).scale.set(3, 1, 1);
  part(new THREE.BoxGeometry(0.9, 0.32, 0.45), 0.2, -1.05);
  part(new THREE.BoxGeometry(0.8, 1.7, 0.07), -2.7);
  part(new THREE.BoxGeometry(0.8, 0.07, 1.7), -2.7);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.05), new THREE.MeshBasicMaterial({
    map: canvasTexture(1024, 256, (c) => {
      c.fillStyle = '#0b1026';
      c.fillRect(0, 0, 1024, 256);
      c.textAlign = 'center';
      c.fillStyle = '#d8e8a8';
      c.font = '700 108px Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif';
      c.fillText(banner[0] ?? '', 512, 130, 960);
      c.fillStyle = '#ffb58a';
      c.font = '700 54px Consolas, ui-monospace, monospace';
      c.fillText(banner[1] ?? '', 512, 212, 960);
    }),
  }));
  sign.position.z = 1.04;
  blimp.add(sign);
  blimp.rotation.y = Math.PI / 4;
  scene.add(blimp);

  const matrix = new THREE.Matrix4();
  return {
    // Traffic is hidden in close-ups: a flyer can cross right in front of the lens
    update(time, closeUp = false) {
      bodies.visible = trails.visible = !closeUp;
      flyers.forEach((flyer, i) => {
        const d = (((flyer.offset + time * flyer.speed) % 56) - 28) * flyer.way;
        const set = (mesh, along, length) => {
          if (flyer.alongX) matrix.makeScale(length, 1, 1).setPosition(along, flyer.height, flyer.lane);
          else matrix.makeRotationY(Math.PI / 2).scale(new THREE.Vector3(length, 1, 1)).setPosition(flyer.lane, flyer.height, along);
          mesh.setMatrixAt(i, matrix);
        };
        set(bodies, d, 1);
        set(trails, d - flyer.way * 1.3, 2.2);
      });
      bodies.instanceMatrix.needsUpdate = trails.instanceMatrix.needsUpdate = true;
      blimp.position.copy(behind(17, Math.sin(time * 0.07 + 1.2) * 17, 6.8 + Math.sin(time * 0.5) * 0.2));
    },
  };
}
