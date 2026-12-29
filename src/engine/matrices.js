// The frame's world matrices (Engine.render), in place of scene.updateMatrixWorld(): a hidden branch is left out until it
// shows again, and a thing that has not moved, turned, scaled or changed parents is neither composed nor multiplied.
// Outside this pass three's own updateMatrixWorld / updateWorldMatrix work as ever (getWorldPosition on a hidden thing is right).
import { Object3D } from 'three/webgpu';

const own = Object3D.prototype.updateMatrixWorld;
const same = (c, p, q, s) => c[0] === p.x && c[1] === p.y && c[2] === p.z && c[3] === q._x && c[4] === q._y && c[5] === q._z && c[6] === q._w && c[7] === s.x && c[8] === s.y && c[9] === s.z;

export function worldMatrices(o, force = false) {
  if (!o.visible) { o._stale = true; return; }
  if (o._stale) { o._stale = false; force = true; }
  if (o.updateMatrixWorld !== own) { o.updateMatrixWorld(force); return; } // (cameras and other classes with their own)
  if (o._under !== o.parent) { o._under = o.parent; force = true; }
  if (o.matrixAutoUpdate) {
    const p = o.position, q = o.quaternion, s = o.scale, c = o._trs;
    if (!c || !same(c, p, q, s)) {
      const k = c || (o._trs = new Float64Array(10));
      k[0] = p.x; k[1] = p.y; k[2] = p.z; k[3] = q._x; k[4] = q._y; k[5] = q._z; k[6] = q._w; k[7] = s.x; k[8] = s.y; k[9] = s.z;
      o.updateMatrix();
    }
  }
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.matrixWorldAutoUpdate) { if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); else o.matrixWorld.copy(o.matrix); }
    o.matrixWorldNeedsUpdate = false; force = true;
  }
  const ch = o.children;
  for (let i = 0, n = ch.length; i < n; i++) worldMatrices(ch[i], force);
}
