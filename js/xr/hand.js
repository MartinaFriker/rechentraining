// A realistic hand holding the racket handle.
// Model: "generic-hand" from the WebXR Input Profiles (MIT License, Amazon),
// loaded from jsDelivr. Its joints are independent bones (as for hand
// tracking), so a fist is posed by placing every joint along a curl.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = 'https://cdn.jsdelivr.net/npm/@webxr-input-profiles/assets@1.0.20/dist/profiles/generic-hand/';
export const HAND_URLS = { left: BASE + 'left.glb', right: BASE + 'right.glb' };

const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const CHAIN = ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'];
// Fingers wrap around a circle of this radius (handle radius + half a finger).
export const WRAP_RADIUS = 0.028;
export const THUMB = { axis: [0, -1, 0], bend: [0.25, 0.45, 0.35] };
const SKIN = 0xe8b996;

// Rotate a chain of joints: joint i is rotated by the sum of bends up to i
// around `axis` through the first joint.
function curlChain(bones, bends, axis) {
  const start = bones.map(b => b.position.clone());
  const quats = bones.map(b => b.quaternion.clone());
  let angle = 0;
  for (let i = 1; i < bones.length; i++) {
    angle += bends[i - 1] ?? 0;
    const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    const seg = start[i].clone().sub(start[i - 1]).applyQuaternion(q);
    bones[i].position.copy(bones[i - 1].position).add(seg);
  }
  // Bone i moves the segment after joint i, which is turned by the bends up to and including i.
  angle = 0;
  for (let i = 0; i < bones.length; i++) {
    angle += bends[i] ?? 0;
    bones[i].quaternion.copy(new THREE.Quaternion().setFromAxisAngle(axis, angle).multiply(quats[i]));
  }
}

// Loads the hand for 'left' or 'right' and returns { object, handleCenter },
// where the handle runs along the hand's Z axis through handleCenter.
export async function loadHand(handedness) {
  const gltf = await new GLTFLoader().loadAsync(HAND_URLS[handedness]);
  const root = gltf.scene;
  const get = name => root.getObjectByName(name);
  const mesh = root.getObjectByProperty('isSkinnedMesh', true);
  mesh.material = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.65 });
  mesh.frustumCulled = false;

  // The palm faces the side the thumb is on.
  const palm = Math.sign(get('thumb-tip').position.x - get('index-finger-phalanx-proximal').position.x) || -1;
  // Bend towards the palm around the knuckle line (Z).
  const fingerAxis = new THREE.Vector3(0, 0, palm);

  // Each finger wraps around a circle that touches the palm at the knuckle:
  // segment i spans the angle 2·asin(L/2R); a joint bends by the mean of
  // the angles of the two segments it joins (the first by half its segment).
  for (const f of FINGERS) {
    const bones = CHAIN.map(j => get(`${f}-${j}`));
    const spans = bones.slice(1).map((b, i) => {
      const len = b.position.distanceTo(bones[i].position);
      return 2 * Math.asin(Math.min(1, len / (2 * WRAP_RADIUS)));
    });
    const bends = spans.map((a, i) => (i === 0 ? a / 2 : (spans[i - 1] + a) / 2));
    curlChain(bones, bends, fingerAxis);
  }
  const thumbAxis = new THREE.Vector3(...THUMB.axis).multiplyScalar(palm);
  curlChain(['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'].map(get),
    THUMB.bend, thumbAxis);

  // Handle centre: one wrap radius from the knuckles, on the palm side.
  const prox = FINGERS.map(f => get(`${f}-phalanx-proximal`).position);
  const center = prox.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(prox.length);
  center.x += palm * WRAP_RADIUS;
  return { object: root, handleCenter: center, palm };
}
