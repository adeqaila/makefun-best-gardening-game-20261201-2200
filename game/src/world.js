// The game's rules and state, with no drawing and no browser in it: the beds and
// plots, the tools, the day and season clock, the weather, the seed and harvest
// inventories, the coins and the goal. step() advances one fixed step; apply()
// is one click (or key press) on a plot; endDay() grows what was watered.
// Nothing here allocates after createWorld returns.

import { BEDS, CROPS, DAYS_PER_SEASON, DAY_SECONDS, ECONOMY, SEASONS, SEASON_GROWTH, TOOLS } from './config.js';

export const WEATHERS = ['sunny', 'cloudy', 'rainy'];
export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_SEASON = 16;
export const EVENT_OVER = 32;
export const EVENT_DENIED = 64;

const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

function plotIndex(row, col) {
  return row * BEDS.cols + col;
}

export function plotRect(row, col) {
  return {
    x: BEDS.x + col * (BEDS.plotW + BEDS.gapX),
    y: BEDS.y + row * (BEDS.plotH + BEDS.gapY),
    width: BEDS.plotW,
    height: BEDS.plotH,
  };
}

/** Which plot, if any, holds the point (in field coordinates). */
export function plotAt(x, y) {
  for (let row = 0; row < BEDS.rows; row += 1) {
    for (let col = 0; col < BEDS.cols; col += 1) {
      const r = plotRect(row, col);
      if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return { row, col };
    }
  }
  return null;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < BEDS.rows * BEDS.cols; index += 1) {
    plots.push({ tilled: false, crop: -1, stage: 0, growth: 0, water: 0, ready: false, sparkle: 0 });
  }
  const seeds = CROPS.map(() => ECONOMY.startSeeds);
  const basket = CROPS.map(() => 0);
  const state = {
    plots, seeds, basket,
    coins: ECONOMY.startCoins,
    earned: 0,
    harvested: 0,
    planted: 0,
    watered: 0,
    day: 1,
    dayTime: 0,
    season: 0,
    weather: 'sunny',
    weatherDays: 0,
    tool: TOOLS.HOE,
    seedSel: 0,
    score: 0,
    over: false,
    message: '',
    messageTime: 0,
  };

  function seasonName() {
    return SEASONS[state.season];
  }

  function pickWeather() {
    const roll = random();
    state.weather = roll < 0.55 ? 'sunny' : roll < 0.8 ? 'cloudy' : 'rainy';
    if (state.weather === 'rainy') {
      for (const plot of plots) if (plot.crop >= 0) plot.water = 2;
    }
  }

  function reset() {
    for (const plot of plots) {
      plot.tilled = false;
      plot.crop = -1;
      plot.stage = 0;
      plot.growth = 0;
      plot.water = 0;
      plot.ready = false;
      plot.sparkle = 0;
    }
    for (let i = 0; i < CROPS.length; i += 1) {
      seeds[i] = ECONOMY.startSeeds;
      basket[i] = 0;
    }
    state.coins = ECONOMY.startCoins;
    state.earned = 0;
    state.harvested = 0;
    state.planted = 0;
    state.watered = 0;
    state.day = 1;
    state.dayTime = 0;
    state.season = 0;
    state.tool = TOOLS.HOE;
    state.seedSel = 0;
    state.score = 0;
    state.over = false;
    state.message = '';
    state.messageTime = 0;
    pickWeather();
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3;
  }

  function growthNeeded(crop) {
    return CROPS[crop].days;
  }

  /** Grow every watered crop one step at the end of the day. Returns events. */
  function endDay() {
    let events = EVENT_DAY;
    const mult = SEASON_GROWTH[state.season];
    for (const plot of plots) {
      if (plot.crop < 0 || plot.ready) continue;
      if (plot.water > 0) {
        plot.water -= 1;
        plot.growth += mult;
        if (plot.growth >= growthNeeded(plot.crop)) {
          plot.ready = true;
          plot.stage = 3;
        } else {
          plot.stage = plot.growth >= growthNeeded(plot.crop) * 0.66 ? 2 : 1;
        }
      }
    }
    state.day += 1;
    state.dayTime = 0;
    if (state.day > TOTAL_DAYS) {
      state.day = TOTAL_DAYS;
      state.over = true;
      state.score = state.earned + state.harvested * 2;
      return events | EVENT_OVER;
    }
    if ((state.day - 1) % DAYS_PER_SEASON === 0) {
      state.season += 1;
      events |= EVENT_SEASON;
      say(`${seasonName()} has come to the garden.`);
    }
    pickWeather();
    if (state.weather === 'rainy') say('Rain waters every crop for free.');
    return events;
  }

  /**
   * One click on a plot with the current tool. Returns events; EVENT_DENIED when
   * the tool cannot do anything there (with a message saying why).
   */
  function apply(row, col) {
    const plot = plots[plotIndex(row, col)];
    let events = 0;
    if (state.tool === TOOLS.HOE) {
      if (plot.crop >= 0) {
        say('Something already grows here.');
        return EVENT_DENIED;
      }
      if (plot.tilled) {
        say('Already tilled — plant a seed here.');
        return EVENT_DENIED;
      }
      plot.tilled = true;
      return 0;
    }
    if (state.tool === TOOLS.SEED) {
      if (!plot.tilled) {
        say('Till the soil first (hoe).');
        return EVENT_DENIED;
      }
      if (plot.crop >= 0) {
        say('Something already grows here.');
        return EVENT_DENIED;
      }
      if (seeds[state.seedSel] <= 0) {
        say(`No ${CROPS[state.seedSel].name} seeds left — buy more below.`);
        return EVENT_DENIED;
      }
      seeds[state.seedSel] -= 1;
      plot.crop = state.seedSel;
      plot.stage = 0;
      plot.growth = 0;
      plot.water = 0;
      plot.ready = false;
      state.planted += 1;
      return EVENT_PLANT;
    }
    if (state.tool === TOOLS.CAN) {
      if (plot.crop < 0) {
        say('Water a planted crop, not bare soil.');
        return EVENT_DENIED;
      }
      if (plot.ready) {
        say('Ready to harvest — pick it!');
        return EVENT_DENIED;
      }
      if (plot.water >= 2) {
        say('Soaked enough for today.');
        return EVENT_DENIED;
      }
      plot.water = 2;
      plot.sparkle = 0.6;
      state.watered += 1;
      return EVENT_WATER;
    }
    // Harvest tool.
    if (plot.crop < 0 || !plot.ready) {
      say(plot.crop < 0 ? 'Nothing to harvest here.' : 'Not ripe yet — water it and wait.');
      return EVENT_DENIED;
    }
    basket[plot.crop] += 1;
    state.harvested += 1;
    plot.crop = -1;
    plot.stage = 0;
    plot.growth = 0;
    plot.water = 0;
    plot.ready = false;
    plot.tilled = true;
    return EVENT_HARVEST;
  }

  /** Buy one seed of the selected kind. Returns true when it worked. */
  function buySeed(index) {
    const cost = CROPS[index].seedCost;
    if (state.coins < cost) {
      say('Not enough coins for that seed.');
      return false;
    }
    state.coins -= cost;
    seeds[index] += 1;
    return true;
  }

  /** Sell the whole harvest basket. Returns the coins earned. */
  function sellAll() {
    let total = 0;
    let count = 0;
    for (let i = 0; i < CROPS.length; i += 1) {
      total += basket[i] * CROPS[i].sell;
      count += basket[i];
      basket[i] = 0;
    }
    if (count === 0) {
      say('The basket is empty — harvest something first.');
      return 0;
    }
    state.coins += total;
    state.earned += total;
    state.score = state.earned + state.harvested * 2;
    say(`Sold ${count} crops for ${total} coins.`);
    return total;
  }

  function basketCount() {
    let total = 0;
    for (let i = 0; i < CROPS.length; i += 1) total += basket[i];
    return total;
  }

  /** One fixed step: the day clock, sparkles, and the message timer. */
  function step(dt) {
    let events = 0;
    if (state.over) return events;
    if (state.messageTime > 0) state.messageTime = Math.max(0, state.messageTime - dt);
    for (const plot of plots) if (plot.sparkle > 0) plot.sparkle = Math.max(0, plot.sparkle - dt);
    state.dayTime += dt;
    // A 1e-9 slack: 1440 additions of 1/60 land a hair under 24 in binary.
    if (state.dayTime + 1e-9 >= DAY_SECONDS) events |= endDay();
    return events;
  }

  reset();
  return { state, reset, step, apply, buySeed, sellAll, basketCount, endDay, seasonName };
}
