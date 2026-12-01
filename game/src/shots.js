// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the
// real rules forward from a fresh world, steered by a scripted gardener (till
// every bed, plant a mixed crop plan, water, end days), so each frame is what a
// real game looks like at that moment and the same seed always gives the same
// frame. The cover (play) shows beds at every growth stage, the watering can in
// hand, the seed and harvest inventory, and the season calendar — all at once.
import { CROPS, STEP, TOOLS } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// A mixed planting plan: every crop, spread so no two neighbours match.
const PLAN = [0, 1, 2, 3, 4, 5, 1, 3, 0, 5, 2, 4, 5, 0, 4, 1, 3, 2, 2, 4, 0, 5, 1, 3];

/** Till every plot, plant the plan, water everything once. */
function plantGarden(world) {
  plantPlots(world, [...Array(24).keys()]);
}

/** Till and plant only the plots in `indices` (two waves = mixed growth stages). */
function plantPlots(world, indices) {
  const { state } = world;
  state.tool = TOOLS.HOE;
  for (const index of indices) {
    const row = Math.floor(index / 6);
    const col = index % 6;
    world.apply(row, col);
  }
  state.tool = TOOLS.SEED;
  for (const index of indices) {
    const row = Math.floor(index / 6);
    const col = index % 6;
    state.seedSel = PLAN[index];
    // The plan needs more seeds than the starting pouch holds: top it up.
    if (state.seeds[PLAN[index]] <= 0) state.seeds[PLAN[index]] = 2;
    world.apply(row, col);
  }
  state.tool = TOOLS.CAN;
  for (const index of indices) {
    const row = Math.floor(index / 6);
    const col = index % 6;
    world.apply(row, col);
  }
}

/** Run the world forward `days` days, watering at each dawn. */
function runDays(world, days) {
  const { state } = world;
  for (let d = 0; d < days; d += 1) {
    state.tool = TOOLS.CAN;
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 6; col += 1) world.apply(row, col);
    }
    const steps = Math.ceil(24 / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.step(STEP) & EVENT_OVER) return;
    }
  }
}

/** Harvest every ripe crop, then replant the empty plots with the plan. */
function harvestAndReplant(world) {
  const { state } = world;
  state.tool = TOOLS.HARVEST;
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 6; col += 1) world.apply(row, col);
  }
  state.tool = TOOLS.SEED;
  for (let index = 0; index < 24; index += 1) {
    const row = Math.floor(index / 6);
    const col = index % 6;
    const plot = state.plots[index];
    if (plot.crop < 0 && plot.tilled) {
      state.seedSel = PLAN[(index + 3) % PLAN.length];
      if (state.seeds[state.seedSel] <= 0) state.seeds[state.seedSel] = 2;
      world.apply(row, col);
    }
  }
  state.tool = TOOLS.CAN;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names are the title scene.
 */
export function stageShot(name, world) {
  const { state } = world;
  world.reset();
  let out;
  if (name === 'play') {
    // Day 5 of spring, planted in two waves: the first wave ripe or nearly so,
    // the second wave sprouting and growing — every stage on screen at once.
    plantPlots(world, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    runDays(world, 2);
    plantPlots(world, [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
    runDays(world, 1);
    state.tool = TOOLS.CAN;
    out = { screen: SCREEN_PLAY, best: 0 };
  } else if (name === 'harvest') {
    // Day 15, mid-summer: a full basket, coins earned, second planting growing.
    plantGarden(world);
    runDays(world, 5);
    harvestAndReplant(world);
    runDays(world, 3);
    world.sellAll();
    state.tool = TOOLS.HARVEST;
    out = { screen: SCREEN_PLAY, best: 0 };
  } else if (name === 'end') {
    // The full 28 days, played through: the season-end summary.
    plantGarden(world);
    runDays(world, 6);
    harvestAndReplant(world);
    runDays(world, 6);
    harvestAndReplant(world);
    runDays(world, 6);
    harvestAndReplant(world);
    runDays(world, 10);
    if (!state.over) {
      while (!state.over) world.step(STEP);
    }
    world.sellAll();
    state.tool = TOOLS.CAN;
    out = { screen: SCREEN_OVER, best: state.score };
  } else {
    // Title: a garden already half-grown behind the panel.
    plantGarden(world);
    runDays(world, 2);
    state.tool = TOOLS.CAN;
    out = { screen: SCREEN_TITLE, best: 0 };
  }
  // A staged frame shows no toast and a mid-day clock, never a message or a
  // day about to end.
  state.message = '';
  state.messageTime = 0;
  if (!state.over) state.dayTime = 12;
  return out;
}
