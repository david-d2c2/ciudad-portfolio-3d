// The presenter. Everything about the character lives in this file, lights included,
// so it can be swapped for another avatar by keeping the same tiny interface:
//   createAvatar(scene, accent) -> { object, update(dt, t, talk, level, look, thrust, walking, beat), pointAt(x) }
// The caller moves `object` (position, heading, scale); everything else happens in here.
// Model: "Xbot" from Mixamo (Adobe), royalty free; distributed with the three.js examples.
// Loaded from the three.js repository. To use your own, point this at a local file.
// Its clips have no pointing or waving, so the arms are aimed by code on top of them,
// and it has no face, so it wears the head from face.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createFace } from './face.js';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r187/examples/models/gltf/Xbot.glb';

const { damp } = THREE.MathUtils;
const HEIGHT = 1.75; // model units, before the caller's scale
const SHELL = '#dfe4f2';
const WAVE_SECONDS = 2.4;

export function createAvatar(scene, accent) {
  const object = new THREE.Group();
  scene.add(object);
  const root = new THREE.Group(); // turns toward what it presents and leans while flying
  object.add(root);

  // The model streams in; the city is usable without it
  let mixer = null;
  let shell = null;
  let joints = null;
  let face = null;
  let nod = null;
  let idle = null;
  let walk = null;
  let stride = 0; // blend between standing and walking
  const arms = {}; // side -> [upper arm, forearm, hand]
  new GLTFLoader().load(MODEL_URL, ({ scene: model, animations }) => {
    const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
    model.scale.setScalar(HEIGHT / size.y);
    model.traverse((node) => {
      if (!node.isMesh) return;
      node.frustumCulled = false; // animated bounds move away from the rest pose
      if (node.name === 'Beta_Joints') {
        joints = node.material = new THREE.MeshStandardMaterial({ color: '#10131f', metalness: 0.5, roughness: 0.35 });
      } else {
        shell = node.material = new THREE.MeshStandardMaterial({ color: SHELL, metalness: 0.4, roughness: 0.48 });
      }
    });
    for (const [side, name] of [[-1, 'Right'], [1, 'Left']]) {
      arms[side] = ['Arm', 'ForeArm', 'Hand'].map((part) => model.getObjectByName(`mixamorig${name}${part}`));
    }
    root.add(model);

    // Dress the head while the skeleton is still in its rest pose
    face = createFace(shell, joints);
    face.object.position.set(0, 1.668, 0.008);
    face.object.scale.setScalar(1.22); // a little oversized, so expressions read from afar
    root.add(face.object);
    root.updateWorldMatrix(true, true);
    model.getObjectByName('mixamorigHead').attach(face.object);

    mixer = new THREE.AnimationMixer(model);
    const clip = (name) => THREE.AnimationClip.findByName(animations, name);
    idle = mixer.clipAction(clip('idle')).play();
    walk = mixer.clipAction(clip('walk')).setEffectiveWeight(0).play();
    nod = mixer.clipAction(THREE.AnimationUtils.makeClipAdditive(clip('agree'))).setLoop(THREE.LoopOnce, 1);
  }, undefined, (error) => console.warn('Avatar model not loaded', error));

  // Swings a bone so the segment toward its child follows `direction` (in the avatar's own frame)
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const swing = new THREE.Quaternion();
  const world = new THREE.Quaternion();
  const parent = new THREE.Quaternion();
  function aim(bone, child, direction, weight) {
    bone.updateWorldMatrix(true, false);
    child.updateWorldMatrix(false, false);
    from.setFromMatrixPosition(bone.matrixWorld);
    from.subVectors(to.setFromMatrixPosition(child.matrixWorld), from).normalize();
    to.copy(direction).normalize().applyQuaternion(root.getWorldQuaternion(world));
    swing.setFromUnitVectors(from, to).multiply(bone.getWorldQuaternion(world));
    swing.premultiply(bone.parent.getWorldQuaternion(parent).invert());
    bone.quaternion.slerp(swing, weight);
  }

  // Jet flames under the feet, visible only while flying
  const flameGeometry = new THREE.ConeGeometry(0.055, 0.5, 12, 1, true).rotateX(Math.PI).translate(0, -0.25, 0);
  const flameMaterial = new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [-0.1, 0.1].map((x) => {
    const flame = new THREE.Mesh(flameGeometry, flameMaterial);
    flame.position.set(x, 0.05, 0);
    root.add(flame);
    return flame;
  });

  // Pool of light that stays on the ground and helps spot the android in the city
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const c = canvas.getContext('2d');
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.8)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  const poolMaterial = new THREE.MeshBasicMaterial({
    color: accent, map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), poolMaterial);
  object.add(pool);
  let ground = null; // height of the pavement, taken from the first frame

  // Lights only affect the android; the rest of the scene is unlit.
  // Dusk: blue from the sky, warm from the side the sun went down.
  const key = new THREE.DirectionalLight('#ffd9bd', 1.4);
  key.position.set(3, 3, 1.5);
  const rims = [-1.1, 1.1].map((x) => {
    const light = new THREE.PointLight(accent, 3, 6);
    light.position.set(x, 1.7, -0.9);
    return light;
  });
  scene.add(new THREE.HemisphereLight('#b9c6ff', '#2a2036', 1.6), key);
  object.add(...rims);

  let pointing = null; // side of the thing being presented, or null
  let clock = 0;
  let speaking = false;
  let nextNod = 0;
  let waveLeft = 0;
  let waving = 0; // blend weights, eased in and out
  let pointed = 0;
  let side = -1;
  const upper = new THREE.Vector3();
  const lower = new THREE.Vector3();

  return {
    object,

    pointAt(x) {
      pointing = x;
    },

    // `beat` is the position in the music while dancing, or null
    update(dt, t, talk, level, look, thrust, walking = false, beat = null) {
      // `t` freezes when motion is off, and the animation freezes with it
      const step = t - clock;
      clock = t;

      ground ??= object.position.y;
      pool.position.y = (ground - object.position.y) / object.scale.y + 0.015;
      root.rotation.x = thrust * 0.3;
      for (const flame of flames) {
        flame.visible = thrust > 0.02;
        flame.scale.set(1, thrust * (0.85 + 0.25 * Math.random()), 1);
      }
      const dir = pointing === null ? 0 : Math.sign(pointing);
      if (dir) side = dir; // remembered so the arm can ease back down
      root.rotation.y = damp(root.rotation.y, dir * 0.3 + look.x * 0.2, 4, dt);

      // Greets with a wave from the plaza, then nods now and then while talking
      if (mixer && talk > 0.2 && step > 0) {
        if (!speaking) {
          if (!dir) waveLeft = WAVE_SECONDS;
          nextNod = t + 3;
        } else if (t > nextNod) {
          nod.reset().fadeIn(0.25).play();
          nextNod = t + 3 + Math.random() * 2.5;
        }
      }
      speaking = talk > 0.2;
      waveLeft = Math.max(waveLeft - step, 0);
      stride = damp(stride, walking ? 1 : 0, 8, dt);
      idle?.setEffectiveWeight(1 - stride);
      walk?.setEffectiveWeight(stride);
      mixer?.update(step);

      pointed = damp(pointed, dir ? 1 : 0, 5, dt);
      waving = damp(waving, waveLeft > 0 && !dir ? 1 : 0, 7, dt);
      if (arms[side] && pointed > 0.01) {
        const [arm, forearm, hand] = arms[side];
        aim(arm, forearm, upper.set(side, 0.3, -0.1), pointed);
        aim(forearm, hand, lower.set(side, 0.4, -0.15), pointed);
      }
      if (arms[-1] && waving > 0.01) {
        const [arm, forearm, hand] = arms[-1];
        aim(arm, forearm, upper.set(-1, -0.15, 0.25), waving);
        aim(forearm, hand, lower.set(-0.15 + Math.sin(t * 9) * 0.45, 1, 0.2), waving);
      }

      // Dance: bounce on every beat, a new arm move every bar, a spin to close each phrase
      root.position.y = 0;
      root.rotation.z = 0;
      if (beat !== null && arms[-1]) {
        const swingBeat = Math.sin(beat * Math.PI);
        root.position.y = Math.abs(swingBeat) * 0.09;
        root.rotation.z = swingBeat * 0.09;
        const inPhrase = beat % 8;
        if (inPhrase > 6) root.rotation.y = ((inPhrase - 6) / 2) * Math.PI * 2;
        else if (inPhrase < 0.5) root.rotation.y = 0;
        const move = Math.floor(beat / 4) % 3;
        for (const s of [-1, 1]) {
          const [arm, forearm, hand] = arms[s];
          const high = swingBeat * s > 0;
          if (move === 0) {
            aim(arm, forearm, upper.set(s * 0.8, high ? 0.5 : -0.5, 0.35), 1);
            aim(forearm, hand, lower.set(s * 0.1, 1, 0.5), 1);
          } else if (move === 1) {
            aim(arm, forearm, upper.set(s, high ? 0.9 : -0.8, 0.2), 1);
            aim(forearm, hand, lower.set(s, high ? 1 : -1, 0.2), 1);
          } else {
            aim(arm, forearm, upper.set(s * 0.35 + swingBeat * 0.5, 1, 0.1), 1);
            aim(forearm, hand, lower.set(swingBeat * 0.8, 1, 0.1), 1);
          }
        }
      }

      const mood = thrust > 0.05 ? 'alert' : beat !== null || waveLeft > 0 || nod?.isRunning() ? 'happy' : 'neutral';
      const mouthLevel = beat === null ? level : Math.abs(Math.sin(beat * Math.PI)) * 0.5;
      face?.update(dt, t, mouthLevel, look, mood, accent);

      // Pale shell with joints lit in the project colour
      shell?.color.set(SHELL).lerp(accent, 0.12);
      joints?.emissive.copy(accent).multiplyScalar(0.35 + mouthLevel * 0.9);
      flameMaterial.color.copy(accent);
      poolMaterial.color.copy(accent);
      for (const light of rims) light.color.copy(accent);
    },
  };
}
