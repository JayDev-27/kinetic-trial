import './style.css';
import { TRIAL_COUNT, WINDOW_MS, createTrials, exampleRun, score, summarize, targetAt, trailAt } from './model.js';

const get = id => document.getElementById(id);
const {
  board, target, overlay, counter, cancel, start, demo, mode, pace, results, metrics, trial, time,
  outcome, trail, jump
} = Object.fromEntries([
  'board', 'target', 'overlay', 'counter', 'cancel', 'start', 'demo', 'mode', 'pace', 'results',
  'metrics', 'trial', 'time', 'outcome', 'trail', 'jump'
].map(id => [id, get(id)]));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const outcomeLabels = { exact: 'Exact hit', trail: 'Swept-only hit', miss: 'Miss under both rules', timeout: 'No input' };

let run = null;
let report = null;
let frame = 0;
let transition = 0;

if (reducedMotion.matches) mode.value = 'still';

function setControls(active) {
  for (const control of [start, demo, mode, pace]) control.disabled = active;
  cancel.hidden = !active;
  board.classList.toggle('active', active);
}

function setStationNote(message) {
  get('station-note').textContent = message;
}

function place(element, point, radius, width, height) {
  element.style.left = `${point.x / width * 100}%`;
  element.style.top = `${point.y / height * 100}%`;
  element.style.width = `${radius * 2 / width * 100}%`;
  element.style.height = `${radius * 2 / height * 100}%`;
}

function presentTrial() {
  if (!run) return;
  const index = run.records.length;
  const current = run.trials[index];
  counter.textContent = `${index + 1} / ${TRIAL_COUNT}`;
  setStationNote(`Trial ${index + 1} of ${TRIAL_COUNT} is ready.`);
  // Start timing in the frame that first displays the target.
  frame = requestAnimationFrame(now => {
    if (!run) return;
    run.startedAt = now;
    target.hidden = false;
    renderTrial(now, current);
  });
}

function renderTrial(now, current) {
  const elapsed = now - run.startedAt;
  if (elapsed >= current.duration) {
    recordTrial(null);
    return;
  }
  place(target, targetAt(current, elapsed), current.radius, run.width, run.height);
  frame = requestAnimationFrame(next => renderTrial(next, current));
}

function recordTrial(input) {
  cancelAnimationFrame(frame);
  target.hidden = true;
  const current = run.trials[run.records.length];
  run.records.push({ trial: current, input, ...score(current, input) });
  run.startedAt = null;

  if (run.records.length === TRIAL_COUNT) {
    const { trials, startedAt, ...completed } = run;
    run = null;
    overlay.hidden = false;
    setControls(false);
    setStationNote('Run complete.');
    showReport(completed);
    return;
  }
  setStationNote(input ? 'Input recorded.' : 'Time expired.');
  transition = setTimeout(presentTrial, 280);
}

function stopRun(message) {
  if (!run) return;
  run = null;
  cancelAnimationFrame(frame);
  clearTimeout(transition);
  target.hidden = true;
  overlay.hidden = false;
  counter.textContent = `0 / ${TRIAL_COUNT}`;
  setControls(false);
  results.hidden = report === null;
  setStationNote(message);
}

start.addEventListener('click', () => {
  const { width, height } = board.getBoundingClientRect();
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  const duration = Number(pace.value);
  const motion = mode.value;
  run = {
    version: 1, source: 'recorded', seed, width, height, duration, motion, windowMs: WINDOW_MS,
    trials: createTrials(seed, width, height, duration, motion === 'moving'),
    records: [], startedAt: null
  };
  results.hidden = true;
  overlay.hidden = true;
  setControls(true);
  const bounds = board.getBoundingClientRect();
  if (bounds.top < 0 || bounds.bottom > innerHeight) board.scrollIntoView({ block: 'center', behavior: 'instant' });
  cancel.focus({ preventScroll: true });
  presentTrial();
});

board.addEventListener('pointerdown', event => {
  if (!run || run.startedAt === null || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  const { left, top, width, height } = board.getBoundingClientRect();
  const current = run.trials[run.records.length];
  const eventTime = event.timeStamp;
  const now = performance.now();
  const clockTime = eventTime > 0 && eventTime <= now ? eventTime : now;
  const elapsed = clockTime - run.startedAt;
  if (elapsed < 0) return;
  if (elapsed >= current.duration) {
    recordTrial(null);
    return;
  }
  const x = (event.clientX - left) / width * run.width;
  const y = (event.clientY - top) / height * run.height;
  recordTrial({ x, y, time: elapsed, pointerType: event.pointerType || 'unknown' });
});

new ResizeObserver(() => {
  if (!run) return;
  const { width, height } = board.getBoundingClientRect();
  if (Math.abs(width - run.width) > 1 || Math.abs(height - run.height) > 1) {
    stopRun('The target field changed size. Start a new run.');
  }
}).observe(board);

cancel.addEventListener('click', () => {
  stopRun('Run canceled. Ready for a new run.');
  start.focus({ preventScroll: true });
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && run) cancel.click();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopRun('The tab was hidden. Start a new run.');
});

function metric(title, value, detail, accent = false) {
  const card = document.createElement('div');
  card.className = accent ? 'metric accent' : 'metric';
  const label = document.createElement('span');
  label.textContent = title;
  const number = document.createElement('strong');
  number.textContent = value;
  const note = document.createElement('span');
  note.textContent = detail;
  card.append(label, number, note);
  return card;
}

function showReport(data) {
  report = data;
  get('run-label').textContent = data.source === 'example'
    ? 'SIMULATED EXAMPLE'
    : `RECORDED RUN · ${data.motion.toUpperCase()} TARGETS`;
  const counts = summarize(data.records);
  metrics.replaceChildren(
    metric('Exact hits', `${counts.exact} / ${counts.total}`, 'Under the target at click time'),
    metric('Swept hits', `${counts.swept} / ${counts.total}`, `Includes ${counts.trail} swept-only`, true),
    metric('Non-hits', `${counts.miss + counts.timeout} / ${counts.total}`,
      `${counts.miss} outside both · ${counts.timeout} timed out`)
  );
  trial.replaceChildren(...data.records.map((record, index) => {
    return new Option(`Trial ${index + 1} · ${outcomeLabels[record.outcome]}`, index);
  }));
  get('run-strip').replaceChildren(...data.records.map((record, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(index + 1).padStart(2, '0');
    button.dataset.outcome = record.outcome;
    button.setAttribute('aria-label', 'Replay trial ' + (index + 1) + ', ' + outcomeLabels[record.outcome]);
    button.addEventListener('click', () => {
      trial.value = String(index);
      selectTrial();
    });
    return button;
  }));
  const changed = data.records.findIndex(record => record.outcome === 'trail');
  trial.value = changed < 0 ? 0 : changed;
  const replayBoard = get('replay-board');
  replayBoard.style.aspectRatio = `${data.width} / ${data.height}`;
  results.hidden = false;
  selectTrial();
  get('results-title').focus();
}

function selectTrial() {
  for (const [index, button] of [...get('run-strip').children].entries()) {
    button.setAttribute('aria-pressed', String(index === Number(trial.value)));
  }
  const record = report.records[Number(trial.value)];
  time.max = record.trial.duration;
  outcome.textContent = outcomeLabels[record.outcome];
  outcome.dataset.outcome = record.outcome;
  get('trial-note').textContent = {
    exact: 'The click was inside the target when it was recorded.',
    trail: 'The click missed the current target but landed inside its recent path.',
    miss: 'The click landed outside both hit areas.',
    timeout: 'The target reached the deadline without a click.'
  }[record.outcome];
  const details = record.input ? [
    ['Input time', `${Math.round(record.input.time)} ms`],
    ['From target center', `${record.exactDistance.toFixed(1)} CSS px`],
    ['From swept centerline', `${record.trailDistance.toFixed(1)} CSS px`],
    ['Hitbox radius', `${record.trial.radius.toFixed(1)} CSS px`]
  ] : [['Deadline', `${record.trial.duration} ms`]];
  get('trial-detail').replaceChildren(...details.flatMap(([key, value]) => {
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = key;
    definition.textContent = value;
    return [term, definition];
  }));
  setReplayMoment();
}

function setReplayMoment() {
  const record = report.records[Number(trial.value)];
  time.value = Math.round(record.input?.time ?? record.trial.duration);
  renderReplay();
}

function renderReplay() {
  const record = report.records[Number(trial.value)];
  const { width, height } = report;
  const moment = Number(time.value);
  const { from, to } = trailAt(record.trial, moment);
  get('time-value').textContent = `${moment} ms`;
  place(get('replay-target'), to, record.trial.radius, width, height);
  trail.style.left = `${(Math.min(from.x, to.x) - record.trial.radius) / width * 100}%`;
  trail.style.top = `${(to.y - record.trial.radius) / height * 100}%`;
  trail.style.width = `${(Math.abs(to.x - from.x) + 2 * record.trial.radius) / width * 100}%`;
  trail.style.height = `${2 * record.trial.radius / height * 100}%`;
  const mark = get('click-mark');
  mark.hidden = !record.input;
  if (record.input) {
    mark.style.left = `${record.input.x / width * 100}%`;
    mark.style.top = `${record.input.y / height * 100}%`;
    mark.classList.toggle('at-input', moment === Math.round(record.input.time));
  }
}

demo.addEventListener('click', () => showReport(exampleRun()));
trial.addEventListener('change', selectTrial);
time.addEventListener('input', renderReplay);
jump.addEventListener('click', setReplayMoment);
get('export').addEventListener('click', () => {
  const file = new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `kinetic-trial-${report.source}-${report.seed}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

async function enhanceDiagram() {
  if (reducedMotion.matches) return;
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    const { mountDiagram } = await import('./diagram.js');
    if (!reducedMotion.matches) mountDiagram(get('diagram'), get('diagram-canvas'), reducedMotion, canvas, context);
  } catch {
    // The inline schematic remains available.
  }
}
void enhanceDiagram();
