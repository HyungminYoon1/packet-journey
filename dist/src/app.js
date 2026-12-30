import { createJourney, concepts } from "./model.js";
import { missions, assessAction, operations, createOperation, operationView,
  takeDecision, useOperationHint } from "./missions.js";
import { diagnostics } from "./diagnostics.js";
import {withProgressLock, RECORD_KEY, createProgressStore } from "./progress.js";

function confirmRemoval(message, remove) {
  if (!window.HTMLDialogElement?.prototype.showModal) {
    if (window.confirm(message)) remove();
    return;
  }
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-labelledby", "removal-question");
  const question = document.createElement("p");
  question.id = "removal-question";
  question.textContent = message;
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "취소";
  cancel.autofocus = true;
  cancel.onclick = () => dialog.close();
  const accept = document.createElement("button");
  accept.type = "button";
  accept.textContent = "전체 삭제";
  accept.onclick = () => { dialog.close(); remove(); };
  dialog.append(question, cancel, accept);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.showModal();
}

const $ = (id) => document.getElementById(id),
  reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const assumed = (text) => text.replace(/\bms\b(?!\s*\(가정\))/g, "ms (가정)");
const coordinates = {
  browser: "14%",
  dns: "38%",
  connection: "62%",
  server: "86%",
  gateway: "42%",
  router: "58%",
};
const logCodes = {
  inspect: "BROWSER · CACHE-CHECK",
  cache: "HTTP-CACHE-HIT",
  render: "RENDER · COMPLETE",
  offline: "ERR_INTERNET_DISCONNECTED",
  "dns-cache": "DNS-CACHE-HIT",
  dns: "DNS · RESOLVED",
  "dns-failure": "ERR_NAME_NOT_RESOLVED",
  tcp: "TCP · CONNECTED",
  tls: "TLS · READY",
  request: "HTTP · GET /",
  response: "HTTP · 200 OK",
  "http-error": "HTTP · 500 INTERNAL SERVER ERROR",
};
let mode = "mission",
  caseIndex = 0,
  journey,
  position = -1,
  timer = null,
  running = false,
  evidenceReady = false,
  resolving = false,
  solved = false,
  wrong = 0,
  hinted = false,
  currentConfig = { ...missions[0].config };
const scores = new Map();
let operation = createOperation(), operationHintText = "", operationAwarded = false;
const operationScores = new Map();
const achievementIds = [
  ...missions.map((m) => `case:${m.id}`),
  ...[...operations, ...diagnostics].flatMap((o) => [0, 1, 2].flatMap((variant) =>
    [false, true].map((hard) => `${o.id}:${variant}:${hard}`))),
];
const progressStore = createProgressStore(achievementIds);
let storageMessage = "";
function refreshProgress() {
  const count = progressStore.list().length;
  if ($("saved-progress").textContent === `독립 완료 ${count} / ${achievementIds.length}`) return;
  storageMessage = "";
  renderProgress();
}
window.addEventListener("storage", event => {
  if (event.key === RECORD_KEY || event.key === null) refreshProgress();
});
window.addEventListener("focus", refreshProgress);
window.addEventListener("pageshow", refreshProgress);
function renderProgress() {
  $("clear-progress").disabled = !progressStore.list().length;
  $("saved-progress").textContent = `독립 완료 ${progressStore.list().length} / ${achievementIds.length}`;
  $("storage-status").textContent = storageMessage;
}
function updateProgress(action) {
  return withProgressLock(action, () => {
    storageMessage = "완료 기록을 갱신하지 못했습니다. 다시 시도하세요.";
    renderProgress();
  });
}
function recordCompletion(id) {
  updateProgress(() => {
    const result = progressStore.complete(id);
    storageMessage = !result.saved ? "기기에 저장하지 못했습니다."
      : !result.summary ? "완료 기록 저장됨 · 갤러리 요약 갱신 실패" : "";
    renderProgress();
  });
}
function configuration() {
  return mode === "mission"
    ? currentConfig
    : {
        cache: $("cache").value,
        scenario: $("scenario").value,
        latency: Number($("latency").value),
      };
}
function stop() {
  clearTimeout(timer);
  timer = null;
  running = false;
}
function renderRail() {
  $("case-picker").replaceChildren(
    ...missions.map((mission, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${String(index + 1).padStart(2, "0")} · ${mission.short}${scores.has(mission.id) ? " ✓" : ""}`;
      option.selected = index === caseIndex;
      return option;
    }),
  );
  $("case-list").replaceChildren(
    ...missions.map((mission, i) => {
      const button = document.createElement("button");
      button.className =
        "case-button" +
        (mode === "mission" && i === caseIndex ? " selected" : "");
      button.setAttribute(
        "aria-pressed",
        String(mode === "mission" && i === caseIndex),
      );
      const number = document.createElement("span"),
        text = document.createElement("span"),
        title = document.createElement("strong"),
        meta = document.createElement("small"),
        mark = document.createElement("span");
      number.textContent = String(i + 1).padStart(2, "0");
      title.textContent = mission.short;
      meta.textContent = mission.category.split(" / ")[0];
      text.append(title, meta);
      mark.className = "case-mark";
      mark.textContent = scores.has(mission.id) ? "✓" : "";
      button.append(number, text, mark);
      button.addEventListener("click", () => {
        if (mode !== "mission" || i !== caseIndex) openCase(i);
      });
      return button;
    }),
  );
  $("solved-count").textContent = `${scores.size} / ${missions.length}`;
  $("total-score").textContent =
    `${[...scores.values()].reduce((a, b) => a + b, 0)} POINTS`;
  $("completion-dots").replaceChildren(
    ...missions.map((m) => {
      const span = document.createElement("span");
      span.className = scores.has(m.id) ? "done" : "";
      return span;
    }),
  );
  renderProgress();
}
function updateButtons() {
  const finished = position === journey.stages.length - 1;
  $("play").textContent = finished
    ? "다시 보기"
    : running
      ? "일시정지"
      : position < 0
        ? mode === "mission"
          ? resolving
            ? "결과 확인하기"
            : "요청 조사하기"
          : mode === "operation" ? "결정 기록 재생" : "요청 시작"
        : "계속 재생";
  $("play").setAttribute("aria-pressed", String(running));
  $("step").disabled = finished;
  $("run-status").className =
    "status-badge" +
    (finished
      ? journey.failed
        ? " error"
        : " done"
      : running
        ? " running"
        : "");
  $("run-status").textContent = finished
    ? journey.failed
      ? "오류 확인"
      : "응답 확인"
    : running
      ? "요청 진행 중"
      : position < 0
        ? "조사 대기"
        : "일시정지";
  document
    .querySelectorAll("#action-options .action-option")
    .forEach((b) => (b.disabled = !evidenceReady || resolving || solved));
  document.querySelectorAll("#operation-choices button")
    .forEach((button) => (button.disabled = !evidenceReady || running));
  $("hint").disabled = hinted || solved || resolving;
}
function reset() {
  stop();
  if (mode === "operation") {
    journey = operation.history.at(-1)?.trace || {
      stages: [{ id: "inspect", node: "browser", title: "조치 선택 대기",
        description: "", duration: 0, elapsed: 0, error: false }],
      total: 0, failed: false,
    };
    evidenceReady = operation.history.length === 0;
  } else journey = createJourney(configuration());
  position = -1;
  $("step-count").textContent =
    `00 / ${String(journey.stages.length).padStart(2, "0")}`;
  $("stage-title").textContent = mode === "operation"
    ? operation.history.length ? "결과 재생" : "조치 선택 대기"
    : resolving
    ? "조건을 바꿨습니다. 결과를 비교해보세요."
    : mode === "mission"
      ? "요청 조사 대기"
      : "요청 대기";
  $("stage-description").textContent = "";
  $("progress-fill").style.width = "0%";
  $("packet").style.left = coordinates.browser;
  $("packet").classList.remove("failed");
  $("elapsed").textContent = (mode === "operation" ? operation.history.at(-1)?.before || 0 : 0) + " ms (가정)";
  $("latency-output").value = $("latency").value + " ms (가정)";
  $("estimated-time").textContent = journey.total + " ms (가정)";
  $("cache-hint").textContent =
    configuration().cache === "http"
      ? "최신 페이지 응답을 재사용해 네트워크를 생략합니다."
      : configuration().cache === "dns"
        ? "IP 주소를 재사용하지만 HTTP 요청은 필요합니다."
        : "DNS 조회부터 서버 응답까지 진행합니다.";
  $("trace").replaceChildren(
    Object.assign(document.createElement("li"), {
      className: "empty-trace",
      textContent: "기록 없음",
    }),
  );
  $("trace-count").textContent = "0 EVENTS";
  document.querySelectorAll("[data-node]").forEach((node) => {
    node.className = "network-node";
    const skipped =
      mode !== "operation" && ((configuration().cache === "http" && node.dataset.node !== "browser") ||
      (configuration().cache === "dns" && node.dataset.node === "dns"));
    node.classList.toggle("skipped", skipped);
    node.querySelector(".node-state").textContent = skipped
      ? "BYPASSED"
      : node.dataset.node === "browser"
        ? "READY"
        : "WAITING";
  });
  updateButtons();
}
function advance() {
  if (position >= journey.stages.length - 1) return;
  const stage = journey.stages[++position];
  document.querySelectorAll("[data-node]").forEach((node) => {
    const current = node.dataset.node === stage.node,
      visited = journey.stages
        .slice(0, position)
        .some((s) => s.node === node.dataset.node);
    node.classList.remove("active", "failed");
    node.classList.toggle("visited", visited && !current);
    if (current) node.classList.add(stage.error ? "failed" : "active");
    node.querySelector(".node-state").textContent = current
      ? stage.error
        ? "FAILED"
        : position === journey.stages.length - 1
          ? "COMPLETE"
          : "ACTIVE"
      : node.classList.contains("skipped")
        ? "BYPASSED"
        : visited
          ? "VISITED"
          : "WAITING";
  });
  $("packet").style.left = coordinates[stage.node];
  $("packet").classList.toggle("failed", stage.error);
  $("stage-title").textContent = stage.title;
  $("stage-description").textContent = assumed(stage.description);
  $("step-count").textContent =
    `${String(position + 1).padStart(2, "0")} / ${String(journey.stages.length).padStart(2, "0")}`;
  $("progress-fill").style.width =
    `${((position + 1) / journey.stages.length) * 100}%`;
  const elapsed = stage.elapsed + (mode === "operation" ? operation.history.at(-1)?.before || 0 : 0);
  $("elapsed").textContent = elapsed + " ms (가정)";
  document.querySelectorAll("#operation-path span").forEach((hop) =>
    hop.classList.toggle("active", hop.dataset.name === stage.title));
  if (position === 0) $("trace").replaceChildren();
  const row = document.createElement("li"),
    time = document.createElement("time"),
    text = document.createElement("span");
  time.textContent = elapsed + " ms (가정)";
  text.textContent = stage.code || logCodes[stage.id] || stage.title;
  if (stage.error) text.className = "error-text";
  row.append(time, text);
  $("trace").append(row);
  $("trace").scrollTop = $("trace").scrollHeight;
  $("trace-count").textContent = position + 1 + " EVENTS";
  if (position === journey.stages.length - 1) {
    stop();
    if (mode === "operation") {
      evidenceReady = true;
      if (operation.phase === "complete" && !operationAwarded) {
        operationAwarded = true;
        const key = operationKey(), score = operationView(operation).score;
        operationScores.set(key, Math.max(operationScores.get(key) || 0, score));
        if (!operation.hinted && operation.faults === 0) recordCompletion(key);
      }
      renderOperation();
    }
    if (mode === "mission") {
      if (resolving) finishResolution();
      else if (!solved) {
        evidenceReady = true;
        $("action-instruction").textContent =
          "기록을 확인했습니다. 가장 적절한 조치를 선택하세요.";
      }
    }
  }
  updateButtons();
}
function schedule() {
  clearTimeout(timer);
  if (!running) return;
  timer = setTimeout(
    () => {
      if (!running) return;
      advance();
      schedule();
    },
    (800 + (journey.stages[position + 1]?.duration || 0)) /
      Number(mode === "operation" ? $("operation-speed").value : $("speed").value),
  );
}
function play() {
  if (running) {
    stop();
    updateButtons();
    return;
  }
  if (position === journey.stages.length - 1) reset();
  if (position < 0) advance();
  if (position === journey.stages.length - 1) return;
  running = true;
  updateButtons();
  schedule();
}
let pausedCase = null, pausedOperationPosition = -1;
function setMode(next) {
  if (mode === "operation" && next !== mode) pausedOperationPosition = position;
  if (mode === "mission" && next !== mode && journey) {
    pausedCase = {position, currentConfig, resolving, solved, wrong, hinted, evidenceReady,
      points: $("case-points").textContent, instruction: $("action-instruction").textContent};
  }
  mode = next;
  $("stage-description").hidden = false;
  $("operation-mode").classList.toggle("selected", mode === "operation");
  $("operation-mode").setAttribute("aria-pressed", String(mode === "operation"));
  $("mission-mode").classList.toggle("selected", mode === "mission");
  $("free-mode").classList.toggle("selected", mode === "free");
  $("mission-mode").setAttribute("aria-pressed", String(mode === "mission"));
  $("free-mode").setAttribute("aria-pressed", String(mode === "free"));
  $("mission-actions").hidden = mode !== "mission";
  $("free-controls").hidden = mode !== "free";
  $("operation-controls").hidden = mode !== "operation";
  $("operation-actions").hidden = mode !== "operation";
  $("operation-path").hidden = mode !== "operation";
  $("case-list").hidden = mode !== "mission";
  document.querySelector(".mobile-case-picker").hidden = mode !== "mission";
  configureMap();
}

function configureMap() {
  const map = document.querySelector(".network-map"), packet = $("packet");
  const nodes = mode === "operation" && operation.diagnostic
    ? operation.id === "retry-cascade"
      ? [["browser", "클라이언트", "▣"], ["connection", "게이트웨이", "◇"], ["server", "서버", "▤"]]
      : [["browser", "응답 캐시", "▣"], ["dns", "DNS", "◎"], ["connection", "TCP/TLS", "⋈"], ["server", "서버", "▤"]]
    : mode === "operation"
    ? [["browser", "기기", "▣"], ["dns", "DNS", "◎"], ["gateway", "게이트웨이", "◇"],
      ["router", "중계 홉", "⌁"], ["connection", "TCP/TLS", "⋈"], ["server", "서버", "▤"]]
    : [["browser", "브라우저", "▣"], ["dns", "DNS", "◎"], ["connection", "TCP / TLS", "⋈"], ["server", "웹 서버", "▤"]];
  map.classList.toggle("operation-map", mode === "operation" && !operation.diagnostic);
  map.classList.toggle("retry-map", mode === "operation" && operation.id === "retry-cascade");
  map.replaceChildren(...nodes.map(([id, label, icon], index) => {
    coordinates[id] = `${((index + 0.5) / nodes.length) * 100}%`;
    const node = document.createElement("div"), glyph = document.createElement("span"),
      title = document.createElement("strong"), state = document.createElement("span");
    node.className = "network-node"; node.dataset.node = id;
    glyph.className = "node-icon"; glyph.textContent = icon; glyph.setAttribute("aria-hidden", "true");
    title.textContent = label; state.className = "node-state"; state.textContent = "WAITING";
    node.append(glyph, title, state); return node;
  }), packet);
}

function operationKey() { return `${operation.id}:${operation.variant}:${operation.hard}`; }

function openOperation() {
  stop();
  operation = createOperation($("operation-picker").value, Number($("variant").value), $("difficulty").value === "hard");
  operationAwarded = false;
  operationHintText = "";
  showOperation();
}
function showOperation() {
  setMode("operation");
  resolving = false; solved = false;
  const { definition } = operationView(operation);
  $("case-number").textContent = `OPERATION ${String(operation.variant + 1).padStart(2, "0")}`;
  $("case-category").textContent = `${operation.diagnostic ? "네트워크 진단" : "연결 작전"} · ${operation.hard ? "하드" : "일반"}`;
  $("case-title").textContent = definition.title;
  $("case-brief").textContent = assumed(definition.brief);
  $("case-objective").textContent = definition.goal;
  renderRail(); reset(); renderOperation();
}

function chooseOperation(actionId) {
  if (mode !== "operation" || !evidenceReady || running) return;
  operation = takeDecision(operation, actionId);
  reset();
  $("operation-title").textContent = "결과 확인 중";
  $("operation-feedback").textContent = "기록이 끝나면 다음 판단이 열립니다.";
  $("operation-feedback").className = "action-feedback";
  $("operation-feedback").hidden = false;
  $("operation-hint").disabled = true;
  play();
}

function renderOperation() {
  const view = operationView(operation), finished = ["complete", "failed"].includes(operation.phase),
    route = operation.routes.find((r) => r.id === operation.routeId);
  $("operation-title").textContent = view.title;
  $("operation-evidence").textContent = assumed(view.evidence);
  $("operation-evidence").hidden = finished;
  $("stage-description").hidden = finished;
  $("operation-budget").textContent = `${operation.elapsed} / ${operation.budget} ms (가정) · 조치 ${operation.attempts} / ${operation.maxAttempts} · 최고 ${operationScores.get(operationKey()) || 0} PT`;
  $("case-points").textContent = finished ? `${view.score} PT` : `${Math.max(10, 100 - operation.faults * 15 - (operation.hinted ? 20 : 0))} PT`;
  $("operation-choices").replaceChildren(...view.choices.map((choice) => {
    const button = document.createElement("button"), title = document.createElement("strong"), detail = document.createElement("span");
    button.className = "action-option"; title.textContent = choice.label;
    detail.className = "option-detail"; detail.textContent = assumed(choice.detail);
    button.append(title, detail); button.addEventListener("click", () => chooseOperation(choice.id));
    return button;
  }));
  $("operation-feedback").textContent = operation.feedback;
  $("operation-feedback").className = "action-feedback" + (operation.phase === "complete" ? " success" : "");
  $("operation-feedback").hidden = finished || operation.history.length === 0;
  $("operation-hint").disabled = operation.hard || operation.hinted || finished || !evidenceReady;
  $("operation-hint").textContent = operation.hard ? "하드 · 힌트 없음" : operation.hinted ? "힌트 사용됨" : "힌트 · −20 PT";
  $("operation-hint-text").hidden = !operationHintText;
  $("operation-hint-text").textContent = operationHintText;
  $("operation-result").hidden = !finished;
  $("operation-result-title").textContent = operation.phase === "complete" ? `${operation.diagnostic ? "진단" : "작전"} 완료 · ${view.score} PT` : "예산 소진";
  $("operation-result-text").textContent = operation.phase === "complete"
    ? operation.diagnostic ? operation.feedback
    : `${operation.elapsed} ms (가정) · ${operation.attempts}번 판단 · ${operation.id === "offline-copy" ? "저장본 표시" : `${operation.count}개 조각 수신 / TLS 검증`}`
    : operation.feedback;
  $("diagnostic-summary").hidden = !operation.diagnostic;
  $("diagnostic-summary").textContent = operation.diagnostic
    ? operation.id === "cache-expiry"
      ? `캐시 나이 ${operation.age} / ${operation.lifetime} ms (가정) · 본문 ${operation.body} · HTTP ${operation.status || "요청 전"}`
      : `${operation.baseline ? `기존: GET ${operation.baseline.submitted}개 · 수신 ${operation.baseline.completed}/3 · 배출 ${operation.baseline.drainTime} ms (가정)` : "GET 3개 · FIFO 처리 슬롯 1개"}${operation.repaired ? ` / 변경 후: GET ${operation.repaired.submitted}개 · 수신 ${operation.repaired.completed}/3 · 배출 ${operation.repaired.drainTime} ms (가정)` : ""}`
    : "";
  $("packet-caption").hidden = !!operation.diagnostic;
  $("packet-caption").textContent = operation.id === "offline-copy" && operation.phase === "complete"
    ? "응답 캐시 사용 · 서버 패킷 전송을 생략했습니다."
    : "ACK: 수신 확인 · LOST: 유실 · WAIT: 미전송. 재전송 후에는 ACK로 바뀝니다.";
  $("packet-ledger").replaceChildren(...Array.from({ length: operation.count }, (_, index) => {
    const id = index + 1, records = operation.packets.filter((p) => p.id === id),
      ack = records.some((p) => p.status === "ack"), status = ack ? "ack" : records.length ? "lost" : "wait",
      chip = document.createElement("span");
    chip.className = `packet-chip ${status}`;
    chip.textContent = `#${id} ${status.toUpperCase()}${records.some((p) => p.retry) ? " ↻" : ""}`;
    return chip;
  }));
  $("operation-timeline").replaceChildren(...operation.history.map((entry) => {
    const row = document.createElement("li"), label = document.createElement("span"), meter = document.createElement("meter"), time = document.createElement("span");
    label.textContent = entry.label; meter.min = 0; meter.max = operation.budget; meter.value = entry.trace.total;
    meter.setAttribute("aria-label", `${entry.label}: ${entry.trace.total} ms (가정)`);
    time.textContent = `+${entry.trace.total} ms → ${entry.after} ms (가정)`;
    const details = document.createElement("details"), summary = document.createElement("summary"), events = document.createElement("ol");
    details.className = "decision-events"; summary.textContent = "이 판단의 요청 기록";
    events.append(...entry.trace.stages.map((stage) => {
      const event = document.createElement("li");
      event.textContent = `${entry.before + stage.elapsed} ms (가정) · ${stage.code || stage.title}`;
      if (stage.error) event.className = "error-text";
      return event;
    }));
    details.append(summary, events); row.append(label, meter, time, details); return row;
  }));
  $("operation-path").replaceChildren(...(route ? ["기기", ...route.hops, "서버"] : ["경로 선택 전"]).map((name) => {
    const span = document.createElement("span"); span.textContent = name; span.dataset.name = name; return span;
  }));
  updateButtons();
}
function caseHeading(index, mission) {
  $("case-number").textContent = `CASE ${String(index + 1).padStart(2, "0")}`;
  $("case-category").textContent = mission.category;
  $("case-title").textContent = mission.title;
  $("case-brief").textContent = assumed(mission.brief);
  $("case-objective").textContent = mission.objective;
}
function returnToCase() {
  if (mode === "mission") return;
  if (!pausedCase) { openCase(caseIndex); return; }
  stop();
  const saved = pausedCase;
  pausedCase = null;
  setMode("mission");
  caseHeading(caseIndex, missions[caseIndex]);
  ({currentConfig, resolving, solved, wrong, hinted, evidenceReady} = saved);
  $("case-points").textContent = saved.points;
  renderRail();
  // Rebuild the shared trace without replaying user decisions or awarding points.
  reset();
  for (let i = 0; i <= saved.position; i++) advance();
  $("action-instruction").textContent = saved.instruction;
}
function openCase(index) {
  if (!Number.isInteger(index) || index < 0 || index >= missions.length)
    throw new TypeError("Invalid case");
  stop();
  caseIndex = index;
  setMode("mission");
  const mission = missions[index];
  currentConfig = { ...mission.config };
  evidenceReady = false;
  resolving = false;
  solved = false;
  wrong = 0;
  hinted = false;
  pausedCase = null;
  caseHeading(index, mission);
  $("case-points").textContent = "100 PT";
  $("hint-text").hidden = true;
  $("resolution").hidden = true;
  $("action-feedback").hidden = true;
  $("action-instruction").textContent =
    "먼저 요청을 끝까지 조사하세요. 기록을 확인하면 조치를 선택할 수 있습니다.";
  $("action-options").replaceChildren(
    ...mission.actions.map((action, i) => {
      const button = document.createElement("button"),
        number = document.createElement("span"),
        text = document.createElement("strong");
      button.className = "action-option";
      number.textContent = `OPTION ${String(i + 1).padStart(2, "0")}`;
      text.textContent = action.label;
      button.append(number, text);
      button.addEventListener("click", () => chooseAction(action.id));
      return button;
    }),
  );
  $("hint").textContent = "힌트 보기 · −20 PT";
  renderRail();
  reset();
}
function showFree() {
  stop();
  setMode("free");
  evidenceReady = false;
  resolving = false;
  solved = false;
  $("case-number").textContent = "SANDBOX";
  $("case-category").textContent = "FREE EXPERIMENT";
  $("case-title").textContent = "같은 요청, 다른 경로.";
  $("case-brief").textContent =
    "캐시와 오류를 바꾸고 각 단계가 생략되거나 멈추는 지점을 비교하세요.";
  $("case-objective").textContent = "조건을 바꾸고 결과를 직접 관찰하세요.";
  $("case-points").textContent = "NO SCORE";
  renderRail();
  reset();
}
function chooseAction(actionId) {
  if (!evidenceReady || resolving || solved) return;
  const result = assessAction(missions[caseIndex].id, actionId, {
    wrong,
    hinted,
  });
  $("action-feedback").hidden = false;
  if (!result.correct) {
    wrong++;
    $("action-feedback").className = "action-feedback";
    $("action-feedback").textContent = result.feedback;
    $("case-points").textContent =
      `${Math.max(10, 100 - wrong * 15 - (hinted ? 20 : 0))} PT`;
    return;
  }
  stop();
  resolving = true;
  currentConfig = result.config;
  $("action-feedback").className = "action-feedback success";
  $("action-feedback").textContent =
    "조치를 적용했습니다. 바뀐 요청 경로를 확인해보세요.";
  reset();
  play();
  document.querySelector(".journey").scrollIntoView({
    behavior: reducedMotion.matches ? "auto" : "smooth",
    block: "center",
  });
}
function finishResolution() {
  const mission = missions[caseIndex],
    result = assessAction(
      mission.id,
      mission.actions.find((a) => a.correct).id,
      { wrong, hinted },
    );
  resolving = false;
  solved = true;
  scores.set(mission.id, Math.max(scores.get(mission.id) || 0, result.score));
  if (!hinted && wrong === 0) recordCompletion(`case:${mission.id}`);
  $("case-points").textContent = result.score + " PT";
  $("action-feedback").hidden = true;
  $("resolution").hidden = false;
  $("resolution-title").textContent = `사건 해결 · ${result.score} PT`;
  $("resolution-explanation").textContent = result.explanation;
  $("comparison").replaceChildren(
    ...[
      ["BEFORE", createJourney(mission.config)],
      ["AFTER", journey],
    ].map(([label, run]) => {
      const box = document.createElement("div"),
        small = document.createElement("small"),
        strong = document.createElement("strong"),
        p = document.createElement("p");
      small.textContent = label;
      strong.textContent = run.total + " ms (가정)";
      p.textContent = `${run.stages.length}단계 · ${run.failed ? "요청 중단" : "페이지 표시"}`;
      box.append(small, strong, p);
      return box;
    }),
  );
  $("next-case").textContent =
    caseIndex === 5 ? "첫 사건으로 돌아가기" : "다음 사건";
  $("action-instruction").textContent =
    scores.size === 6
      ? "6개의 사건을 모두 해결했습니다. 다른 조치나 자유 실험도 비교해보세요."
      : "해결 전과 후의 기록을 비교하고 다음 사건으로 진행하세요.";
  renderRail();
}
$("play").addEventListener("click", play);
$("clear-progress").addEventListener("click", () => {
  $("clear-progress").focus({preventScroll:true});
  const snapshot = progressStore.list();
  confirmRemoval(`독립 완료 기록 ${snapshot.length}개를 모두 지울까요?`, () => updateProgress(() => {
    if (JSON.stringify(progressStore.list()) !== JSON.stringify(snapshot)) {
      storageMessage = "기록이 바뀌어 삭제를 취소했습니다.";
      renderProgress();
      return;
    }
    storageMessage = progressStore.clear() ? "기기 완료 기록을 지웠습니다." : "기록 삭제를 완료하지 못했습니다.";
    renderProgress();
  }));
});
$("step").addEventListener("click", () => {
  stop();
  advance();
});
$("restart").addEventListener("click", reset);
$("mission-mode").addEventListener("click", returnToCase);
$("case-picker").addEventListener("change", () =>
  openCase(Number($("case-picker").value)),
);
$("free-mode").addEventListener("click", () => { if (mode !== "free") showFree(); });
$("operation-mode").addEventListener("click", () => {
  if (mode === "operation") return;
  // Completed operations reopen as a fresh attempt with the best score intact.
  if (operationAwarded) { openOperation(); return; }
  stop();
  showOperation();
  // Rebuild only the visible trace. Keep decisions and hint use.
  for (let i = 0; i <= pausedOperationPosition; i++) advance();
});
$("retry-operation").addEventListener("click", openOperation);
function changeOperation() {
  const settings = {"operation-picker":operation.id, variant:String(operation.variant), difficulty:operation.hard ? "hard" : "normal"};
  if (Object.entries(settings).every(([id,value]) => $(id).value === value)) return;
  if ((operation.hinted || operation.attempts) && !["complete","failed"].includes(operation.phase) &&
      !window.confirm("설정을 바꾸면 지금까지의 조치와 힌트 사용 내역이 초기화됩니다. 새 작전을 시작할까요?")) {
    for (const [id,value] of Object.entries(settings)) $(id).value = value;
    return;
  }
  openOperation();
}
for (const id of ["operation-picker", "variant", "difficulty"]) $(id).addEventListener("change", changeOperation);
$("operation-speed").addEventListener("change", schedule);
$("new-operation").addEventListener("click", () => {
  $("variant").value = String((Number($("variant").value) + 1) % 3);
  changeOperation();
});
$("operation-hint").addEventListener("click", () => {
  if (!evidenceReady || operation.hard || operation.hinted) return;
  operationHintText = operationView(operation).hint;
  operation = useOperationHint(operation); renderOperation();
  $("operation-hint-text").focus();
});
$("hint").addEventListener("click", () => {
  if (hinted || solved || resolving) return;
  hinted = true;
  $("hint-text").hidden = false;
  $("hint-text").textContent = missions[caseIndex].hint;
  $("hint").textContent = "힌트 사용됨";
  $("case-points").textContent = `${Math.max(10, 100 - wrong * 15 - 20)} PT`;
  updateButtons();
});
$("next-case").addEventListener("click", () =>
  openCase((caseIndex + 1) % missions.length),
);
$("replay-case").addEventListener("click", () => openCase(caseIndex));
for (const id of ["cache", "scenario", "latency"])
  $(id).addEventListener("input", () => {
    if (mode === "free") reset();
  });
$("speed").addEventListener("input", schedule);
document.querySelectorAll("[data-concept]").forEach((button) =>
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-concept]").forEach((b) => {
      const active = b === button;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    $("concept-text").textContent = concepts[button.dataset.concept];
  }),
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    updateButtons();
  }
});
window.addEventListener("pagehide", stop);
$("concept-text").textContent = concepts.dns;
$("operation-picker").replaceChildren(...[...operations, ...diagnostics].map((entry) => {
  const option = document.createElement("option"); option.value = entry.id; option.textContent = entry.short; return option;
}));
openOperation();
if (document.modelContext?.registerTool) {
  const lifecycle = new AbortController();
  const tools = [
    {
      name: "configure_journey",
      title: "자유 실험 설정",
      description:
        "자유 실험으로 이동해 캐시, 오류와 지연 조건을 설정합니다. 미션 점수를 변경하거나 실제 네트워크 요청을 보내지 않습니다.",
      inputSchema: {
        type: "object",
        properties: {
          cache: { type: "string", enum: ["none", "dns", "http"] },
          scenario: {
            type: "string",
            enum: ["normal", "dns-error", "server-error", "offline"],
          },
          latency: {
            type: "number",
            minimum: 20,
            maximum: 300,
            multipleOf: 10,
          },
        },
        required: ["cache", "scenario", "latency"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute(input) {
        if (
          !input ||
          Object.keys(input).some(
            (k) => !["cache", "scenario", "latency"].includes(k),
          ) ||
          ["cache", "scenario", "latency"].some((key) => !Object.hasOwn(input, key)) ||
          input.latency % 10 !== 0
        )
          throw new TypeError("Invalid configuration");
        createJourney(input);
        $("cache").value = input.cache;
        $("scenario").value = input.scenario;
        $("latency").value = input.latency;
        showFree();
        return {
          ...configuration(),
          stages: journey.stages.length,
          modelTimeMs: journey.total,
        };
      },
    },
    {
      name: "advance_journey",
      title: "요청 단계 진행",
      description:
        "현재 화면의 요청 기록을 한 단계씩 진행합니다. 기록이 끝나면 모델 결과를 표시하며 조치는 선택하지 않습니다.",
      inputSchema: {
        type: "object",
        properties: { count: { type: "integer", minimum: 1, maximum: 7 } },
        required: ["count"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute(input) {
        if (
          !input ||
          Object.keys(input).some((k) => k !== "count") ||
          !Number.isInteger(input.count) ||
          input.count < 1 ||
          input.count > 7
        )
          throw new TypeError("Invalid count");
        stop();
        for (let i = 0; i < input.count; i++) advance();
        return {
          completedSteps: position + 1,
          title: journey.stages[position]?.title,
          done: position === journey.stages.length - 1,
          failed: journey.stages[position]?.error || false,
        };
      },
    },
  ];
  for (const tool of tools) {
    try {
      Promise.resolve(
        document.modelContext.registerTool(tool, { signal: lifecycle.signal }),
      ).catch(() => {});
    } catch {}
  }
  window.addEventListener("pagehide", () => lifecycle.abort(), { once: true });
}
