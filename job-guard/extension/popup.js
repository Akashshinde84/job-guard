// ============================================================
// Job Guard — Popup Script  v2.0
// Dark theme UI with multi-API integration
// ============================================================

// ── API endpoints ────────────────────────────────────────────
const API = {
  analyze:     "http://localhost:8000/analyze",
  predict:     "http://localhost:8000/predict",
  riskAnalysis:"http://localhost:8000/risk-analysis",
  scanUrls:    "http://localhost:8000/scan-urls",
  health:      "http://localhost:8000/health",
};

// ── SVG ring circumference (2π × r=22) ───────────────────────
const RING_CIRC = 138.2;

// ── DOM refs ─────────────────────────────────────────────────
const $ = id => document.getElementById(id);

const dom = {
  jobText:        $("jobText"),
  clearBtn:       $("clearBtn"),
  charCount:      $("charCount"),
  scanBtn:        $("scanBtn"),
  statusDot:      $("statusDot"),
  footerStatus:   $("footerStatus"),

  // States
  loadingState:   $("loadingState"),
  resultsPanel:   $("resultsPanel"),
  errorState:     $("errorState"),
  errorMsg:       $("errorMsg"),
  retryBtn:       $("retryBtn"),

  // Loading steps
  step1: $("step1"), step2: $("step2"), step3: $("step3"),

  // Verdict
  verdictBanner:  $("verdictBanner"),
  verdictIcon:    $("verdictIcon"),
  verdictLabel:   $("verdictLabel"),
  verdictSub:     $("verdictSub"),
  verdictBadge:   $("verdictBadge"),

  // Score rings
  scamRingFill:   $("scamRingFill"),
  scamScoreVal:   $("scamScoreVal"),
  scamRiskLevel:  $("scamRiskLevel"),
  nlpRingFill:    $("nlpRingFill"),
  nlpConfVal:     $("nlpConfVal"),
  nlpPrediction:  $("nlpPrediction"),
  phishIconWrap:  $("phishIconWrap"),
  phishIcon:      $("phishIcon"),
  phishStatus:    $("phishStatus"),

  // Sections
  phishingAlert:  $("phishingAlert"),
  phishAlertDetail: $("phishAlertDetail"),
  reasonsList:    $("reasonsList"),
  aiBox:          $("aiBox"),
  breakdownBars:  $("breakdownBars"),
};

// ── State ─────────────────────────────────────────────────────
let lastText = "";

// ============================================================
// Helpers
// ============================================================

/** Animate an SVG ring to a given percentage (0–100). */
function animateRing(ringEl, pct, color) {
  const offset = RING_CIRC - (pct / 100) * RING_CIRC;
  ringEl.style.strokeDashoffset = offset;
  ringEl.style.stroke = color;
}

/** Pick a colour based on a 0–100 score. */
function scoreColor(score) {
  if (score >= 61) return "var(--red)";
  if (score >= 31) return "var(--yellow)";
  return "var(--green)";
}

/** Pick a colour based on risk level string. */
function levelColor(level) {
  const l = (level || "").toUpperCase();
  if (l === "HIGH")   return "var(--red)";
  if (l === "MEDIUM") return "var(--yellow)";
  return "var(--green)";
}

/** Derive verdict info from combined API results. */
function buildVerdict(analyze, predict, risk) {
  // Highest-confidence label wins
  const pred = predict?.prediction || "Unknown";
  const score = risk?.risk_score ?? analyze?.score ?? 0;

  if (pred === "Fake" || score >= 61) {
    return {
      icon: "🚨", label: "Fake Job Detected",
      sub: "This offer shows strong fraud indicators",
      cls: "verdict-fake", badgeCls: "badge-fake", badgeText: "FAKE",
    };
  }
  if (pred === "Suspicious" || score >= 31) {
    return {
      icon: "⚠️", label: "Suspicious Offer",
      sub: "Proceed with caution — verify before applying",
      cls: "verdict-suspicious", badgeCls: "badge-suspicious", badgeText: "SUSPICIOUS",
    };
  }
  return {
    icon: "✅", label: "Looks Genuine",
    sub: "No major red flags detected",
    cls: "verdict-genuine", badgeCls: "badge-genuine", badgeText: "GENUINE",
  };
}

// ── Loading step animator ─────────────────────────────────────
let _stepTimer = null;

function startStepAnimation() {
  const steps = [dom.step1, dom.step2, dom.step3];
  let i = 0;
  steps.forEach(s => s.className = "step");

  _stepTimer = setInterval(() => {
    if (i > 0) steps[i - 1].className = "step done";
    if (i < steps.length) { steps[i].className = "step active"; i++; }
    else clearInterval(_stepTimer);
  }, 700);
}

function stopStepAnimation() {
  clearInterval(_stepTimer);
  [dom.step1, dom.step2, dom.step3].forEach(s => s.className = "step done");
}

// ── UI state switchers ────────────────────────────────────────
function showLoading() {
  dom.loadingState.classList.remove("hidden");
  dom.resultsPanel.classList.add("hidden");
  dom.errorState.classList.add("hidden");
  dom.scanBtn.disabled = true;
  startStepAnimation();
}

function showResults() {
  dom.loadingState.classList.add("hidden");
  dom.resultsPanel.classList.remove("hidden");
  dom.errorState.classList.add("hidden");
  dom.scanBtn.disabled = false;
  stopStepAnimation();
}

function showError(msg) {
  dom.loadingState.classList.add("hidden");
  dom.resultsPanel.classList.add("hidden");
  dom.errorState.classList.remove("hidden");
  dom.errorMsg.textContent = msg;
  dom.scanBtn.disabled = false;
  stopStepAnimation();
}

// ============================================================
// Render Functions
// ============================================================

function renderVerdict(analyze, predict, risk) {
  const v = buildVerdict(analyze, predict, risk);
  dom.verdictBanner.className = `verdict-banner ${v.cls}`;
  dom.verdictIcon.textContent  = v.icon;
  dom.verdictLabel.textContent = v.label;
  dom.verdictSub.textContent   = v.sub;
  dom.verdictBadge.textContent = v.badgeText;
  dom.verdictBadge.className   = `verdict-badge ${v.badgeCls}`;
}

function renderScamScore(risk) {
  const score = risk?.risk_score ?? 0;
  const level = risk?.risk_level ?? "LOW";
  const color = scoreColor(score);

  animateRing(dom.scamRingFill, score, color);
  dom.scamScoreVal.textContent  = score;
  dom.scamScoreVal.style.color  = color;
  dom.scamRiskLevel.textContent = level;
  dom.scamRiskLevel.style.color = color;
}

function renderNlpScore(predict) {
  const conf  = predict?.confidence ?? 0;
  const pred  = predict?.prediction ?? "—";
  const color = pred === "Fake" ? "var(--red)"
              : pred === "Suspicious" ? "var(--yellow)"
              : "var(--green)";

  animateRing(dom.nlpRingFill, conf, color);
  dom.nlpConfVal.textContent    = `${Math.round(conf)}%`;
  dom.nlpConfVal.style.color    = color;
  dom.nlpPrediction.textContent = pred;
  dom.nlpPrediction.style.color = color;
}

function renderPhishing(urlScan) {
  const count   = urlScan?.phishing_count ?? 0;
  const found   = urlScan?.urls_found ?? 0;
  const danger  = count > 0;

  dom.phishIconWrap.className = `phish-icon-wrap ${danger ? "danger" : found > 0 ? "safe" : ""}`;
  dom.phishIcon.textContent   = danger ? "🎣" : found > 0 ? "🔒" : "🔗";
  dom.phishStatus.textContent = danger
    ? `${count} threat${count > 1 ? "s" : ""}`
    : found > 0 ? "URLs safe" : "No URLs";
  dom.phishStatus.style.color = danger ? "var(--red)" : found > 0 ? "var(--green)" : "var(--text-dim)";

  if (danger) {
    dom.phishingAlert.classList.remove("hidden");
    const flagged = urlScan.results.filter(r => r.is_phishing);
    dom.phishAlertDetail.textContent =
      flagged.map(r => `${r.url.slice(0, 45)}… (${r.risk_level})`).join(" · ");
  } else {
    dom.phishingAlert.classList.add("hidden");
  }
}

function renderReasons(analyze, risk) {
  dom.reasonsList.innerHTML = "";

  // Merge reasons from both sources, deduplicate
  const all = [
    ...(risk?.reasons  ?? []),
    ...(analyze?.reasons ?? []),
  ];
  const unique = [...new Set(all)].filter(
    r => r !== "No suspicious signals detected — job offer appears clean."
      && r !== "No suspicious signals detected"
  );

  if (unique.length === 0) {
    const li = document.createElement("li");
    li.className = "safe-reason";
    li.textContent = "No suspicious signals detected";
    dom.reasonsList.appendChild(li);
    return;
  }

  unique.forEach((reason, i) => {
    const li = document.createElement("li");
    li.textContent = reason;
    li.style.animationDelay = `${i * 60}ms`;
    dom.reasonsList.appendChild(li);
  });
}

function renderAI(analyze) {
  const text = analyze?.explanation;
  if (text) {
    dom.aiBox.textContent = text;
    $("aiSection").classList.remove("hidden");
  } else {
    $("aiSection").classList.add("hidden");
  }
}

function renderBreakdown(risk) {
  dom.breakdownBars.innerHTML = "";
  const bd = risk?.breakdown;
  if (!bd || Object.keys(bd).length === 0) {
    $("breakdownSection").classList.add("hidden");
    return;
  }
  $("breakdownSection").classList.remove("hidden");

  const maxPts = 40; // max single dimension weight
  const labels = {
    suspicious_keywords:  "Keywords",
    fake_email_domain:    "Email Domain",
    unrealistic_salary:   "Salary",
    phishing_url:         "Phishing URL",
    missing_company_info: "Company Info",
  };

  Object.entries(bd).forEach(([key, pts]) => {
    const pct   = Math.min((pts / maxPts) * 100, 100);
    const color = pts >= 25 ? "var(--red)" : pts >= 10 ? "var(--yellow)" : "var(--accent)";
    const name  = labels[key] || key.replace(/_/g, " ");

    const row = document.createElement("div");
    row.className = "breakdown-row";
    row.innerHTML = `
      <span class="breakdown-name" title="${name}">${name}</span>
      <div class="breakdown-track">
        <div class="breakdown-fill" style="width:0%; background:${color}" data-pct="${pct}"></div>
      </div>
      <span class="breakdown-pts">+${pts}</span>`;
    dom.breakdownBars.appendChild(row);
  });

  // Animate bars after paint
  requestAnimationFrame(() => {
    dom.breakdownBars.querySelectorAll(".breakdown-fill").forEach(el => {
      el.style.width = el.dataset.pct + "%";
    });
  });
}

// ============================================================
// API Calls
// ============================================================

async function callApi(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

async function runScan(text) {
  // Fire all 4 APIs in parallel — fail gracefully per-API
  const [analyze, predict, risk, urlScan] = await Promise.allSettled([
    callApi(API.analyze,      { text }),
    callApi(API.predict,      { job_description: text }),
    callApi(API.riskAnalysis, { text }),
    callApi(API.scanUrls,     { text }),
  ]);

  return {
    analyze:  analyze.status  === "fulfilled" ? analyze.value  : null,
    predict:  predict.status  === "fulfilled" ? predict.value  : null,
    risk:     risk.status     === "fulfilled" ? risk.value     : null,
    urlScan:  urlScan.status  === "fulfilled" ? urlScan.value  : null,
  };
}

// ============================================================
// Backend Health Check
// ============================================================

async function checkHealth() {
  try {
    const res = await fetch(API.health, { signal: AbortSignal.timeout(2500) });
    const online = res.ok;
    dom.statusDot.className    = `status-dot ${online ? "online" : "offline"}`;
    dom.footerStatus.className = `footer-status ${online ? "online" : "offline"}`;
    dom.footerStatus.textContent = online ? "● API Online" : "● API Offline";
    return online;
  } catch {
    dom.statusDot.className    = "status-dot offline";
    dom.footerStatus.className = "footer-status offline";
    dom.footerStatus.textContent = "● API Offline";
    return false;
  }
}

// ============================================================
// Event Handlers
// ============================================================

// Character counter
dom.jobText.addEventListener("input", () => {
  const len = dom.jobText.value.length;
  dom.charCount.textContent = len;
  const wrap = dom.charCount.parentElement;
  wrap.className = "char-count" + (len > 5000 ? " over" : len > 4000 ? " warn" : "");
});

// Clear button
dom.clearBtn.addEventListener("click", () => {
  dom.jobText.value = "";
  dom.charCount.textContent = "0";
  dom.charCount.parentElement.className = "char-count";
  dom.resultsPanel.classList.add("hidden");
  dom.errorState.classList.add("hidden");
  dom.jobText.focus();
});

// Retry button
dom.retryBtn.addEventListener("click", () => {
  if (lastText) triggerScan(lastText);
});

// Main scan button
dom.scanBtn.addEventListener("click", () => {
  const text = dom.jobText.value.trim();
  if (!text) {
    dom.jobText.focus();
    dom.jobText.style.borderColor = "var(--red)";
    setTimeout(() => dom.jobText.style.borderColor = "", 1200);
    return;
  }
  if (text.length > 5000) {
    showError("Text is too long. Please keep it under 5000 characters.");
    return;
  }
  triggerScan(text);
});

// Allow Ctrl+Enter to scan
dom.jobText.addEventListener("keydown", e => {
  if (e.ctrlKey && e.key === "Enter") dom.scanBtn.click();
});

// ============================================================
// Core Scan Flow
// ============================================================

async function triggerScan(text) {
  lastText = text;
  showLoading();

  try {
    const { analyze, predict, risk, urlScan } = await runScan(text);

    // At least one API must have responded
    if (!analyze && !predict && !risk) {
      throw new Error("All API calls failed. Is the backend running?");
    }

    renderVerdict(analyze, predict, risk);
    renderScamScore(risk);
    renderNlpScore(predict);
    renderPhishing(urlScan);
    renderReasons(analyze, risk);
    renderAI(analyze);
    renderBreakdown(risk);

    showResults();

  } catch (err) {
    showError(
      err.message.includes("fetch") || err.message.includes("Failed")
        ? "Cannot reach the backend. Make sure it is running on localhost:8000."
        : err.message
    );
  }
}

// ============================================================
// Init
// ============================================================

(async function init() {
  await checkHealth();
  // Re-check every 30 seconds
  setInterval(checkHealth, 30_000);
  dom.jobText.focus();
})();
