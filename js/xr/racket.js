// The tennis racket with the hand that holds it.
import * as THREE from 'three';
import { loadHand } from './hand.js';

// The racket is held like in a real handshake grip: the handle runs along the
// grip space's -Z axis (the axis of a held rod) through the fist at the origin.
export async function buildRacket(handedness = 'right') {
  const group = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xe24a3b, roughness: 0.5 });
  const along = (mesh, z) => { mesh.rotation.x = Math.PI / 2; mesh.position.z = z; group.add(mesh); };

  // Handle from z +0.07 (butt end just behind the fist) to z -0.13.
  along(new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.2, 12),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 })), -0.03);
  along(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.015, 12), frameMat), 0.075);
  // Throat: two arms in a V from the handle to the head, like a real racket.
  for (const side of [1, -1]) {
    const from = new THREE.Vector3(0, 0, -0.13);
    const to = new THREE.Vector3(0, side * 0.055, -0.266);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, from.distanceTo(to), 8), frameMat);
    arm.position.copy(from).add(to).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    group.add(arm);
  }

  // Oval head, longer along the handle (local X of the ring becomes -Z after the turn).
  const head = new THREE.Group();
  head.position.z = -0.415;
  const oval = [1.4, 1, 1];
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.011, 8, 40), frameMat);
  rim.scale.set(...oval);
  rim.rotation.y = Math.PI / 2; // strings face sideways (along X), like a forehand
  head.add(rim);
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.117, 40), new THREE.MeshBasicMaterial({
    map: stringTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false,
  }));
  strings.scale.set(...oval);
  strings.rotation.y = Math.PI / 2;
  head.add(strings);
  group.add(head);

  if (!handedness) return { group, head }; // browser mode: racket without a hand
  try {
    group.add(await buildHand(handedness));
  } catch (e) {
    // Without the hand model (e.g. offline on the very first start) show a simple glove.
    console.warn('hand model not loaded', e);
    group.add(buildGlove());
  }
  return { group, head };
}

// String bed: a grid of main and cross strings on a transparent background.
function stringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 3;
  for (let i = 8; i < 256; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// How the hand sits on the handle (tuned with hand-test.html).
export const HAND_POSE = { roll: 0, shiftZ: 0 };

async function buildHand(handedness) {
  const { object, handleCenter } = await loadHand(handedness);
  const holder = new THREE.Group();
  object.position.copy(handleCenter).negate();
  object.position.z += HAND_POSE.shiftZ;
  holder.add(object);
  holder.rotation.z = HAND_POSE.roll;
  return holder;
}

// Fallback: a simple cartoon glove closed around the handle.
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

