/**
 * =============================================================================
 * ADVISION AI - SYSTEM & MODULE UNIT TEST SUITE
 * =============================================================================
 * Kiểm thử kỹ thuật chuyên sâu cho các tầng kiến trúc cốt lõi của AI Agent:
 *   - Suite 1: Universal API Adapter (Cache, LRU Eviction, Retry Backoff, Telemetry)
 *   - Suite 2: Local Computer Vision Engine (WCAG 2.1 Math, RGB->HEX, Formatting)
 *   - Suite 3: Optimization Loop Rendering & Intent Guardrails
 *   - Suite 4: ScoringService Fallback & Weighted Average Precision
 *
 * Chạy: node tests/system_unit_tests.js  (hoặc qua npm test)
 * =============================================================================
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const C = {
  reset: "\x1b[0m", bold: "\x1b[1m",
  green: "\x1b[32m", red: "\x1b[31m",
  blue: "\x1b[34m", cyan: "\x1b[36m"
};

class AsyncTestRunner {
  constructor() {
    this.total = 0;
    this.passed = 0;
    this.failed = 0;
  }

  suite(name) {
    console.log(`\n${C.bold}${C.cyan}▸ [SUITE] ${name}${C.reset}`);
  }

  async test(description, fn) {
    this.total++;
    try {
      await fn();
      this.passed++;
      console.log(`  ${C.green}✓ PASS${C.reset} ${description}`);
    } catch (err) {
      this.failed++;
      console.log(`  ${C.red}✗ FAIL${C.reset} ${description}`);
      console.log(`    ${C.red}↳ Lỗi: ${err.message}${C.reset}`);
    }
  }

  assert(condition, message) {
    if (!condition) throw new Error(message || "Assertion failed");
  }

  assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(`${message || 'Không khớp'} | Mong đợi: "${expected}" | Thực tế: "${actual}"`);
    }
  }

  assertClose(actual, expected, tol = 0.05, message) {
    if (Math.abs(actual - expected) > tol) {
      throw new Error(`${message || 'Sai số vượt ngưỡng'} | Mong đợi: ${expected} (±${tol}) | Thực tế: ${actual}`);
    }
  }

  printSummary(startTime) {
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    const passRate = ((this.passed / this.total) * 100).toFixed(1);
    const color = this.failed === 0 ? C.green : C.red;

    console.log(`\n${C.bold}======================================================${C.reset}`);
    console.log(`${C.bold}  TỔNG KẾT KIỂM THỬ HỆ THỐNG (SYSTEM UNIT TESTS)${C.reset}`);
    console.log(`${C.bold}======================================================${C.reset}`);
    console.log(`  Tổng số ca kiểm thử: ${C.bold}${this.total}${C.reset}`);
    console.log(`  Thành công (Passed): ${C.green}${C.bold}${this.passed}${C.reset}`);
    console.log(`  Thất bại (Failed):   ${color}${C.bold}${this.failed}${C.reset}`);
    console.log(`  Tỷ lệ đạt (Pass):    ${color}${C.bold}${passRate}%${C.reset}`);
    console.log(`  Thời gian thực thi:  ${duration}s`);
    console.log(`${C.bold}======================================================${C.reset}\n`);

    if (this.failed > 0) process.exitCode = 1;
  }
}

function loadSystemSandbox() {
  const fetchCalls = [];
  const sandbox = {
    window: {},
    localStorage: {
      _data: {},
      getItem(k) { return this._data[k] || null; },
      setItem(k, v) { this._data[k] = String(v); },
      removeItem(k) { delete this._data[k]; }
    },
    performance: { now: () => Date.now() },
    fetch: async (url, opts) => {
      fetchCalls.push({ url, opts });
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [{ content: { parts: [{ text: "Mock VLM OK - phan hoi du dai danh cho kiem thu he thong" }] } }],
          usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45, totalTokenCount: 165 }
        })
      };
    },
    console: { log: () => {}, warn: () => {}, error: console.error },
    Math, Date, Map, Set, Promise, setTimeout, clearTimeout
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  const baseDir = path.resolve(__dirname, '..');
  const files = [
    'client/js/config.js',
    'client/js/apiService.js',
    'client/js/imageFeatureExtractor.js',
    'client/js/scoringService.js',
    'client/js/redesignGenerator.js'
  ];

  for (const f of files) {
    const code = fs.readFileSync(path.join(baseDir, f), 'utf8');
    vm.runInContext(code, sandbox);
  }

  return { sandbox, fetchCalls };
}

async function runSystemUnitTests() {
  const startTime = Date.now();
  const runner = new AsyncTestRunner();
  const { sandbox, fetchCalls } = loadSystemSandbox();
  const ApiService = sandbox.window.ApiService;
  const ImageFeatureExtractor = sandbox.window.ImageFeatureExtractor;
  const ScoringService = sandbox.window.ScoringService;
  const RedesignGenerator = sandbox.window.RedesignGenerator;

  console.log(`${C.bold}${C.blue}======================================================${C.reset}`);
  console.log(`${C.bold}${C.blue}  ADVISION AI - KIỂM THỬ ĐƠN VỊ TẦNG HỆ THỐNG (UNIT)  ${C.reset}`);
  console.log(`${C.bold}${C.blue}======================================================${C.reset}`);

  // ---------------------------------------------------------------------------
  // SUITE 1: UNIVERSAL API ADAPTER (CACHE, LRU, RETRY, TELEMETRY)
  // ---------------------------------------------------------------------------
  runner.suite("1. Universal API Adapter (Cache, LRU, Retry & Telemetry)");

  await runner.test("generateCacheKey tạo mã hash ổn định và phân biệt ảnh/prompt/systemPrompt/provider", () => {
    const k1 = ApiService.generateCacheKey("AAAA_BASE64_IMAGE_1", "prompt A", "Sys 1", "gemini");
    const k2 = ApiService.generateCacheKey("AAAA_BASE64_IMAGE_1", "prompt A", "Sys 1", "gemini");
    const k3 = ApiService.generateCacheKey("BBBB_BASE64_IMAGE_2", "prompt A", "Sys 1", "gemini");
    const k4 = ApiService.generateCacheKey("AAAA_BASE64_IMAGE_1", "prompt B", "Sys 1", "gemini");
    const k5 = ApiService.generateCacheKey("AAAA_BASE64_IMAGE_1", "prompt A", "Sys 2 (RAG)", "gemini");
    const k6 = ApiService.generateCacheKey("AAAA_BASE64_IMAGE_1", "prompt A", "Sys 1", "openai");
    runner.assertEqual(k1, k2, "Cùng ảnh + prompt + system + provider phải ra cùng hash");
    runner.assert(k1 !== k3, "Khác ảnh phải ra khác hash");
    runner.assert(k1 !== k4, "Khác prompt phải ra khác hash");
    runner.assert(k1 !== k5, "Khác systemPrompt (RAG) phải ra khác hash");
    runner.assert(k1 !== k6, "Khác provider (Gemini/OpenAI) phải ra khác hash");
  });

  await runner.test("callGeminiVisionApi gọi mạng lần 1 và CACHE HIT (0 token, 0 fetch) lần 2", async () => {
    ApiService._cache.clear();
    ApiService._telemetryLogs = [];
    fetchCalls.length = 0;

    const r1 = await ApiService.callGeminiVisionApi("fake-key", "IMG_DATA_XYZ", "image/jpeg", "Soi ảnh", "Sys");
    runner.assertEqual(r1, "Mock VLM OK - phan hoi du dai danh cho kiem thu he thong", "Lần 1 phải trả về kết quả từ mock fetch");
    runner.assertEqual(fetchCalls.length, 1, "Lần 1 phải gọi fetch 1 lần");

    const r2 = await ApiService.callGeminiVisionApi("fake-key", "IMG_DATA_XYZ", "image/jpeg", "Soi ảnh", "Sys");
    runner.assertEqual(r2, "Mock VLM OK - phan hoi du dai danh cho kiem thu he thong", "Lần 2 phải trả về từ cache");
    runner.assertEqual(fetchCalls.length, 1, "Lần 2 (Cache HIT) không được gọi thêm fetch");

    const latestLog = ApiService.getTelemetryLogs()[0];
    runner.assertEqual(latestLog.status, "CACHE_HIT", "Telemetry phải ghi nhận trạng thái CACHE_HIT");
    runner.assertEqual(latestLog.tokens.total, 0, "Cache HIT phải tiêu tốn 0 token");
  });

  await runner.test("LRU Cache tự động đẩy phần tử cũ nhất khi vượt quá _MAX_CACHE_SIZE (40)", async () => {
    ApiService._cache.clear();
    for (let i = 0; i < 45; i++) {
      await ApiService.callGeminiVisionApi("fake-key", `IMG_${i}`, "image/jpeg", `P_${i}`, "Sys");
    }
    runner.assertEqual(ApiService._cache.size, 40, "Cache phải giữ đúng giới hạn 40 phần tử");
    const firstKey = ApiService.generateCacheKey("IMG_0", "P_0");
    runner.assert(!ApiService._cache.has(firstKey), "Phần tử cũ nhất (IMG_0) phải bị đẩy khỏi LRU Cache");
  });

  await runner.test("executeWithRetry thử lại đúng số lần với backoff khi gặp lỗi tạm thời", async () => {
    let attempts = 0;
    const res = await ApiService.executeWithRetry(async () => {
      attempts++;
      if (attempts < 3) throw new Error("HTTP 429 Rate Limit");
      return "Recovered";
    }, 2, 10);
    runner.assertEqual(res, "Recovered", "Phải khôi phục thành công ở lần thử thứ 3");
    runner.assertEqual(attempts, 3, "Tổng số lần thử phải là 3 (1 chính + 2 retry)");
  });

  await runner.test("executeWithRetry ném lỗi sau khi hết maxRetries", async () => {
    let threw = false;
    try {
      await ApiService.executeWithRetry(async () => { throw new Error("503 Unavailable"); }, 1, 10);
    } catch (e) {
      threw = true;
      runner.assert(e.message.includes("503"), "Phải giữ nguyên thông báo lỗi cuối");
    }
    runner.assert(threw, "Phải ném lỗi khi hết lượt retry");
  });

  await runner.test("getPrioritizedGeminiModels ưu tiên activeGeminiModel lên đầu danh sách", () => {
    ApiService.activeGeminiModel = "gemini-3.5-flash-lite";
    const list = ApiService.getPrioritizedGeminiModels();
    runner.assertEqual(list[0], "gemini-3.5-flash-lite", "Model đang hoạt động tốt phải đứng đầu");
  });

  await runner.test("logTelemetry giữ giới hạn tối đa 50 bản ghi nhật ký hiệu năng", () => {
    ApiService._telemetryLogs = [];
    for (let i = 0; i < 65; i++) {
      ApiService.logTelemetry({ status: "SUCCESS", idx: i });
    }
    runner.assertEqual(ApiService.getTelemetryLogs().length, 50, "Telemetry log phải giới hạn ở 50 bản ghi");
  });

  // ---------------------------------------------------------------------------
  // SUITE 2: LOCAL COMPUTER VISION ENGINE (WCAG 2.1 MATH & TELEMETRY)
  // ---------------------------------------------------------------------------
  runner.suite("2. Local Computer Vision Engine (WCAG 2.1 Math & Telemetry)");

  await runner.test("_rgbToHex chuyển đổi chính xác các giá trị RGB biên", () => {
    runner.assertEqual(ImageFeatureExtractor._rgbToHex(0, 0, 0), "#000000");
    runner.assertEqual(ImageFeatureExtractor._rgbToHex(255, 255, 255), "#FFFFFF");
    runner.assertEqual(ImageFeatureExtractor._rgbToHex(218, 119, 86), "#DA7756");
  });

  await runner.test("_getLuminance tính đúng độ chói tương đối chuẩn W3C (Đen=0, Trắng=1)", () => {
    runner.assertClose(ImageFeatureExtractor._getLuminance(0, 0, 0), 0, 0.001);
    runner.assertClose(ImageFeatureExtractor._getLuminance(255, 255, 255), 1, 0.001);
  });

  await runner.test("_getContrastRatio đạt chính xác 21:1 (Đen/Trắng) và 1:1 (Cùng màu)", () => {
    const bw = ImageFeatureExtractor._getContrastRatio([0, 0, 0], [255, 255, 255]);
    const wb = ImageFeatureExtractor._getContrastRatio([255, 255, 255], [0, 0, 0]);
    const same = ImageFeatureExtractor._getContrastRatio([120, 40, 200], [120, 40, 200]);
    runner.assertClose(bw, 21.0, 0.05, "Tương phản Đen-Trắng phải là 21:1");
    runner.assertClose(bw, wb, 0.001, "Contrast ratio phải đối xứng");
    runner.assertClose(same, 1.0, 0.001, "Hai màu giống nhau phải có tỷ lệ 1:1");
  });

  await runner.test("renderTelemetryBadge & renderOptimizationComparison kết xuất HTML hợp lệ", () => {
    const mockFeatures = {
      dimensions: "1080 x 1080 px",
      ratioKey: "1:1",
      aspectRatio: "Khung vuông 1:1",
      dataUrl: "data:image/jpeg;base64,abc",
      telemetry: {
        palette: {
          primary: { hex: "#FAF9F5", percent: 60 },
          secondary: { hex: "#1F1E1D", percent: 30 },
          accent: { hex: "#DA7756", percent: 10 },
          evaluation: "Đạt chuẩn 60-30-10"
        },
        wcag: { contrastRatio: "5.2:1", verdict: "Đạt WCAG AA", passed: true },
        textDensity: { estimatedPercent: 14, verdict: "An toàn <20%", passed: true },
        environment: { brightness: "180/255", warmth: "Tông ấm" }
      }
    };

    const summary = ImageFeatureExtractor.formatFeatureSummary(mockFeatures);
    runner.assert(summary.includes("5.2:1") && summary.includes("#DA7756"), "Summary phải chứa chỉ số WCAG và HEX");

    const badgeHtml = ImageFeatureExtractor.renderTelemetryBadge(mockFeatures);
    runner.assert(badgeHtml.includes("visual-telemetry-card") && badgeHtml.includes("~14%"), "Badge HTML thiếu thông số");

    const cmpHtml = ImageFeatureExtractor.renderOptimizationComparison({
      before: mockFeatures,
      after: mockFeatures,
      optimizedImage: { dataUrl: "data:image/jpeg;base64,def", fileName: "optimized_ad.jpg" },
      appliedActions: ["Tăng tương phản (+24%)"],
      delta: { wcagBefore: 2.8, wcagAfter: 5.2, wcagDiff: 2.4 }
    });
    runner.assert(cmpHtml.includes("optimized_ad.jpg") && !cmpHtml.includes("WCAG:"), "Comparison Card thiếu ảnh tối ưu hoặc còn lộ số đo");
  });

  await runner.test("_computeSaliencyFromRgba xác định đúng vùng điểm nhấn nổi bật ở góc trên-trái (1/3)", () => {
    const size = 60;
    const rgba = new Uint8ClampedArray(size * size * 4);
    // Nền xám trung tính (120,120,120)
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 120; rgba[i + 1] = 120; rgba[i + 2] = 120; rgba[i + 3] = 255;
    }
    // Đặt khối màu đỏ rực (255, 20, 20) tại vùng 1/3 trên-trái (x: 10..24, y: 10..24)
    for (let y = 10; y < 25; y++) {
      for (let x = 10; x < 25; x++) {
        const idx = (y * size + x) * 4;
        rgba[idx] = 255; rgba[idx + 1] = 20; rgba[idx + 2] = 20;
      }
    }
    const sal = ImageFeatureExtractor._computeSaliencyFromRgba(rgba, size, 128, 114, 114);
    runner.assert(sal.focalX < 45 && sal.focalY < 45, `Tâm nhìn phải nằm ở góc trên-trái, thực tế (${sal.focalX}%, ${sal.focalY}%)`);
    runner.assert(sal.ruleOfThirdsAligned === true, "Điểm nhấn đặt đúng vùng 1/3 phải đạt ruleOfThirdsAligned");
  });

  await runner.test("ApiService.analyzeMultipleImages gửi đồng thời nhiều ảnh qua Gemini Multimodal", async () => {
    fetchCalls.length = 0;
    const res = await ApiService.analyzeMultipleImages({
      apiKey: "AIzaFakeKey",
      images: [
        { base64: "IMG_A_DATA", mimeType: "image/jpeg" },
        { base64: "IMG_B_DATA", mimeType: "image/png" }
      ],
      prompt: "So sánh A/B 2 ảnh",
      systemPrompt: "Sys"
    });
    runner.assertEqual(res, "Mock VLM OK - phan hoi du dai danh cho kiem thu he thong", "Phải trả về kết quả từ Multimodal API");
    runner.assertEqual(fetchCalls.length, 1, "Phải gửi 2 ảnh trong đúng 1 request duy nhất");
    const sentBody = JSON.parse(fetchCalls[0].opts.body);
    runner.assertEqual(sentBody.contents[0].parts.length, 3, "Parts phải gồm 1 text + 2 inline_data ảnh");
  });

  // ---------------------------------------------------------------------------
  // SUITE 3: OPTIMIZATION INTENT GUARDRAILS & SCORING PRECISION
  // ---------------------------------------------------------------------------
  runner.suite("3. Optimization Intent Guardrails & Scoring Precision");

  const optRegex = /(?:^|\s)(tối ưu thử|chỉnh thử|mô phỏng chỉnh|vòng lặp tối ưu|xem ảnh sau khi sửa|tăng tương phản thử|cắt vuông 1:1 thử)(?:$|\s|[.,!?])/i;

  await runner.test("Nhận diện đúng ý định chạy Vòng lặp tối ưu (Optimization Loop)", () => {
    runner.assert(optRegex.test("tối ưu thử ảnh này giúp mình"), "Phải bắt được 'tối ưu thử'");
    runner.assert(optRegex.test("chạy vòng lặp tối ưu xem sao"), "Phải bắt được 'vòng lặp tối ưu'");
    runner.assert(optRegex.test("tăng tương phản thử đi"), "Phải bắt được 'tăng tương phản thử'");
    runner.assert(!optRegex.test("làm sao để tăng điểm cho bức ảnh này?"), "Không được false positive với câu hỏi thường");
  });

  await runner.test("ScoringService xử lý an toàn input rỗng/rác và tính đúng trung bình có trọng số", () => {
    runner.assertEqual(ScoringService.parseScoreResponse(""), null, "Chuỗi rỗng phải trả về null");
    runner.assertEqual(ScoringService.parseScoreResponse("Không có số liệu nào ở đây"), null, "Chuỗi rác phải trả về null");

    const fallbackText = "visual_impact: 8, message_clarity: 6";
    const parsed = ScoringService.parseScoreResponse(fallbackText);
    runner.assert(parsed !== null && parsed._fallback === true, "Phải kích hoạt regex fallback");
    runner.assertClose(parsed.total, 7.0, 0.05, "Trung bình của 8 và 6 phải là 7.0");
  });

  await runner.test("RedesignGenerator tạo Prompt sạch, không chứa từ cấm 'Schopenhauer' hay 'banner'", () => {
    const prompt = RedesignGenerator.generatePrompt({
      subject: "cốc trà sữa trân châu",
      industry: "F&B",
      aspectRatio: "1:1"
    });
    runner.assert(!/Schopenhauer/i.test(prompt), "Không được chứa jargon Schopenhauer");
    runner.assert(!/\bbanner\b/i.test(prompt), "Không được chứa từ 'banner'");
    runner.assert(prompt.includes("--ar 1:1"), "Phải có tham số tỷ lệ khung hình");
  });

  await runner.test("ScoringService bóc tách được bảng điểm danh sách tiếng Việt", () => {
    const viList = [
      "1. Tính thu hút thị giác: 7/10 - Bắt mắt",
      "2. Rõ ràng thông điệp: 8/10 - Dễ hiểu",
      "3. Typography: 6.5/10 - Hơi sát mép",
      "4. Bố cục và Khoảng trắng: 7/10 - Ổn",
      "5. Nhận diện thương hiệu: 7.5/10 - Rõ logo",
      "6. Điểm rơi CTA: 6/10 - Cần nổi bật hơn"
    ].join("\n");
    const parsed = ScoringService.parseScoreResponse(viList);
    runner.assert(parsed !== null && parsed._fallback === true, "Phải parse được danh sách tiếng Việt");
    runner.assertEqual(parsed.scores.visual_impact.score, 7, "visual_impact phải là 7");
    runner.assertEqual(parsed.scores.cta_effectiveness.score, 6, "cta_effectiveness phải là 6");
  });

  await runner.test("RedesignGenerator.extractPromptFromResponse hỗ trợ ngoặc kép và code block", () => {
    const quoted = 'Bạn thử dán câu lệnh này:\n\n"A sleek gaming laptop on a futuristic neon desk, 8k resolution --ar 1:1"';
    const ex1 = RedesignGenerator.extractPromptFromResponse(quoted);
    runner.assert(ex1 && ex1.includes("gaming laptop"), "Phải trích xuất được prompt trong ngoặc kép");

    const fenced = "Đây là prompt:\n```text\nMinimalist skincare serum bottle on travertine stone, soft daylight --ar 1:1\n```";
    const ex2 = RedesignGenerator.extractPromptFromResponse(fenced);
    runner.assert(ex2 && ex2.includes("skincare serum"), "Phải trích xuất được prompt trong code block");
  });

  runner.printSummary(startTime);
}

if (require.main === module) {
  runSystemUnitTests();
}

module.exports = { runSystemUnitTests };
