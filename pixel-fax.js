"use strict";

const SIDE = 16;
const TOTAL = SIDE * SIDE;
const FRAGMENT = "#fax1=";
const grid = document.getElementById("fax-grid");
const editor = document.getElementById("edit-controls");
const receiver = document.getElementById("receive-controls");
const sharePanel = document.getElementById("share-panel");
const shareUrl = document.getElementById("share-url");
const status = document.getElementById("fax-status");
const sendButton = document.getElementById("send");
const undoButton = document.getElementById("undo");
const inkButton = document.getElementById("ink");
const rubberButton = document.getElementById("rubber");
const replyButton = document.getElementById("reply");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const cells = [];
const historyStack = [];
let pixels = new Uint8Array(TOTAL);
let brush = 1;
let activeCell = 0;
let receiving = false;
let scanTimer;
let pointer = null;
let previousCell = null;
let strokeStart = null;

function restoreTheme() {
  try {
    const night = localStorage.getItem("yao-site-theme") === "night";
    document.documentElement.dataset.theme = night ? "night" : "day";
    document.querySelector('meta[name="theme-color"]').content = night ? "#11182c" : "#f5f7ff";
  } catch { /* Local files may have restricted storage. */ }
}
window.addEventListener("pageshow", restoreTheme);
window.addEventListener("storage", event => {
  if (event.key === "yao-site-theme" || event.key === null) restoreTheme();
});

for (let row = 0; row < SIDE; row++) {
  const strip = document.createElement("div");
  strip.className = "fax-row";
  strip.setAttribute("role", "row");
  for (let column = 0; column < SIDE; column++) {
    const index = row * SIDE + column;
    const dot = document.createElement("div");
    dot.className = "fax-dot";
    dot.dataset.index = String(index);
    dot.setAttribute("role", "gridcell");
    dot.setAttribute("aria-label", "第 " + (row + 1) + " 行，第 " + (column + 1) + " 格");
    dot.setAttribute("aria-selected", "false");
    dot.tabIndex = index === 0 ? 0 : -1;
    cells.push(dot);
    strip.append(dot);
  }
  grid.append(strip);
}

function serialize() {
  let data = "";
  for (let start = 0; start < TOTAL; start += 8) {
    let byte = 0;
    for (let bit = 0; bit < 8; bit++) byte = (byte << 1) | pixels[start + bit];
    data += String.fromCharCode(byte);
  }
  return btoa(data).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function deserialize(fragment) {
  if (!fragment.startsWith(FRAGMENT)) return null;
  const payload = fragment.slice(FRAGMENT.length);
  // 32 bytes encode to 43 unpadded characters. The final two unused bits must be zero.
  if (!/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(payload)) return null;
  const bytes = atob(payload.replaceAll("-", "+").replaceAll("_", "/") + "=");
  return Uint8Array.from({length: TOTAL}, (_, index) =>
    (bytes.charCodeAt(Math.floor(index / 8)) >> (7 - index % 8)) & 1
  );
}

function renderPixels(start = 0, end = TOTAL) {
  for (let index = start; index < end; index++) {
    cells[index].setAttribute("aria-selected", String(Boolean(pixels[index])));
  }
}

function refreshEditor() {
  const count = pixels.reduce((sum, value) => sum + value, 0);
  document.getElementById("ink-count").textContent = count + " / 256 格已着墨";
  sendButton.disabled = count === 0;
  undoButton.disabled = historyStack.length === 0;
}

function remember(before) {
  if (before.every((value, index) => value === pixels[index])) return;
  historyStack.push(before);
  if (historyStack.length > 60) historyStack.shift();
  sharePanel.hidden = true;
  status.textContent = "";
}

function setActive(index, moveFocus = true) {
  cells[activeCell].tabIndex = -1;
  activeCell = index;
  cells[index].tabIndex = 0;
  if (moveFocus) cells[index].focus({preventScroll: true});
}

grid.addEventListener("focusin", event => {
  if (event.target.matches(".fax-dot")) setActive(Number(event.target.dataset.index), false);
});

function chooseBrush(value) {
  brush = value;
  inkButton.setAttribute("aria-pressed", String(brush === 1));
  rubberButton.setAttribute("aria-pressed", String(brush === 0));
}
inkButton.addEventListener("click", () => chooseBrush(1));
rubberButton.addEventListener("click", () => chooseBrush(0));

function paint(index) {
  pixels[index] = brush;
  cells[index].setAttribute("aria-selected", String(Boolean(brush)));
}

// Connect sampled pointer positions so a quick stroke still has a continuous line.
function paintTo(index) {
  if (previousCell === null) {
    paint(index);
  } else {
    const x = previousCell % SIDE;
    const y = Math.floor(previousCell / SIDE);
    const dx = index % SIDE - x;
    const dy = Math.floor(index / SIDE) - y;
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    for (let step = 1; step <= steps; step++) {
      const column = Math.round(x + dx * step / steps);
      const row = Math.round(y + dy * step / steps);
      paint(row * SIDE + column);
    }
  }
  previousCell = index;
}

function cellUnder(event) {
  const target = document.elementFromPoint(event.clientX, event.clientY);
  return target?.closest("#fax-grid .fax-dot");
}
grid.addEventListener("pointerdown", event => {
  const cell = cellUnder(event);
  if (receiving || pointer !== null || event.button !== 0 || !cell) return;
  event.preventDefault();
  pointer = event.pointerId;
  grid.setPointerCapture(pointer);
  strokeStart = pixels.slice();
  previousCell = null;
  setActive(Number(cell.dataset.index));
  paintTo(activeCell);
});
grid.addEventListener("pointermove", event => {
  if (pointer !== event.pointerId) return;
  const cell = cellUnder(event);
  if (cell) paintTo(Number(cell.dataset.index));
  else previousCell = null;
});
function finishStroke(event) {
  if (pointer !== event.pointerId) return;
  pointer = null;
  remember(strokeStart);
  strokeStart = null;
  previousCell = null;
  refreshEditor();
}
grid.addEventListener("pointerup", finishStroke);
grid.addEventListener("pointercancel", finishStroke);
grid.addEventListener("lostpointercapture", finishStroke);

grid.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const x = activeCell % SIDE;
  const y = Math.floor(activeCell / SIDE);
  let next = activeCell;
  switch (event.key) {
    case "ArrowLeft": if (x > 0) next--; break;
    case "ArrowRight": if (x < SIDE - 1) next++; break;
    case "ArrowUp": if (y > 0) next -= SIDE; break;
    case "ArrowDown": if (y < SIDE - 1) next += SIDE; break;
    case "Home": next -= x; break;
    case "End": next += SIDE - 1 - x; break;
    case " ":
    case "Enter":
      if (!receiving) {
        const before = pixels.slice();
        paint(activeCell);
        remember(before);
        refreshEditor();
      }
      break;
    default: return;
  }
  event.preventDefault();
  setActive(next);
});

undoButton.addEventListener("click", () => {
  const before = historyStack.pop();
  if (!before) return;
  pixels = before;
  renderPixels();
  sharePanel.hidden = true;
  status.textContent = "已撤销上一笔。";
  refreshEditor();
});

sendButton.addEventListener("click", () => {
  const url = new URL(location.href);
  url.search = "";
  url.hash = FRAGMENT + serialize();
  shareUrl.value = url.href;
  document.getElementById("preview").href = url.href;
  const localAddress = url.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  document.getElementById("local-tip").hidden = !localAddress;
  sharePanel.hidden = false;
  status.textContent = "传真已装进链接。";
  shareUrl.focus();
  shareUrl.select();
});
document.getElementById("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    status.textContent = "已复制收件链接。";
  } catch {
    shareUrl.focus();
    shareUrl.select();
    status.textContent = "收件链接已选中，可以手动复制。";
  }
});

function setMode(readOnly) {
  receiving = readOnly;
  editor.hidden = readOnly;
  receiver.hidden = !readOnly;
  sharePanel.hidden = true;
  if (readOnly) grid.removeAttribute("aria-describedby");
  else grid.setAttribute("aria-describedby", "draw-tip");
  grid.setAttribute("aria-readonly", String(readOnly));
  document.getElementById("controls-title").textContent = readOnly ? "收到像素传真" : "画一张传真";
  document.getElementById("paper-label").textContent = readOnly ? "收件稿纸" : "发件稿纸";
}

function finishReceiving() {
  clearTimeout(scanTimer);
  renderPixels();
  replyButton.disabled = false;
  status.textContent = "收件完成。";
}

function openAddress() {
  clearTimeout(scanTimer);
  if (pointer !== null && grid.hasPointerCapture(pointer)) grid.releasePointerCapture(pointer);
  pointer = null;
  strokeStart = null;
  historyStack.length = 0;
  const message = deserialize(location.hash);
  pixels = message || new Uint8Array(TOTAL);
  setActive(0, false);
  setMode(Boolean(message));
  chooseBrush(1);
  if (!message) {
    renderPixels();
    refreshEditor();
    status.textContent = location.hash ? "这条传真链接不完整。可以请对方重发，或在这里画一张。" : "";
    return;
  }
  if (reducedMotion.matches) {
    finishReceiving();
    return;
  }
  cells.forEach(cell => cell.setAttribute("aria-selected", "false"));
  replyButton.disabled = true;
  status.textContent = "正在收件……";
  let row = 0;
  function revealRow() {
    renderPixels(row * SIDE, (row + 1) * SIDE);
    row++;
    if (row === SIDE) finishReceiving();
    else scanTimer = setTimeout(revealRow, 85);
  }
  revealRow();
}

replyButton.addEventListener("click", () => {
  const url = new URL(location.href);
  url.hash = "";
  try { history.replaceState(null, "", url); } catch {}
  setMode(false);
  refreshEditor();
  status.textContent = "可以在收到的图上继续画。";
  setActive(0);
});
reducedMotion.addEventListener("change", () => {
  if (receiving && reducedMotion.matches) finishReceiving();
});
window.addEventListener("hashchange", openAddress);
openAddress();
