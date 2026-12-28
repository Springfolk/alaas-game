// Instanced meshes that share a shader build. three builds the shader of every InstancedMesh anew (its material key
// holds the object's id: the instance matrices are wired into the build), so the strawberries alone cost ~40 builds
// of three shaders. Here the matrices are ordinary per-instance attributes of the geometry (`iM0`…`iM3`), read by
// one graph, so meshes with one material and one attribute layout share the build. InstancedMesh's API as far as the
// game uses it: setMatrixAt, instanceMatrix.needsUpdate, computeBoundingSphere/Box; the number drawn is `n` (`count`
// would bring three's key back). A mat's own positionNode runs after the instancing, as three does it.
import * as THREE from 'three/webgpu';
import { attribute, mat4, positionLocal, positionPrevious, normalLocal, transformNormal } from 'three/tsl';

const K = ['iM0', 'iM1', 'iM2', 'iM3'];
export const matrix = mat4(...K.map((k) => attribute(k, 'vec4')));
const setup = THREE.NodeMaterial.prototype.setupPosition;
THREE.NodeMaterial.prototype.setupPosition = function (builder) {
  if (builder.object.isInstances) {
    const M = matrix.toVar();
    positionLocal.assign(M.mul(positionLocal).xyz);
    if (builder.hasGeometryAttribute('normal')) normalLocal.assign(transformNormal(normalLocal, M));
    positionPrevious.assign(positionLocal); // (a moving instance's own velocity is left out)
  }
  return setup.call(this, builder);
};

const _m = new THREE.Matrix4(), _b = new THREE.Box3(), _s = new THREE.Sphere();
export class Instances extends THREE.Mesh {
  constructor(geometry, material, max) {
    const g = new THREE.InstancedBufferGeometry();
    for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
    g.setIndex(geometry.index);
    const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(max * 16), 16, 1).setUsage(THREE.DynamicDrawUsage);
    K.forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    super(g, material);
    this.isInstances = true;
    this.max = max; this.source = geometry; this.instanceMatrix = buf;
    this.n = max;
  }
  get n() { return this._n; }
  // (none drawn: one of no size, so the warm-up still draws the mesh)
  set n(v) { this._n = v; this.geometry.instanceCount = Math.max(1, v); if (!v) this.instanceMatrix.array.fill(0, 0, 16); }
  setMatrixAt(i, m) { m.toArray(this.instanceMatrix.array, i * 16); }
  getMatrixAt(i, m) { return m.fromArray(this.instanceMatrix.array, i * 16); }
  computeBoundingBox() {
    const src = this.source; if (!src.boundingBox) src.computeBoundingBox();
    const box = (this.boundingBox ||= new THREE.Box3()).makeEmpty();
    for (let i = 0; i < this._n; i++) box.union(_b.copy(src.boundingBox).applyMatrix4(this.getMatrixAt(i, _m)));
    this.geometry.boundingBox = box;
  }
  computeBoundingSphere() {
    const src = this.source; if (!src.boundingSphere) src.computeBoundingSphere();
    const sp = (this.boundingSphere ||= new THREE.Sphere()).makeEmpty();
    for (let i = 0; i < this._n; i++) sp.union(_s.copy(src.boundingSphere).applyMatrix4(this.getMatrixAt(i, _m)));
    this.geometry.boundingSphere = sp;
  }
  raycast() {} // (looked at through its interactable's own box)
}
