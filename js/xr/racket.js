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

  try {
    group.add(await buildHand(handedness));
  } catch (e) {
    // Without the hand model (e.g. offline on the very first start) show a simple glove.
    console.warn('hand model not loaded', e);
    group.add(buildGlove());
  }
  return { group, head };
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

