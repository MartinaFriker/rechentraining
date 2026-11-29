// The VR game: tennis court, racket, numbered balls, task board.
// Timing is driven by the audio clock (audio.ctx.currentTime), so balls
// arrive exactly on the beat of the generated music.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
import {
  BPM, FLIGHT_SECONDS, BALL_RADIUS, RACKET_RADIUS, LANE_X, ARRIVE_Z, BALL_DROP_BELOW_HEAD,
} from '../config.js';
import { createRound, createPractice } from '../round.js';
import { taskKeys, numberKeys, SOLUTION_KEY } from '../numberwords.js';
import { formatNumber } from '../tasks.js';
import { pickHit, bounceVelocity } from './hit.js';

const START_Z = ARRIVE_Z - 8; // where balls appear
const SPEED = (ARRIVE_Z - START_Z) / FLIGHT_SECONDS; // metres per second towards the player
const GONE_Z = 0.6; // balls behind the player are removed
const HITTABLE_FROM_Z = ARRIVE_Z - 1.6; // balls can be hit once they are this close
const HIT_RADIUS = BALL_RADIUS + RACKET_RADIUS;
const BUTTON_RADIUS = 0.16;
const SETTLE_SECONDS = 0.6; // wait for a stable head pose before the first round
const ARM_SECONDS = 0.8; // practice balls and end buttons react only after this delay
const FLY_SECONDS = 2; // a hit ball is removed after this time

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

function numberTexture(n) {
  const text = formatNumber(n);
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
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

function buildEnvironment(scene) {
  scene.background = new THREE.Color(0xa9dcf3);
  scene.fog = new THREE.Fog(0xa9dcf3, 18, 45);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a7a50, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 8, 2);
  scene.add(sun);

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: 0x5aa463 }));
  grass.rotation.x = -Math.PI / 2;
  scene.add(grass);

  const court = new THREE.Mesh(new THREE.PlaneGeometry(9, 22), new THREE.MeshLambertMaterial({ color: 0x2f7f8f }));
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
  line(0.08, 22, -4.5, -8); line(0.08, 22, 4.5, -8);
  line(9, 0.08, 0, 3); line(9, 0.08, 0, -19); line(9, 0.08, 0, -8);
  line(0.06, 11, 0, -8);

  // Net in the middle of the court.
  const net = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 0.9),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  net.position.set(0, 0.45, -8);
  scene.add(net);
  const tape = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.03), lineMat);
  tape.position.set(0, 0.9, -8);
  scene.add(tape);

  // Low hedges around the court.
  const hedgeMat = new THREE.MeshLambertMaterial({ color: 0x2f6e3a });
  for (const [w, d, x, z] of [[14, 0.6, 0, -21], [0.6, 26, -7, -8], [0.6, 26, 7, -8]]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), hedgeMat);
    h.position.set(x, 0.6, z);
    scene.add(h);
  }
}

// The racket is held like in a real handshake grip: the handle runs along the
// grip space's -Z axis (the axis of a held rod) through the fist at the origin.
function buildRacket() {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe24a3b, roughness: 0.5 });
  const along = (mesh, z) => { mesh.rotation.x = Math.PI / 2; mesh.position.z = z; group.add(mesh); };

  // Handle from z +0.07 (butt end just behind the fist) to z -0.13.
  along(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 })), -0.03);
  along(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 12), frameMat), 0.075);
  along(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.015, 0.12, 8), frameMat), -0.19);

  const head = new THREE.Group();
  head.position.z = -0.4;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 8, 32), frameMat);
  rim.scale.set(1, 1.25, 1);
  rim.rotation.y = Math.PI / 2; // strings face sideways (along X), like a forehand
  head.add(rim);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.125, 24),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
  strings.scale.set(1, 1.25, 1);
  strings.rotation.y = Math.PI / 2;
  head.add(strings);
  group.add(head);

  group.add(buildGlove());
  return { group, head };
}

// A simple cartoon glove closed around the handle (same for both hands).
function buildGlove() {
  const glove = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.8 });
  const fist = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
  fist.scale.set(0.04, 0.045, 0.055);
  glove.add(fist);
  // Four fingers wrapped around the handle.
  for (const z of [-0.036, -0.012, 0.012, 0.036]) {
    const finger = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.012, 8, 20), mat);
    finger.position.z = z;
    glove.add(finger);
  }
  // Thumb lying on top of the handle.
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.04, 4, 8), mat);
  thumb.rotation.x = Math.PI / 2;
  thumb.position.set(0, 0.035, -0.03);
  glove.add(thumb);
  // Cuff towards the wrist.
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 0.04, 16), mat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = 0.075;
  cuff.position.y = -0.005;
  glove.add(cuff);
  return glove;
}

function buildBoard(scene) {
  const canvas = makeCanvas(1024, 512);
  const tex = canvasTexture(canvas);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: tex }));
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
      fitFont(g, main, 940, 170);
      g.fillText(main, 512, lines.length ? 170 : 260);
    }
    if (lines.length) {
      const size = lines.length > 5 ? 36 : 44;
      g.font = `600 ${size}px system-ui, sans-serif`;
      lines.forEach((l, i) => g.fillText(l, 512, 260 + i * (size + 8)));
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

// The XR session is requested by the start page directly from the tap.
export async function startGame(settings, audio, session) {
  const params = new URLSearchParams(location.search);
  const debugSeconds = Number(params.get('debugRound')) || 0;
  const bpm = BPM[settings.tempo];

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType('local-floor');
  renderer.domElement.className = 'xr-canvas';
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 100);
  buildEnvironment(scene);
  const board = buildBoard(scene);
  const againButton = buildButton(scene, 'Nochmals', 0x4caf7a);
  const backButton = buildButton(scene, 'Zurück zur Auswahl', 0x6a8fd6);

  const prevHead = new THREE.Vector3();
  const head = new THREE.Vector3();
  let havePrev = false;

  // --- racket on the chosen hand --------------------------------------------
  const racket = buildRacket();
  const grips = [renderer.xr.getControllerGrip(0), renderer.xr.getControllerGrip(1)];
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

  // --- balls ---------------------------------------------------------------------
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 24, 16);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xd8e84a, roughness: 0.8 });
  // mode: idle | incoming | waiting (practice) | flying (after a hit)
  const balls = LANE_X.map(() => {
    const mesh = new THREE.Mesh(ballGeo, ballMat);
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false }));
    label.position.set(0, BALL_RADIUS + 0.1, 0);
    label.renderOrder = 2;
    mesh.add(label);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, label, value: 0, mode: 'idle', velocity: new THREE.Vector3(), prev: new THREE.Vector3() };
  });

  function setBallValue(ball, value) {
    ball.value = value;
    if (ball.label.material.map) ball.label.material.map.dispose();
    ball.label.material.map = numberTexture(value);
    ball.label.material.needsUpdate = true;
    const wide = formatNumber(value).length > 4;
    ball.label.scale.set(wide ? 0.5 : 0.36, wide ? 0.25 : 0.18, 1);
  }

  function hideBall(b) {
    b.mode = 'idle';
    b.mesh.visible = false;
  }

  // Expanding ring when a ball is hit correctly.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }));
  ring.visible = false;
  scene.add(ring);
  let ringStart = -1;
  function burst(position) {
    ring.position.copy(position);
    ring.lookAt(renderer.xr.getCamera().position);
    ringStart = audio.ctx.currentTime;
    ring.visible = true;
  }

  // --- layout relative to the player's head height ---------------------------------
  let ballY = 1.2;
  function layout() {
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

  function startRound() {
    layout();
    round = createRound(settings, Math.random,
      debugSeconds ? { lengthBeats: Math.round(debugSeconds * bpm / 60) } : {});
    current = null;
    shownTaskId = null;
    phase = 'round';
    for (const b of balls) hideBall(b);
    againButton.visible = backButton.visible = false;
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
      b.mesh.position.set(LANE_X[i], ballY, START_Z);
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
      b.mesh.position.set(LANE_X[i], ballY, ARRIVE_Z - 0.2);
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
    againButton.visible = backButton.visible = true;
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

  function hitIndex(swing, candidates) {
    return pickHit(swing.from, swing.to,
      candidates.map(b => (b ? { center: b.mesh.position, prevCenter: b.prev, radius: HIT_RADIUS } : null)));
  }

  // The ball bounces off the racket face: its direction follows how the
  // racket is held and swung. ballVel: the ball's velocity before the hit.
  function hitBall(b, swing, ballVel, correct) {
    b.mode = 'flying';
    b.flyUntil = audio.ctx.currentTime + FLY_SECONDS;
    b.velocity.copy(bounceVelocity(ballVel, swing.velocity, swing.normal));
    if (correct) burst(b.mesh.position);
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
        (b.mode === 'incoming' && b.mesh.position.z >= HITTABLE_FROM_Z ? b : null)));
      if (i >= 0) {
        current.decided = true;
        const correct = round.answer(current.task.id, balls[i].value);
        hitBall(balls[i], swing, new THREE.Vector3(0, 0, SPEED), correct);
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
    if (!swing || now < armedAt) return;
    const targets = [againButton, backButton].map(b => ({ center: b.position, radius: BUTTON_RADIUS + RACKET_RADIUS }));
    const i = pickHit(swing.from, swing.to, targets);
    if (i === 0) { audio.sfx('pop'); startRound(); }
    if (i === 1) { audio.sfx('pop'); session.end(); }
  }

  function updateFlyingBalls(now, dt) {
    for (const b of balls) {
      if (b.mode !== 'flying') continue;
      b.velocity.y -= 9.8 * dt;
      b.mesh.position.addScaledVector(b.velocity, dt);
      // Bounce on the ground, losing some speed.
      if (b.mesh.position.y < BALL_RADIUS && b.velocity.y < 0) {
        b.mesh.position.y = BALL_RADIUS;
        b.velocity.y *= -0.6;
        b.velocity.x *= 0.8;
        b.velocity.z *= 0.8;
      }
      if (now > b.flyUntil) hideBall(b);
    }
  }

  // --- session -----------------------------------------------------------------------------
  const ended = new Promise(resolve => session.addEventListener('end', resolve, { once: true }));
  try {
    await renderer.xr.setSession(session);
    const startedAt = audio.ctx.currentTime;
    let lastTime = startedAt;

    function frame() {
      const now = audio.ctx.currentTime;
      const dt = Math.min(0.1, now - lastTime);
      lastTime = now;

      // No controller for the chosen hand: use the other one.
      if (!racketGrip && now > startedAt + 1.5) {
        const other = handedness.findIndex(h => h !== null);
        if (other >= 0) attachRacket(grips[other]);
      }

      for (const b of balls) b.prev.copy(b.mesh.position);
      const swing = racketSwing(dt);
      if (phase === 'wait') {
        if (now > startedAt + SETTLE_SECONDS) startRound();
      } else if (phase === 'round') updateRound(now, swing);
      else if (phase === 'practice') updatePractice(now, swing);
      else updateEnd(now, swing);
      updateFlyingBalls(now, dt);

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
      balls, racketHead: racket.head, get practiceItem() { return practiceItem; } };

    await ended;
  } finally {
    // Also runs when starting failed, so the canvas never covers the start page.
    renderer.setAnimationLoop(null);
    audio.stopMusic();
    renderer.dispose();
    renderer.domElement.remove();
    delete window.__game;
  }
}
