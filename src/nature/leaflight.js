// How thin green things take light (grass, flowers, tree foliage, far trees): matte, and let through. The sun on the
// face turned to it is reflected; on the far face what passes through the leaf shows (greener), under the same shadow
// and cloud as the sun itself, so nothing is lit where the sun does not reach. No mirror-like glint from the sun:
// three's lobe goes to full white at grazing angles, which turned leaves and petals before a low sun white.
import * as THREE from 'three/webgpu';
import { vec3, normalView, diffuseContribution, BRDF_Lambert, specularColor, specularColorBlended, specularF90 } from 'three/tsl';

class LeafLighting extends THREE.PhysicalLightingModel {
  constructor(through, sky) { super(); this.through = through; this.sky = sky; }
  direct({ lightDirection, lightColor, reflectedLight }) {
    const nl = normalView.dot(lightDirection);
    reflectedLight.directDiffuse.addAssign(nl.clamp().add(nl.negate().clamp().mul(this.through)).mul(lightColor).mul(BRDF_Lambert({ diffuseColor: diffuseContribution })));
  }
  // `sky`: a leaf stands in the open sky's light on both faces, and passes some of the far one's on
  indirect(builder) {
    super.indirect(builder);
    if (this.sky) builder.context.reflectedLight.indirectDiffuse.mulAssign(this.sky);
  }
}
// through: share of the sun's light that shows on the far face, by colour; sky: the sky light's gain
export class LeafMaterial extends THREE.MeshStandardNodeMaterial {
  static get type() { return 'LeafMaterial'; }
  constructor({ through = vec3(0.42, 0.56, 0.22), sky = null, ...o } = {}) { super(o); this.through = through; this.sky = sky; }
  setupLightingModel() { return new LeafLighting(this.through, this.sky); }
  setupSpecular() {
    specularColor.assign(vec3(0.025));
    specularColorBlended.assign(vec3(0.025));
    specularF90.assign(0.12);
  }
}
