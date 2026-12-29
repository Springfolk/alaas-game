// The sun's two shadow maps drawn one at a time (phones: Engine.lazyShadows). three draws both cascades of its atlas
// whenever it draws one: two whole passes over the homestead's casters landed in a single frame. `shadow.only` = the
// cascade the next draw is for (0 near, 1 far; null: both): its half of the atlas is cleared and drawn, the other
// keeps its map with the matrix it was drawn by. three r186 internals (SunShadowNode.renderShadow): recheck on upgrade.
import * as THREE from 'three/webgpu';
import { vec4, positionGeometry } from 'three/tsl';
import { SunShadowNode } from 'three/addons/lights/SunShadowNode.js';

let wipe = null; // a flat quad at the far plane over the viewport: a pass can only clear a whole texture
function wiper() {
  const m = new THREE.MeshBasicNodeMaterial({ depthFunc: THREE.AlwaysDepth, depthWrite: true });
  m.name = 'shadow-wipe'; m.vertexNode = vec4(positionGeometry.xy, 1, 1);
  m.fog = false; m.lights = false; m.toneMapped = false;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  q.frustumCulled = false;
  return q;
}

export function drawApart() {
  const P = SunShadowNode.prototype, both = P.renderShadow;
  if (both.apart) return;
  const erase = (r, cam) => { const f = r.getRenderObjectFunction(); r.setRenderObjectFunction(null); try { r.render(wipe, cam); } finally { r.setRenderObjectFunction(f); } };
  (P.renderShadow = function (frame) {
    const { shadow, shadowMap: map, light } = this, i = shadow.only ?? null, { renderer: r, scene, camera } = frame; // (kept: the wipe's own render changes `frame`)
    shadow.only = null;
    if (i === null || !wipe) {
      both.call(this, frame);
      if (!wipe && shadow.apart) { wipe = wiper(); map.viewport.set(0, 0, 1, 1); erase(r, shadow.getCamera(0)); } // (its pipeline: built while loading; one corner texel, in the unread margin)
      return;
    }
    const j = 1 - i, m = shadow._matrices[j].clone(), d = shadow._cascadeData[j].clone();
    shadow.updateMatrices(light, camera);
    shadow._matrices[j].copy(m); shadow._cascadeData[j].copy(d);
    const w = shadow.mapSize.width, h = shadow.mapSize.height, v = shadow.getViewport(i), cam = shadow.getCamera(i), name = scene.name;
    r.autoClear = false;
    map.viewport.set(w * i, 0, w, h);
    erase(r, cam);
    map.viewport.set(w * v.x, map.height - h * (v.y + v.w), w * v.z, h * v.w);
    scene.name = 'Shadow Map [ one cascade ]';
    r.render(scene, cam);
    scene.name = name;
  }).apart = true;
}
