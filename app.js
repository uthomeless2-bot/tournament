/* ═══════════════════════════════════════════
   データ定義
═══════════════════════════════════════════ */
const generateStepValues = () => {
    const vals = ["1"];
    for (let i = 5; i <= 30; i += 5) vals.push(i.toString());
    vals.push("50", "99");
    return vals;
};

const generatePPValues = () => {
    const vals = [];
    for (let i = 1; i <= 10; i++) vals.push(i.toString());
    for (let i = 20; i <= 50; i += 10) vals.push(i.toString());
    vals.push("99");
    return vals;
};

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => (from + i).toString());

const DEFAULT_CONFIG = [
    { id: "match",             name: "対戦形式",       items: ["BO1", "2デッキBO1", "BO3", "BO5"] },
    { id: "hp",                name: "初期体力",       items: generateStepValues() },
    { id: "max_pp",            name: "PP最大値",       items: generatePPValues() },
    { id: "initial_pp",        name: "初期PP",         items: generatePPValues() },
    { id: "pp_gain",           name: "毎ターン増加PP", items: range(1, 10) },
    { id: "ep",                name: "EP数",           items: range(0, 4) },
    { id: "sep",               name: "SEP数",          items: range(0, 4) },
    { id: "draw_count",        name: "開始ドロー数",   items: ["1", "2", "3", "4", "5"] },
    { id: "evolve_turn",       name: "進化可能ターン", items: range(1, 10) },
    { id: "super_evolve_turn", name: "超進化ターン",   items: range(1, 10) },
    { id: "rarity",            name: "禁止レア",       items: ["なし", "ブロンズ", "シルバー", "ゴールド", "レジェンド"] },
    { id: "leader",            name: "禁止クラス",     items: ["なし", "エルフ", "ロイヤル", "ウィッチ", "ドラゴン", "ナイトメア", "ビショップ", "ネメシス"] },
];

const DEFAULT_INITIAL = {
    hp: "20", max_pp: "10", initial_pp: "1", pp_gain: "1",
    draw_count: "1", ep: "2", sep: "2", evolve_turn: "4", super_evolve_turn: "6"
};

const DEFAULT_TOKKAN_PACKS = [
    "伝説の幕開け", "インフィニティ・エボルヴ", "絶傑の継承者",
    "蒼空の六竜", "花酔遊戯", "アポカリプス・パクト", "神殺しアナテマ"
];

/* ═══════════════════════════════════════════
   状態（CONFIG と state を一本化）
   各行: { id, name, items, currentIndex, locked }
═══════════════════════════════════════════ */
let rows = [];
let tokkanPacks = [...DEFAULT_TOKKAN_PACKS];
let isSpinning = false;
let selectedPacks = [];

/* ── localStorage 保存・復元 ── */
const STORAGE_KEY_ROWS   = "lobby_rows_v2";
const STORAGE_KEY_PACKS  = "lobby_packs_v2";

function saveToStorage() {
    const saved = rows.map(r => ({ id: r.id, name: r.name, items: r.items, currentIndex: r.currentIndex, locked: r.locked }));
    localStorage.setItem(STORAGE_KEY_ROWS,  JSON.stringify(saved));
    localStorage.setItem(STORAGE_KEY_PACKS, JSON.stringify(tokkanPacks));
}

function loadFromStorage() {
    try {
        const rawRows  = localStorage.getItem(STORAGE_KEY_ROWS);
        const rawPacks = localStorage.getItem(STORAGE_KEY_PACKS);
        if (rawRows)  rows        = JSON.parse(rawRows);
        if (rawPacks) tokkanPacks = JSON.parse(rawPacks);
    } catch { /* 壊れてたら無視 */ }
}

function buildDefaultRows() {
    rows = DEFAULT_CONFIG.map(conf => {
        const defVal = DEFAULT_INITIAL[conf.id];
        const idx = defVal !== undefined ? conf.items.indexOf(defVal) : 0;
        return { ...conf, currentIndex: idx !== -1 ? idx : 0, locked: false };
    });
}

/* ═══════════════════════════════════════════
   タブ切り替え
═══════════════════════════════════════════ */
function switchTab(mode) {
    ["slot", "tokkan", "config"].forEach(m => {
        document.getElementById(`${m}-container`).style.display = (m === mode) ? "block" : "none";
        const btn = document.getElementById(`tab-${m}`);
        btn.classList.toggle("active", m === mode);
        if (m === "tokkan") btn.classList.toggle("tokkan-tab", m === mode);
    });
    if (mode === "config")  renderConfigEditor();
    if (mode === "slot")    renderSlot();
    if (mode === "tokkan")  renderTokkanInitial();
}

/* ═══════════════════════════════════════════
   ルール抽選タブ
═══════════════════════════════════════════ */
function renderSlot(finished = false) {
    const app = document.getElementById("app");
    app.innerHTML = "";
    rows.forEach((row, idx) => {
        const isDone = finished || row.locked;
        const el = document.createElement("div");
        el.className = `slot-row ${isDone && finished ? "done" : ""}`;
        el.id = `row-${idx}`;
        el.innerHTML = `
            <div class="slot-label">${row.name}</div>
            <div class="slot-viewport" onclick="manualSelect(${idx})">
                <span class="slot-value" id="val-${idx}"
                    style="color:${isDone && finished ? 'var(--green)' : 'var(--text)'}">
                    ${row.items[row.currentIndex]}
                </span>
            </div>
            <button class="lock-btn ${row.locked ? 'locked' : ''}" onclick="toggleLock(${idx})">
                ${row.locked ? '🔒' : '🔓'}
            </button>
            <button class="del-btn" onclick="deleteRow(${idx})">✕</button>
        `;
        app.appendChild(el);
    });
}

function manualSelect(idx) {
    if (isSpinning) return;
    rows[idx].currentIndex = (rows[idx].currentIndex + 1) % rows[idx].items.length;
    saveToStorage();
    renderSlot();
}

function toggleLock(idx) {
    if (isSpinning) return;
    rows[idx].locked = !rows[idx].locked;
    saveToStorage();
    renderSlot();
}

function deleteRow(idx) {
    if (isSpinning) return;
    rows.splice(idx, 1);
    saveToStorage();
    renderSlot();
}

function resetToDefault() {
    if (isSpinning) return;
    buildDefaultRows();
    saveToStorage();
    document.getElementById("result-wrapper-slot").style.display = "none";
    renderSlot();
}

/* ── 値取得ヘルパー ── */
function getRowVal(id) {
    const r = rows.find(r => r.id === id);
    return r ? parseInt(r.items[r.currentIndex]) : null;
}

/* ── スピン ── */
function animateSlot(idx, isTokkan = false) {
    return new Promise(resolve => {
        const valEl = document.getElementById(isTokkan ? `tokkan-val-${idx}` : `val-${idx}`);
        const rowEl = document.getElementById(isTokkan ? `tokkan-row-${idx}` : `row-${idx}`);
        const pool  = isTokkan ? tokkanPacks : rows[idx].items;
        const finalVal = isTokkan ? selectedPacks[idx] : rows[idx].items[rows[idx].currentIndex];
        const duration = 15 + idx * 2;
        let count = 0;

        const interval = setInterval(() => {
            valEl.textContent = pool[Math.floor(Math.random() * pool.length)];
            count++;
            if (count > duration) {
                clearInterval(interval);
                valEl.textContent = finalVal;
                valEl.style.color = "var(--green)";
                rowEl.classList.remove("active");
                rowEl.classList.add("done");
                resolve();
            }
        }, 60);
    });
}

async function startSpin() {
    if (isSpinning) return;
    isSpinning = true;
    document.getElementById("main-btn").disabled = true;
    document.getElementById("result-wrapper-slot").style.display = "none";

    /* 依存関係を考慮してインデックスを決定 */
    rows.forEach((row, idx) => {
        if (row.locked) return;

        if (row.id === "initial_pp") {
            const maxPP = getRowVal("max_pp");
            if (maxPP !== null) {
                const valid = row.items.map((v, i) => ({ v: parseInt(v), i })).filter(x => x.v <= maxPP).map(x => x.i);
                row.currentIndex = valid[Math.floor(Math.random() * valid.length)];
            } else {
                row.currentIndex = Math.floor(Math.random() * row.items.length);
            }
        } else if (row.id === "pp_gain") {
            const maxPP  = getRowVal("max_pp");
            const initPP = getRowVal("initial_pp");
            if (maxPP !== null && initPP !== null) {
                const limit = Math.max(0, maxPP - initPP);
                const valid = row.items.map((v, i) => ({ v: parseInt(v), i })).filter(x => x.v <= limit).map(x => x.i);
                row.currentIndex = valid.length > 0 ? valid[Math.floor(Math.random() * valid.length)] : 0;
            } else {
                row.currentIndex = Math.floor(Math.random() * row.items.length);
            }
        } else {
            row.currentIndex = Math.floor(Math.random() * row.items.length);
        }
    });

    /* アニメーション（逐次起動） */
    const promises = [];
    for (let i = 0; i < rows.length; i++) {
        if (rows[i].locked) {
            document.getElementById(`row-${i}`).classList.add("done");
            document.getElementById(`val-${i}`).style.color = "var(--green)";
            continue;
        }
        const rowEl = document.getElementById(`row-${i}`);
        const valEl = document.getElementById(`val-${i}`);
        rowEl.classList.add("active");
        rowEl.classList.remove("done");
        valEl.style.color = "var(--text)";
        promises.push(animateSlot(i));
        await new Promise(r => setTimeout(r, 100));
    }

    await Promise.all(promises);
    saveToStorage();
    showSlotResult();
    isSpinning = false;
    document.getElementById("main-btn").disabled = false;
}

function showSlotResult() {
    const results = rows
        .filter(r => r.items[r.currentIndex] !== "なし")
        .map(r => `${r.name}：${r.items[r.currentIndex]}`);
    document.getElementById("result-text-slot").textContent = "【ルール抽選結果】\n" + results.join(" / ");
    document.getElementById("result-wrapper-slot").style.display = "block";
}

/* ═══════════════════════════════════════════
   突貫バースタブ
═══════════════════════════════════════════ */
function renderTokkanInitial() {
    const app = document.getElementById("tokkan-app");
    let count = parseInt(document.getElementById("tokkan-pack-num").value) || 4;
    count = Math.min(count, tokkanPacks.length);
    app.innerHTML = "";
    for (let i = 0; i < count; i++) {
        app.innerHTML += `
            <div class="slot-row no-btns" id="tokkan-row-${i}">
                <div class="slot-label">パック ${i + 1}</div>
                <div class="slot-viewport">
                    <span class="slot-value" id="tokkan-val-${i}" style="color:var(--muted)">待機中</span>
                </div>
            </div>`;
    }
}

async function startTokkanSpin() {
    if (isSpinning) return;
    let count = parseInt(document.getElementById("tokkan-pack-num").value);
    if (!count || count < 1) return;
    count = Math.min(count, tokkanPacks.length);

    renderTokkanInitial();
    document.getElementById("result-wrapper-tokkan").style.display = "none";
    document.getElementById("tokkan-main-btn").disabled = true;
    isSpinning = true;

    selectedPacks = [...tokkanPacks].sort(() => Math.random() - 0.5).slice(0, count);

    const promises = [];
    for (let i = 0; i < count; i++) {
        document.getElementById(`tokkan-row-${i}`).classList.add("active");
        document.getElementById(`tokkan-val-${i}`).style.color = "var(--text)";
        promises.push(animateSlot(i, true));
        await new Promise(r => setTimeout(r, 150));
    }
    await Promise.all(promises);

    document.getElementById("tokkan-result-text").textContent =
        "【突貫バース：採用パック】\n" + selectedPacks.join(" / ");
    document.getElementById("result-wrapper-tokkan").style.display = "block";
    isSpinning = false;
    document.getElementById("tokkan-main-btn").disabled = false;
}

/* ═══════════════════════════════════════════
   設定タブ
═══════════════════════════════════════════ */
function renderConfigEditor() {
    const editor = document.getElementById("config-editor");
    editor.innerHTML = rows.map((row, idx) => `
        <div class="config-item">
            <label>${row.name}</label>
            <input type="text" id="cfg-${idx}" value="${row.items.join("、")}">
            <button class="del-row-btn" onclick="deleteConfigRow(${idx})">✕</button>
        </div>`).join("");
    document.getElementById("tokkan-list-editor").value = tokkanPacks.join("、");
}

function deleteConfigRow(idx) {
    rows.splice(idx, 1);
    renderConfigEditor();
}

function addNewRow() {
    const name = document.getElementById("new-row-name").value.trim();
    if (!name) return;
    rows.push({ id: "custom-" + Date.now(), name, items: ["なし", "あり"], currentIndex: 0, locked: false });
    document.getElementById("new-row-name").value = "";
    renderConfigEditor();
}

function saveConfig() {
    rows.forEach((row, idx) => {
        const el = document.getElementById(`cfg-${idx}`);
        if (el) {
            row.items = el.value.split(/[、,]/).map(s => s.trim()).filter(s => s);
            row.currentIndex = Math.min(row.currentIndex, row.items.length - 1);
        }
    });
    const rawPacks = document.getElementById("tokkan-list-editor").value;
    tokkanPacks = rawPacks.split(/[、,]/).map(s => s.trim()).filter(s => s);
    saveToStorage();
    switchTab("slot");
}

/* ═══════════════════════════════════════════
   コピー
═══════════════════════════════════════════ */
function copyToClipboard(elementId, btn) {
    const text = document.getElementById(elementId).textContent;
    navigator.clipboard.writeText(text).then(() => {
        const orig = btn.textContent;
        btn.textContent = "✅ コピー完了！";
        setTimeout(() => btn.textContent = orig, 2000);
    });
}

/* ═══════════════════════════════════════════
   初期化
═══════════════════════════════════════════ */
function init() {
    buildDefaultRows();
    loadFromStorage();
    /* storageにデータがなかった場合はデフォルト行をそのまま使う */
    if (!rows.length) buildDefaultRows();
    renderSlot();
    renderTokkanInitial();
}

init();
