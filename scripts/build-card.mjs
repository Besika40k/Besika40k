// Builds assets/card-dark.svg and assets/card-light.svg from the profile below and live GitHub stats.
// Run: GITHUB_TOKEN=... node scripts/build-card.mjs   (Node 20+, no dependencies)
import { mkdirSync, writeFileSync } from 'node:fs';

const LOGIN = 'Besika40k';
const PROFILE = [
  ['Role', 'Front-end developer, CS student'],
  ['Work', 'Web programmer at KIU'],
  ['Teaching', 'Robotics and coding, ages 7 to 16'],
  ['Location', 'Kutaisi, Georgia'],
  ['Stack', 'TypeScript, React, Next.js, Tailwind'],
  ['Also', '.NET, PyTorch, Firebase'],
  ['Speaks', 'Georgian, English, Russian'],
];
// Notebook files store their output, which would drown out real code.
const IGNORED_LANGUAGES = new Set(['Jupyter Notebook']);

const THEMES = {
  dark: { bg: '#060a11', line: '#24354a', corner: '#a9bcc6', text: '#eef3f6', value: '#c3d0d8', muted: '#8296a6', accent: '#e8821e', ring: '#b4c7cf', star: '#4a6078', bar: ['#e8821e', '#b4c7cf', '#6f93ad', '#46637c', '#2c4055'] },
  light: { bg: '#f5f8fa', line: '#c5d1da', corner: '#526a7c', text: '#0b1520', value: '#2b3c4a', muted: '#566b7b', accent: '#ad5200', ring: '#33495a', star: '#a3b4c0', bar: ['#d06a0c', '#33495a', '#5f8199', '#92aabb', '#c3d0d9'] },
};

const QUERY = `query($login:String!){user(login:$login){createdAt
  contributionsCollection{contributionCalendar{totalContributions}}
  repositories(first:100,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC){totalCount
    nodes{languages(first:20){edges{size node{name}}}}}}}`;

async function getStats() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('GITHUB_TOKEN is not set');
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json();
  if (!res.ok || json.errors || !json.data?.user) throw new Error(`GitHub API ${res.status}: ${JSON.stringify(json.errors ?? json)}`);
  const user = json.data.user;
  const sizes = new Map();
  for (const repo of user.repositories.nodes)
    for (const { size, node } of repo.languages.edges)
      if (!IGNORED_LANGUAGES.has(node.name)) sizes.set(node.name, (sizes.get(node.name) ?? 0) + size);
  const total = [...sizes.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, size]) => ({ name, share: size / total }));
  const rest = 1 - languages.reduce((a, l) => a + l.share, 0);
  if (rest > 0.001) languages.push({ name: 'Other', share: rest });
  return {
    uptime: uptime(new Date(user.createdAt), new Date()),
    repos: user.repositories.totalCount,
    contributions: user.contributionsCollection.contributionCalendar.totalContributions,
    languages,
  };
}

function uptime(from, to) {
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (to.getUTCDate() < from.getUTCDate()) months--;
  const part = (n, unit) => (n ? `${n} ${unit}${n === 1 ? '' : 's'}` : '');
  return [part(Math.floor(months / 12), 'year'), part(months % 12, 'month')].filter(Boolean).join(', ');
}

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// The serpent: head at the top, tail tapering round to meet it. Fixed seed, so it is the same every run.
function serpent(cx, cy, radius, accent) {
  let seed = 7;
  const pick = (chars) => chars[Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * chars.length)];
  const SECTORS = 24;
  const sectors = Array.from({ length: SECTORS }, () => '');
  for (let y = cy - 150; y <= cy + 150; y += 10)
    for (let x = cx - 150; x <= cx + 150; x += 7.2) {
      const turn = ((Math.atan2(y - cy, x - cx) + Math.PI / 2 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
      const distance = Math.hypot(x - cx, y - cy) - radius;
      const half = turn < 0.07 ? 21 - Math.abs(turn - 0.035) * 120 : 9 + 9 * (1 - turn);
      const edge = Math.abs(distance) / half;
      if (edge > 1) continue;
      const eye = Math.abs(turn - 0.03) < 0.012 && Math.abs(distance - 5) < 6;
      const char = eye ? '@' : pick(edge < 0.3 ? '@#%&' : edge < 0.65 ? '%*x=' : ':-.');
      sectors[Math.min(SECTORS - 1, Math.floor(turn * SECTORS))] += `<text x="${x.toFixed(1)}" y="${y}"${eye ? ` fill="${accent}"` : ''}>${escape(char)}</text>`;
    }
  return sectors.map((s, i) => `<g class="s" style="animation-delay:${(((i - SECTORS) * 12) / SECTORS).toFixed(1)}s">${s}</g>`).join('');
}

function card(stats, t) {
  const W = 900, H = 440, X = 350, VX = 490, RIGHT = 868;
  const out = [];
  let y = 54;
  const heading = (label) => {
    out.push(`<text x="${X}" y="${y}" font-weight="700" fill="${t.text}">${escape(label)}</text><path d="M${X + label.length * 9.4 + 14} ${y - 5}H${RIGHT}" stroke="${t.line}"/>`);
    y += 28;
  };
  const row = (key, value) => {
    out.push(`<text x="${X}" y="${y}" fill="${t.accent}">${escape(key)}</text><text x="${VX}" y="${y}" fill="${t.value}">${escape(value)}</text>`);
    y += 24;
  };
  heading('besik@jormungandr');
  PROFILE.forEach(([k, v]) => row(k, v));
  y += 14;
  heading('github');
  row('Uptime', stats.uptime);
  row('Repos', `${stats.repos} public`);
  row('Activity', `${stats.contributions.toLocaleString('en-US')} contributions in a year`);

  y += 2;
  let bx = X;
  stats.languages.forEach((l, i) => {
    const w = l.share * (RIGHT - X);
    out.push(`<rect x="${bx.toFixed(1)}" y="${y}" width="${Math.max(0, w - 2).toFixed(1)}" height="8" fill="${t.bar[i]}"/>`);
    bx += w;
  });
  y += 28;
  let lx = X;
  stats.languages.forEach((l, i) => {
    const label = `${l.name} ${Math.round(l.share * 100)}%`;
    out.push(`<rect x="${lx}" y="${y - 9}" width="9" height="9" fill="${t.bar[i]}"/><text x="${lx + 14}" y="${y}" font-size="12" fill="${t.muted}">${escape(label)}</text>`);
    lx += 14 + label.length * 7.3 + 12;
  });

  const corner = (cx, cy, a, b) => `<path d="M${cx + a * 16} ${cy}H${cx}V${cy + b * 16}"/>`;
  const stars = [[40, 60], [96, 38], [262, 52], [310, 96], [34, 352], [120, 392], [226, 378], [304, 340], [176, 214], [150, 236], [205, 240]];
  const summary = `Besik Meskhia. ${PROFILE.map(([k, v]) => `${k}: ${v}`).join('. ')}. ${stats.repos} public repos, ${stats.contributions} contributions in the last year.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t"><title id="t">${escape(summary)}</title>
<style>text{font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"DejaVu Sans Mono",monospace;font-size:15px}text[font-size="12"]{font-size:12px}.r text{font-size:12px;text-anchor:middle}.s{animation:p 12s linear infinite}@keyframes p{0%,100%{opacity:1}55%{opacity:.42}}@media(prefers-reduced-motion:reduce){.s{animation:none}}</style>
<rect width="${W}" height="${H}" fill="${t.bg}"/><rect x="8.5" y="8.5" width="${W - 17}" height="${H - 17}" fill="none" stroke="${t.line}"/>
<g fill="none" stroke="${t.corner}" stroke-width="2">${corner(8, 8, 1, 1)}${corner(W - 8, 8, -1, 1)}${corner(8, H - 8, 1, -1)}${corner(W - 8, H - 8, -1, -1)}</g>
<g fill="${t.star}">${stars.map(([sx, sy], i) => `<text x="${sx}" y="${sy}">${'.*+'[i % 3]}</text>`).join('')}</g>
<g class="r" fill="${t.ring}">${serpent(178, H / 2, 112, t.accent)}</g>
${out.join('\n')}
</svg>
`;
}

// Fetch first: if GitHub fails, the script exits before touching the existing cards.
const stats = await getStats();
const assets = new URL('../assets/', import.meta.url);
mkdirSync(assets, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(new URL(`card-${name}.svg`, assets), card(stats, theme));
console.log(stats);
