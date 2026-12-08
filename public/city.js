// Dusk city: one block and one landmark building per project, low filler blocks,
// streets and traffic. Everything is unlit (shading is baked in the shader), so it
// stays cheap on mobile and the avatar lights do not touch it.
import * as THREE from 'three';
import { createEmblem } from './emblems.js';

export const GROUND = 0.12; // top of the pavements
const PITCH = 7; // block + street
const BLOCK = 5;

// Dusk sky as a function of screen height, shared by the backdrop and the distance haze
// so far geometry dissolves into exactly the colour behind it
const viewport = { value: 1 }; // drawing buffer height in pixels
const SKY = /* glsl */ `
  uniform float uHeight;
  vec3 sky() {
    float y = gl_FragCoord.y / uHeight;
    vec3 color = mix(vec3(0.004, 0.007, 0.028), vec3(0.018, 0.030, 0.115), smoothstep(0.0, 0.55, y));
    color = mix(color, vec3(0.105, 0.060, 0.205), smoothstep(0.55, 0.78, y));
    color = mix(color, vec3(0.520, 0.170, 0.170), smoothstep(0.76, 0.92, y));
    return mix(color, vec3(0.300, 0.105, 0.190), smoothstep(0.92, 1.0, y));
  }`;

function backdrop() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uHeight: viewport },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `${SKY} void main() { gl_FragColor = vec4(sky(), 1.0); \n#include <colorspace_fragment>\n }`,
    depthTest: false,
    depthWrite: false,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

// Soft round light on the ground (lamps, building glow on wet pavement)
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d');
  const gradient = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = gradient;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Grid cells for projects, back to front so the plaza stays visible with few of them.
// The camera looks from +x +z. Each slot has its own silhouette (see SHAPES).
// [1, 1] is left free: it sits between the camera and the plaza and would hide the avatar.
const SLOTS = [[-1, -1], [-1, 0], [0, -1], [-1, 1], [1, -1], [0, 1], [1, 0], [-2, 0], [0, -2]];
export const MAX_PROJECTS = SLOTS.length;

const TOWARD_CAMERA = new THREE.Vector3(1, 0, 1).normalize();
const SCREEN_RIGHT = new THREE.Vector3(1, 0, -1).normalize();

const GRID = 0, BANDS = 1, PLAIN = 2;

function surface(base, light, style, lit = 0.4, boost = { value: 0 }, power = { value: 1 }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(base) },
      uLight: { value: new THREE.Color(light) },
      uHeight: viewport,
      uStyle: { value: style },
      uLit: { value: lit },
      uBoost: boost,
      uPower: power,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vNormal;
      void main() {
        mat4 model = modelMatrix;
        #ifdef USE_INSTANCING
          model = model * instanceMatrix;
        #endif
        vec4 world = model * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(model) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      ${SKY}
      uniform vec3 uBase, uLight;
      uniform float uStyle, uLit, uBoost, uPower;
      varying vec3 vWorld, vNormal;
      void main() {
        vec3 n = normalize(vNormal);
        float shade = n.y > 0.5 ? 1.5 : 0.5 + 0.55 * max(n.z, 0.0) + 0.25 * max(n.x, 0.0);
        vec3 color = uBase * shade * (1.0 + uBoost) * mix(0.55, 1.0, uPower);
        // Last sunlight on one side, sky bounce fading toward the street
        color += vec3(0.055, 0.018, 0.012) * max(n.x, 0.0) * smoothstep(0.0, 5.0, vWorld.y);
        if (abs(n.y) < 0.5 && uStyle < 1.5) {
          float across = abs(n.x) > abs(n.z) ? vWorld.z : vWorld.x;
          vec2 cell = vec2(across / 0.36, vWorld.y / 0.46);
          vec2 f = fract(cell);
          float window = step(0.3, f.y) * step(f.y, 0.68);
          if (uStyle < 0.5) {
            window *= step(0.24, f.x) * step(f.x, 0.76);
            float noise = fract(sin(dot(floor(cell), vec2(12.99, 78.23))) * 43758.55);
            window *= mix(0.05, 1.0, step(1.0 - uLit - uBoost * 0.3, noise));
          } else {
            window *= uLit;
          }
          color = mix(color, uLight * 1.7, window * 0.9 * uPower);
        }
        color = mix(color, sky(), smoothstep(15.0, 46.0, length(vWorld.xz)));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// ---------- Landmark silhouettes ----------
// Footprint stays within 2.9 x 2.9. Each returns the height of its highest point.

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const cylinder = (top, bottom, h, sides = 32) =>
  new THREE.CylinderGeometry(top, bottom, h, sides).translate(0, h / 2, 0);

const SHAPES = [
  // Setback tower with antenna
  (add) => {
    add(box(2.8, 2.6, 2.8), GRID);
    add(box(2.1, 2.2, 2.1), GRID, 0, 2.6);
    add(box(1.4, 1.7, 1.4), GRID, 0, 4.8);
    add(cylinder(0.05, 0.05, 1.3, 6), PLAIN, 0, 6.5);
    return 7.8;
  },
  // Twin slabs with a sky bridge
  (add) => {
    add(box(2.9, 0.6, 2.3), BANDS);
    add(box(1.1, 4.8, 1.7), GRID, -0.8, 0.6);
    add(box(1.1, 3.8, 1.7), GRID, 0.8, 0.6);
    add(box(0.5, 0.4, 0.8), BANDS, 0, 3);
    return 5.4;
  },
  // Round tower with floor bands
  (add) => {
    add(cylinder(1.2, 1.3, 4.8), BANDS);
    add(cylinder(1.45, 1.45, 0.25), PLAIN, 0, 4.8);
    add(cylinder(0.65, 0.65, 0.7), BANDS, 0, 5.05);
    return 5.75;
  },
  // Domed hall
  (add) => {
    add(box(2.9, 1.5, 2.9), GRID);
    add(new THREE.SphereGeometry(1.3, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), PLAIN, 0, 1.5);
    add(cylinder(0.06, 0.06, 0.8, 6), PLAIN, 0, 2.75);
    return 3.55;
  },
  // Cantilevered stack
  (add) => {
    add(box(1.7, 1.1, 1.7), GRID);
    add(box(2.9, 1, 1.9), BANDS, 0, 1.1);
    add(box(1.9, 1, 2.9), BANDS, 0, 2.1);
    add(box(2.5, 1, 1.7), BANDS, 0.2, 3.1);
    return 4.1;
  },
  // Sawtooth workshop with chimney
  (add) => {
    add(box(2.9, 1.3, 2.5), GRID);
    const tooth = new THREE.Shape().moveTo(0, 0).lineTo(0.96, 0).lineTo(0, 0.75).closePath();
    for (let i = 0; i < 3; i++) {
      const roof = new THREE.ExtrudeGeometry(tooth, { depth: 2.5, bevelEnabled: false }).translate(0, 0, -1.25);
      add(roof, PLAIN, -1.44 + i * 0.96, 1.3);
    }
    add(cylinder(0.2, 0.25, 1.9, 12), PLAIN, 1, 1.3, -0.8);
    return 3.2;
  },
  // Saucer pavilion
  (add) => {
    add(cylinder(0.45, 0.65, 2.1), BANDS);
    add(cylinder(1.5, 0.8, 0.55), PLAIN, 0, 2.1);
    add(cylinder(0.9, 1.5, 0.45), BANDS, 0, 2.65);
    return 3.1;
  },
  // Stepped pyramid
  (add) => {
    for (let i = 0; i < 4; i++) add(box(2.9 - i * 0.58, 0.55, 2.9 - i * 0.58), BANDS, 0, i * 0.55);
    return 2.2;
  },
  // Needle with a halo, far back
  (add) => {
    add(box(1.3, 6.8, 1.3), GRID);
    add(new THREE.TorusGeometry(0.95, 0.12, 8, 40).rotateY(Math.PI / 4), PLAIN, 0, 7.75);
    return 8.8;
  },
];

// The project flagged `main` gets the tallest tower, right behind the plaza
function headquarters(add) {
  add(box(2.9, 2.8, 2.9), GRID);
  add(box(2.2, 2.8, 2.2), GRID, 0, 2.8);
  add(box(1.5, 2.4, 1.5), GRID, 0, 5.6);
  add(cylinder(0.07, 0.07, 1.6, 6), PLAIN, 0, 8);
  add(new THREE.TorusGeometry(1.1, 0.12, 8, 40).rotateX(Math.PI / 2), PLAIN, 0, 9);
  return 9.6;
}

// ---------- Name signs ----------

function signTexture(name, number, color) {
  const words = name.toUpperCase().split(' ');
  const lines = [words.shift()];
  for (const word of words) {
    if (`${lines.at(-1)} ${word}`.length <= 13 || lines.length === 2) lines[lines.length - 1] += ` ${word}`;
    else lines.push(word);
  }
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d');
  const font = '700 60px Bahnschrift, "DIN Alternate", "Arial Narrow", sans-serif';
  const small = '700 34px Consolas, ui-monospace, monospace';
  c.font = font;
  canvas.width = Math.ceil(Math.max(...lines.map((line) => c.measureText(line).width))) + 56;
  canvas.height = 76 + lines.length * 62;
  c.fillStyle = 'rgba(7, 9, 15, 0.92)';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, 9);
  c.textBaseline = 'top';
  c.font = small;
  c.fillText(number, 28, 24);
  c.font = font;
  c.fillStyle = '#cdd3dd'; // below the bloom threshold, so text stays crisp
  lines.forEach((line, i) => c.fillText(line, 28, 62 + i * 62));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// ---------- City ----------

export function createCity(scene, projects, theme) {
  // Deterministic randomness: the city looks the same on every visit
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const matrix = new THREE.Matrix4();
  const place = (mesh, i, x, y, z, sx = 1, sy = 1, sz = 1) =>
    mesh.setMatrixAt(i, matrix.makeScale(sx, sy, sz).setPosition(x, y, z));
  const instanced = (geometry, material, items) => {
    const mesh = new THREE.InstancedMesh(geometry, material, items.length);
    items.forEach((item, i) => place(mesh, i, ...item));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const outline = (size, y, color, opacity) => {
    const line = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
    );
    line.position.y = y;
    scene.add(line);
    return line;
  };

  scene.add(backdrop());

  // Streets (ground) and pavements
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), surface('#151b36', '#000000', PLAIN));
  ground.position.y = -0.01;
  scene.add(ground);

  const used = SLOTS.slice(0, projects.length)
    .sort((a, b) => (a[0] - a[1]) - (b[0] - b[1])); // numbering reads left to right on screen
  const main = projects.findIndex((project) => project.main);
  if (main >= 0) {
    const [behindPlaza] = used.splice(used.findIndex(([x, z]) => x === -1 && z === -1), 1);
    used.splice(main, 0, behindPlaza);
  }
  const taken = new Set(['0,0', ...used.map(String)]);

  const blocks = [], fillers = [], trees = [], lamps = [], dashes = [];
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const x = gx * PITCH, z = gz * PITCH;
      blocks.push([x, 0, z]);
      for (const [dx, dz] of [[1, -1], [-1, 1]]) lamps.push([x + dx * 2.3, 0.75, z + dz * 2.3]);
      if (taken.has(`${gx},${gz}`)) continue;

      const depth = gx + gz; // positive is toward the camera: keep it low there
      if (depth >= 1 && (gx + gz * 2) % 2 === 0) {
        for (let i = 0; i < 9; i++) {
          const s = 0.6 + random() * 0.6;
          trees.push([x + (i % 3 - 1) * 1.5 + random() * 0.4, GROUND, z + (Math.floor(i / 3) - 1) * 1.5 + random() * 0.4, s, s, s]);
        }
        continue;
      }
      const tallest = depth >= 1 ? 0.7 : depth === 0 ? 1.4 : 2.6;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        if (random() < 0.2) continue;
        const h = 0.35 + random() * tallest;
        fillers.push([x + dx * 1.15, GROUND, z + dz * 1.15, 1.3 + random() * 0.8, h, 1.3 + random() * 0.8]);
      }
    }
  }
  for (const street of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5]) {
    for (let d = -17; d <= 17; d += 1.4) {
      dashes.push([street * PITCH, 0.005, d, 0.07, 1, 0.55], [d, 0.005, street * PITCH, 0.55, 1, 0.07]);
    }
  }

  instanced(box(BLOCK, GROUND, BLOCK), surface('#232b4a', '#000000', PLAIN), blocks);
  // Buildings without a project stay dim, so the eight that have one stand out
  const dim = { value: 0.4 };
  instanced(box(1, 1, 1), surface('#181e3a', '#ffb45e', GRID, 0.12, undefined, dim), fillers);
  instanced(new THREE.ConeGeometry(0.4, 1, 6).translate(0, 0.5, 0), surface('#153a3c', '#000000', PLAIN), trees);
  instanced(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a4266' }), dashes);
  instanced(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(2.2) }), lamps);
  instanced(box(0.04, 0.7, 0.04), new THREE.MeshBasicMaterial({ color: '#3b4364' }), lamps.map(([x, , z]) => [x, GROUND, z]));

  // Far skyline: only behind and beside the city, never between it and the camera
  const skyline = [];
  while (skyline.length < 170) {
    const angle = random() * Math.PI * 2;
    const radius = 21 + random() * 22;
    const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
    if (x + z > 6 || Math.max(Math.abs(x), Math.abs(z)) < 18) continue;
    skyline.push([x, 0, z, 1 + random() * 1.8, 0.8 + random() ** 2 * 6, 1 + random() * 1.8]);
  }
  instanced(box(1, 1, 1), surface('#171c39', '#ff9d6b', GRID, 0.09, undefined, dim), skyline);

  const glow = glowTexture();
  const pool = (color, opacity) => new THREE.MeshBasicMaterial({
    map: glow, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  instanced(flat, pool('#ffb866', 0.32), lamps.map(([x, , z]) => [x, GROUND + 0.015, z, 2.6, 1, 2.6]));

  // Central plaza: inlaid squares that follow the theme color, and four planters
  const inlays = [outline(4.6, GROUND + 0.01, theme, 0.7), outline(3.2, GROUND + 0.01, theme, 0.3), outline(1.8, GROUND + 0.01, theme, 0.18)];
  const corners = [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]];
  instanced(box(0.5, 0.22, 0.5), surface('#1b2338', '#000000', PLAIN), corners.map(([x, z]) => [x, GROUND, z]));
  instanced(new THREE.ConeGeometry(0.22, 0.6, 6).translate(0, 0.3, 0), surface('#17433a', '#000000', PLAIN),
    corners.map(([x, z]) => [x, GROUND + 0.22, z]));

  // Traffic
  const cars = Array.from({ length: 22 }, (_, i) => ({
    lane: [-1.5, -0.5, 0.5, 1.5][i % 4] * PITCH,
    alongX: i % 8 < 4,
    way: i % 2 ? 1 : -1,
    speed: 1.6 + random() * 2.2,
    offset: random() * 40,
  }));
  const traffic = instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), cars.map(() => [0, 0, 0]));
  cars.forEach((car, i) => traffic.setColorAt(i, new THREE.Color(car.way > 0 ? '#ffe7bd' : '#ff5a4f').multiplyScalar(1.8)));

  // Landmarks
  const buildings = projects.map((project, i) => {
    const [gx, gz] = used[i];
    const center = new THREE.Vector3(gx * PITCH, GROUND, gz * PITCH);
    const group = new THREE.Group();
    group.position.copy(center);
    scene.add(group);

    const boost = { value: 0 };
    const power = { value: 1 };
    const base = new THREE.Color('#262d4e').lerp(new THREE.Color(project.color), 0.12);
    const materials = [GRID, BANDS, PLAIN].map((style) => surface(base, project.color, style, style === GRID ? 0.45 : 0.8, boost, power));
    const edges = new THREE.LineBasicMaterial({ color: project.color, transparent: true, opacity: 0.45 });

    const add = (geometry, style, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, materials[style]);
      mesh.position.set(x, y, z);
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), edges));
      group.add(mesh);
    };
    const shape = i === main ? headquarters : SHAPES[SLOTS.findIndex(([x, z]) => x === gx && z === gz)];
    let height = shape(add);

    const emblem = createEmblem(project.icon, project.color);
    if (emblem) {
      emblem.object.position.y = height + 0.9;
      group.add(emblem.object);
      height += 1.75;
    }

    const light = new THREE.Mesh(flat, pool(project.color, 0.3));
    light.position.y = 0.02;
    light.scale.set(9, 1, 9);
    group.add(light);

    const pavement = outline(BLOCK, GROUND + 0.01, project.color, 0.9);
    pavement.position.x = center.x;
    pavement.position.z = center.z;

    const map = signTexture(project.name, String(i + 1).padStart(2, '0'), project.color);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, sizeAttenuation: false, toneMapped: false }));
    sign.center.set(0.5, 0);
    sign.position.set(0, height + 0.35, 0);
    sign.renderOrder = 10;
    group.add(sign);

    // Invisible, generous click target
    const hit = new THREE.Mesh(box(3.4, height, 3.4), new THREE.MeshBasicMaterial({ visible: false }));
    group.add(hit);

    // A street screen showing the real project
    let screen = null;
    const screenAt = TOWARD_CAMERA.clone().multiplyScalar(2).addScaledVector(SCREEN_RIGHT, -2.1);
    if (project.shot) {
      screen = new THREE.Group();
      screen.position.copy(screenAt);
      screen.rotation.y = Math.PI / 4;
      const map = new THREE.TextureLoader().load(project.shot);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map, color: '#d8d8d8' }));
      panel.position.y = 1.15;
      const rim = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(project.color).multiplyScalar(1.5) }));
      rim.position.set(0, 1.15, -0.01);
      const post = new THREE.Mesh(box(0.1, 0.4, 0.06), new THREE.MeshBasicMaterial({ color: '#3b4364' }));
      screen.add(panel, rim, post);
      group.add(screen);
      screen.userData.panel = panel;
    }

    // Where the avatar presents from: front corner of the block, right of the facade
    const spot = center.clone().addScaledVector(TOWARD_CAMERA, 2.3).addScaledVector(SCREEN_RIGHT, 1.5);

    // Points the camera must keep in frame
    // The extra point in front of the spot keeps the android's feet above the index bar
    const feet = spot.clone().addScaledVector(TOWARD_CAMERA, 1.2);
    const frame = [spot, feet, spot.clone().setY(GROUND + 3.2), center.clone().setY(height + 0.6)];
    for (const x of [-1.6, 1.6]) {
      for (const z of [-1.6, 1.6]) {
        frame.push(new THREE.Vector3(center.x + x, GROUND, center.z + z), new THREE.Vector3(center.x + x, height, center.z + z));
      }
    }

    if (screen) {
      for (const side of [-1.5, 1.5]) {
        const corner = center.clone().add(screenAt).addScaledVector(SCREEN_RIGHT, side);
        frame.push(corner, corner.clone().setY(GROUND + 2.5));
      }
    }

    const targets = screen ? [hit, sign, screen.userData.panel] : [hit, sign];
    return { center, height, spot, frame, sign, hit, boost, power, edges, pavement, emblem, screen, light, targets };
  });

  const overview = [new THREE.Vector3(0, GROUND, 3), new THREE.Vector3(0, 3, 0)];
  for (const { center, height } of buildings) {
    overview.push(center.clone(), center.clone().setY(height + 0.8));
  }

  return {
    buildings,
    overview,

    // The sky gradient follows the drawing buffer, not CSS pixels
    resizeSky(bufferHeight) {
      viewport.value = bufferHeight;
    },

    // Signs keep a constant size on screen: `scale` is CSS pixels per texture pixel
    resizeSigns(scale, viewportHeight, fov) {
      const unit = (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2)) / viewportHeight;
      for (const { sign } of buildings) {
        sign.userData.size = [sign.material.map.image.width * scale * unit, sign.material.map.image.height * scale * unit];
      }
    },

    // `show` is the time since the visitor entered (-1 before): buildings switch on one by one
    update(time, hovered, selected, show = Infinity) {
      buildings.forEach((building, i) => {
        const active = hovered === i || selected === i;
        const turn = i === main ? buildings.length : i; // headquarters last
        const on = THREE.MathUtils.clamp((show - 1.2 - turn * 0.38) / 0.5, 0, 1);
        building.power.value = 0.1 + 0.9 * on;
        building.light.material.opacity = 0.3 * on;
        const visible = selected === null || selected === i;
        if (building.screen) {
          const panel = building.screen.userData.panel;
          building.screen.visible = panel.visible = visible && on > 0.5;
          building.screen.scale.setScalar(selected === i ? 1.35 : hovered === i ? 1.2 : 1);
        }
        if (building.emblem) {
          building.emblem.update(time + i);
          // A neighbour's emblem can stand between the camera and the close-up
          building.emblem.object.visible = visible && on > 0.5;
        }
        building.boost.value = active ? 0.55 : show === Infinity ? 0 : Math.sin(Math.PI * on) * 0.9; // flash as it switches on
        building.edges.opacity = (active ? 1 : 0.45) * on;
        const [w, h] = building.sign.userData.size;
        const grow = hovered === i ? 1.12 : 1;
        building.sign.scale.set(w * grow, h * grow, 1);
        building.sign.visible = visible && on > 0.5; // keeps the close-up clean
      });
      for (const inlay of inlays) inlay.material.color.copy(theme);
      cars.forEach((car, i) => {
        const d = ((((car.offset + time * car.speed) % 40) + 40) % 40) - 20;
        const along = d * car.way;
        const across = car.lane + car.way * 0.45;
        if (car.alongX) place(traffic, i, along, 0.1, across, 0.55, 0.1, 0.18);
        else place(traffic, i, across, 0.1, along, 0.18, 0.1, 0.55);
      });
      traffic.instanceMatrix.needsUpdate = true;
    },
  };
}
