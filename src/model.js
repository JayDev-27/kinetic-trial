export const TRIAL_COUNT = 12;
export const WINDOW_MS = 120;
const LANES = [.15, .29, .43, .57, .71, .85];

function generator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

export function createTrials(seed, w, h, duration, moving) {
  const random = generator(seed);
  const radius = Math.max(15, Math.min(25, w * .037));
  const margin = radius + 5;
  function shuffle(values) {
    const result = [...values];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  const paths = shuffle([false, true].flatMap(reverse => LANES.map(lane => ({ lane, reverse }))));
  return paths.map(({ lane, reverse }) => {
      const left = margin;
      const right = w - margin;
      const start = reverse ? right : left;
      const end = reverse ? left : right;
      const x = moving ? start : w * (.2 + random() * .6);
      return {
        duration,
        radius,
        from: { x, y: h * lane },
        to: { x: moving ? end : x, y: h * lane }
      };
    });
}

export function targetAt(trial, time) {
  const fraction = Math.min(1, Math.max(0, time / trial.duration));
  return {
    x: trial.from.x + (trial.to.x - trial.from.x) * fraction,
    y: trial.from.y + (trial.to.y - trial.from.y) * fraction
  };
}

export function trailAt(trial, time) {
  return { from: targetAt(trial, time - WINDOW_MS), to: targetAt(trial, time) };
}

export function score(trial, input) {
  if (!input) return { outcome: 'timeout', exactDistance: null, trailDistance: null };
  const { from, to } = trailAt(trial, input.time);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const projection = lengthSquared ? ((input.x - from.x) * dx + (input.y - from.y) * dy) / lengthSquared : 0;
  const t = Math.max(0, Math.min(1, projection));
  const exactDistance = Math.hypot(input.x - to.x, input.y - to.y);
  const trailDistance = Math.hypot(input.x - (from.x + dx * t), input.y - (from.y + dy * t));
  const outcome = exactDistance <= trial.radius ? 'exact' : trailDistance <= trial.radius ? 'trail' : 'miss';
  return { outcome, exactDistance, trailDistance };
}

export function summarize(records) {
  const counts = { exact: 0, trail: 0, miss: 0, timeout: 0 };
  for (const record of records) counts[record.outcome]++;
  return { ...counts, swept: counts.exact + counts.trail, total: records.length };
}

export function exampleRun() {
  const width = 800;
  const height = 360;
  const duration = 2400;
  const seed = 28029;
  const trials = createTrials(seed, width, height, duration, true);
  const records = trials.map((trial, index) => {
    const time = 430 + index * 91;
    const behind = targetAt(trial, time - 115);
    const atClick = targetAt(trial, time);
    let point = atClick;
    if ([0, 4, 9].includes(index)) point = behind;
    if ([6, 10].includes(index)) point = { ...atClick, y: atClick.y + trial.radius + 13 };
    const input = index === 11 ? null : { ...point, time, pointerType: 'example' };
    return { trial, input, ...score(trial, input) };
  });
  return { version: 1, source: 'example', seed, width, height, duration, motion: 'moving', windowMs: WINDOW_MS, records };
}
