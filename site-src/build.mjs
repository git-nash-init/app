import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import * as esbuild from 'esbuild';

/** Builds ../site (what Vercel serves) from this folder and the app's own rates and artwork. */
const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const out = join(root, 'site');
const read = (path) => readFileSync(path, 'utf8');

async function loadRates() {
  const { outputFiles } = await esbuild.build({ entryPoints: [join(root, 'src/domain/regions.ts')], bundle: true, format: 'esm', write: false });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
}

const LOCALE = { US: 'en-US', GB: 'en-GB', CA: 'en-CA' };
const longDate = (iso, locale) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The rate in force on the day the rates were checked, and any announced for later. */
function rateRows({ REGIONS, periodFor, RATES_REVIEWED_ON }) {
  return ['US', 'GB', 'CA']
    .flatMap((code) => {
      const { name, schedule, authority } = REGIONS[code];
      const live = periodFor(schedule, RATES_REVIEWED_ON);
      return schedule.periods
        .filter((period) => period.from >= live.from)
        .map(({ from, tiers }) => {
          const coin = (rate) => `${Math.round(rate * 1000) / 10}${code === 'GB' ? 'p' : '¢'}`;
          const unit = schedule.unit === 'mi' ? 'mile' : 'km';
          const text =
            tiers.length > 1
              ? `${coin(tiers[0].rate)} per ${unit} for the first ${tiers[0].upTo.toLocaleString('en-US')} ${schedule.unit === 'mi' ? 'miles' : 'km'}, then ${coin(tiers[1].rate)}`
              : `${coin(tiers[0].rate)} per ${unit}`;
          return `<tr><td>${name} (${authority})</td><td>${longDate(from, LOCALE[code])}</td><td>${text}</td></tr>`;
        });
    })
    .join('\n              ');
}

async function build() {
  const rates = await loadRates();
  const art = (name) => read(join(root, `assets/illustrations/${name}.svg`)).trim();
  const inner = (svg) => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '');
  const wheel = inner(art('carWheel'));
  const car = `<svg class="car" viewBox="0 0 300 145" aria-hidden="true">${inner(art('carBody'))}${[72, 232].map((x) => `<g transform="translate(${x} 113)"><g class="wheel">${wheel}</g></g>`).join('')}</svg>`;
  const reporter = read(join(here, 'src/reporter.html')).trimEnd();

  // With --keep, files from earlier builds stay in place.
  for (const dir of process.argv.includes('--keep') ? [] : ['assets', 'fonts', 'img']) rmSync(join(out, dir), { recursive: true, force: true });
  mkdirSync(join(out, 'img'), { recursive: true });

  for (const page of ['index', 'privacy', '404']) {
    const html = read(join(here, `src/${page}.html`))
      .replace('<!-- rates -->', rateRows(rates))
      .replace('<!-- checked -->', longDate(rates.RATES_REVIEWED_ON, 'en-GB'))
      .replace('<!-- car -->', car)
      .replace(/<!-- art:(\w+) -->/, (_, name) => art(name).replace('<svg ', `<svg aria-hidden="true" preserveAspectRatio="${name === 'home' ? 'xMidYMax' : 'xMidYMid'} slice" `))
      .replace('<!-- reporter -->', () => reporter);
    writeFileSync(join(out, `${page}.html`), html);
  }

  cpSync(join(here, 'fonts'), join(out, 'fonts'), { recursive: true });
  cpSync(join(here, 'img'), join(out, 'img'), { recursive: true });
  for (const name of ['road', 'trips', 'receipts', 'city', 'home', 'wrong']) cpSync(join(root, `assets/illustrations/${name}.svg`), join(out, `img/${name}.svg`));
  cpSync(join(root, 'assets/brand/icon.svg'), join(out, 'img/icon.svg'));
  cpSync(join(root, 'assets/images/favicon.png'), join(out, 'favicon.png'));

  await esbuild.build({
    entryPoints: [join(here, 'src/main.js'), join(here, 'src/page.js'), join(here, 'src/styles.css')],
    outdir: join(out, 'assets'),
    chunkNames: '[name]-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    target: ['chrome109', 'safari16', 'firefox115'],
    minify: true,
    legalComments: 'eof',
    external: ['/fonts/*'],
    absWorkingDir: here,
  });

  let total = 0;
  for (const file of readdirSync(join(out, 'assets'))) {
    const size = gzipSync(readFileSync(join(out, 'assets', file))).length;
    if (file.endsWith('.js')) total += size;
    console.log(`${file.padEnd(28)} ${(size / 1024).toFixed(1)} KB gzip`);
  }
  console.log(`JavaScript in total          ${(total / 1024).toFixed(1)} KB gzip`);
}

await build();
if (process.argv.includes('--watch')) {
  let stamp = 0;
  setInterval(() => {
    const latest = Math.max(...readdirSync(join(here, 'src')).map((file) => statSync(join(here, 'src', file)).mtimeMs));
    if (latest > stamp) {
      if (stamp) build().catch(console.error);
      stamp = latest;
    }
  }, 500);
}
