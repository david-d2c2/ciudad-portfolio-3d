// The show around a dancing android: sweeping spotlights and a firework on every beat.
import * as THREE from 'three';

const BACK = new THREE.Vector3(-1, 0, -1).normalize();
const RIGHT = new THREE.Vector3(1, 0, -1).normalize();

export function createParty(scene, compact = false) {
  const cone = new THREE.CylinderGeometry(1.1, 0.06, 9, 24, 1, true).translate(0, 4.5, 0);
  const spots = [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]].map(([x, z]) => {
    const mesh = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.position.set(x, 0.15, z);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  const burst = compact ? 40 : 80;
  const count = burst * 6;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const particles = Array.from({ length: count }, () => ({ life: 0, velocity: new THREE.Vector3(), color: new THREE.Color() }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sparks = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.11, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sparks.frustumCulled = false;
  sparks.visible = false;
  scene.add(sparks);

  let next = 0;
  let lastBeat = -1;
  let power = 0;
  let alive = 0; // seconds the last sparks still need
  const origin = new THREE.Vector3();

  function fire(center, color) {
    origin.copy(center)
      .addScaledVector(BACK, 1 + Math.random() * 3)
      .addScaledVector(RIGHT, (Math.random() - 0.5) * 7)
      .setY(center.y + 2.2 + Math.random() * 1.6);
    for (let i = 0; i < burst; i++, next = (next + 1) % count) {
      const spark = particles[next];
      spark.life = 1;
      spark.color.set(color).multiplyScalar(2.2);
      spark.velocity.randomDirection().multiplyScalar(1.4 + Math.random() * 0.5);
      origin.toArray(positions, next * 3);
    }
    alive = 1.2;
  }

  return {
    update(dt, on, center, palette, beat) {
      power = THREE.MathUtils.damp(power, on ? 1 : 0, 4, dt);
      spots.forEach((spot, i) => {
        spot.visible = power > 0.01;
        spot.material.opacity = 0.13 * power;
        spot.material.color.set(palette[(Math.floor(beat / 2) + i * 2) % palette.length]);
        spot.rotation.set(Math.sin(beat * 0.8 + i * 1.7) * 0.45, 0, Math.cos(beat * 0.6 + i * 2.3) * 0.45);
      });

      if (on && Math.floor(beat) !== lastBeat) {
        lastBeat = Math.floor(beat);
        fire(center, palette[lastBeat % palette.length]);
      }
      if (!on) lastBeat = -1;

      alive -= dt;
      sparks.visible = alive > 0;
      if (!sparks.visible) return;
      particles.forEach((spark, i) => {
        spark.life = Math.max(spark.life - dt * 0.9, 0);
        spark.velocity.y -= dt * 1.1;
        for (let axis = 0; axis < 3; axis++) positions[i * 3 + axis] += spark.velocity.getComponent(axis) * dt;
        colors[i * 3] = spark.color.r * spark.life;
        colors[i * 3 + 1] = spark.color.g * spark.life;
        colors[i * 3 + 2] = spark.color.b * spark.life;
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
  };
}
