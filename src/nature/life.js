// The living alaas: birds in the sky and on the lake, insects and falling leaves, midges, fluff and
// dust motes catching the sun, ripples, fish rises and water striders on the lake. Everything follows
// the shared wind (natureWind); a pair of white cranes in the far meadow, a woodpecker in the north forest; few draw calls; amounts follow the device tier. See src/nature/life/.
import { natureField, natureWind } from './grass.js';
import { lifeTier, lifeClock } from './life/common.js';
import { buildBirds } from './life/birds.js';
import { buildLakeFx } from './life/lakefx.js';
import { buildKytalyk } from './life/kytalyk.js';
import { buildWoodpecker } from './life/woodpecker.js';
import { buildBugs } from './life/bugs.js';
import { buildStartle } from './life/startle.js';
import { buildMotes } from './life/motes.js';

export default async function build(ctx, world) {
  const F = natureField(world), W = natureWind(world), K = lifeClock(world);
  const tier = lifeTier(world.engine);
  const water = buildLakeFx(ctx, world, { tier, W, K });
  const birds = await buildBirds(ctx, world, { tier, W, onWater: water.ring });
  const kytalyk = await buildKytalyk(ctx, world, { W, call: birds.call });
  const woodpecker = await buildWoodpecker(ctx, world, { W });
  const bugs = buildBugs(ctx, world, { tier, W, F, K });
  const startle = buildStartle(world, { K });
  const motes = buildMotes(ctx, world, { tier, W, F, K });
  world.life = { birds, kytalyk, woodpecker, water, bugs, startle, motes };
}
