/**
 * Multi-Source Real Media Harvester (Zero-AI-Look B-Roll Videos, Real Photos & Reaction GIFs)
 * Priority:
 *  1. Pexels API (Real 1080p HD B-roll .mp4 videos + candid photos — FREE key)
 *  2. Pixabay API (Real HD .mp4 videos + photos + transparent cutouts — FREE key)
 *  3. GIPHY API (Trending reaction GIFs / memes for CapCut-style pacing — FREE key)
 *  4. Openverse CC API (Zero-key public real photography fallback)
 *
 * Usage:
 *   node scripts/fetch_media.mjs --type video --query "stressed man working laptop night" --out stress_broll.mp4
 *   node scripts/fetch_media.mjs --type photo --query "open bible morning light" --out bible.jpg
 *   node scripts/fetch_media.mjs --type gif   --query "mind blown reaction" --out reaction.gif
 */
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/media');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Load .env if present (zero extra dependency)
const envPath = path.resolve('.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const args = process.argv.slice(2);
const getArg = (flag, fallback) => {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
};

const MEDIA_TYPE = getArg('--type', 'photo'); // video | photo | gif
const QUERY = getArg('--query', 'entrepreneur working laptop night');
const OUT_FILE = getArg('--out', MEDIA_TYPE === 'video' ? 'broll.mp4' : MEDIA_TYPE === 'gif' ? 'reaction.gif' : 'photo.jpg');

async function downloadToFile(url, outFile, headers = {}) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'UniversalVideoEngine/3.0', ...headers },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Download HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(path.join(OUT_DIR, outFile), buf);
  console.log(`Saved public/media/${outFile} (${Math.round(buf.length / 1024)} KB)`);
}

async function tryPexelsVideo(query, outFile) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return false;
  const res = await fetch(
    `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=landscape&per_page=6`,
    { headers: { Authorization: key }, signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) return false;
  const data = await res.json();
  const vid = (data.videos || [])[0];
  const file = vid?.video_files?.find((f) => f.width >= 1280 && f.file_type === 'video/mp4') || vid?.video_files?.[0];
  if (!file?.link) return false;
  await downloadToFile(file.link, outFile);
  console.log(`Source: Pexels HD Video (${file.width}x${file.height})`);
  return true;
}

async function tryPixabayVideo(query, outFile) {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) return false;
  const res = await fetch(
    `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&per_page=6`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) return false;
  const data = await res.json();
  const hit = (data.hits || [])[0];
  const url = hit?.videos?.medium?.url || hit?.videos?.large?.url;
  if (!url) return false;
  await downloadToFile(url, outFile);
  console.log('Source: Pixabay HD Video');
  return true;
}

async function tryPexelsPhoto(query, outFile) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return false;
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=landscape&per_page=6`,
    { headers: { Authorization: key }, signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) return false;
  const data = await res.json();
  const url = data.photos?.[0]?.src?.large2x || data.photos?.[0]?.src?.large;
  if (!url) return false;
  await downloadToFile(url, outFile);
  console.log('Source: Pexels Real Photography');
  return true;
}

async function tryGiphyGif(query, outFile) {
  const key = process.env.GIPHY_API_KEY;
  if (!key) return false;
  const res = await fetch(
    `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&limit=5&rating=g`,
    { signal: AbortSignal.timeout(10000) }
  );
  if (!res.ok) return false;
  const data = await res.json();
  const url = data.data?.[0]?.images?.downsized_medium?.url || data.data?.[0]?.images?.original?.url;
  if (!url) return false;
  await downloadToFile(url, outFile);
  console.log('Source: GIPHY Reaction GIF');
  return true;
}

async function tryOpenversePhoto(query, outFile) {
  const res = await fetch(
    `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&aspect_ratio=wide&page_size=10`,
    { headers: { 'User-Agent': 'UniversalVideoEngine/3.0' }, signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) return false;
  const data = await res.json();
  for (const item of data.results || []) {
    const imgUrl = item.thumbnail || item.url;
    if (!imgUrl) continue;
    try {
      await downloadToFile(imgUrl, outFile);
      console.log(`Source: Openverse CC Photo (${item.title || 'untitled'})`);
      return true;
    } catch {
      // try next
    }
  }
  return false;
}

(async () => {
  let ok = false;
  if (MEDIA_TYPE === 'video') {
    ok = (await tryPexelsVideo(QUERY, OUT_FILE)) || (await tryPixabayVideo(QUERY, OUT_FILE));
    if (!ok) {
      console.error('No Pexels/Pixabay API key in .env for HD .mp4 videos. Add PEXELS_API_KEY or PIXABAY_API_KEY (both 100% free).');
      process.exit(1);
    }
  } else if (MEDIA_TYPE === 'gif') {
    ok = await tryGiphyGif(QUERY, OUT_FILE);
    if (!ok) {
      console.error('Add free GIPHY_API_KEY in .env to fetch reaction GIFs.');
      process.exit(1);
    }
  } else {
    ok = (await tryPexelsPhoto(QUERY, OUT_FILE)) || (await tryOpenversePhoto(QUERY, OUT_FILE));
    if (!ok) {
      console.error(`Could not find photo for query: ${QUERY}`);
      process.exit(1);
    }
  }
})();
