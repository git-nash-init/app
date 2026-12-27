import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { periodFor, REGIONS } from '../../src/domain/regions';
import { taxed } from './rates.js';
import { driveAway } from './car.js';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

// --- Rates: the app's own table, so the site can never disagree with it ----------------

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const LOCALE = { US: 'en-US', GB: 'en-GB', CA: 'en-CA', IN: 'en-IN' };
const LONG = { mi: 'miles', km: 'kilometres' };
let region = 'US';

const money = (value, digits, code = region) =>
  new Intl.NumberFormat(LOCALE[code], { style: 'currency', currency: REGIONS[code].currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
/** India has no official rate, so visitors type their own; the 10 it starts with is only an example. */
const ownRate = $('#own-rate');
const typedRate = () => {
  const value = Number(ownRate.value.replace(',', '.'));
  return Number.isFinite(value) && value > 0 ? value : 0;
};
const current = (code) => (REGIONS[code].schedule ? periodFor(REGIONS[code].schedule, today) : { from: null, tiers: [{ upTo: null, rate: typedRate() }] });
const coins = (rate, code) => `${Math.round(rate * 1000) / 10}${code === 'GB' ? 'p' : '¢'}`;

const slider = $('#distance');
const shown = { value: 0 };
function calculate(animated = true) {
  const { distanceUnit, rateName } = REGIONS[region];
  const { tiers, from } = current(region);
  const distance = Number(slider.value);
  $('#distance-out').textContent = `${distance.toLocaleString(LOCALE[region])} ${LONG[distanceUnit]}`;
  slider.setAttribute('aria-valuetext', $('#distance-out').textContent);
  const per = distanceUnit === 'mi' ? 'mile' : 'kilometre';
  ownRate.closest('.own-rate').hidden = from !== null;
  $('#elsewhere').hidden = from === null;
  $('#result-label').textContent = from ? 'Deduction' : 'At your rate';
  const since = from && new Date(`${from}T00:00:00`).toLocaleDateString(LOCALE[region], { year: 'numeric', month: 'long', day: 'numeric' });
  $('#rate-note').textContent =
    !from
      ? 'India has no official rate for self-employed people. ₹10 is only an example. In the app you can also use the work share of your real fuel and upkeep bills.'
      : tiers.length > 1
      ? `${coins(tiers[0].rate, region)} per ${per} for the first ${tiers[0].upTo.toLocaleString(LOCALE[region])}, then ${coins(tiers[1].rate, region)}. ${rateName} from ${since}.`
      : `${coins(tiers[0].rate, region)} per ${per}, ${rateName} from ${since}.`;
  gsap.to(shown, {
    value: taxed(tiers, distance),
    duration: animated ? 0.5 : 0,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => ($('#deduction').textContent = money(shown.value, 0)),
  });
}
slider.addEventListener('input', () => calculate());
ownRate.addEventListener('input', () => {
  calculate();
  meter(driven);
});
$$('input[name=region]').forEach((input) =>
  input.addEventListener('change', () => {
    region = input.value;
    calculate();
    meter(driven, true);
  })
);

// --- The trip meter along the bottom -----------------------------------------------------

const DIGITS = 4;
const odometer = $('#odometer');
const wheels = Array.from({ length: DIGITS }, (_, i) => {
  const digit = document.createElement('span');
  digit.className = i === DIGITS - 1 ? 'digit tenth' : 'digit';
  const strip = document.createElement('span');
  for (let n = 0; n <= 10; n++) strip.append(Object.assign(document.createElement('b'), { textContent: n % 10 }));
  digit.append(strip);
  strip.style.display = 'block';
  odometer.append(digit);
  return strip;
});
/** Miles this page is worth from top to bottom. */
const JOURNEY = 118.4;
let driven = 0;
let lastMoney = '';
function meter(miles) {
  driven = miles;
  const { distanceUnit } = REGIONS[region];
  const distance = distanceUnit === 'km' ? miles * 1.609344 : miles;
  let carry = distance * 10;
  for (let i = DIGITS - 1; i >= 0; i--) {
    // A wheel only turns while the one to its right goes from 9 to 0, as in a real odometer.
    const digit = i === DIGITS - 1 ? carry % 10 : (Math.floor(carry) % 10) + Math.max(0, (carry % 1) * 10 - 9);
    wheels[i].style.transform = `translateY(${(-digit / 11) * 100}%)`;
    carry = i === DIGITS - 1 ? Math.floor(carry / 10) + (carry % 10) / 10 : carry / 10;
  }
  const text = money(taxed(current(region).tiers, distance), 2);
  if (text !== lastMoney) $('#earned').textContent = lastMoney = text;
  $('#meter-unit').textContent = distanceUnit;
}

// --- The drive -----------------------------------------------------------------------------

function supports3d() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !location.search.includes('3d') });
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

function reveal() {
  const words = $$('.headline .line > span');
  gsap.from(words, { yPercent: 105, duration: 0.95, ease: 'power4.out', stagger: 0.12, delay: 0.1 });
  gsap.from('.plate', { y: 26, opacity: 0, duration: 0.7, ease: 'power3.out', delay: 0.5 });
}

/** Panels arrive like signs lowered from a gantry, and leave the same way. */
function panels() {
  $$('.panel').forEach((panel) => {
    const phone = panel.querySelector('.phone');
    const parts = panel.querySelectorAll('h2, p, .tags, .regions, .slider, .own-rate, input[type=range]');
    gsap
      .timeline({ scrollTrigger: { trigger: panel.closest('.chapter'), start: 'top 40%', end: 'bottom 45%', toggleActions: 'play reverse play reverse' } })
      .fromTo(panel, { yPercent: 18, rotation: panel.closest('.right') ? 2.4 : -2.4, autoAlpha: 0 }, { yPercent: 0, rotation: 0, autoAlpha: 1, duration: 0.6, ease: 'back.out(1.5)' })
      .from(parts, { y: 18, opacity: 0, duration: 0.38, stagger: 0.05, ease: 'power2.out' }, 0.14)
      .from(phone ?? {}, phone ? { yPercent: 14, rotation: 5, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' } : {}, 0.2);
  });
}

function highlightNav() {
  // At the end of the road the meter and the menu make way for the footer.
  ScrollTrigger.create({ trigger: '.end', start: 'top 72%', end: 'bottom -100%', toggleClass: { targets: root, className: 'arrived' } });
  $$('.top nav a[href^="#"]').forEach((link) => {
    ScrollTrigger.create({
      trigger: link.getAttribute('href'),
      start: 'top 45%',
      end: 'bottom 45%',
      onToggle: ({ isActive }) => (isActive ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current')),
    });
  });
}

async function drive() {
  const [{ createWorld, STOPS, LENGTH }] = await Promise.all([import('./world.js'), document.fonts.load('900 40px Overpass'), document.fonts.load('400 40px Overpass')]);
  const small = matchMedia('(max-width: 860px)').matches;
  const world = createWorld($('#world'), {
    small,
    markerRate: current('US').tiers[0].rate,
    money: (value) => money(value, 2, 'US'),
    signs: ['US', 'GB', 'CA'].map((code) => ({
      name: REGIONS[code].name,
      rate: coins(current(code).tiers[0].rate, code),
      unit: REGIONS[code].distanceUnit === 'mi' ? 'per mile' : 'per km',
    })),
  });
  const { state } = world;

  // Maps the scroll position to a place on the road, chapter by chapter, whatever their height.
  let keys = [];
  function measure() {
    const view = innerHeight;
    keys = [];
    let end = 0;
    for (const chapter of $$('.chapter')) {
      const stop = STOPS[chapter.dataset.stop];
      const top = chapter.offsetTop, bottom = top + chapter.offsetHeight;
      // The panel sits on one side, so the picture moves over to the other.
      const shift = small ? 0 : chapter.id === 'start' ? 0.17 : chapter.classList.contains('right') ? -0.2 : 0.2;
      const rise = chapter.id === 'start' ? (small ? 0.2 : 0.05) : small ? -0.22 : 0;
      if (Array.isArray(stop)) {
        keys.push({ y: top - view * 0.35, s: stop[0], shift, rise, id: chapter.id }, { y: bottom - view, s: stop[1], shift, rise, id: chapter.id });
      } else {
        keys.push({ y: 0, s: stop, shift, rise, id: chapter.id }, { y: view * 0.35, s: stop + 14, shift, rise, id: chapter.id });
      }
      end = bottom - view;
    }
    keys[keys.length - 1].y = end;
  }
  const between = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a || 1)));
  function place(y) {
    let i = 0;
    while (i < keys.length - 2 && y > keys[i + 1].y) i++;
    const a = keys[i], b = keys[i + 1];
    const k = between(y, a.y, b.y);
    const soft = k * k * (3 - 2 * k);
    const s = a.s + (b.s - a.s) * k;
    state.speed = (s - state.s) * 60;
    state.s = s;
    state.shift = a.shift + (b.shift - a.shift) * soft;
    state.rise = a.rise + (b.rise - a.rise) * soft;
    const pair = (id) => keys.filter((key) => key.id === id);
    const [r0, r1] = pair('receipts'), [t0, t1] = pair('reports'), [, h1] = pair('private');
    state.receipts = between(y, r0.y, r1.y);
    state.report = between(y, t0.y + (t1.y - t0.y) * 0.25, t1.y);
    state.parked = between(y, h1.y - innerHeight * 0.3, h1.y);
    meter(((s - STOPS.start) / (LENGTH - 9.2 - STOPS.start)) * JOURNEY);
  }

  // The car follows the scrollbar with a little weight. Frames are drawn only while it moves.
  const position = { y: scrollY };
  let dirty = true, last = 0, idle = 0;
  const glide = gsap.quickTo(position, 'y', { duration: 0.55, ease: 'power3', onUpdate: () => (dirty = true) });
  measure();
  place(scrollY);
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: () => glide(Math.min(scrollY, keys[keys.length - 1].y)) });
  ScrollTrigger.addEventListener('refresh', () => {
    measure();
    world.resize();
    dirty = true;
  });

  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const px = gsap.quickTo(state, 'pointerX', { duration: 0.9, ease: 'power3', onUpdate: () => (dirty = true) });
    const py = gsap.quickTo(state, 'pointerY', { duration: 0.9, ease: 'power3', onUpdate: () => (dirty = true) });
    addEventListener('pointermove', (event) => {
      px((event.clientX / innerWidth) * 2 - 1);
      py((event.clientY / innerHeight) * 2 - 1);
    }, { passive: true });
  }

  // First view: the car rolls in from behind the camera.
  const intro = { offset: scrollY < 10 ? -44 : 0 };
  if (intro.offset) gsap.to(intro, { offset: 0, duration: 2.2, ease: 'power3.out', onUpdate: () => (dirty = true) });

  gsap.ticker.add((time) => {
    if (document.hidden || (!dirty && !state.speed)) {
      last = 0;
      return;
    }
    // Nothing of the road is visible once the footer covers it.
    if (scrollY > keys[keys.length - 1].y + innerHeight) return;
    const ms = last ? (time - last) * 1000 : 16;
    last = time;
    idle = dirty ? 0 : idle + 1;
    dirty = false;
    place(position.y);
    if (idle > 1) state.speed = 0;
    if (intro.offset) state.s += intro.offset;
    world.render();
    world.pace(ms);
    root.classList.toggle('night', world.night());
  });

  world.render();
  root.classList.add('is-3d');
  root.classList.remove('flat');
  if (location.search.includes('3d')) window.__world = world;
  ScrollTrigger.refresh();
  addEventListener('load', () => ScrollTrigger.refresh());
}

function flat() {
  root.classList.add('flat');
  root.classList.remove('is-3d');
}

calculate(false);
meter(0);
highlightNav();
if (supports3d()) {
  root.classList.add('is-3d');
  reveal();
  panels();
  drive().catch((error) => {
    console.warn('The 3D road could not start; showing the drawn version.', error);
    ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
    gsap.set('.panel, .panel *', { clearProps: 'all' });
    flat();
  });
} else {
  flat();
}
driveAway('.lane .car', '.end');
