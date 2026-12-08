import { createMusic, BEATS } from './music.js';
// UI, speech and 3D scene. three.js is imported dynamically so the projects stay
// readable as plain HTML when the CDN or WebGL is not available.

const $ = (selector) => document.querySelector(selector);
const compact = matchMedia('(max-width: 640px), (orientation: portrait)'); // same query as style.css
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const state = { selected: null, hovered: null, voice: true, motion: !reducedMotion.matches, entered: false };
let site;
let stage = null; // hooks exposed by the 3D scene

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
const isWebUrl = (url) => /^https?:\/\//i.test(url || '');

/* ---------- Speech and subtitles ---------- */

let speech = null; // current presentation

const music = createMusic();
const player = new Audio(); // one element for every clip, so a first tap unlocks it on iOS

function stopSpeech() {
  speech = null;
  player.pause();
}

function say(text, src, onDone) {
  stopSpeech();
  // The timer drives subtitles and mouth while there is no recording to follow
  const current = { text, start: performance.now(), duration: text.length * 65, audio: false, onDone };
  speech = current;
  if (!src) return;
  player.src = src;
  player.muted = !state.voice;
  player.play().then(() => { current.audio = true; }, () => {}); // missing file: text only
}

// Updates the subtitle bubble and returns true while the android is talking
function tickSpeech() {
  if (!speech) return false;
  const { text, audio, duration, onDone } = speech;
  const progress = audio && player.duration
    ? player.currentTime / player.duration
    : (performance.now() - speech.start) / duration;
  const done = audio ? player.ended : progress >= 1;
  let chars = Math.round(Math.min(progress, 1) * text.length);
  if (done) chars = text.length;
  else chars = text.indexOf(' ', chars) + 1 || text.length; // never split a word
  $('#said').textContent = text.slice(0, chars);
  $('#unsaid').textContent = text.slice(chars);
  if (done) {
    speech = null;
    onDone?.();
  }
  return !done;
}

// Welcome line in the overview: the subtitle bubble alone, without a project card
function greet() {
  if (!site.greeting) return;
  $('#screen').hidden = true;
  $('#detail').hidden = false;
  $('#said').textContent = '';
  $('#unsaid').textContent = site.greeting.say;
  say(site.greeting.say, site.greeting.audio, () => {
    if (state.selected === null) $('#detail').hidden = true;
  });
}

/* ---------- Selection ---------- */

function select(i) {
  const project = site.projects[i];
  state.selected = i;
  $('#p-category').textContent = project.category;
  $('#p-name').textContent = project.name;
  const linked = isWebUrl(project.url);
  $('#p-link').hidden = !linked;
  $('#p-nolink').hidden = linked;
  if (linked) $('#p-link').href = project.url;
  $('#p-link').textContent = project.linkLabel || 'Ver proyecto';
  $('#said').textContent = '';
  const line = project.say || project.description;
  $('#unsaid').textContent = line;
  $('#screen').hidden = false;
  $('#detail').hidden = false;
  $('#status').textContent = `${project.name}. ${state.voice && project.audio ? '' : line}`;
  markIndex();
  // On narrow screens the index collapses into a single button: keep keyboard focus on something visible
  if ($('#index').contains(document.activeElement) && $('#all').offsetParent) $('#all').focus({ preventScroll: true });
  stopSpeech();
  stage.select(i, () => say(line, project.audio)); // speaks once it gets there
}

function close() {
  if (state.selected === null) return;
  const hadFocus = $('#detail').contains(document.activeElement) || document.activeElement === $('#all');
  const button = $('#index').children[state.selected].firstElementChild;
  state.selected = null;
  stopSpeech();
  $('#detail').hidden = true;
  $('#status').textContent = '';
  markIndex();
  stage.select(null);
  if (hadFocus) button.focus();
}

function markIndex() {
  [...$('#index').children].forEach((item, i) => {
    item.firstElementChild.setAttribute('aria-pressed', i === state.selected);
  });
}

/* ---------- Content ---------- */

function renderContent() {
  $('#brand').textContent = site.title;
  $('#intro-heading').textContent = site.intro.heading;
  $('#intro-text').textContent = site.intro.text;
  document.documentElement.style.setProperty('--accent', site.accent);
  $('#plain-list').replaceChildren();

  site.projects.forEach((project, i) => {
    const button = el('button', project.name);
    button.type = 'button';
    button.prepend(el('span', String(i + 1).padStart(2, '0')));
    button.style.setProperty('--project', project.color);
    button.addEventListener('click', () => select(i));
    button.addEventListener('pointerenter', () => { state.hovered = i; });
    // Keyboard focus only: moving focus here after "Entrar" with a mouse must not highlight a building
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) state.hovered = i; });
    for (const type of ['pointerleave', 'blur']) button.addEventListener(type, () => { state.hovered = null; });
    const entry = el('li');
    entry.append(button);
    $('#index').append(entry);

    const item = el('li');
    item.style.setProperty('--project', project.color);
    item.append(el('p', project.category, 'label'), el('h2', project.name), el('p', project.description));
    if (isWebUrl(project.url)) {
      const link = el('a', project.linkLabel || 'Ver proyecto');
      link.href = project.url;
      link.target = '_blank';
      link.rel = 'noopener';
      item.append(link);
    }
    $('#plain-list').append(item);
  });
  markIndex();
}

/* ---------- Controls ---------- */

function labelToggles() {
  $('#voice').textContent = `Sonido: ${state.voice ? 'sí' : 'no'}`;
  $('#motion').textContent = `Movimiento: ${state.motion ? 'sí' : 'no'}`;
}

$('#voice').addEventListener('click', () => {
  state.voice = !state.voice;
  labelToggles();
  player.muted = !state.voice;
  music.setMuted(!state.voice);
});
$('#motion').addEventListener('click', () => {
  state.motion = !state.motion;
  labelToggles();
});
reducedMotion.addEventListener('change', () => {
  state.motion = !reducedMotion.matches;
  labelToggles();
});
$('#back').addEventListener('click', close);
$('#all').addEventListener('click', close);
addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
addEventListener('pagehide', stopSpeech);
$('#enter').addEventListener('click', () => {
  state.entered = true;
  $('#intro').hidden = true;
  $('#bar').inert = false;
  $('#dock').inert = false;
  $('#index button').focus({ preventScroll: true });
  stage.enter();
  music.unlock();
  greet(); // played inside the click, which unlocks audio for later clips
});

/* ---------- 3D scene ---------- */

async function startScene() {
  const [THREE, { createCity, GROUND, MAX_PROJECTS }, { createAvatar }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { createSky }, { createParty }] = await Promise.all([
    import('three'),
    import('./city.js'),
    import('./avatar.js'),
    import('three/addons/postprocessing/EffectComposer.js'),
    import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'),
    import('three/addons/postprocessing/OutputPass.js'),
    import('./sky.js'),
    import('./party.js'),
  ]);
  const { clamp, damp, degToRad, lerp } = THREE.MathUtils;
  if (site.projects.length > MAX_PROJECTS) console.warn(`The city only has room for ${MAX_PROJECTS} projects`);

  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const FOV = 26; // narrow lens for an isometric feel
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 400);

  // Theme color chases its target; the city and the android read this object
  const theme = new THREE.Color(site.accent);
  const themeTarget = theme.clone();
  const city = createCity(scene, site.projects.slice(0, MAX_PROJECTS), theme);
  const avatar = createAvatar(scene, theme);
  const sky = createSky(scene, site.banner, compact.matches);
  const party = createParty(scene, compact.matches);
  const android = avatar.object;
  const home = new THREE.Vector3(0, GROUND, 0);
  android.position.copy(home);
  android.scale.setScalar(1.7);

  // Glow around windows, lamps and emblems: only values above 0.9 bloom
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.5, 0.9));
  composer.addPass(new OutputPass());

  let width = 1;
  let height = 1;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    const ratio = Math.min(devicePixelRatio, compact.matches ? 1.5 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    city.resizeSky(Math.floor(height * ratio));
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const crowded = site.projects.length > 6 ? 0.85 : 1;
    city.resizeSigns((compact.matches ? 0.19 : 0.3) * crowded, height, FOV);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // ---------- Travel: a short jet hop between the plaza and the buildings ----------

  let flight = null; // { from, to, progress, duration, arc, onArrive }

  function travel(to, onArrive) {
    const from = android.position.clone();
    const distance = from.distanceTo(to);
    // Hops between buildings go higher so they clear the skyline
    const arc = from.distanceTo(home) < 2.5 || to.equals(home) ? 3 : 7;
    flight = { from, to: to.clone(), progress: 0, duration: clamp(distance / 8, 0.9, 1.8), arc, onArrive };
    if (!state.motion || distance < 0.1) land();
  }

  function land() {
    const { to, onArrive } = flight;
    android.position.copy(to);
    flight = null;
    avatar.pointAt(state.selected === null ? null : -1); // the building is on its left on screen
    onArrive?.();
  }

  // ---------- Camera ----------

  const pose = { target: new THREE.Vector3(), distance: 90, elevation: degToRad(50) };
  const wanted = { target: new THREE.Vector3(), distance: 90, elevation: degToRad(30) };
  const start = { target: new THREE.Vector3(), distance: 90, elevation: 0 };
  const direction = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  let orbit = 0; // visitor's drag, around the isometric azimuth
  let zoom = 1;
  let glide = 0; // 0..1 progress of the entry camera move

  // Target and distance that keep every point in frame from the given angle
  function fit(points, azimuth, elevation, padX, padY) {
    direction.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    right.set(Math.cos(azimuth), 0, -Math.sin(azimuth));
    up.crossVectors(direction, right);
    const axes = [right, up, direction];
    const middle = axes.map((axis) => {
      const values = points.map((p) => p.dot(axis));
      return (Math.min(...values) + Math.max(...values)) / 2;
    });
    wanted.target.set(0, 0, 0);
    axes.forEach((axis, i) => wanted.target.addScaledVector(axis, middle[i]));
    const tanY = Math.tan(degToRad(FOV) / 2);
    const tanX = tanY * camera.aspect * (1 - padX);
    wanted.distance = Math.max(...points.map((p) =>
      Math.max(Math.abs(p.dot(right) - middle[0]) / tanX, Math.abs(p.dot(up) - middle[1]) / (tanY * (1 - padY)))
      + p.dot(direction) - middle[2]));
    wanted.elevation = elevation;
  }

  // ---------- Pointer: hover, click a building, drag to look around ----------

  const raycaster = new THREE.Raycaster();
  const look = new THREE.Vector2();
  const ndc = new THREE.Vector2();
  const targets = city.buildings.flatMap((building) => building.targets);
  let down = null;

  function pick(event) {
    const box = canvas.getBoundingClientRect();
    ndc.set(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(targets, false).find(({ object }) => object.visible);
    return hit ? city.buildings.findIndex((building) => building.targets.includes(hit.object)) : null;
  }
  addEventListener('pointermove', (event) => {
    look.set(clamp((event.clientX / innerWidth) * 2 - 1, -1, 1), clamp(1 - (event.clientY / innerHeight) * 2, -1, 1));
  });
  canvas.addEventListener('pointerdown', (event) => {
    down = { x: event.clientX, y: event.clientY, orbit, dragged: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!state.entered) return;
    if (down) {
      const dx = event.clientX - down.x;
      down.dragged ||= Math.hypot(dx, event.clientY - down.y) > 6;
      if (down.dragged) orbit = clamp(down.orbit - dx * 0.004, -0.6, 0.6);
    } else if (event.pointerType !== 'touch') {
      state.hovered = pick(event);
      canvas.style.cursor = state.hovered === null ? 'grab' : 'pointer';
    }
  });
  canvas.addEventListener('pointerup', (event) => {
    if (state.entered && down && !down.dragged) {
      const i = pick(event);
      if (i === null) close();
      else select(i);
    }
    down = null;
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('pointerleave', () => { state.hovered = null; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (state.entered) zoom = clamp(zoom * (1 + Math.sign(event.deltaY) * 0.08), 0.7, 1.3);
  }, { passive: false });

  // ---------- Left alone in the plaza: it strolls, and now and then throws a party ----------

  let idleFor = 0;
  let nextParty = 10; // seconds of calm before the first dance
  let partying = false;
  let stroll = null; // point it is walking to
  let rest = 2;
  const colors = site.projects.map((project) => project.color);

  function endParty() {
    if (!partying) return;
    partying = false;
    music.stop();
    themeTarget.set(state.selected === null ? site.accent : site.projects[state.selected].color);
    idleFor = 0;
    nextParty = 35 + Math.random() * 20;
  }

  // Returns where it wants to face while walking, or null
  function entertain(dt, calm) {
    if (!calm) {
      endParty();
      stroll = null;
      idleFor = 0;
      return null;
    }
    idleFor += dt;
    if (partying) {
      if (music.beat() >= BEATS) endParty();
      else themeTarget.set(colors[Math.floor(music.beat() / 2) % colors.length]);
      return null;
    }
    if (idleFor > nextParty) {
      partying = true;
      stroll = null;
      music.start();
      return null;
    }
    if (!stroll) {
      rest -= dt;
      if (rest > 0) return null;
      const angle = Math.random() * Math.PI * 2;
      stroll = new THREE.Vector3(Math.cos(angle) * 1.3, GROUND, Math.sin(angle) * 1.3);
    }
    const dx = stroll.x - android.position.x;
    const dz = stroll.z - android.position.z;
    const left = Math.hypot(dx, dz);
    if (left < 0.08) {
      stroll = null;
      rest = 2 + Math.random() * 3;
      return null;
    }
    const pace = Math.min(dt * 0.85, left) / left;
    android.position.x += dx * pace;
    android.position.z += dz * pace;
    return Math.atan2(dx, dz);
  }

  // ---------- Frame loop ----------

  let last = 0;
  let time = 0; // ambient clock, frozen when motion is off
  let talk = 0;
  let shift = 0;
  let yaw = Math.PI / 4;
  let accentCss = '';
  const head = new THREE.Vector3();
  let show = -1; // seconds since the visitor entered
  const hint = $('#hint');

  function frame(now) {
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    last = now;
    if (state.motion) time += dt;
    const snap = state.motion ? 1 - Math.exp(-3.2 * dt) : 1;
    const narrow = compact.matches;
    const selected = state.selected;
    const building = selected === null ? null : city.buildings[selected];

    const talking = tickSpeech();
    talk += ((talking ? 1 : 0) - talk) * Math.min(dt * 6, 1);
    const level = talking ? talk * (0.2 + 0.8 * Math.abs(Math.sin(now / 105) * Math.cos(now / 330))) : 0;

    theme.lerp(themeTarget, Math.min(dt * 3.5, 1));
    const css = `#${theme.getHexString()}`;
    if (css !== accentCss) {
      accentCss = css;
      document.documentElement.style.setProperty('--accent', css);
    }

    // Android: fly along an arc facing the way it goes, otherwise face the viewer
    // The entrance sweeps around the city while it descends
    const azimuth = Math.PI / 4 + orbit + (state.entered ? 1.2 * (1 - glide) ** 3 : 1.2 + Math.sin(time * 0.2) * 0.25);
    if (state.entered) show = state.motion ? show + dt : Infinity;
    let thrust = 0;
    let heading = azimuth;
    if (flight) {
      flight.progress = state.motion ? Math.min(flight.progress + dt / flight.duration, 1) : 1;
      const k = flight.progress;
      android.position.lerpVectors(flight.from, flight.to, k * k * (3 - 2 * k));
      android.position.y += Math.sin(Math.PI * k) * flight.arc;
      thrust = Math.min(Math.sin(Math.PI * k) * 2, 1);
      if (k < 0.75) heading = Math.atan2(flight.to.x - flight.from.x, flight.to.z - flight.from.z);
      if (k === 1) land();
    }
    const calm = state.entered && selected === null && !flight && !talking && state.motion;
    const walkingTo = entertain(dt, calm);
    if (walkingTo !== null) heading = walkingTo;
    const hintHidden = !state.entered || selected !== null;
    if (hint.hidden !== hintHidden) hint.hidden = hintHidden;
    yaw += Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)) * (state.motion ? Math.min(dt * 7, 1) : 1);
    android.rotation.y = yaw;
    avatar.update(dt, time, talk, level, look, thrust, walkingTo !== null, partying ? music.beat() : null);
    city.update(time, state.hovered, selected, state.entered ? show : -1);
    sky.update(time, selected !== null);
    party.update(dt, partying, android.position, colors, partying ? music.beat() : 0);

    // Frame the whole city, or the chosen building (plus the android while it is on its way)
    let points = building ? building.frame : city.overview;
    if (flight) points = [...points, head.copy(android.position).setY(android.position.y + 3.1)];
    // The camera comes closer to watch the dance
    if (partying) {
      const { x, y, z } = android.position;
      points = [[-2.2, 0, 2.2], [2.2, 0, -2.2], [0, 3.8, 0], [0, -0.3, 0]].map(([dx, dy, dz]) => new THREE.Vector3(x + dx, y + dy, z + dz));
    }
    const padX = narrow ? (building ? 0.08 : 100 / width) : building ? 0.4 : 180 / width;
    const padY = narrow ? 150 / height : 170 / height;
    // Portrait screens look further down, so the city fills their height
    fit(points, azimuth, degToRad(building ? 28 : partying ? 20 : narrow ? 48 : 30), padX, Math.min(padY, 0.4));
    wanted.distance *= zoom;

    if (!state.entered) {
      pose.target.copy(wanted.target);
      pose.distance = wanted.distance * 1.8;
      pose.elevation = degToRad(62);
    } else if (glide < 1) {
      glide = state.motion ? Math.min(glide + dt / 5.5, 1) : 1;
      const k = glide * glide * (3 - 2 * glide);
      pose.target.lerpVectors(start.target, wanted.target, k);
      pose.distance = lerp(start.distance, wanted.distance, k);
      pose.elevation = lerp(start.elevation, wanted.elevation, k);
    } else {
      pose.target.lerp(wanted.target, snap);
      pose.distance += (wanted.distance - pose.distance) * snap;
      pose.elevation += (wanted.elevation - pose.elevation) * snap;
    }
    camera.position.set(
      Math.sin(azimuth) * Math.cos(pose.elevation),
      Math.sin(pose.elevation),
      Math.cos(azimuth) * Math.cos(pose.elevation),
    ).multiplyScalar(pose.distance).add(pose.target);
    camera.lookAt(pose.target);

    // On wide screens the view slides so the subject clears the info column
    shift = damp(shift, building && !narrow ? 0.16 : 0, state.motion ? 3.2 : 1000, dt);
    if (shift > 0.001) camera.setViewOffset(width, height, -width * shift, 0, width, height);
    else if (camera.view?.enabled) camera.clearViewOffset();

    composer.render();
  }

  renderer.setAnimationLoop(frame);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    renderer.setAnimationLoop(document.hidden ? null : frame);
  });
  canvas.addEventListener('webglcontextlost', () => {
    renderer.setAnimationLoop(null);
    stopSpeech();
    document.body.dataset.mode = 'plain';
  });

  return {
    enter() {
      start.target.copy(pose.target);
      start.distance = pose.distance;
      start.elevation = pose.elevation;
      glide = 0;
      show = 0;
    },
    select(i, onArrive) {
      themeTarget.set(i === null ? site.accent : site.projects[i].color);
      zoom = 1;
      avatar.pointAt(null);
      // Projects beyond MAX_PROJECTS have no building: the android presents them from the plaza
      travel(city.buildings[i]?.spot ?? home, onArrive);
    },
  };
}

/* ---------- Boot ---------- */

try {
  // Revalidate so edited projects show up without a hard reload
  const response = await fetch('./site.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`site.json: ${response.status}`);
  site = await response.json();
  if (!site.projects?.length) throw new Error('site.json has no projects');
  renderContent();
  labelToggles();
  const timeout = new Promise((_, reject) => setTimeout(reject, 12000, new Error('3D load timed out')));
  stage = await Promise.race([startScene(), timeout]);
  document.body.dataset.mode = '3d';
  $('#enter').textContent = 'Entrar';
  $('#enter').disabled = false;
} catch (error) {
  console.error(error);
  document.body.dataset.mode = 'plain';
  if (!site) $('#plain-heading').textContent = 'No se han podido cargar los proyectos';
}
