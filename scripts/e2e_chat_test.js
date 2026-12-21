/**
 * =============================================================================
 * E2E CHAT TEST — mô phỏng đúng luồng app.js trên gateway thật (local/Vercel)
 * =============================================================================
 * Chạy:  node scripts/e2e_chat_test.js [imagePath] [baseUrl]
 * Mặc định: ảnh mỹ phẩm trong ../testing images, gateway http://localhost:3000
 *
 * Pipeline giống hệt app.js:
 *   1. Giải mã ảnh -> telemetry (port nguyên thuật toán ImageFeatureExtractor)
 *   2. RulesService.buildRagContext + PersonaPrompt.getVisionSystemPrompt
 *      + buildVisionUserPrompt  (VLM chỉ nhận ảnh + rules + persona)
 *   3. POST /api/analyze        (turn 1: thẩm định ảnh)
 *   4. POST /api/analyze/chat   (turn 2: follow-up đa lượt, kèm activeImageData)
 *   5. ClaimVerifier.verify()   trên cả 2 response với telemetry thật
 * =============================================================================
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { PNG } = require('pngjs');
const jpeg = require('jpeg-js');

const ROOT = path.resolve(__dirname, '..');
const IMG_PATH = process.argv[2] || path.resolve(ROOT, '../testing images/anh-banner-quang-cao-my-pham_083546785.jpg');
const BASE = process.argv[3] || 'http://localhost:3000';

// Đọc API key từ .env (client gửi kèm trong body giống khi user đã cấu hình key)
function loadEnvKey() {
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
    const m = env.match(/GEMINI_API_KEY\s*=\s*(\S+)/);
    return m ? m[1].trim() : '';
  } catch { return ''; }
}
const API_KEY = loadEnvKey();

// ---------------------------------------------------------------------------
// 1. Decode ảnh -> RGBA thô
// ---------------------------------------------------------------------------
function decodeImage(filePath) {
  const buf = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') {
    const png = PNG.sync.read(buf);
    return { width: png.width, height: png.height, data: png.data };
  }
  const img = jpeg.decode(buf, { maxMemoryUsageInMB: 512 });
  return { width: img.width, height: img.height, data: img.data };
}

function resizeNearest(src, srcW, srcH, dstSize) {
  const out = new Uint8ClampedArray(dstSize * dstSize * 4);
  for (let y = 0; y < dstSize; y++) {
    for (let x = 0; x < dstSize; x++) {
      const sx = Math.min(srcW - 1, Math.floor((x / dstSize) * srcW));
      const sy = Math.min(srcH - 1, Math.floor((y / dstSize) * srcH));
      const si = (sy * srcW + sx) * 4;
      const di = (y * dstSize + x) * 4;
      out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3] ?? 255;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Port telemetry từ imageFeatureExtractor.js (cùng thuật toán, cùng ngưỡng)
// ---------------------------------------------------------------------------
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const luminance = (r, g, b) => {
  const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrastRatio = (a, b) => {
  const l1 = luminance(...a), l2 = luminance(...b);
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
};
const rgbToHex = (r, g, b) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();

function computeSaliency(data, size, avgR, avgG, avgB) {
  const grid = 12, cellW = Math.max(1, Math.floor(size / grid));
  let totalWeight = 0, weightedX = 0, weightedY = 0, peakScore = -1, peakX = 50, peakY = 50;
  for (let gy = 0; gy < grid; gy++) for (let gx = 0; gx < grid; gx++) {
    let cs = 0, es = 0, ss = 0, count = 0;
    const sx = gx * cellW, sy = gy * cellW;
    for (let y = sy; y < Math.min(size - 1, sy + cellW); y += 2) for (let x = sx; x < Math.min(size - 1, sx + cellW); x += 2) {
      const i = (y * size + x) * 4, r = data[i], g = data[i + 1], b = data[i + 2];
      cs += Math.abs(r - avgR) + Math.abs(g - avgG) + Math.abs(b - avgB);
      ss += Math.max(r, g, b) - Math.min(r, g, b);
      const ir = (y * size + (x + 1)) * 4;
      es += Math.abs(lum(r, g, b) - lum(data[ir], data[ir + 1], data[ir + 2]));
      count++;
    }
    const n = Math.max(1, count);
    const score = (cs / n) * 0.45 + (ss / n) * 0.30 + (es / n) * 0.25;
    const cx = ((gx + 0.5) / grid) * 100, cy = ((gy + 0.5) / grid) * 100;
    const w = Math.pow(score, 1.5);
    totalWeight += w; weightedX += cx * w; weightedY += cy * w;
    if (score > peakScore) { peakScore = score; peakX = cx; peakY = cy; }
  }
  const focalX = totalWeight > 0 ? Math.round((weightedX / totalWeight) * 0.65 + peakX * 0.35) : 50;
  const focalY = totalWeight > 0 ? Math.round((weightedY / totalWeight) * 0.65 + peakY * 0.35) : 50;
  const vZone = focalY < 33 ? 'Trên' : focalY > 67 ? 'Dưới' : 'Giữa';
  const hZone = focalX < 33 ? 'Trái' : focalX > 67 ? 'Phải' : 'Trung tâm';
  const zoneLabel = (vZone === 'Giữa' && hZone === 'Trung tâm') ? 'Trung tâm' : `${vZone}-${hZone}`;
  const nodes = [[33.3, 33.3], [66.7, 33.3], [33.3, 66.7], [66.7, 66.7], [50, 50]];
  const minDist = Math.min(...nodes.map(([nx, ny]) => Math.hypot(focalX - nx, focalY - ny)));
  const aligned = minDist <= 10;
  return { focalX, focalY, zoneLabel, ruleOfThirdsAligned: aligned, nearestNodeDist: Math.round(minDist * 10) / 10,
    verdict: `Tâm thu hút tại (${focalX}%, ${focalY}%) — Vùng ${zoneLabel} (${aligned ? 'Đạt chuẩn điểm rơi 1/3' : 'Hơi lệch rìa'})` };
}

function computeTelemetry(img) {
  const { width, height, data: raw } = img;
  const rv = width / height;
  let ratioKey = '1:1';
  if (Math.abs(rv - 1) <= 0.08) ratioKey = '1:1';
  else if (Math.abs(rv - 9 / 16) <= 0.08) ratioKey = '9:16';
  else if (Math.abs(rv - 16 / 9) <= 0.08) ratioKey = '16:9';
  else if (rv < 0.9) ratioKey = '4:5';
  else if (rv > 1.1) ratioKey = '1.91:1';

  const S = 160;
  const data = resizeNearest(raw, width, height, S);
  const totalPixels = S * S;

  const buckets = {}; let tR = 0, tG = 0, tB = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    tR += r; tG += g; tB += b;
    const key = `${Math.round(r / 32) * 32},${Math.round(g / 32) * 32},${Math.round(b / 32) * 32}`;
    buckets[key] = (buckets[key] || 0) + 1;
  }
  const sorted = Object.entries(buckets).sort((a, b) => b[1] - a[1]);
  const top1 = sorted[0][0].split(',').map(Number);
  const p1r = Math.round(sorted[0][1] / totalPixels * 100);
  let top2 = [100, 100, 100], p2r = 25;
  const l1 = luminance(...top1);
  for (let i = 1; i < sorted.length; i++) {
    const rgb = sorted[i][0].split(',').map(Number);
    if (Math.abs(luminance(...rgb) - l1) > 0.12) { top2 = rgb; p2r = Math.round(sorted[i][1] / totalPixels * 100); break; }
  }
  let accent = [230, 80, 50], maxC = 0, p3r = 10;
  for (let i = 1; i < Math.min(sorted.length, 12); i++) {
    const rgb = sorted[i][0].split(',').map(Number);
    const cr = contrastRatio(top1, rgb);
    if (cr > maxC) { maxC = cr; accent = rgb; p3r = Math.round(sorted[i][1] / totalPixels * 100); }
  }
  const norm = p1r + p2r + p3r;
  const p1 = Math.round(p1r / norm * 100), p2 = Math.round(p2r / norm * 100), p3 = Math.max(0, 100 - p1 - p2);

  const wcagNum = contrastRatio(top1, accent);
  const wcagPass = wcagNum >= 3.0;

  // Text density: lưới 10x10, đếm ô có biên cạnh dày (giống hệt extractor)
  const G = 10, cell = S / G;
  let textLike = 0;
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    let edges = 0;
    const sx = gx * cell, sy = gy * cell;
    for (let y = sy; y < sy + cell - 1; y += 2) for (let x = sx; x < sx + cell - 1; x += 2) {
      const i = (y * S + x) * 4, j = (y * S + x + 1) * 4;
      if (Math.abs(lum(data[i], data[i + 1], data[i + 2]) - lum(data[j], data[j + 1], data[j + 2])) > 40) edges++;
    }
    if (edges > 18) textLike++;
  }
  const textPct = Math.min(45, Math.max(5, Math.round(textLike)));

  const avgR = tR / totalPixels, avgG = tG / totalPixels, avgB = tB / totalPixels;
  const brightness = Math.round(lum(avgR, avgG, avgB));
  const warmthDiff = avgR - avgB;
  const warmth = warmthDiff > 18 ? 'ấm' : warmthDiff < -18 ? 'lạnh' : 'cân bằng';
  const saliency = computeSaliency(data, S, avgR, avgG, avgB);

  return {
    ratioKey, width, height,
    telemetry: {
      palette: {
        primary: { hex: rgbToHex(...top1), percent: p1 },
        secondary: { hex: rgbToHex(...top2), percent: p2 },
        accent: { hex: rgbToHex(...accent), percent: p3 }
      },
      wcag: { contrastRatio: wcagNum.toFixed(1) + ':1', passed: wcagPass },
      textDensity: { estimatedPercent: textPct, passed: textPct <= 20 },
      saliency,
      environment: { brightness: `${brightness}/255`, warmth }
    }
  };
}

// ---------------------------------------------------------------------------
// 3. Load client modules trong vm sandbox (giống app.js)
// ---------------------------------------------------------------------------
const sandbox = { window: {}, console, performance: { now: () => Date.now() }, localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ['designRulesData.js', 'rulesService.js', 'comparisonContext.js', 'personaPrompt.js', 'claimVerifier.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'client/js', f), 'utf8'), sandbox, { filename: f });
}
const { RulesService, PersonaPrompt, ComparisonContext, ClaimVerifier } = sandbox.window;

// ---------------------------------------------------------------------------
// 4. Chạy hội thoại thật qua gateway
// ---------------------------------------------------------------------------
async function post(endpoint, body) {
  const resp = await fetch(BASE + endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
  return json.result;
}

(async () => {
  console.log(`\n=== E2E CHAT TEST ===`);
  console.log(`Ảnh: ${path.basename(IMG_PATH)}`);
  console.log(`Gateway: ${BASE}`);

  const raw = fs.readFileSync(IMG_PATH);
  const ext = path.extname(IMG_PATH).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const base64 = raw.toString('base64');
  const imgObj = { fileName: path.basename(IMG_PATH), mimeType, base64, size: raw.length };

  const decoded = decodeImage(IMG_PATH);
  const features = computeTelemetry(decoded);
  imgObj.features = features;

  console.log(`\n[Kích thước] ${features.width}x${features.height} | ratio=${features.ratioKey}`);
  console.log(`[Telemetry] WCAG ${features.telemetry.wcag.contrastRatio} (pass=${features.telemetry.wcag.passed}) | chữ ~${features.telemetry.textDensity.estimatedPercent}% | palette ${features.telemetry.palette.primary.percent}/${features.telemetry.palette.secondary.percent}/${features.telemetry.palette.accent.percent}% | sáng ${features.telemetry.environment.brightness} | saliency (${features.telemetry.saliency.focalX}%,${features.telemetry.saliency.focalY}%) aligned=${features.telemetry.saliency.ruleOfThirdsAligned}`);

  // --- Turn 1: gửi ảnh (giống luồng chính app.js) ---
  const industry = 'Mỹ phẩm & Làm đẹp', platform = 'Facebook Feed', goal = 'sales';
  const callName = 'bạn';
  const userText = '';

  const ragContext = RulesService.buildRagContext({
    features, userQuery: userText, platform, campaignGoal: goal
  });
  const systemPrompt = PersonaPrompt.getVisionSystemPrompt(callName, industry, platform, goal, ragContext);
  const userPrompt = PersonaPrompt.buildVisionUserPrompt(callName, industry, imgObj, 0, 1, userText, '', platform, goal)
    + '\n' + ComparisonContext.regionInstruction();

  console.log(`\n[prompt] system=${systemPrompt.length} chars | user=${userPrompt.length} chars | RAG rules=${(RulesService.rules || []).length}`);

  const t0 = Date.now();
  const resp1 = await post('/api/analyze', { image: base64, mimeType, systemPrompt, userText: userPrompt, apiKey: API_KEY });
  console.log(`\n----- TURN 1: PHÂN TÍCH ẢNH (${((Date.now() - t0) / 1000).toFixed(1)}s) -----`);
  console.log(resp1);

  const v1 = ClaimVerifier.verify(resp1, features, { platform, campaignGoal: goal });
  console.log(`\n[CLAIM VERIFY #1] checked=${v1.summary.checked} confirmed=${v1.summary.confirmed} contradicted=${v1.summary.contradicted} unverifiable=${v1.summary.unverifiable} | ${v1.summary.trustLabel}`);
  v1.claims.filter(c => c.verdict !== 'unverifiable').forEach(c =>
    console.log(`  [${c.verdict.toUpperCase()}] ${c.metric}(${c.polarity}): ${c.detail}`));

  // --- Turn 2: follow-up đa lượt (giống handleFollowUpTopic -> chatNextTurn) ---
  const history = [
    { role: 'user', text: userText || `Đã gửi hình ảnh quảng cáo (${imgObj.fileName}) để thẩm định.` },
    { role: 'model', text: resp1 }
  ];
  const convSystem = PersonaPrompt.getSystemPrompt(callName, industry, platform, goal);
  const followUp = 'Chỉ ra 3 điểm nghẽn lớn nhất đang cản trở chuyển đổi của ảnh này.';

  const t1 = Date.now();
  const resp2 = await post('/api/analyze/chat', {
    newText: followUp,
    systemPrompt: convSystem,
    conversationHistory: history,
    activeImageData: { base64, mimeType },
    apiKey: API_KEY
  });
  console.log(`\n----- TURN 2: FOLLOW-UP (${((Date.now() - t1) / 1000).toFixed(1)}s) -----`);
  console.log(resp2);

  const v2 = ClaimVerifier.verify(resp2, features, { platform, campaignGoal: goal });
  console.log(`\n[CLAIM VERIFY #2] checked=${v2.summary.checked} confirmed=${v2.summary.confirmed} contradicted=${v2.summary.contradicted} unverifiable=${v2.summary.unverifiable} | ${v2.summary.trustLabel}`);
  v2.claims.filter(c => c.verdict !== 'unverifiable').forEach(c =>
    console.log(`  [${c.verdict.toUpperCase()}] ${c.metric}(${c.polarity}): ${c.detail}`));

  // Lưu transcript để user xem lại
  const out = path.join(ROOT, 'scripts/e2e_last_transcript.txt');
  fs.writeFileSync(out, `IMAGE: ${imgObj.fileName}\nGATEWAY: ${BASE}\n\n=== TURN 1 ===\n${resp1}\n\n=== VERIFY 1 ===\n${JSON.stringify(v1.summary)}\n${v1.claims.map(c => `[${c.verdict}] ${c.metric}: ${c.detail}`).join('\n')}\n\n=== TURN 2 ===\n${resp2}\n\n=== VERIFY 2 ===\n${JSON.stringify(v2.summary)}\n${v2.claims.map(c => `[${c.verdict}] ${c.metric}: ${c.detail}`).join('\n')}`);
  console.log(`\n[Transcript] ${out}`);
})().catch(e => { console.error('\n[E2E FAILED]', e.message); process.exit(1); });
