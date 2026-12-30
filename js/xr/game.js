// The game: tennis court, racket, numbered balls, task board.
// Played in VR with the racket, or without a headset by tapping the balls
// ("flat" mode); tasks, timing, practice and scoring are the same.
// Timing is driven by the audio clock (audio.ctx.currentTime), so balls
// arrive exactly on the beat of the generated music.
import * as THREE from 'three'; // see the import map in index.html
import {
  BPM, FLIGHT_SECONDS, BALL_RADIUS, RACKET_RADIUS, LANE_X, ARRIVE_Z, BALL_DROP_BELOW_HEAD,
} from '../config.js';
import { createRound, createPractice } from '../round.js';
import { taskKeys, numberKeys, SOLUTION_KEY } from '../numberwords.js';
import { formatNumber } from '../tasks.js';
import { pickTap, cameraDistance, laneSpread } from '../flat.js';
import { pickHit, bounceVelocity } from './hit.js';
import { buildRacket } from './racket.js';

const START_Z = ARRIVE_Z - 8; // where balls appear
const SPEED = (ARRIVE_Z - START_Z) / FLIGHT_SECONDS; // metres per second towards the player
const GONE_Z = 0.6; // balls behind the player are removed
const HITTABLE_FROM_Z = ARRIVE_Z - 1.6; // balls can be hit once they are this close
const HIT_RADIUS = BALL_RADIUS + RACKET_RADIUS;
const BUTTON_RADIUS = 0.16;
const SETTLE_SECONDS = 0.6; // wait for a stable head pose before the first round
const ARM_SECONDS = 0.8; // practice balls and end buttons react only after this delay
const FLY_SECONDS = 2; // a hit ball is removed after this time
const BALL_COLOR = 0xd8e84a;
const GOOD_COLOR = 0x3fcf5e;
const BAD_COLOR = 0xe5533d;

// Flat mode (no headset): fixed camera behind the place where the balls arrive.
const FLAT_FOV = 52;
const FLAT_CAMERA_Y = 1.9;
const FLAT_LOOK_Y = { landscape: 1.46, portrait: 1.75 };
const FLAT_HALF_WIDTH = 0.95; // metres to each side that must be visible at the balls
const FLAT_MIN_DISTANCE = 2.6;
const FLAT_MAX_SPREAD = 1.95; // lanes and balls grow up to this factor on wide screens
const FLAT_BALL_SCALE = 1.6; // bigger balls, easy to read and tap
const TAP_REACH_PX = 48; // minimum reach of a tap around a ball
const FLAT_SWING_SECONDS = 0.3;

// ---------------------------------------------------------------------------
// Canvas helpers

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function fitFont(g, text, maxWidth, size, weight = 800) {
  let s = size;
  do {
    g.font = `${weight} ${s}px system-ui, sans-serif`;
    s -= 4;
  } while (g.measureText(text).width > maxWidth && s > 20);
}

function canvasTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// VR: a sign above the ball. Flat: a large outlined number on the ball itself.
function numberTexture(n, flat) {
  const text = formatNumber(n);
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
  if (flat) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    fitFont(g, text, 460, 210, 900);
    g.lineJoin = 'round';
    g.lineWidth = 30;
    g.strokeStyle = '#fff';
    g.strokeText(text, 256, 136);
    g.fillStyle = '#123';
    g.fillText(text, 256, 136);
    return canvasTexture(c);
  }
  roundRect(g, 8, 48, 496, 160, 80);
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.fill();
  g.fillStyle = '#123';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, text, 440, 130);
  g.fillText(text, 256, 132);
  return canvasTexture(c);
}

// ---------------------------------------------------------------------------
// Scene building

// Net with a visible mesh, for passthrough where the background can be anything.
function netTexture() {
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = 12;
  g.strokeRect(0, 0, 64, 64);
  const tex = canvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 6); // 15 cm meshes
  tex.anisotropy = 8;
  return tex;
}

// passthrough: only the court and the net; everything else is the real room.
function buildEnvironment(scene, passthrough) {
  if (!passthrough) {
    scene.background = new THREE.Color(0xa9dcf3);
    scene.fog = new THREE.Fog(0xa9dcf3, 18, 45);
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a7a50, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 8, 2);
  scene.add(sun);

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: 0x5aa463 }));
  grass.rotation.x = -Math.PI / 2;
  grass.visible = !passthrough;
  scene.add(grass);

  const court = new THREE.Mesh(new THREE.PlaneGeometry(9, 22), passthrough
    // Slightly see-through, so real things on the floor stay visible.
    ? new THREE.MeshBasicMaterial({ color: 0x8b9096, transparent: true, opacity: 0.7, depthWrite: false })
    : new THREE.MeshLambertMaterial({ color: 0x2f7f8f }));
  court.rotation.x = -Math.PI / 2;
  court.position.set(0, 0.005, -8);
  scene.add(court);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const line = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.01, z);
    scene.add(m);
  };
  const edge = passthrough ? 0.16 : 0.08;
  line(edge, 22, -4.5, -8); line(edge, 22, 4.5, -8);
  line(9, edge, 0, 3); line(9, edge, 0, -19);
  if (!passthrough) { line(9, 0.08, 0, -8); line(0.06, 11, 0, -8); }

  // Net in the middle of the court.
  const net = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 0.9),
    new THREE.MeshBasicMaterial(passthrough
      ? { map: netTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false }
      : { color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  net.position.set(0, 0.45, -8);
  scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.03), lineMat);
  tape.position.set(0, 0.9, -8);
  scene.add(tape);

  if (passthrough) return;
  // Low hedges around the court.
  const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x2f6e3a });
  for (const [w, d, x, z] of [[14, 0.6, 0, -21], [0.6, 26, -7, -8], [0.6, 26, 7, -8]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), hedgeMat);
    h.position.set(x, 0.6, z);
    scene.add(h);
  }
}

function buildBoard(scene) {
  const canvas = makeCanvas(1024, 512);
  const tex = canvasTexture(canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  scene.add(mesh);

  function draw({ title = '', main = '', lines = [], footer = '' }) {
    const g = canvas.getContext('2d');
    g.clearRect(0, 0, 1024, 512);
    roundRect(g, 6, 6, 1012, 500, 40);
    g.fillStyle = '#17463c';
    g.fill();
    g.lineWidth = 12;
    g.strokeStyle = '#d8e84a';
    g.stroke();
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (title) {
      g.font = '700 56px system-ui, sans-serif';
      g.fillStyle = '#d8e84a';
      g.fillText(title, 512, 70);
      g.fillStyle = '#fff';
    }
    if (main) {
      fitFont(g, main, 940, lines.length ? 120 : 170);
      g.fillText(main, 512, lines.length ? 165 : 260);
    }
    if (lines.length) {
      const size = lines.length > 5 ? 36 : lines.length > 3 ? 44 : 60;
      g.font = `600 ${size}px system-ui, sans-serif`;
      lines.forEach((l, i) => g.fillText(l, 512, 270 + i * (size + 8)));
    }
    if (footer) {
      g.font = '600 40px system-ui, sans-serif';
      g.fillStyle = '#cfe8df';
      g.fillText(footer, 512, 462);
    }
    tex.needsUpdate = true;
  }
  return { mesh, draw };
}

function buildButton(scene, label, color) {
  const group = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BUTTON_RADIUS, 24, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  group.add(ball);
  const c = makeCanvas(512, 128);
  const g = c.getContext('2d');
  roundRect(g, 4, 4, 504, 120, 50);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.fill();
  g.fillStyle = '#123';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  fitFont(g, label, 470, 64, 700);
  g.fillText(label, 256, 66);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTexture(c), depthTest: false }));
  sprite.scale.set(0.6, 0.15, 1);
  sprite.position.y = BUTTON_RADIUS + 0.12;
  group.add(sprite);
  group.visible = false;
  scene.add(group);
  return group;
}

// ---------------------------------------------------------------------------

// Buttons over the canvas in flat mode (leave, and the two end buttons).
function buildOverlay() {
  const root = document.createElement('div');
  root.className = 'flat-ui';
  const button = (className, text, label) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = className;
    b.textContent = text;
    if (label) b.setAttribute('aria-label', label);
    return b;
  };
  const leave = button('flat-leave', '✕', 'Spiel beenden');
  const end = document.createElement('div');
  end.className = 'flat-end';
  end.hidden = true;
  const again = button('flat-again', 'Nochmals');
  const back = button('flat-back', 'Zurück zur Auswahl');
  end.append(again, back);
  root.append(leave, end);
  document.body.appendChild(root);
  return { root, leave, end, again, back };
}

// With an XR session (requested by the start page directly from the tap) the
// game runs in VR; without one it runs on the page and balls are tapped.
export async function startGame(settings, audio, session = null) {
  const flat = !session;
  // An AR session shows the real room behind the game (Quest cameras).
  const passthrough = !flat && ['alpha-blend', 'additive'].includes(session.environmentBlendMode);
  const params = new URLSearchParams(location.search);
  const debugSeconds = Number(params.get('debugRound')) || 0;
  const bpm = BPM[settings.tempo];

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: passthrough });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (!flat) {
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local-floor');
  }
  renderer.domElement.className = 'xr-canvas';
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(flat ? FLAT_FOV : 70, window.innerWidth / window.innerHeight, 0.05, 100);
  const viewer = () => (flat ? camera : renderer.xr.getCamera());
  buildEnvironment(scene, passthrough);
  const board = buildBoard(scene);
  const againButton = buildButton(scene, 'Nochmals', 0x4caf7a);
  const backButton = buildButton(scene, 'Zurück zur Auswahl', 0x6a8fd6);

  const prevHead = new THREE.Vector3();
  const head = new THREE.Vector3();
  let havePrev = false;

  // --- flat mode: camera, taps and buttons --------------------------------------
  const overlay = flat ? buildOverlay() : null;
  let leaveFlat = () => {};
  const flatEnded = new Promise(resolve => { leaveFlat = resolve; });
  let spread = 1; // scale of lanes and balls on wide screens
  const laneX = i => LANE_X[i] * spread;
  const ballRadius = () => (flat ? BALL_RADIUS * FLAT_BALL_SCALE * spread : BALL_RADIUS);
  let ballY = 1.2;
  let tap = null; // last tap, used up by the next frame

  function fitCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    const distance = cameraDistance(aspect, FLAT_FOV, FLAT_HALF_WIDTH, FLAT_MIN_DISTANCE);
    camera.aspect = aspect;
    // Use the width of the screen: wider lanes, bigger balls and a bigger board.
    spread = laneSpread(aspect, FLAT_FOV, FLAT_HALF_WIDTH, FLAT_MIN_DISTANCE, FLAT_MAX_SPREAD);
    ballY = aspect < 1 ? 1.2 : 0.95;
    board.mesh.scale.setScalar(aspect < 1 ? 1 : 1.3);
    board.mesh.position.set(0, aspect < 1 ? 2.35 : 2.46, -3.2);
    balls.forEach((b, i) => {
      b.mesh.scale.setScalar(FLAT_BALL_SCALE * spread);
      if (b.mode === 'incoming' || b.mode === 'waiting') {
        b.mesh.position.x = laneX(i);
        b.mesh.position.y = ballY;
      }
    });
    camera.position.set(0, FLAT_CAMERA_Y, ARRIVE_Z + distance);
    camera.lookAt(0, aspect < 1 ? FLAT_LOOK_Y.portrait : FLAT_LOOK_Y.landscape, ARRIVE_Z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  function onTap(e) {
    e.preventDefault();
    // Some tablets stop the audio clock after a call or app switch; a tap wakes it.
    if (audio.ctx.state !== 'running') audio.ctx.resume();
    tap = { x: e.clientX, y: e.clientY };
  }
  // The game runs on the audio clock, so suspending it pauses everything.
  function onVisibility() {
    if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume();
  }
  function onKey(e) {
    if (e.key === 'Escape') leaveFlat();
  }

  // --- racket on the chosen hand --------------------------------------------
  const racket = await buildRacket(flat ? null : settings.hand);
  const grips = flat ? [] : [renderer.xr.getControllerGrip(0), renderer.xr.getControllerGrip(1)];
  const handedness = [null, null];
  let racketGrip = null;
  function attachRacket(grip) {
    racketGrip = grip;
    grip.add(racket.group);
    havePrev = false; // no swing segment across the switch
  }
  grips.forEach((grip, i) => {
    scene.add(grip);
    grip.addEventListener('connected', e => {
      handedness[i] = e.data.handedness;
      if (e.data.handedness === settings.hand) attachRacket(grip);
    });
  });

  // Flat mode: the racket appears at a tapped ball and swings once.
  const pivot = new THREE.Group();
  let swingStart = -1;
  if (flat) {
    // Handle down, head up, strings facing the court.
    racket.group.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2));
    pivot.add(racket.group);
    pivot.visible = false;
    scene.add(pivot);
  }
  function swingAt(position) {
    pivot.position.copy(position);
    pivot.position.y += racket.head.position.z * spread; // head centre at the ball
    pivot.position.z += ballRadius();
    pivot.scale.setScalar(spread);
    swingStart = audio.ctx.currentTime;
    pivot.visible = true;
  }
  function updateSwing(now) {
    if (!pivot.visible) return;
    const t = (now - swingStart) / FLAT_SWING_SECONDS;
    pivot.rotation.x = 0.15 - 0.9 * t;
    if (t >= 1) pivot.visible = false;
  }

  // --- balls ---------------------------------------------------------------------
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 16);
  // mode: idle | incoming | waiting (practice) | flying (correct hit) | falling (wrong hit)
  const balls = LANE_X.map(() => {
    // Own material per ball, so a hit ball can change colour.
    const mesh = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ color: BALL_COLOR, roughness: 0.8 }));
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false }));
    // VR: above the ball. Flat: on the ball, so the number itself is tapped.
    label.position.set(0, flat ? 0 : BALL_RADIUS + 0.1, 0);
    if (flat) mesh.scale.setScalar(FLAT_BALL_SCALE);
    label.renderOrder = 2;
    mesh.add(label);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, label, value: 0, mode: 'idle', velocity: new THREE.Vector3(), prev: new THREE.Vector3() };
  });

  function setBallValue(ball, value) {
    ball.value = value;
    ball.mesh.material.color.setHex(BALL_COLOR);
    ball.mesh.material.emissive.setHex(0x000000);
    if (ball.label.material.map) ball.label.material.map.dispose();
    ball.label.material.map = numberTexture(value, flat);
    ball.label.material.needsUpdate = true;
    if (flat) {
      ball.label.scale.set(0.6 / FLAT_BALL_SCALE, 0.3 / FLAT_BALL_SCALE, 1);
      return;
    }
    const wide = formatNumber(value).length > 4;
    ball.label.scale.set(wide ? 0.5 : 0.36, wide ? 0.25 : 0.18, 1);
  }

  function hideBall(b) {
    b.mode = 'idle';
    b.mesh.visible = false;
  }

  // Expanding green ring when a ball is hit correctly.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 32),
    new THREE.MeshBasicMaterial({ color: GOOD_COLOR, transparent: true, side: THREE.DoubleSide }));
  ring.visible = false;
  scene.add(ring);
  let ringStart = -1;
  function burst(position) {
    ring.position.copy(position);
    ring.lookAt(viewer().position);
    ringStart = audio.ctx.currentTime;
    ring.visible = true;
  }

  // Pieces of a burst ball (wrong answer).
  const pieceGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const pieces = Array.from({ length: 12 }, () => {
    const mesh = new THREE.Mesh(pieceGeo, new THREE.MeshStandardMaterial({ color: BAD_COLOR, roughness: 0.8, transparent: true }));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, velocity: new THREE.Vector3() };
  });
  let burstStart = -1;
  function burstBall(position) {
    burstStart = audio.ctx.currentTime;
    pieces.forEach((p, i) => {
      const angle = (i / pieces.length) * Math.PI * 2;
      p.mesh.position.copy(position);
      p.mesh.scale.setScalar(flat ? 1.5 * spread : 1);
      p.mesh.material.opacity = 1;
      p.velocity.set(Math.cos(angle) * 1.6, 1.5 + Math.random() * 1.5, Math.sin(angle) * 1.6);
      p.mesh.visible = true;
    });
  }
  function updatePieces(now, dt) {
    if (burstStart < 0) return;
    const t = now - burstStart;
    for (const p of pieces) {
      p.velocity.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      if (p.mesh.position.y < 0.035) { p.mesh.position.y = 0.035; p.velocity.set(0, 0, 0); }
      p.mesh.material.opacity = Math.max(0, 1 - t / 0.9);
      p.mesh.visible = t < 0.9;
    }
    if (t >= 0.9) burstStart = -1;
  }

  // --- layout relative to the player's head height ---------------------------------
  function layout() {
    if (flat) return; // see fitCamera
    const head = new THREE.Vector3();
    renderer.xr.getCamera().getWorldPosition(head);
    if (head.y > 0.5) ballY = head.y - BALL_DROP_BELOW_HEAD;
    board.mesh.position.set(0, ballY + 1.15, -3.2);
    againButton.position.set(-0.4, ballY - 0.05, -0.55);
    backButton.position.set(0.4, ballY - 0.05, -0.55);
  }

  // --- game state -----------------------------------------------------------------
  let phase = 'wait'; // wait | round | practice | end
  let round, current, practice, practiceItem, practiceNextAt, armedAt = 0;
  let shownTaskId = null;

  function showEndButtons(visible) {
    if (flat) overlay.end.hidden = !visible;
    else againButton.visible = backButton.visible = visible;
  }

  function startRound() {
    layout();
    round = createRound(settings, Math.random,
      debugSeconds ? { lengthBeats: Math.round(debugSeconds * bpm / 60) } : {});
    current = null;
    shownTaskId = null;
    phase = 'round';
    for (const b of balls) hideBall(b);
    showEndButtons(false);
    board.draw({ title: 'Rechentraining', main: 'Los geht’s!', footer: 'Punkte: 0' });
    audio.startMusic(bpm);
  }

  function startChallenge(c) {
    current = {
      ...c,
      arriveTime: audio.timeOfBeat(c.arriveBeat),
      showTime: audio.timeOfBeat(c.showBeat),
      decided: false,
    };
    c.choices.forEach((value, i) => {
      const b = balls[i];
      setBallValue(b, value);
      b.mode = 'incoming';
      b.mesh.visible = false;
      b.mesh.position.set(laneX(i), ballY, START_Z);
    });
    audio.say(taskKeys(c.task), current.showTime);
  }

  function finishRound() {
    audio.stopMusic();
    if (round.wrong().length) {
      phase = 'practice';
      practice = createPractice(round.wrong(), settings, Math.random);
      board.draw({ title: 'Übung', main: 'Nochmals in Ruhe' });
      nextPractice(audio.ctx.currentTime + 2);
    } else {
      showEnd();
    }
  }

  function nextPractice(at) {
    practiceItem = null;
    practiceNextAt = at;
  }

  function showPracticeItem() {
    practiceItem = practice.next();
    if (!practiceItem) return showEnd();
    practiceItem.decided = false;
    armedAt = audio.ctx.currentTime + ARM_SECONDS;
    board.draw({ title: 'Übung – ohne Zeitdruck', main: practiceItem.task.text });
    audio.say(taskKeys(practiceItem.task));
    practiceItem.choices.forEach((value, i) => {
      const b = balls[i];
      setBallValue(b, value);
      b.mode = 'waiting';
      b.mesh.visible = true;
      b.mesh.position.set(laneX(i), ballY, ARRIVE_Z - 0.2);
    });
  }

  function showEnd() {
    phase = 'end';
    for (const b of balls) hideBall(b);
    const wrong = round.wrong();
    const lines = wrong.slice(0, 5).map(t => `${t.text} = ${formatNumber(t.answer)}`);
    if (wrong.length > 5) lines.push(`… und ${wrong.length - 5} weitere`);
    if (!wrong.length) lines.push('Alles richtig – super!');
    board.draw({ title: 'Geschafft!', main: `Punkte: ${round.score()}`, lines });
    showEndButtons(true);
    armedAt = audio.ctx.currentTime + ARM_SECONDS;
  }

  // --- hits --------------------------------------------------------------------------

  // Segment the racket head travelled since the last frame.
  const faceQuat = new THREE.Quaternion();
  function racketSwing(dt) {
    if (!racketGrip) return null;
    racket.head.getWorldPosition(head);
    let swing = null;
    if (havePrev && dt > 0) {
      // The strings face along the head's local X axis.
      const normal = new THREE.Vector3(1, 0, 0).applyQuaternion(racket.head.getWorldQuaternion(faceQuat));
      const velocity = head.clone().sub(prevHead).divideScalar(dt);
      swing = { from: prevHead.clone(), to: head.clone(), velocity, normal };
    }
    prevHead.copy(head);
    havePrev = true;
    return swing;
  }

  // Flat mode: the last tap, as a swing towards the court (see hitIndex).
  function takeTap() {
    if (!tap) return null;
    const swing = { tap, velocity: new THREE.Vector3(0, 0, -6), normal: new THREE.Vector3() };
    tap = null;
    return swing;
  }

  // Screen position of a ball and how far around it a tap counts.
  function tapTarget(b) {
    const p = b.mesh.position.clone().project(camera);
    const w = window.innerWidth, h = window.innerHeight;
    const depth = camera.position.distanceTo(b.mesh.position);
    const radius = ballRadius() * h / (2 * Math.tan((FLAT_FOV / 2) * Math.PI / 180) * depth);
    return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, r: Math.max(TAP_REACH_PX, radius * 1.4) };
  }

  function hitIndex(swing, candidates) {
    if (flat) {
      const targets = candidates.map(b => (b ? tapTarget(b) : null));
      const i = pickTap(swing.tap.x, swing.tap.y, targets);
      if (i >= 0) {
        // Tapping left of the centre sends the ball to the right, and vice versa.
        const side = Math.max(-1, Math.min(1, (targets[i].x - swing.tap.x) / targets[i].r));
        swing.normal.set(side * 0.35, 0.25, -1).normalize();
      }
      return i;
    }
    return pickHit(swing.from, swing.to,
      candidates.map(b => (b ? { center: b.mesh.position, prevCenter: b.prev, radius: HIT_RADIUS } : null)));
  }

  // The ball bounces off the racket face: its direction follows how the
  // racket is held and swung. ballVel: the ball's velocity before the hit.
  // A wrong ball turns red, is not hit away, falls straight down and bursts.
  function hitBall(b, swing, ballVel, correct) {
    if (flat) swingAt(b.mesh.position);
    if (correct) {
      b.mode = 'flying';
      b.flyUntil = audio.ctx.currentTime + FLY_SECONDS;
      b.velocity.copy(bounceVelocity(ballVel, swing.velocity, swing.normal));
      b.mesh.material.color.setHex(GOOD_COLOR);
      b.mesh.material.emissive.setHex(0x1a5a2a);
      burst(b.mesh.position);
    } else {
      b.mode = 'falling';
      b.velocity.set(0, 0, 0);
      b.mesh.material.color.setHex(BAD_COLOR);
      b.mesh.material.emissive.setHex(0x5a1a12);
    }
  }

  // --- per frame ------------------------------------------------------------------------
  function updateRound(now, swing) {
    if (!current) {
      if (balls.some(b => b.mode !== 'idle')) return;
      const c = round.nextChallenge(audio.beatNow() + 0.5);
      if (!c) return finishRound();
      startChallenge(c);
    }

    if (current.task.id !== shownTaskId && now >= current.showTime) {
      shownTaskId = current.task.id;
      board.draw({ main: current.task.text, footer: `Punkte: ${round.score()}` });
    }

    for (const b of balls) {
      if (b.mode !== 'incoming') continue;
      const z = ARRIVE_Z + SPEED * (now - current.arriveTime);
      b.mesh.position.z = z;
      b.mesh.visible = z >= START_Z;
      if (z > GONE_Z) hideBall(b);
    }

    if (!current.decided && swing) {
      const i = hitIndex(swing, balls.map(b =>
        // Within the racket's reach in VR; anywhere in sight when tapping.
        (b.mode === 'incoming' && (flat ? b.mesh.visible : b.mesh.position.z >= HITTABLE_FROM_Z) ? b : null)));
      if (i >= 0) {
        current.decided = true;
        const correct = round.answer(current.task.id, balls[i].value);
        hitBall(balls[i], swing, new THREE.Vector3(0, 0, SPEED), correct);
        // A tap can come early: do not make the child wait for the other balls.
        if (flat) for (const b of balls) if (b.mode === 'incoming') hideBall(b);
        audio.sfx(correct ? 'hit' : 'wrong');
        board.draw({ main: current.task.text, footer: `Punkte: ${round.score()}` });
      }
    }

    const incoming = balls.some(b => b.mode === 'incoming');
    if (!incoming) {
      if (!current.decided) {
        round.answer(current.task.id, null);
        audio.sfx('miss');
      }
      current = null; // the next task starts once all balls are gone
    }
  }

  function updatePractice(now, swing) {
    if (!practiceItem) {
      if (now >= practiceNextAt && !balls.some(b => b.mode !== 'idle')) showPracticeItem();
      return;
    }
    balls.forEach((b, i) => {
      if (b.mode === 'waiting') b.mesh.position.y = ballY + Math.sin(now * 2 + i) * 0.03;
    });
    if (practiceItem.decided || !swing || now < armedAt) return;
    const i = hitIndex(swing, balls.map(b => (b.mode === 'waiting' ? b : null)));
    if (i < 0) return;
    practiceItem.decided = true;
    const { correct, solution } = practice.answer(balls[i].value);
    for (const b of balls) if (b.mode === 'waiting' && b !== balls[i]) hideBall(b);
    if (correct) {
      hitBall(balls[i], swing, new THREE.Vector3(), true);
      audio.sfx('hit');
      nextPractice(now + 1.5);
    } else {
      hitBall(balls[i], swing, new THREE.Vector3(), false);
      audio.sfx('wrong');
      board.draw({ title: 'Die Lösung ist', main: `${practiceItem.task.text} = ${formatNumber(solution)}` });
      const end = audio.say([SOLUTION_KEY, ...numberKeys(solution)], now + 0.4);
      nextPractice(Math.max(now + 3, end + 1));
    }
  }

  function updateEnd(now, swing) {
    if (flat || !swing || now < armedAt) return; // flat mode has page buttons
    const targets = [againButton, backButton].map(b => ({ center: b.position, radius: BUTTON_RADIUS + RACKET_RADIUS }));
    const i = pickHit(swing.from, swing.to, targets);
    if (i === 0) { audio.sfx('pop'); startRound(); }
    if (i === 1) { audio.sfx('pop'); session.end(); }
  }

  function updateFlyingBalls(now, dt) {
    for (const b of balls) {
      if (b.mode === 'falling') {
        b.velocity.y -= 9.8 * dt;
        b.mesh.position.addScaledVector(b.velocity, dt);
        if (b.mesh.position.y <= ballRadius()) {
          burstBall(b.mesh.position);
          audio.sfx('burst');
          hideBall(b);
        }
        continue;
      }
      if (b.mode !== 'flying') continue;
      b.velocity.y -= 9.8 * dt;
      b.mesh.position.addScaledVector(b.velocity, dt);
      // Bounce on the ground, losing some speed.
      if (b.mesh.position.y < ballRadius() && b.velocity.y < 0) {
        b.mesh.position.y = ballRadius();
        b.velocity.y *= -0.6;
        b.velocity.x *= 0.8;
        b.velocity.z *= 0.8;
      }
      if (now > b.flyUntil) hideBall(b);
    }
  }

  // --- session -----------------------------------------------------------------------------
  const ended = flat ? flatEnded
    : new Promise(resolve => session.addEventListener('end', resolve, { once: true }));
  try {
    if (flat) {
      fitCamera();
      window.addEventListener('resize', fitCamera);
      window.addEventListener('keydown', onKey);
      document.addEventListener('visibilitychange', onVisibility);
      renderer.domElement.addEventListener('pointerdown', onTap);
      overlay.leave.addEventListener('click', () => leaveFlat());
      overlay.back.addEventListener('click', () => leaveFlat());
      overlay.again.addEventListener('click', () => { audio.sfx('pop'); startRound(); });
    } else {
      await renderer.xr.setSession(session);
    }
    const startedAt = audio.ctx.currentTime;
    let lastTime = startedAt;

    function frame() {
      const now = audio.ctx.currentTime;
      const dt = Math.min(0.1, now - lastTime);
      lastTime = now;

      // No controller for the chosen hand: use the other one.
      if (!flat && !racketGrip && now > startedAt + 1.5) {
        const other = handedness.findIndex(h => h !== null);
        if (other >= 0) attachRacket(grips[other]);
      }

      for (const b of balls) b.prev.copy(b.mesh.position);
      const swing = flat ? takeTap() : racketSwing(dt);
      if (phase === 'wait') {
        if (now > startedAt + SETTLE_SECONDS) startRound();
      } else if (phase === 'round') updateRound(now, swing);
      else if (phase === 'practice') updatePractice(now, swing);
      else updateEnd(now, swing);
      updateFlyingBalls(now, dt);
      updatePieces(now, dt);
      updateSwing(now);

      if (ring.visible) {
        const t = now - ringStart;
        ring.scale.setScalar(1 + t * 8);
        ring.material.opacity = Math.max(0, 1 - t * 2.5);
        if (t > 0.4) ring.visible = false;
      }
      renderer.render(scene, camera);
    }

    board.draw({ main: '…' });
    layout();
    renderer.setAnimationLoop(frame);

    // Debug handle for testing in the emulator.
    window.__game = { get phase() { return phase; }, get round() { return round; }, get current() { return current; },
      balls, tapTarget, racketHead: racket.head, get practiceItem() { return practiceItem; } };

    await ended;
  } finally {
    // Also runs when starting failed, so the canvas never covers the start page.
    renderer.setAnimationLoop(null);
    audio.stopMusic();
    if (flat) {
      window.removeEventListener('resize', fitCamera);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVisibility);
      overlay.root.remove();
    }
    renderer.dispose();
    renderer.domElement.remove();
    delete window.__game;
  }
}
