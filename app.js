const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const STORAGE_KEY = "adong-health-readings";
const SETTINGS_KEY = "adong-health-settings";
const MESSAGE_HISTORY_KEY = "adong-message-history";
const API_BASE = (window.ADONG_API_BASE || "").replace(/\/$/, "");
const apiUrl = (path) => `${API_BASE}${path}`;
let settings = { fastingMin: 3.9, fastingMax: 7, postMealMin: 3.9, postMealMax: 10, autoSpeak: false, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") };
const demo = [
  { value: 7.1, period: "空腹", medicine: "已服药", time: Date.now() - 6 * 864e5 },
  { value: 6.9, period: "空腹", medicine: "已服药", time: Date.now() - 5 * 864e5 },
  { value: 6.4, period: "空腹", medicine: "已服药", time: Date.now() - 4 * 864e5 },
  { value: 6.8, period: "空腹", medicine: "已服药", time: Date.now() - 3 * 864e5 },
  { value: 6.5, period: "空腹", medicine: "已服药", time: Date.now() - 2 * 864e5 },
  { value: 7.2, period: "空腹", medicine: "已服药", time: Date.now() - 864e5 },
  { value: 6.8, period: "空腹", medicine: "已服药", time: Date.now() }
];
let readings = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || demo;
let historyStack = ["home"];
let currentPeriod = "空腹";
let currentMeal = "早餐后";
let currentMedicine = "已服药";
let pendingReading = null;

function go(name, addHistory = true) {
  const id = `${name}Screen`;
  if (!document.getElementById(id)) return;
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  $("#bottomNav").style.display = name === "home" ? "grid" : "none";
  if (addHistory && historyStack.at(-1) !== name) historyStack.push(name);
  window.scrollTo(0, 0);
  if (name === "trend") drawChart("#largeChart", 620, 300);
  if (name === "records") renderRecords();
}

function back() {
  historyStack.pop();
  go(historyStack.at(-1) || "home", false);
}

function formatClock(time) {
  const d = new Date(time);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function classify(value, period) {
  const afterMeal = period.includes("后");
  const min = afterMeal ? settings.postMealMin : settings.fastingMin;
  const max = afterMeal ? settings.postMealMax : settings.fastingMax;
  if (value < min) return "low";
  if (value > max) return "high";
  return "steady";
}

function updateHome() {
  const latest = readings.at(-1), prev = readings.at(-2);
  $("#homeValue").textContent = latest.value.toFixed(1);
  $("#homeMeta").textContent = `◷ ${latest.period} · 今天 ${formatClock(latest.time)}`;
  const diff = prev ? latest.value - prev.value : 0;
  $("#homeDelta").textContent = `${diff > .1 ? "↑" : diff < -.1 ? "↓" : "→"} ${Math.abs(diff) <= .1 ? "和上次基本持平" : `比上次${diff > 0 ? "高" : "低"} ${Math.abs(diff).toFixed(1)}`}`;
  const state = classify(latest.value, latest.period);
  $("#statusBadge").textContent = state === "steady" ? "✓ 平稳" : state === "high" ? "! 偏高" : "! 偏低";
  $("#statusBadge").style.color = state === "steady" ? "#079c69" : "#d8543f";
  const meal = getMealSuggestion(state, latest, diff);
  const mealText = $(".meal-card strong");
  const mealIcon = $(".meal-art");
  if (mealText) mealText.textContent = meal.text;
  if (mealIcon) mealIcon.textContent = meal.icon;
  drawChart("#miniChart", 620, 180);
}

function getMealSuggestion(state, reading, diff = 0) {
  const rising = diff > .5;
  const falling = diff < -.5;
  if (state === "high") {
    if (reading.period.includes("后")) return { icon: "🥦", text: "下一餐主食先减量，蔬菜和蛋白质正常吃" };
    return { icon: "🍚", text: rising ? "主食半碗，青菜两拳，先别加餐" : "主食定量，少油少盐，饭后散步" };
  }
  if (state === "low") return { icon: "🍬", text: "先按医生方案处理低血糖，稳定后再吃饭" };
  if (rising) return { icon: "🥗", text: "血糖在抬头，下一餐主食半碗就好" };
  if (falling) return { icon: "🥣", text: "趋势在下降，规律吃饭，别空腹太久" };
  return { icon: "🥗", text: "蔬菜两拳＋蛋白质一掌＋主食半碗" };
}

function drawChart(selector, width, height) {
  const svg = $(selector);
  const data = readings.slice(-7);
  const pad = selector === "#miniChart" ? 28 : 42;
  const min = Math.min(...data.map((x) => x.value), 4) - .5;
  const max = Math.max(...data.map((x) => x.value), 10) + .5;
  const x = (i) => pad + i * (width - pad * 2) / Math.max(1, data.length - 1);
  const y = (v) => pad + (max - v) * (height - pad * 2) / (max - min);
  const points = data.map((d, i) => `${x(i)},${y(d.value)}`).join(" ");
  svg.innerHTML = `
    ${[4,7,10].map(v => `<line x1="${pad}" y1="${y(v)}" x2="${width-pad}" y2="${y(v)}" stroke="#e2e8ef"/><text x="2" y="${y(v)+4}" fill="#8995a5" font-size="12">${v}</text>`).join("")}
    <polyline points="${points}" fill="none" stroke="#18bd82" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${data.map((d,i) => `<circle cx="${x(i)}" cy="${y(d.value)}" r="7" fill="#fff" stroke="#18bd82" stroke-width="4"/><text x="${x(i)}" y="${Math.max(14,y(d.value)-13)}" text-anchor="middle" fill="#17202a" font-size="14" font-weight="700">${d.value.toFixed(1)}</text>`).join("")}
  `;
}

function selectSegment(container, button) {
  container.querySelectorAll("button").forEach((b) => b.classList.toggle("selected", b === button));
}

function pickVariation(items) {
  const history = JSON.parse(localStorage.getItem(MESSAGE_HISTORY_KEY) || "[]");
  const available = items.filter((item) => !history.includes(item));
  const chosen = (available.length ? available : items)[Math.floor(Math.random() * (available.length || items.length))];
  localStorage.setItem(MESSAGE_HISTORY_KEY, JSON.stringify([...history.slice(-3), chosen]));
  return chosen;
}

function buildGlucoseFeedback(reading, previous, state) {
  const diff = previous ? Number((reading.value - previous.value).toFixed(1)) : 0;
  const samePeriod = readings.filter((r) => r.period === reading.period).slice(-4);
  const recentStates = samePeriod.map((r) => classify(r.value, r.period));
  let consecutiveHigh = 0;
  for (const item of [...recentStates].reverse()) {
    if (item !== "high") break;
    consecutiveHigh += 1;
  }
  const direction = Math.abs(diff) <= .1 ? "基本持平" : diff > 0 ? "上升" : "下降";
  const messages = {
    steady: [
      `老韩同志！${reading.value.toFixed(1)}稳稳落在区间里，这次数据通过验收。`,
      `老韩同志！${reading.period}${reading.value.toFixed(1)}，曲线今天挺给面子。`,
      `老韩同志！参数正常，阿东准许你为${reading.value.toFixed(1)}得意三秒。`,
      `老韩同志！这次${direction}，健康系统运行得相当丝滑。`,
      `老韩同志！${reading.value.toFixed(1)}已签收，今天这份数据很省心。`,
      `老韩同志！仪表盘亮绿灯，${reading.value.toFixed(1)}表现靠谱。`
    ],
    high: consecutiveHigh >= 3 ? [
      `老韩同志，${reading.period}已经连续${consecutiveHigh}次偏高。请复测确认，并按医生原来的方案处理。`,
      `老韩同志，这条曲线连续${consecutiveHigh}次越线了。先认真复测，再联系医生确认。`
    ] : [
      `老韩同志！${reading.value.toFixed(1)}往上冒头了，拜托，别让下一餐偷偷加戏。`,
      `老韩同志！参数超线，${reading.value.toFixed(1)}可不是来卖萌的，主食收一收。`,
      `老韩同志！比上次高${Math.abs(diff).toFixed(1)}，别再偷吃啦，阿东看着呢。`,
      `老韩同志！曲线抬头了，下一餐启动“少油、主食定量”模式。`,
      `老韩同志！${reading.period}这组数据不太安分，今晚让饭碗低调一点。`
    ],
    low: [
      `老韩同志，这次是${reading.value.toFixed(1)}，已经偏低。先按医生教的方法处理，并及时复测。`,
      `老韩同志，${reading.value.toFixed(1)}偏低，先别忙别的。按既定方案处理，有不适及时联系家人。`
    ]
  };
  return {
    message: pickVariation(messages[state]),
    meal: getMealSuggestion(state, reading, diff).text,
    context: {
      value: reading.value,
      period: reading.period,
      state,
      previousValue: previous?.value ?? null,
      difference: diff,
      direction,
      samePeriodRecentValues: samePeriod.map((r) => r.value),
      consecutiveHigh,
      medicineRecorded: reading.medicine
    }
  };
}

async function refreshAiGlucoseMessage(context, expectedValue) {
  try {
    const recentPhrases = JSON.parse(localStorage.getItem(MESSAGE_HISTORY_KEY) || "[]");
    const response = await fetch(apiUrl("/api/glucose-message"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...context, recentPhrases })
    });
    const data = await response.json();
    const unsafe = /(加|减|停|调整).{0,4}(药|剂量)|胰岛素.{0,4}(单位|剂量)/;
    if (!response.ok || !data.message || unsafe.test(data.message) || unsafe.test(data.meal || "")) return;
    if (Number($("#resultValue").textContent) !== expectedValue) return;
    $("#resultMessage").textContent = String(data.message).slice(0, 90);
    if (data.meal) $("#resultMeal").textContent = String(data.meal).slice(0, 70);
    localStorage.setItem(MESSAGE_HISTORY_KEY, JSON.stringify([...recentPhrases.slice(-3), data.message]));
  } catch {}
}

function savePending() {
  readings.push(pendingReading);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(readings));
  const prev = readings.at(-2);
  const diff = prev ? pendingReading.value - prev.value : 0;
  const state = classify(pendingReading.value, pendingReading.period);
  $("#resultValue").textContent = pendingReading.value.toFixed(1);
  $("#resultMeta").textContent = `${pendingReading.period} · ${formatClock(pendingReading.time)} · ${pendingReading.medicine}`;
  $("#resultStatus").textContent = state === "steady" ? "在个人目标范围内" : state === "high" ? "这次需要留意" : "这次偏低，请及时处理";
  $("#resultTrend").textContent = prev ? `${diff > .1 ? "↑" : diff < -.1 ? "↓" : "→"} 比上次${Math.abs(diff) <= .1 ? "基本持平" : `${diff > 0 ? "高" : "低"} ${Math.abs(diff).toFixed(1)}`}` : "第一条记录";
  const feedback = buildGlucoseFeedback(pendingReading, prev, state);
  $("#resultMessage").textContent = feedback.message;
  $("#resultMeal").textContent = feedback.meal;
  updateHome();
  go("result");
  refreshAiGlucoseMessage(feedback.context, pendingReading.value);
  if (settings.autoSpeak) setTimeout(() => speak($("#resultMessage").textContent), 350);
}

function renderRecords() {
  const list = readings.map((r, index) => ({ r, index })).reverse();
  $("#recordCount").textContent = `${list.length} 次`;
  $("#recordHistory").innerHTML = list.map(({ r, index }) => {
    const state = classify(r.value, r.period);
    const d = new Date(r.time);
    const date = `${d.getMonth() + 1}月${d.getDate()}日 ${formatClock(r.time)}`;
    return `<article class="history-item">
      <div class="history-value"><strong>${r.value.toFixed(1)}</strong><small>mmol/L</small></div>
      <div class="history-detail"><b>${r.period}</b><small>${date} · ${r.medicine}</small></div>
      <div class="history-side">
        <span class="history-state${state === "steady" ? "" : " alert"}">${state === "steady" ? "平稳" : state === "high" ? "偏高" : "偏低"}</span>
        <button class="delete-record" data-delete-record="${index}" aria-label="删除这条记录">删除</button>
      </div>
    </article>`;
  }).join("");
}

function loadSettingsForm() {
  $("#fastingMin").value = settings.fastingMin;
  $("#fastingMax").value = settings.fastingMax;
  $("#postMealMin").value = settings.postMealMin;
  $("#postMealMax").value = settings.postMealMax;
  $("#autoSpeak").checked = settings.autoSpeak;
}

async function checkApiStatus() {
  try {
    const response = await fetch(apiUrl("/api/status"));
    const data = await response.json();
    $("#apiStatus").textContent = data.ready ? "已连接" : "等待配置";
    $("#apiStatus").style.color = data.ready ? "#079c69" : "#b27a00";
  } catch {
    $("#apiStatus").textContent = "本地原型模式";
  }
}

function speak(text) {
  if (!("speechSynthesis" in window)) return toast("当前浏览器不支持朗读");
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = "zh-CN"; u.rate = .9; speechSynthesis.speak(u);
}

function toast(text) {
  $("#toast").textContent = text; $("#toast").classList.add("show");
  setTimeout(() => $("#toast").classList.remove("show"), 1800);
}

document.addEventListener("click", (e) => {
  const goButton = e.target.closest("[data-go]");
  if (goButton) go(goButton.dataset.go);
  if (e.target.closest("[data-back]")) back();
  if (e.target.closest("[data-action='settings']")) { loadSettingsForm(); go("settings"); checkApiStatus(); }
});

$("#periodSegments").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  selectSegment($("#periodSegments"), b); currentPeriod = b.dataset.value;
  $("#mealSegments").classList.toggle("hidden", currentPeriod !== "餐后");
});
$("#mealSegments").addEventListener("click", (e) => { const b=e.target.closest("button");if(!b)return;selectSegment($("#mealSegments"),b);currentMeal=b.dataset.value; });
$("#medicineSegments").addEventListener("click", (e) => { const b=e.target.closest("button");if(!b)return;selectSegment($("#medicineSegments"),b);currentMedicine=b.dataset.value; });
$("#timeButton").addEventListener("click", () => toast("原型默认使用当前时间"));
$("#saveReading").addEventListener("click", () => {
  const value = Number($("#glucoseInput").value);
  if (!value || value < 1 || value > 35) return toast("请检查血糖数值");
  pendingReading = { value, period: currentPeriod === "餐后" ? currentMeal : currentPeriod, medicine: currentMedicine, time: Date.now() };
  if (value >= 20 || value <= 3) {
    $("#warningText").textContent = `您输入的是 ${value.toFixed(1)} mmol/L。这个数值和平时差得比较多，请确认小数点和测量结果。`;
    $("#warningDialog").showModal();
  } else savePending();
});
$("#editValue").addEventListener("click", () => $("#warningDialog").close());
$("#confirmValue").addEventListener("click", () => { $("#warningDialog").close(); savePending(); });
$("#speakGreeting").addEventListener("click", () => speak("老韩同志！今天认真记录哦。"));
$("#speakResult").addEventListener("click", () => speak($("#resultMessage").textContent));
$("#saveSettings").addEventListener("click", () => {
  const next = {
    fastingMin: Number($("#fastingMin").value),
    fastingMax: Number($("#fastingMax").value),
    postMealMin: Number($("#postMealMin").value),
    postMealMax: Number($("#postMealMax").value),
    autoSpeak: $("#autoSpeak").checked
  };
  if (!next.fastingMin || next.fastingMin >= next.fastingMax || !next.postMealMin || next.postMealMin >= next.postMealMax) return toast("请检查目标范围");
  settings = next;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  updateHome();
  toast("个人目标范围已保存");
  setTimeout(() => go("home"), 700);
});
$("#exportRecords").addEventListener("click", () => {
  const header = "时间,测量状态,血糖(mmol/L),服药记录\n";
  const rows = readings.map((r) => `"${new Date(r.time).toLocaleString("zh-CN")}","${r.period}","${r.value}","${r.medicine}"`).join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\ufeff" + header + rows], { type: "text/csv;charset=utf-8" }));
  link.download = `阿东健康-血糖记录-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
});
$("#recordHistory").addEventListener("click", (e) => {
  const button = e.target.closest("[data-delete-record]");
  if (!button) return;
  const index = Number(button.dataset.deleteRecord);
  if (!Number.isInteger(index) || !readings[index]) return;
  if (readings.length <= 1) return toast("至少保留一条记录");
  const item = readings[index];
  const ok = confirm(`删除 ${item.value.toFixed(1)} mmol/L 这条记录吗？`);
  if (!ok) return;
  readings.splice(index, 1);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(readings));
  updateHome();
  renderRecords();
  toast("记录已删除");
});

updateHome();
