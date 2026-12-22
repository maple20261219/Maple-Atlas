(() => {
  "use strict";

  // ==================== CONSTANTS & METADATA ====================
  const ELEM_ORDER = ["F", "I", "L", "S", "H", "P", "D"];
  const ELEM_META = {
    F: { name: "火", icon: "🔥" },
    I: { name: "冰", icon: "❄️" },
    L: { name: "电", icon: "⚡" },
    S: { name: "毒", icon: "☠️" },
    H: { name: "圣", icon: "✨" },
    P: { name: "物理", icon: "⚔️" },
    D: { name: "暗", icon: "🌑" },
  };

  const CAT_LABELS = {
    normal: { text: "常规野外", cls: "b-cat-normal" },
    hidden: { text: "隐藏/迷你地城", cls: "b-cat-hidden" },
    custom: { text: "✨ 私服特色", cls: "b-cat-custom" },
    boss: { text: "👑 BOSS图", cls: "b-cat-boss" },
    event: { text: "副本/活动", cls: "b-cat-event" },
  };

  const MOB_SKILL_META = {
    100: { name: "物攻提升", danger: false },
    101: { name: "魔攻提升", danger: false },
    102: { name: "物防提升", danger: false },
    103: { name: "魔防提升", danger: false },
    105: { name: "吸血", danger: false },
    110: { name: "群体物攻↑", danger: false },
    111: { name: "群体魔攻↑", danger: false },
    112: { name: "群体物防↑", danger: false },
    113: { name: "群体魔防↑", danger: false },
    114: { name: "群体回血", danger: false },
    115: { name: "加速", danger: false },
    120: { name: "封印技能", danger: true, icon: "🤐" },
    121: { name: "致盲(黑暗)", danger: false },
    122: { name: "虚弱(禁跳)", danger: false },
    123: { name: "眩晕", danger: true, icon: "💫" },
    124: { name: "诅咒(经验减半)", danger: false },
    125: { name: "中毒", danger: false },
    126: { name: "减速", danger: false },
    127: { name: "消除增益", danger: true, icon: "🚫" },
    128: { name: "诱惑", danger: true, icon: "😵" },
    129: { name: "驱逐/传送", danger: true, icon: "🌀" },
    131: { name: "毒雾区域", danger: false },
    132: { name: "混乱反向", danger: true, icon: "🔀" },
    133: { name: "不死化(加血扣血)", danger: true, icon: "💀" },
    140: { name: "物理免疫", danger: true, icon: "🛡️" },
    141: { name: "魔法免疫", danger: true, icon: "🔮" },
    142: { name: "物伤护盾", danger: false },
    143: { name: "物理反伤", danger: true, icon: "💥" },
    144: { name: "魔法反伤", danger: true, icon: "💥" },
    145: { name: "全伤反射", danger: true, icon: "💥" },
    170: { name: "瞬移", danger: false },
    200: { name: "召唤小怪", danger: false },
  };

  const SPAWN_PALETTE = [
    "#ef4444", "#38bdf8", "#f59e0b", "#22c55e", "#c084fc",
    "#fb7185", "#14b8a6", "#fb923c", "#a3e635", "#e879f9",
  ];

  const JOB_PRESETS = {
    il: { name: "冰雷法师", weak: ["I", "L"], undead: false, isPhys: false },
    fp: { name: "火毒法师", weak: ["F", "S"], undead: false, isPhys: false },
    bishop: { name: "主教 / 祭司", weak: ["H"], undead: true, isPhys: false },
    paladin: { name: "圣骑士", weak: ["F", "I", "L", "H"], undead: false, isPhys: true },
    phys: { name: "物理职业", weak: [], undead: false, isPhys: true },
  };

  // ==================== GLOBAL STATE ====================
  let DATA = null;
  const mobById = new Map();
  const mapById = new Map();
  const chunkCache = new Map();
  const imageCache = new Map();
  let mobBookData = null;
  let mobBookPromise = null;
  let questIndexData = null;
  let questIndexPromise = null;
  const questById = new Map();
  const questAreaNames = new Map();
  const questChunkCache = new Map();
  let navGraphData = null;
  let navGraphPromise = null;
  const navNodes = new Map();
  const navAdj = new Map();
  let navSearchList = [];

  const state = {
    tab: "maps",
    queries: {
      maps: "",
      mobs: "",
      boss: "",
      quests: "",
    },
    // Route Planner state
    routeFromId: 100000000, // default: 射手村
    routeToId: null,
    routeMode: "fast", // "fast" | "regular"
    routePickTarget: "to", // "from" | "to"
    // Maps filter
    mapCat: "recommended",
    mapWeak: "",
    mapRegion: "",
    mapLevel: "",
    mapSort: "default",
    mapAvoidResist: false,
    mapLimit: 18,
    // Mobs filter
    mobWeak: "",
    mobTrait: "",
    mobLevel: "",
    mobSort: "lv_asc",
    mobOnlyField: true,
    mobLimit: 24,
    // Boss filter
    bossWeak: "",
    // Quest filter
    questScope: "regular",
    questArea: "",
    questLevel: "",
    questSort: "lv_asc",
    questLimit: 24,
    // Finder state
    finderJob: "il",
    finderLevel: 70,
    finderRange: 15,
    finderAvoidResist: true,
    finderIncludeCustom: true,
    finderNoImmSkill: false,
  };

  let activeMapViewer = null;

  // ==================== UTILITIES ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(n) {
    const v = Number(n || 0);
    if (v >= 100000000) return (v / 100000000).toFixed(2).replace(/\.?0+$/, "") + "亿";
    if (v >= 10000) return (v / 10000).toFixed(1).replace(/\.0$/, "") + "万";
    return v.toLocaleString("zh-CN");
  }

  function parseElemAttr(ea) {
    const map = {};
    const weak = [];
    const res = [];
    const imm = [];
    if (ea) {
      const matches = String(ea).match(/[A-Za-z]\d/g) || [];
      for (const p of matches) {
        const el = p[0].toUpperCase();
        const lv = Number(p[1]);
        map[el] = lv;
        if (lv === 3 && !weak.includes(el)) weak.push(el);
        else if (lv === 2 && !res.includes(el)) res.push(el);
        else if (lv === 1 && !imm.includes(el)) imm.push(el);
      }
    }
    return { map, weak, res, imm };
  }

  function parseLevelRange(val) {
    if (!val) return null;
    const parts = val.split("-").map(Number);
    return parts.length === 2 ? [parts[0], parts[1]] : null;
  }

  function renderSpriteHtml(mob, boxClass = "sm") {
    const boxSize = boxClass === "lg" ? 80 : boxClass === "md" ? 56 : boxClass === "xs" ? 20 : 32;
    if (!mob || !mob.sp || !DATA || !DATA.mob_atlases) {
      return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
    }
    const [aIdx, sx, sy, sw, sh] = mob.sp;
    const atlas = DATA.mob_atlases[aIdx];
    if (!atlas) {
      return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
    }
    const [url, aw, ah] = Array.isArray(atlas) ? atlas : [atlas, 1024, 1024];
    const scale = Math.min(boxSize / sw, boxSize / sh, boxClass === "lg" ? 1.5 : 1.0);
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));
    const bgW = (aw * scale).toFixed(2);
    const bgH = (ah * scale).toFixed(2);
    const bgX = (-sx * scale).toFixed(2);
    const bgY = (-sy * scale).toFixed(2);
    return `<span class="spr-box ${boxClass}"><span class="spr-img" style="width:${dw}px;height:${dh}px;background-image:url('${esc(url)}');background-size:${bgW}px ${bgH}px;background-position:${bgX}px ${bgY}px"></span></span>`;
  }

  function renderElemBadges(mob, { showRes = true, showImm = true, showTraits = true, compact = false } = {}) {
    if (!mob) return "";
    const out = [];
    const el = mob._el;
    for (const c of el.weak) {
      const m = ELEM_META[c];
      out.push(`<span class="badge b-weak-${c}">${compact ? "" : m.icon + " "}弱${m.name}</span>`);
    }
    if (showTraits && mob.u) {
      out.push(`<span class="badge b-undead">✝ 不死</span>`);
    }
    if (showRes) {
      for (const c of el.res) {
        out.push(`<span class="badge b-res">抗${ELEM_META[c].name}</span>`);
      }
    }
    if (showImm) {
      for (const c of el.imm) {
        out.push(`<span class="badge b-imm">免${ELEM_META[c].name}</span>`);
      }
    }
    if (showTraits) {
      if (mob.b) out.push(`<span class="badge b-boss">👑 BOSS</span>`);
      if (mob._hasPhyImm) out.push(`<span class="badge b-danger">🛡️ 物免技</span>`);
      if (mob._hasMagImm) out.push(`<span class="badge b-danger">🔮 魔免技</span>`);
      if (mob._hasReflect) out.push(`<span class="badge b-danger">💥 反伤</span>`);
      if (mob.inv) out.push(`<span class="badge b-imm">无敌</span>`);
      if (mob.ona) out.push(`<span class="badge b-danger">仅普攻</span>`);
      if (mob.fd) out.push(`<span class="badge b-danger">固伤${mob.fd}</span>`);
    }
    return out.join("");
  }

  function formatMobTime(mt) {
    if (mt == null || mt === 0) return "常规周期刷新";
    if (mt < 0) return "不自动重生(一次性/召唤)";
    if (mt >= 3600) {
      const h = (mt / 3600).toFixed(1).replace(/\.0$/, "");
      return `定时刷新 (每 ${h} 小时)`;
    }
    if (mt >= 60) {
      const m = (mt / 60).toFixed(1).replace(/\.0$/, "");
      return `定时刷新 (每 ${m} 分钟)`;
    }
    return `定时刷新 (每 ${mt} 秒)`;
  }

  function loadImageCached(url) {
    if (imageCache.has(url)) return imageCache.get(url);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(url);
        resolve(null);
      };
      img.src = url;
    });
    imageCache.set(url, p);
    return p;
  }

  function getMinimapAtlasUrl(mp) {
    if (!mp || !DATA || !DATA.mm_atlases) return null;
    const mmIdx = Array.isArray(mp.mm) ? mp.mm[0] : (typeof mp.mm === "number" ? mp.mm : null);
    if (mmIdx == null) return null;
    const entry = DATA.mm_atlases[mmIdx];
    return entry ? (Array.isArray(entry) ? entry[0] : entry) : null;
  }

  const prefetchedMaps = new Set();
  function prefetchMapAssets(mp) {
    if (!mp || !DATA) return;
    if (prefetchedMaps.has(mp.id)) return;
    prefetchedMaps.add(mp.id);
    // 1. Prefetch compact map detail chunk (~10KB gz)
    loadMapDetail(mp).catch(() => prefetchedMaps.delete(mp.id));
    // 2. Prefetch minimap WebP atlas (~28KB) in parallel
    const mmUrl = getMinimapAtlasUrl(mp);
    if (mmUrl) loadImageCached(mmUrl);
    // 3. Prefetch monster sprite atlases needed by this map
    const mobAtlases = new Set();
    for (const [mid] of mp.mobs || []) {
      const mb = mobById.get(mid);
      if (mb && mb.sp) mobAtlases.add(mb.sp[0]);
    }
    for (const aIdx of mobAtlases) {
      const entry = DATA.mob_atlases && DATA.mob_atlases[aIdx];
      if (entry) loadImageCached(Array.isArray(entry) ? entry[0] : entry);
    }
  }

  async function loadMapDetail(mapObj) {
    const ck = mapObj.ck;
    if (!chunkCache.has(ck)) {
      const fname = `data/map_chunks/c_${String(ck).padStart(2, "0")}.json`;
      const p = fetch(fname)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .catch((err) => {
          chunkCache.delete(ck);
          throw err;
        });
      chunkCache.set(ck, p);
    }
    const chunk = await chunkCache.get(ck);
    return chunk[String(mapObj.id)] || null;
  }

  async function loadMobBook() {
    if (mobBookData) return mobBookData;
    if (!mobBookPromise) {
      mobBookPromise = fetch("data/mob_book.json")
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}))
        .then((d) => {
          mobBookData = d || {};
          return mobBookData;
        });
    }
    return mobBookPromise;
  }

  async function ensureQuestIndex() {
    if (questIndexData) return questIndexData;
    if (!questIndexPromise) {
      questIndexPromise = fetch("data/quests_index.json")
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d) => {
          questIndexData = d;
          questById.clear();
          questAreaNames.clear();
          for (const a of d.areas || []) {
            questAreaNames.set(a.id, a.name);
          }
          for (const q of d.quests || []) {
            q._areaName = questAreaNames.get(q.a) || "其他任务";
            q._search = `${q.n} ${q.p || ""} ${q._areaName} ${q.sn || ""} ${q.sm || ""} ${q.en || ""} ${q.em || ""} ${q.j || ""} ${q.kw || ""}`.toLowerCase();
            questById.set(q.id, q);
          }
          // Populate area chips
          const chipsEl = $("#questAreaChips");
          if (chipsEl) {
            const areaBtns = [`<button type="button" class="chip active" data-qarea="">全部区域</button>`];
            for (const a of d.areas || []) {
              if (a.id === 50) continue;
              areaBtns.push(`<button type="button" class="chip" data-qarea="${a.id}">${esc(a.name)} (${a.count})</button>`);
            }
            chipsEl.innerHTML = areaBtns.join("");
          }
          return d;
        })
        .catch((err) => {
          questIndexPromise = null;
          throw err;
        });
    }
    return questIndexPromise;
  }

  async function loadQuestDetail(qObj) {
    const ck = qObj.ck;
    if (!questChunkCache.has(ck)) {
      const fname = `data/quest_chunks/q_${String(ck).padStart(2, "0")}.json`;
      const p = fetch(fname)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .catch((err) => {
          questChunkCache.delete(ck);
          throw err;
        });
      questChunkCache.set(ck, p);
    }
    const chunk = await questChunkCache.get(ck);
    return chunk[String(qObj.id)] || null;
  }

  // ==================== DATA PREPROCESSING ====================
  function prepareData(raw) {
    DATA = raw;
    mobById.clear();
    mapById.clear();

    for (const m of raw.mobs) {
      // Hydrate omitted zero defaults from compact index.json
      if (m.mp == null) m.mp = 0;
      if (m.pa == null) m.pa = 0;
      if (m.ma == null) m.ma = 0;
      if (m.pd == null) m.pd = 0;
      if (m.md == null) m.md = 0;
      if (m.acc == null) m.acc = 0;
      if (m.eva == null) m.eva = 0;
      if (m.kb == null) m.kb = 0;
      if (m.spd == null) m.spd = 0;

      m._el = parseElemAttr(m.ea);
      const skIds = new Set((m.sk || []).map((x) => x[0]));
      m._skIds = skIds;
      m._hasPhyImm = skIds.has(140);
      m._hasMagImm = skIds.has(141);
      m._hasReflect = skIds.has(143) || skIds.has(144) || skIds.has(145);
      m._ratio = m.hp > 0 ? m.exp / m.hp : 0;
      m._search = m.n.toLowerCase();
      mobById.set(m.id, m);
    }

    const regionCounts = {};
    const mobMapsAcc = new Map();
    const catRank = { normal: 0, hidden: 1, custom: 2, boss: 3, event: 4 };

    for (const mp of raw.maps) {
      // Hydrate omitted defaults from compact index.json
      if (mp.sn == null) mp.sn = "";
      if (mp.mr == null) mp.mr = 1;
      if (mp.rc == null) mp.rc = mp.tot;
      if (mp.cc == null) mp.cc = 0;
      if (mp.oc == null) mp.oc = 0;

      // Expand compact [mid, cnt] mob summaries -> [mid, cnt, cnt, 0]
      for (let i = 0; i < mp.mobs.length; i++) {
        const entry = mp.mobs[i];
        if (entry.length === 2) {
          mp.mobs[i] = [entry[0], entry[1], entry[1], 0];
        }
      }

      mp._regLabel = (raw.regions && raw.regions[mp.reg]) || mp.reg;
      mp._fullTitle = mp.sn ? `${mp.sn} - ${mp.mn}` : mp.mn;
      const weakSet = new Set();
      const resOrImmSet = new Set();
      let hasUndead = false;
      let weightedExp = 0;
      let totalCnt = 0;

      for (const [mid, cnt] of mp.mobs) {
        let accList = mobMapsAcc.get(mid);
        if (!accList) {
          accList = [];
          mobMapsAcc.set(mid, accList);
        }
        accList.push([mp.id, cnt, mp.cat]);

        const mb = mobById.get(mid);
        if (!mb) continue;
        if (mb.u) hasUndead = true;
        for (const w of mb._el.weak) weakSet.add(w);
        for (const r of mb._el.res) resOrImmSet.add(r);
        for (const im of mb._el.imm) resOrImmSet.add(im);
        weightedExp += (mb.exp || 0) * cnt;
        totalCnt += cnt;
      }

      mp._weakSet = weakSet;
      mp._resOrImmSet = resOrImmSet;
      mp._hasUndead = hasUndead;
      mp._avgExp = totalCnt > 0 ? Math.round(weightedExp / totalCnt) : 0;
      mp._totalExp = Math.round(weightedExp * (mp.mr || 1));
      mp._mapSearch = `${mp.mn} ${mp.sn} ${mp._regLabel}`.toLowerCase();
      mp._mobSearch = mp.mobs.map(([mid]) => `${(mobById.get(mid) || {}).n || ""}`).join(" ").toLowerCase();
      mp._search = `${mp._mapSearch} ${mp._mobSearch}`;
      mapById.set(mp.id, mp);

      if (mp.cat !== "event") {
        regionCounts[mp.reg] = (regionCounts[mp.reg] || 0) + 1;
      }
    }

    // Reconstruct mob.maps & mob.mc client-side (saves ~50KB from index.json)
    for (const [mid, list] of mobMapsAcc.entries()) {
      const m = mobById.get(mid);
      if (!m) continue;
      list.sort((a, b) => (catRank[a[2]] ?? 9) - (catRank[b[2]] ?? 9) || b[1] - a[1] || a[0] - b[0]);
      m.maps = list.map((x) => [x[0], x[1]]);
      let nonEvent = 0;
      for (const x of list) if (x[2] !== "event") nonEvent++;
      m.mc = nonEvent;
    }

    // Populate Hero Header
    const st = raw.meta.stats;
    const serverTagEl = $("#serverTag");
    if (serverTagEl) serverTagEl.textContent = raw.meta.server_name || "MapleSchool";
    $("#heroSub").textContent = "全服刷怪地图点位 · 怪物弱点抗性图鉴 · 任务步骤流程攻略";
    $("#heroMeta").textContent = `资料更新：${raw.meta.generated_at}`;
    const expRate = Number(raw.meta.exp_rate || 1);
    $("#heroBadges").innerHTML = [
      `<span class="hbadge">🗺️ 推荐刷怪图 <strong>${st.normal_maps + st.hidden_maps + st.custom_maps}</strong></span>`,
      `<span class="hbadge">✨ 私服特色图 <strong>${st.custom_maps}</strong></span>`,
      `<span class="hbadge">📍 刷怪点位 <strong>${st.total_spawns.toLocaleString("zh-CN")}</strong></span>`,
      `<span class="hbadge">👾 怪物图鉴 <strong>${st.total_mobs.toLocaleString("zh-CN")}</strong></span>`,
      st.regular_quests ? `<span class="hbadge">📜 任务攻略 <strong>${st.regular_quests.toLocaleString("zh-CN")}</strong></span>` : "",
      expRate > 1 ? `<span class="hbadge">⚡ 经验倍率 <strong>${expRate}倍</strong></span>` : "",
    ].join("");

    // Populate Region dropdown
    const regSel = $("#mapRegionSelect");
    const sortedRegs = Object.entries(raw.regions || {}).sort((a, b) => (regionCounts[b[0]] || 0) - (regionCounts[a[0]] || 0));
    for (const [k, label] of sortedRegs) {
      const cnt = regionCounts[k] || 0;
      if (cnt === 0 && k !== "etc") continue;
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = cnt > 0 ? `${label} (${cnt})` : label;
      regSel.appendChild(opt);
    }

    // Populate BOSS anchors
    const bossAnchors = $("#bossGroupAnchors");
    bossAnchors.innerHTML = (raw.boss_presets || [])
      .map((g) => `<button type="button" class="chip" data-anchor="${esc(g.key)}">${esc(g.title)}</button>`)
      .join("");
  }

  // ==================== CONTEXTUAL SEARCH UI & CROSS-TAB HINTS ====================
  const TAB_SEARCH_META = {
    maps: {
      badge: "🗺️ 搜地图",
      placeholder: "输入地图名、街道或大区（如：蚂蚁广场 / 神木村 / 浅谷 / 龙之巢穴）",
    },
    mobs: {
      badge: "👾 搜怪物",
      placeholder: "输入怪物名查弱点、属性与刷怪图（如：老骷髅龙 / 僵尸蘑菇 / 麦格纳斯）",
    },
    boss: {
      badge: "👑 搜BOSS",
      placeholder: "输入 BOSS 名称或系列（如：麦格纳斯 / 扎昆 / 暗黑龙王 / 班·雷昂）",
    },
    quests: {
      badge: "📜 搜任务",
      placeholder: "输入任务名、NPC、目标怪或材料（如：时间神殿 / 酋长 / 狮子王 / 勋章）",
    },
  };

  function getActiveQuery(tab = state.tab) {
    return state.queries[tab] || "";
  }

  function updateSearchUI() {
    const dock = $("#mainDock");
    if (dock) dock.dataset.activeTab = state.tab;

    const row = $("#searchRow");
    const badge = $("#searchScopeBadge");
    const input = $("#searchInput");
    const clearBtn = $("#searchClear");
    const meta = TAB_SEARCH_META[state.tab];

    if (!meta) {
      if (row) row.hidden = true;
      const hintBar = $("#crossHintBar");
      if (hintBar) {
        hintBar.hidden = true;
        hintBar.innerHTML = "";
      }
      return;
    }

    if (row) row.hidden = false;
    if (badge) badge.textContent = meta.badge;
    input.placeholder = meta.placeholder;
    const curQ = getActiveQuery(state.tab);
    if (input.value !== curQ) input.value = curQ;
    if (clearBtn) clearBtn.classList.toggle("show", Boolean(curQ));
  }

  function renderCrossHintBar(currentCount) {
    const bar = $("#crossHintBar");
    if (!bar) return;
    const qRaw = getActiveQuery().trim();
    const q = qRaw.toLowerCase();
    if (!DATA || !q || state.tab === "finder") {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }

    const parts = [];

    if (state.tab === "maps") {
      // User is on Maps tab (map-only search) — check if query matches Monsters or BOSSes
      const mobHits = [];
      let bossCount = 0;
      for (const m of DATA.mobs) {
        if (m.hp <= 1 && !m.mc) continue;
        if (m._search.includes(q)) {
          mobHits.push(m);
          if (m.b) bossCount++;
        }
      }
      if (mobHits.length > 0) {
        mobHits.sort((a, b) => {
          const ae = a.n.toLowerCase() === q ? 1 : 0;
          const be = b.n.toLowerCase() === q ? 1 : 0;
          if (be !== ae) return be - ae;
          return ((b.mc || 0) > 0 ? 1 : 0) - ((a.mc || 0) > 0 ? 1 : 0) || (b.mc || 0) - (a.mc || 0) || b.hp - a.hp;
        });
        const lead = currentCount === 0
          ? `💡 当前在「刷怪地图」（只搜地图名），“${esc(qRaw)}”匹配到 <b>${mobHits.length}</b> 只怪物：`
          : `💡 顺便搜到 <b>${mobHits.length}</b> 只同名怪物：`;
        parts.push(`<span class="ch-label">${lead}</span>`);
        for (const m of mobHits.slice(0, 3)) {
          const topMap = m.maps && m.maps.length ? m.maps[0] : null;
          const tip = topMap ? `查看「${m.n}」属性与 ${m.maps.length} 张刷怪图` : `查看「${m.n}」属性`;
          parts.push(`
            <button type="button" class="ch-mob-chip" data-mob-id="${m.id}" title="${esc(tip)}">
              ${renderSpriteHtml(m, "xs")}
              <span>${esc(m.n)}</span>
            </button>
          `);
        }
        parts.push(`<button type="button" class="ch-jump-btn to-mobs" data-carry-tab="mobs">👾 切到「怪物图鉴」查看全部 →</button>`);
        if (bossCount > 0) {
          parts.push(`<button type="button" class="ch-jump-btn to-boss" data-carry-tab="boss">👑 看 BOSS 弱点 →</button>`);
        }
      }
    } else if (state.tab === "mobs") {
      // User is on Mobs tab (mob-only search) — check if query matches Maps or BOSSes
      let mapHitCount = 0;
      for (const mp of DATA.maps) {
        if (mp._mapSearch.includes(q)) mapHitCount++;
      }
      let bossHitCount = 0;
      for (const grp of DATA.boss_presets || []) {
        for (const it of grp.mobs) {
          const m = mobById.get(it.id);
          if (m && (`${it.alias} ${m.n} ${grp.title}`).toLowerCase().includes(q)) {
            bossHitCount++;
          }
        }
      }
      if (mapHitCount > 0 && (currentCount === 0 || mapHitCount <= 60)) {
        const lead = currentCount === 0
          ? `💡 当前在「怪物图鉴」（只搜怪物名），“${esc(qRaw)}”匹配到 <b>${mapHitCount}</b> 张地图：`
          : `💡 “${esc(qRaw)}”还匹配到 <b>${mapHitCount}</b> 张地图：`;
        parts.push(`<span class="ch-label">${lead}</span>`);
        parts.push(`<button type="button" class="ch-jump-btn to-maps" data-carry-tab="maps">🗺️ 切到「刷怪地图」看点位 →</button>`);
      }
      if (bossHitCount > 0) {
        if (!parts.length) parts.push(`<span class="ch-label">💡 发现 <b>${bossHitCount}</b> 项 BOSS 速查记录：</span>`);
        parts.push(`<button type="button" class="ch-jump-btn to-boss" data-carry-tab="boss">👑 去「BOSS弱点」速查表 →</button>`);
      }
    } else if (state.tab === "boss" && currentCount === 0) {
      let mobCount = 0;
      let mapCount = 0;
      for (const m of DATA.mobs) if (m._search.includes(q)) mobCount++;
      for (const mp of DATA.maps) if (mp._mapSearch.includes(q)) mapCount++;
      if (mobCount > 0 || mapCount > 0) {
        parts.push(`<span class="ch-label">💡 未在 BOSS 列表中找到“${esc(qRaw)}”，试试其他专区：</span>`);
        if (mobCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-mobs" data-carry-tab="mobs">👾 去「怪物图鉴」(${mobCount}) →</button>`);
        if (mapCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-maps" data-carry-tab="maps">🗺️ 去「刷怪地图」(${mapCount}) →</button>`);
      }
    } else if (state.tab === "quests" && currentCount === 0) {
      let mobCount = 0;
      let mapCount = 0;
      for (const m of DATA.mobs) if (m._search.includes(q)) mobCount++;
      for (const mp of DATA.maps) if (mp._mapSearch.includes(q)) mapCount++;
      if (mobCount > 0 || mapCount > 0) {
        parts.push(`<span class="ch-label">💡 未找到包含“${esc(qRaw)}”的任务，可能在其他专区：</span>`);
        if (mapCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-maps" data-carry-tab="maps">🗺️ 去「刷怪地图」(${mapCount}) →</button>`);
        if (mobCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-mobs" data-carry-tab="mobs">👾 去「怪物图鉴」(${mobCount}) →</button>`);
      }
    }

    if (parts.length) {
      bar.hidden = false;
      bar.innerHTML = parts.join("");
    } else {
      bar.hidden = true;
      bar.innerHTML = "";
    }
  }

  // ==================== TAB 1: MAPS RENDERING (MAP-ONLY SEARCH) ====================
  function filterMaps() {
    const q = getActiveQuery("maps").trim().toLowerCase();
    const lvRange = parseLevelRange(state.mapLevel);

    const runPass = (ignoreRecommendedCat) => {
      const list = [];
      for (const mp of DATA.maps) {
        if (!ignoreRecommendedCat) {
          if (state.mapCat === "recommended") {
            if (mp.cat !== "normal" && mp.cat !== "hidden" && mp.cat !== "custom") continue;
          } else if (state.mapCat !== "all") {
            if (mp.cat !== state.mapCat) continue;
          }
        }

        if (state.mapRegion && mp.reg !== state.mapRegion) continue;
        if (lvRange && (mp.lv1 < lvRange[0] || mp.lv0 > lvRange[1])) continue;

        if (state.mapWeak) {
          if (state.mapWeak === "U") {
            if (!mp._hasUndead) continue;
          } else {
            if (!mp._weakSet.has(state.mapWeak)) continue;
            if (state.mapAvoidResist && mp._resOrImmSet.has(state.mapWeak)) continue;
          }
        }

        if (q && !mp._mapSearch.includes(q)) continue;
        list.push(mp);
      }
      return list;
    };

    let autoExpanded = false;
    let out = runPass(false);
    // When searching a specific map name (e.g. a BOSS/event map) yields 0 under default "推荐刷怪图", auto-expand to all maps
    if (q && out.length === 0 && state.mapCat === "recommended") {
      out = runPass(true);
      autoExpanded = out.length > 0;
    }

    out.sort((ma, mb) => {
      switch (state.mapSort) {
        case "spawns_desc": return mb.tot - ma.tot || mb.rc - ma.rc;
        case "reg_desc": return mb.rc - ma.rc || mb.tot - ma.tot;
        case "lv_asc": return (ma.lv0 || 999) - (mb.lv0 || 999) || mb.tot - ma.tot;
        case "lv_desc": return mb.lv1 - ma.lv1 || mb.tot - ma.tot;
        case "exp_desc": return mb._avgExp - ma._avgExp || mb.tot - ma.tot;
        case "total_exp_desc": return mb._totalExp - ma._totalExp;
        default: {
          if (state.mapWeak) {
            const wa = countWeakSpawns(ma, state.mapWeak);
            const wb = countWeakSpawns(mb, state.mapWeak);
            if (wb !== wa) return wb - wa;
          }
          return mb.rc - ma.rc || mb.tot - ma.tot;
        }
      }
    });

    return { items: out, autoExpanded };
  }

  function countWeakSpawns(mp, weakKey) {
    let sum = 0;
    for (const [mid, cnt] of mp.mobs) {
      const mb = mobById.get(mid);
      if (!mb) continue;
      if (weakKey === "U" ? mb.u : mb._el.weak.includes(weakKey)) sum += cnt;
    }
    return sum;
  }

  function renderMapCardHtml(mp, extraBadgeHtml = "", opts = {}) {
    const cat = CAT_LABELS[mp.cat] || CAT_LABELS.normal;
    const isMobFocus = Boolean(opts.isMobMode && opts.matchedMobCount > 0);
    const q = (opts.mobQuery || "").trim().toLowerCase();
    const selMid = opts.selectedMobId != null ? Number(opts.selectedMobId) : null;

    const isMobHit = (mid, mb) => {
      if (!isMobFocus) return false;
      if (selMid != null) return mid === selMid;
      return Boolean(q && mb && mb._search.includes(q));
    };

    // Put matched target monsters at the very top of the card preview in "按怪物" mode
    const orderedMobs = isMobFocus
      ? [...mp.mobs].sort((a, b) => {
          const ha = isMobHit(a[0], mobById.get(a[0])) ? 1 : 0;
          const hb = isMobHit(b[0], mobById.get(b[0])) ? 1 : 0;
          return hb - ha || b[1] - a[1];
        })
      : mp.mobs;

    const maxShow = 4;
    const mobRows = orderedMobs.slice(0, maxShow).map(([mid, cnt, rc, mt]) => {
      const mb = mobById.get(mid);
      const name = mb ? mb.n : `怪物_${mid}`;
      const isHit = isMobHit(mid, mb);
      const timeTag = mt > 0 ? `<span class="badge b-res">⏱${mt}s</span>` : mt < 0 ? `<span class="badge b-res">单次</span>` : "";
      return `
        <div class="mc-mob-row${isHit ? " highlight-match" : ""}">
          ${renderSpriteHtml(mb, "sm")}
          <div class="mc-mob-info">
            <div class="mc-mob-top">
              <span class="mc-mob-name">${esc(name)}</span>
              ${mb ? `<span class="mc-mob-lv">Lv.${mb.lv}</span>` : ""}
              ${timeTag}
            </div>
            <div class="mc-mob-tags">${renderElemBadges(mb, { compact: true })}</div>
          </div>
          <span class="mc-mob-qty">×${cnt}</span>
        </div>
      `;
    });

    const moreCount = orderedMobs.length - maxShow;
    const spawnBreakdown = [];
    if (mp.rc > 0) spawnBreakdown.push(`常规 ${mp.rc}`);
    if (mp.cc > 0) spawnBreakdown.push(`定时 ${mp.cc}`);
    if (mp.oc > 0) spawnBreakdown.push(`一次 ${mp.oc}`);

    const countBoxHtml = isMobFocus
      ? `
          <div class="mc-count-box mob-focus">
            <div class="mc-count-num">×${opts.matchedMobCount}</div>
            <div class="mc-count-lbl">目标怪 / 共${mp.tot}点</div>
          </div>
        `
      : `
          <div class="mc-count-box">
            <div class="mc-count-num">${mp.tot}</div>
            <div class="mc-count-lbl">${spawnBreakdown.slice(0, 2).join("·") || "刷怪点"}</div>
          </div>
        `;

    const hlAttr = opts.focusMobId ? ` data-hl-mob="${opts.focusMobId}"` : "";

    return `
      <article class="map-card" data-map-id="${mp.id}"${hlAttr}>
        <div class="mc-head">
          <div class="mc-title-col">
            <div class="mc-region-line">
              <span class="badge ${cat.cls}">${cat.text}</span>
              <span class="badge b-reg">${esc(mp.sn || mp._regLabel)}</span>
              ${extraBadgeHtml}
            </div>
            <h3 class="mc-title">${esc(mp.mn)}</h3>
            <div class="mc-sub">
              <span>刷怪倍率 ×${mp.mr}</span>
              ${mp.fc ? `<span>上限 ${mp.fc}</span>` : ""}
              ${mp.mm != null ? `<span>🗺️ 含小地图</span>` : ""}
            </div>
          </div>
          ${countBoxHtml}
        </div>

        <div class="mc-mobs">
          ${mobRows.join("")}
          ${moreCount > 0 ? `<div class="mc-more-mobs">还有 +${moreCount} 种怪物，点开查看全部</div>` : ""}
        </div>

        <div class="mc-foot">
          <span>Lv.${mp.lv0}${mp.lv1 !== mp.lv0 ? "~" + mp.lv1 : ""} · 均EXP ${fmtNum(mp._avgExp)}</span>
          <span class="mc-cta">${opts.focusMobId ? "高亮看该怪点位 →" : "查看点位图 →"}</span>
        </div>
      </article>
    `;
  }

  function renderMapsView() {
    const { items, autoExpanded } = filterMaps();
    const total = items.length;
    const shown = items.slice(0, state.mapLimit);
    const qTrim = getActiveQuery("maps").trim();
    renderCrossHintBar(total);

    const modeHint = qTrim
      ? `（地图名匹配“${esc(qTrim)}”${autoExpanded ? " · 已自动展开含 BOSS/副本地图" : ""}）`
      : "";
    $("#mapResultCount").innerHTML = `共找到 <b>${total}</b> 张刷怪地图${modeHint}${total > shown.length ? ` · 当前显示前 ${shown.length} 张` : ""}`;

    const grid = $("#mapsGrid");
    if (!shown.length) {
      const tip = qTrim
        ? `未找到名为“${esc(qTrim)}”的刷怪地图——如果你搜的是<b>怪物名</b>，请点击上方提示条或切到「👾 怪物图鉴」查看该怪与刷怪点。`
        : `没有找到符合条件的刷怪地图，试试切换分类（如「全部地图」）或放宽筛选条件。`;
      grid.innerHTML = `<div class="empty">${tip}</div>`;
      $("#mapsMoreWrap").hidden = true;
      return;
    }

    grid.innerHTML = shown.map((mp) => renderMapCardHtml(mp)).join("");
    const moreWrap = $("#mapsMoreWrap");
    if (total > shown.length) {
      moreWrap.hidden = false;
      $("#mapsMoreBtn").textContent = `加载更多地图（还有 ${total - shown.length} 张）`;
    } else {
      moreWrap.hidden = true;
    }

    // Gently prefetch the top 4 visible map cards during browser idle so clicking them opens instantly
    if (shown.length > 0) {
      const topToWarm = shown.slice(0, 4);
      const warmFn = () => {
        for (const mp of topToWarm) prefetchMapAssets(mp);
      };
      if ("requestIdleCallback" in window) {
        window.requestIdleCallback(warmFn, { timeout: 1400 });
      } else {
        setTimeout(warmFn, 450);
      }
    }
  }

  // ==================== TAB 2: MOBS RENDERING (MOB-ONLY SEARCH) ====================
  function filterMobs() {
    const q = getActiveQuery("mobs").trim().toLowerCase();
    const lvRange = parseLevelRange(state.mobLevel);

    const runPass = (includeNonFieldBoss, includeAllNonField) => {
      const list = [];
      for (const m of DATA.mobs) {
        if (state.mobOnlyField && !includeAllNonField) {
          const okField = m.mc > 0;
          const okRealBoss = includeNonFieldBoss && m.b && m.hp > 1 && m.lv > 1;
          if (!okField && !okRealBoss) continue;
        }

        if (lvRange && (m.lv < lvRange[0] || m.lv > lvRange[1])) continue;
        if (state.mobWeak && !m._el.weak.includes(state.mobWeak)) continue;

        switch (state.mobTrait) {
          case "undead": if (!m.u) continue; break;
          case "boss": if (!m.b) continue; break;
          case "has_immune": if (m._el.imm.length === 0) continue; break;
          case "has_resist": if (m._el.res.length === 0) continue; break;
          case "phy_imm": if (!m._hasPhyImm) continue; break;
          case "mag_imm": if (!m._hasMagImm) continue; break;
          case "reflect": if (!m._hasReflect) continue; break;
          case "special_dmg": if (!m.fd && !m.ona && !m.inv) continue; break;
        }

        if (q && !m._search.includes(q)) continue;
        list.push(m);
      }
      return list;
    };

    // When user actively searches a monster name, automatically include real expedition/dungeon BOSSes (e.g. 麦格纳斯 / 扎昆)
    let autoIncludedNonField = false;
    let out = runPass(Boolean(q), false);
    if (q && out.length === 0 && state.mobOnlyField) {
      out = runPass(true, true);
      autoIncludedNonField = out.length > 0;
    } else if (q && state.mobOnlyField && out.some((m) => !(m.mc > 0))) {
      autoIncludedNonField = true;
    }

    out.sort((a, b) => {
      if (q) {
        const ae = a.n.toLowerCase() === q ? 1 : 0;
        const be = b.n.toLowerCase() === q ? 1 : 0;
        if (be !== ae) return be - ae;
        const aReal = a.hp > 1 ? 1 : 0;
        const bReal = b.hp > 1 ? 1 : 0;
        if (bReal !== aReal) return bReal - aReal;
      }
      switch (state.mobSort) {
        case "lv_desc": return b.lv - a.lv || b.hp - a.hp;
        case "exp_desc": return b.exp - a.exp || b.lv - a.lv;
        case "hp_desc": return b.hp - a.hp || b.lv - a.lv;
        case "ratio_desc": return b._ratio - a._ratio || b.exp - a.exp;
        case "maps_desc": return (b.mc || 0) - (a.mc || 0) || a.lv - b.lv;
        default: return a.lv - b.lv || a.id - b.id;
      }
    });

    return { items: out, autoIncludedNonField };
  }

  function renderMobsView() {
    const { items, autoIncludedNonField } = filterMobs();
    const total = items.length;
    const shown = items.slice(0, state.mobLimit);
    const qTrim = getActiveQuery("mobs").trim();
    renderCrossHintBar(total);

    const modeTag = qTrim
      ? `（匹配“${esc(qTrim)}”${autoIncludedNonField ? " · 已自动包含副本/召唤 BOSS" : ""}）`
      : "";
    $("#mobResultCount").innerHTML = `共找到 <b>${total}</b> 只怪物${modeTag}${total > shown.length ? ` · 当前显示前 ${shown.length} 只` : ""}`;

    const grid = $("#mobsGrid");
    if (!shown.length) {
      const tip = qTrim
        ? `未找到名为“${esc(qTrim)}”的怪物——如果你搜的是<b>地图名</b>，请点击上方提示条或切到「🗺️ 刷怪地图」搜索。`
        : `没有找到符合条件的怪物，可取消「仅看野外可刷怪」查看全服含 BOSS/副本怪物。`;
      grid.innerHTML = `<div class="empty">${tip}</div>`;
      $("#mobsMoreWrap").hidden = true;
      return;
    }

    grid.innerHTML = shown.map((m) => {
      const topMaps = (m.maps || []).slice(0, 3).map(([mid, cnt]) => {
        const mp = mapById.get(mid);
        if (!mp) return "";
        return `<button type="button" class="mini-map-link" data-jump-map="${mid}" data-hl-mob="${m.id}">🗺️ ${esc(mp.mn)} ×${cnt}</button>`;
      }).join("");

      return `
        <article class="mob-card" data-mob-id="${m.id}">
          <div class="mob-card-top">
            ${renderSpriteHtml(m, "md")}
            <div class="mob-card-main">
              <div class="mob-card-name-row">
                <span class="mob-card-name">${esc(m.n)}</span>
              </div>
              <div class="mob-stat-line">
                <span>Lv.<b>${m.lv}</b></span>
                <span>HP <b>${fmtNum(m.hp)}</b></span>
                <span>EXP <b>${fmtNum(m.exp)}</b></span>
              </div>
              <div class="mob-tags-wrap">
                ${renderElemBadges(m) || `<span class="badge b-reg">无特殊元素属性</span>`}
              </div>
            </div>
          </div>
          ${topMaps ? `<div class="mob-card-maps">${topMaps}</div>` : ""}
        </article>
      `;
    }).join("");

    const moreWrap = $("#mobsMoreWrap");
    if (total > shown.length) {
      moreWrap.hidden = false;
      $("#mobsMoreBtn").textContent = `加载更多怪物（还有 ${total - shown.length} 只）`;
    } else {
      moreWrap.hidden = true;
    }
  }

  // ==================== TAB 3: BOSS WEAKNESS TABLE ====================
  function _buildBossRowHtml(m, alias) {
    const weakHtml = m._el.weak.length
      ? m._el.weak.map((c) => `<span class="badge b-weak-${c}">${ELEM_META[c].icon} ${ELEM_META[c].name}</span>`).join(" ")
      : `<span style="color:#94a3b8">-</span>`;

    const resHtml = m._el.res.length
      ? m._el.res.map((c) => `<span class="badge b-res">${ELEM_META[c].name}</span>`).join(" ")
      : `<span style="color:#cbd5e1">-</span>`;

    const immHtml = m._el.imm.length
      ? m._el.imm.map((c) => `<span class="badge b-imm">免${ELEM_META[c].name}</span>`).join(" ")
      : `<span style="color:#cbd5e1">-</span>`;

    const dangerSkills = [];
    for (const [sid] of m.sk || []) {
      const sm = MOB_SKILL_META[sid];
      if (sm && sm.danger) {
        dangerSkills.push(`<span class="badge b-danger">${sm.icon || "⚠️"} ${sm.name}</span>`);
      }
    }
    if (m.u) dangerSkills.unshift(`<span class="badge b-undead">✝ 不死</span>`);

    return `
      <tr data-mob-id="${m.id}">
        <td>
          <div class="boss-cell-name">
            ${renderSpriteHtml(m, "sm")}
            <div>
              <div class="nm">${esc(alias || m.n)}</div>
              <div class="sub">Lv.${m.lv} · HP ${fmtNum(m.hp)}</div>
            </div>
          </div>
        </td>
        <td>${weakHtml}</td>
        <td>${resHtml}</td>
        <td>${immHtml}</td>
        <td>${dangerSkills.slice(0, 4).join(" ") || `<span style="color:#cbd5e1">-</span>`}</td>
      </tr>
    `;
  }

  function renderBossView() {
    const q = getActiveQuery("boss").trim().toLowerCase();
    const wk = state.bossWeak;
    const container = $("#bossGroups");
    const blocks = [];
    const shownIds = new Set();
    let totalMatchedRows = 0;

    for (const grp of DATA.boss_presets || []) {
      const rows = [];
      for (const item of grp.mobs) {
        const m = mobById.get(item.id);
        if (!m) continue;
        shownIds.add(m.id);
        if (wk && !m._el.weak.includes(wk)) continue;
        if (q && !(`${item.alias} ${m.n} ${grp.title}`).toLowerCase().includes(q)) continue;
        rows.push(_buildBossRowHtml(m, item.alias));
      }

      if (rows.length) {
        totalMatchedRows += rows.length;
        blocks.push(`
          <div class="boss-group-card" id="boss-grp-${esc(grp.key)}">
            <div class="boss-group-head">
              <h3 class="boss-group-title">${esc(grp.title)}</h3>
              <span class="badge b-boss">${esc(grp.tag)} · ${rows.length}项</span>
            </div>
            <div class="boss-table-wrap">
              <table class="boss-table">
                <thead>
                  <tr>
                    <th>BOSS / 部位</th>
                    <th>弱点 (150%)</th>
                    <th>抗性 (50%)</th>
                    <th>免疫 (0%)</th>
                    <th>核心威胁技能</th>
                  </tr>
                </thead>
                <tbody>${rows.join("")}</tbody>
              </table>
            </div>
          </div>
        `);
      }
    }

    // Fallback: when user searches a BOSS name, also surface matching non-preset BOSSes from full DB
    if (q) {
      const extraRows = [];
      const extraList = (DATA.mobs || [])
        .filter((m) => m.b && !shownIds.has(m.id) && m.hp > 1 && m.lv > 1 && m.n.toLowerCase().includes(q))
        .filter((m) => !wk || m._el.weak.includes(wk))
        .sort((a, b) => (b.hp || 0) - (a.hp || 0))
        .slice(0, 40);
      for (const m of extraList) {
        extraRows.push(_buildBossRowHtml(m, m.n));
      }
      if (extraRows.length) {
        totalMatchedRows += extraRows.length;
        blocks.push(`
          <div class="boss-group-card" id="boss-grp-other-search">
            <div class="boss-group-head">
              <h3 class="boss-group-title">其他匹配的 BOSS</h3>
              <span class="badge b-boss">全服收录 · ${extraRows.length}项</span>
            </div>
            <div class="boss-table-wrap">
              <table class="boss-table">
                <thead>
                  <tr>
                    <th>BOSS / 部位</th>
                    <th>弱点 (150%)</th>
                    <th>抗性 (50%)</th>
                    <th>免疫 (0%)</th>
                    <th>核心威胁技能</th>
                  </tr>
                </thead>
                <tbody>${extraRows.join("")}</tbody>
              </table>
            </div>
          </div>
        `);
      }
    }

    renderCrossHintBar(totalMatchedRows);
    container.innerHTML = blocks.length
      ? blocks.join("")
      : `<div class="empty">当前筛选条件下没有匹配的 BOSS，试试切换其他弱点或清空搜索词。</div>`;
  }

  // ==================== TAB 5: CLASS & LEVEL SMART FINDER ====================
  function renderFinderView() {
    const preset = JOB_PRESETS[state.finderJob] || JOB_PRESETS.il;
    const lv = Math.max(1, Math.min(200, Number(state.finderLevel) || 70));
    const span = Number(state.finderRange) || 15;
    const minLv = span >= 999 ? 1 : Math.max(1, lv - Math.min(10, span));
    const maxLv = span >= 999 ? 999 : lv + span;

    const scored = [];
    for (const mp of DATA.maps) {
      if (mp.cat === "event" || mp.cat === "boss") continue;
      if (!state.finderIncludeCustom && (mp.cat === "custom" || mp.cat === "hidden")) continue;
      if (mp.rc < 4) continue;

      // Evaluate each mob in this map
      let inRangeSpawns = 0;
      let weakSpawns = 0;
      let resistSpawns = 0;
      let immSpawns = 0;
      let hasDangerousImm = false;
      let weightedExp = 0;

      for (const [mid, cnt, rc] of mp.mobs) {
        const mb = mobById.get(mid);
        if (!mb || rc <= 0) continue;
        if (mb.lv >= minLv && mb.lv <= maxLv) inRangeSpawns += rc;
        if (mb._hasPhyImm || mb._hasMagImm || mb._hasReflect) hasDangerousImm = true;

        let isWeak = false;
        let isRes = false;
        let isImm = false;
        if (preset.undead && mb.u) isWeak = true;
        for (const el of preset.weak) {
          const v = mb._el.map[el];
          if (v === 3) isWeak = true;
          else if (v === 2) isRes = true;
          else if (v === 1) isImm = true;
        }
        if (preset.isPhys) {
          const pv = mb._el.map.P;
          if (pv === 2) isRes = true;
          if (pv === 1 || mb._hasPhyImm) isImm = true;
        }

        if (isWeak) weakSpawns += rc;
        if (isRes && !isWeak) resistSpawns += rc;
        if (isImm && !isWeak) immSpawns += rc;
        weightedExp += mb.exp * rc * (isWeak ? 1.45 : isImm ? 0.1 : isRes ? 0.55 : 1.0);
      }

      if (inRangeSpawns <= 0) continue;
      if (state.finderNoImmSkill && hasDangerousImm) continue;
      if (state.finderAvoidResist && (immSpawns > 0 || resistSpawns / mp.rc > 0.25)) continue;

      const weakRatio = mp.rc > 0 ? weakSpawns / mp.rc : 0;
      if (!preset.isPhys && preset.weak.length > 0 && weakSpawns === 0) continue;

      // Level closeness bonus
      const avgLv = (mp.lv0 + mp.lv1) / 2;
      const lvDiff = Math.abs(avgLv - lv);
      const lvFactor = Math.max(0.45, 1.15 - lvDiff * 0.025);
      const effExp = weightedExp * (mp.mr || 1);
      const score = effExp * (1 + weakRatio * 1.1) * lvFactor * Math.sqrt(Math.min(mp.rc, 50));

      scored.push({ mp, score, weakRatio, weakSpawns, effExp });
    }

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 36);

    $("#finderResultCount").innerHTML = `为 <b>Lv.${lv} ${esc(preset.name)}</b> 推荐 <b>${scored.length}</b> 张高匹配刷怪图（展示 Top ${top.length}）`;

    const grid = $("#finderGrid");
    if (!top.length) {
      grid.innerHTML = `<div class="empty">当前等级段没有找到强克制地图，试着调大「等级跨度」或取消「避开抗性/免疫图」。</div>`;
      return;
    }

    grid.innerHTML = top.map((item, idx) => {
      const pct = Math.round(item.weakRatio * 100);
      const badge = pct > 0
        ? `<span class="badge b-score">#${idx + 1} · ${pct}%克制 (${item.weakSpawns}点)</span>`
        : `<span class="badge b-score">#${idx + 1} · 刷怪密度 ${item.mp.rc}点</span>`;
      return renderMapCardHtml(item.mp, badge);
    }).join("");
  }

  // ==================== MODAL 1: MAP DETAIL & INTERACTIVE CANVAS ====================
  let mapModalOpenSeq = 0;

  async function openMapModal(mapId, highlightMobId = null) {
    const mp = mapById.get(Number(mapId));
    if (!mp) return;
    const reqSeq = ++mapModalOpenSeq;

    closeAllModals(false);
    const modal = $("#mapModal");
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", `#map=${mp.id}`);

    const cat = CAT_LABELS[mp.cat] || CAT_LABELS.normal;
    $("#mapModalTitle").textContent = mp.mn;
    $("#mapModalSub").innerHTML = [
      `<span class="badge ${cat.cls}">${cat.text}</span>`,
      `<span>${esc(mp._regLabel)}${mp.sn ? " · " + esc(mp.sn) : ""}</span>`,
      mp.lc ? `<span>关联镜像副本: ${mp.lc} 个</span>` : "",
      `<button type="button" class="route-cta-btn" data-route-to="${mp.id}">🧭 规划去这里的路线</button>`,
    ].join("");

    // Kick off all 3 parallel fetches immediately (chunk + minimap atlas + monster atlases)
    prefetchMapAssets(mp);
    const detailPromise = loadMapDetail(mp);

    // Color assignment per mob in map (known immediately from index.json!)
    const mobColorMap = new Map();
    mp.mobs.forEach(([mid], idx) => {
      mobColorMap.set(mid, SPAWN_PALETTE[idx % SPAWN_PALETTE.length]);
    });

    // Build Legend pills immediately
    const legendHtml = mp.mobs.map(([mid, cnt]) => {
      const mb = mobById.get(mid);
      const col = mobColorMap.get(mid);
      const isHl = highlightMobId && Number(highlightMobId) === mid;
      return `
        <button type="button" class="legend-pill${isHl ? " active" : ""}" data-legend-mob="${mid}">
          <span class="legend-dot" style="background:${col}"></span>
          ${renderSpriteHtml(mb, "xs")}
          <span>${esc(mb ? mb.n : "怪物_" + mid)} ×${cnt}</span>
        </button>
      `;
    }).join("");

    // Build Map Mob Table immediately
    const tableRows = mp.mobs.map(([mid, cnt, rc, mt]) => {
      const mb = mobById.get(mid);
      const col = mobColorMap.get(mid);
      const timed = cnt - rc;
      const qtyDetail = timed > 0 ? `${cnt} <small style="color:#64748b">(常规${rc}/定时${timed})</small>` : `${cnt}`;
      return `
        <tr data-mob-id="${mid}">
          <td>
            <div style="display:flex;align-items:center;gap:8px;min-width:140px">
              <span class="legend-dot" style="background:${col}"></span>
              ${renderSpriteHtml(mb, "sm")}
              <div>
                <div style="font-weight:700;color:#0f172a">${esc(mb ? mb.n : "怪物_" + mid)}</div>
                <div style="font-size:11px;color:#64748b">${esc(formatMobTime(mt))}</div>
              </div>
            </div>
          </td>
          <td style="font-weight:800;color:#1e3a5f;white-space:nowrap">${qtyDetail}</td>
          <td style="white-space:nowrap">${mb ? "Lv." + mb.lv : "-"}</td>
          <td style="white-space:nowrap">${mb ? fmtNum(mb.hp) : "-"}</td>
          <td style="white-space:nowrap">${mb ? fmtNum(mb.exp) : "-"}</td>
          <td><div style="display:flex;flex-wrap:wrap;gap:3px">${renderElemBadges(mb) || "-"}</div></td>
        </tr>
      `;
    }).join("");

    // Instant 0ms modal paint: stats, canvas container, legend, and full mob table appear immediately!
    const body = $("#mapModalBody");
    const hasMm = mp.mm != null;
    body.innerHTML = `
      <div class="stat-strip">
        <div class="stat-pill"><div class="lbl">总刷怪点位</div><div class="val">${mp.tot} 点</div></div>
        <div class="stat-pill"><div class="lbl">常规 / 定时 / 一次</div><div class="val navy">${mp.rc} / ${mp.cc} / ${mp.oc}</div></div>
        <div class="stat-pill"><div class="lbl">刷怪倍率</div><div class="val navy">×${mp.mr}${mp.fc ? " (上限" + mp.fc + ")" : ""}</div></div>
        <div class="stat-pill"><div class="lbl">等级跨度 / 均EXP</div><div class="val">Lv.${mp.lv0}~${mp.lv1} · ${fmtNum(mp._avgExp)}</div></div>
      </div>

      <div class="section-box">
        <div class="sec-head">
          <div class="sec-title">📍 交互式刷怪点位与地形分布图（可拖拽 / 缩放 / 点选点位）</div>
        </div>
        <div class="viewer-toolbar">
          <div class="viewer-toggles">
            <button type="button" class="vbtn on" data-toggle="sprites">👾 怪物图</button>
            ${hasMm ? `<button type="button" class="vbtn on" data-toggle="minimap">🗺️ 小地图</button>` : ""}
            <button type="button" class="vbtn on" data-toggle="foothold">📐 地形线</button>
            <button type="button" class="vbtn on" data-toggle="portals">🟦 传送门</button>
          </div>
          <div class="viewer-zoom">
            <button type="button" class="vbtn" data-zoom="in">＋</button>
            <button type="button" class="vbtn" data-zoom="out">－</button>
            <button type="button" class="vbtn" data-zoom="fit">适应窗口</button>
          </div>
        </div>
        <div class="spawn-info-bar" id="spawnInfoBar">
          <span>💡 悬停或点击图中 <b>👾怪物点位</b> 或 <b>🟦方形传送门</b> 查看坐标与去向；点击下方图例可单怪筛选。</span>
        </div>
        <div class="canvas-frame" id="canvasFrame">
          <canvas id="mapCanvas"></canvas>
          <div class="canvas-loading-overlay" id="canvasLoadingOverlay">
            <div class="spinner"></div>
            <div>正在加载地形与刷怪坐标...</div>
          </div>
        </div>
        <div class="legend-bar" id="mapLegendBar">${legendHtml}</div>
      </div>

      <div id="mapLayerSlot"></div>

      <div class="section-box">
        <div class="sec-head">
          <div class="sec-title">👾 本图刷怪清单（点击怪物查看完整弱点/抗性/免疫与技能）</div>
        </div>
        <div class="boss-table-wrap">
          <table class="detail-table">
            <thead>
              <tr>
                <th>怪物</th>
                <th>刷怪点数</th>
                <th>等级</th>
                <th>HP</th>
                <th>EXP</th>
                <th>弱点 / 抗性 / 免疫 / 机制</th>
              </tr>
            </thead>
            <tbody>${tableRows}</tbody>
          </table>
        </div>
      </div>
    `;

    let detail = null;
    try {
      detail = await detailPromise;
    } catch (e) {
      if (reqSeq !== mapModalOpenSeq) return;
      const ov = $("#canvasLoadingOverlay");
      if (ov) ov.innerHTML = `<div style="color:#fca5a5">地图点位加载失败：${esc(e.message)}</div>`;
      return;
    }
    if (reqSeq !== mapModalOpenSeq) return;
    if (!detail) {
      const ov = $("#canvasLoadingOverlay");
      if (ov) ov.innerHTML = `<div>未找到该地图的详细坐标数据。</div>`;
      return;
    }

    const ov = $("#canvasLoadingOverlay");
    if (ov) ov.hidden = true;
    const layerSlot = $("#mapLayerSlot");
    if (layerSlot) layerSlot.innerHTML = buildLayerDistributionHtml(detail.sp);

    // Initialize interactive Canvas viewer
    activeMapViewer = new MapCanvasViewer({
      canvas: $("#mapCanvas"),
      frame: $("#canvasFrame"),
      infoBar: $("#spawnInfoBar"),
      mapObj: mp,
      detail,
      mobColorMap,
      initialFilterMobId: highlightMobId ? Number(highlightMobId) : null,
    });
    if (highlightMobId) {
      updateLegendVisuals(Number(highlightMobId));
    }
  }

  function buildLayerDistributionHtml(spawns) {
    if (!spawns || spawns.length === 0) return "";
    const ys = spawns.map((s) => s[2]);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const span = maxY - minY;
    if (span < 160) {
      return `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">📊 地形分层分布</div><span class="badge b-cat-normal">平层 / 单层地形（垂直落差仅 ${span}px）</span></div>
        </div>
      `;
    }
    const step = span / 3;
    const buckets = [
      { label: "上层", count: 0 },
      { label: "中层", count: 0 },
      { label: "下层", count: 0 },
    ];
    for (const y of ys) {
      if (y < minY + step) buckets[0].count++;
      else if (y < minY + step * 2) buckets[1].count++;
      else buckets[2].count++;
    }
    const rows = buckets.map((b) => {
      const pct = Math.round((b.count / spawns.length) * 100);
      return `
        <div class="tier-row">
          <span class="tier-name">${b.label}</span>
          <div class="tier-bar-bg"><div class="tier-bar-fill" style="width:${pct}%"></div></div>
          <span class="tier-cnt">${b.count} (${pct}%)</span>
        </div>
      `;
    }).join("");
    return `
      <div class="section-box">
        <div class="sec-head">
          <div class="sec-title">📊 上 / 中 / 下层刷怪点位分布</div>
          <span style="font-size:11.5px;color:#64748b">垂直跨度 ${span}px</span>
        </div>
        <div class="tier-list">${rows}</div>
      </div>
    `;
  }

  function updateLegendVisuals(filterMobId) {
    $$("#mapLegendBar .legend-pill").forEach((btn) => {
      const mid = Number(btn.dataset.legendMob);
      if (filterMobId == null) {
        btn.classList.remove("active", "dim");
      } else if (mid === filterMobId) {
        btn.classList.add("active");
        btn.classList.remove("dim");
      } else {
        btn.classList.remove("active");
        btn.classList.add("dim");
      }
    });
  }

  class MapCanvasViewer {
    constructor({ canvas, frame, infoBar, mapObj, detail, mobColorMap, initialFilterMobId = null }) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.frame = frame;
      this.infoBar = infoBar;
      this.mp = mapObj;
      this.detail = detail;
      this.mobColorMap = mobColorMap;
      this.filterMobId = initialFilterMobId;

      this.layers = { sprites: true, minimap: Boolean(detail.mm), foothold: true, portals: true };
      this.scale = 1;
      this.tx = 0;
      this.ty = 0;
      this.hovered = null;
      this.selected = null;
      this.mmAtlasImg = null;
      this.mobAtlasImgs = new Map();

      this.bounds = this._computeBounds();
      this._resize();
      this.fitView();
      this._bindEvents();

      if (detail.mm && DATA.mm_atlases && DATA.mm_atlases[detail.mm.a]) {
        const atlasEntry = DATA.mm_atlases[detail.mm.a];
        const url = Array.isArray(atlasEntry) ? atlasEntry[0] : atlasEntry;
        loadImageCached(url).then((img) => {
          this.mmAtlasImg = img;
          this.draw();
        });
      }

      // Preload only the mob sprite atlases used by monsters in this map
      const neededAtlases = new Set();
      for (const [mid] of mapObj.mobs || []) {
        const mb = mobById.get(mid);
        if (mb && mb.sp) neededAtlases.add(mb.sp[0]);
      }
      for (const aIdx of neededAtlases) {
        const atlasEntry = DATA.mob_atlases && DATA.mob_atlases[aIdx];
        if (!atlasEntry) continue;
        const url = Array.isArray(atlasEntry) ? atlasEntry[0] : atlasEntry;
        loadImageCached(url).then((img) => {
          if (img) {
            this.mobAtlasImgs.set(aIdx, img);
            this.draw();
          }
        });
      }
    }

    _getSpriteDrawSize(mb, isFocus = false) {
      if (!mb || !mb.sp) return null;
      const [, , , sw, sh] = mb.sp;
      const dense = (this.detail.sp || []).length >= 70;
      const minBox = dense ? 20 : 25;
      const maxBox = mb.b ? 62 : 48;
      let target = Math.max(minBox, Math.min(maxBox, Math.round(78 * this.scale)));
      if (mb.b) target = Math.round(target * 1.25);
      if (isFocus) target = Math.round(target * 1.28);
      const sc = Math.min(target / sw, target / sh, 1.35);
      return [Math.max(10, Math.round(sw * sc)), Math.max(10, Math.round(sh * sc))];
    }

    _computeBounds() {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const addPt = (x, y) => {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      };
      for (const s of this.detail.sp || []) {
        addPt(s[1], s[2]);
      }
      for (const f of this.detail.fh || []) {
        addPt(f[0], f[1]);
        addPt(f[2], f[3]);
      }
      for (const p of this.detail.p || []) {
        addPt(p[0], p[1]);
      }
      if (this.detail.mm) {
        const mm = this.detail.mm;
        const sf = 1 << (mm.mag || 4);
        addPt(-mm.cx, -mm.cy);
        addPt(-mm.cx + mm.iw * sf, -mm.cy + mm.ih * sf);
      }
      if (!Number.isFinite(minX)) return { minX: -500, maxX: 500, minY: -300, maxY: 300 };
      if (maxX - minX < 100) { minX -= 100; maxX += 100; }
      if (maxY - minY < 100) { minY -= 100; maxY += 100; }
      return { minX, maxX, minY, maxY };
    }

    _resize() {
      const rect = this.frame.getBoundingClientRect();
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.cssW = Math.max(200, rect.width);
      this.cssH = Math.max(200, rect.height);
      this.canvas.width = Math.round(this.cssW * this.dpr);
      this.canvas.height = Math.round(this.cssH * this.dpr);
    }

    fitView() {
      const bw = this.bounds.maxX - this.bounds.minX;
      const bh = this.bounds.maxY - this.bounds.minY;
      const pad = 28;
      this.scale = Math.min((this.cssW - pad * 2) / bw, (this.cssH - pad * 2) / bh);
      const cx = (this.bounds.minX + this.bounds.maxX) / 2;
      const cy = (this.bounds.minY + this.bounds.maxY) / 2;
      this.tx = this.cssW / 2 - cx * this.scale;
      this.ty = this.cssH / 2 - cy * this.scale;
      this.draw();
    }

    zoomAt(factor, sx = this.cssW / 2, sy = this.cssH / 2) {
      const newScale = Math.max(0.03, Math.min(2.5, this.scale * factor));
      const wx = (sx - this.tx) / this.scale;
      const wy = (sy - this.ty) / this.scale;
      this.scale = newScale;
      this.tx = sx - wx * newScale;
      this.ty = sy - wy * newScale;
      this.draw();
    }

    w2s(wx, wy) {
      return [wx * this.scale + this.tx, wy * this.scale + this.ty];
    }

    _hitTest(sx, sy) {
      let best = null;
      let bestD2 = 18 * 18;

      // Test spawn points (covering both foot anchor and rendered monster sprite box)
      const spawns = this.detail.sp || [];
      for (let i = 0; i < spawns.length; i++) {
        const s = spawns[i];
        if (this.filterMobId != null && s[0] !== this.filterMobId) continue;
        const [px, py] = this.w2s(s[1], s[2]);
        let d2 = (px - sx) ** 2 + (py - sy) ** 2;
        if (this.layers.sprites) {
          const mb = mobById.get(s[0]);
          const sz = this._getSpriteDrawSize(mb, false);
          if (sz) {
            const [dw, dh] = sz;
            const left = px - dw / 2 - 2;
            const top = py - dh - 4;
            if (sx >= left && sx <= left + dw + 4 && sy >= top && sy <= py + 5) {
              const cx = px;
              const cy = py - dh / 2;
              d2 = Math.min(d2, (cx - sx) ** 2 + (cy - sy) ** 2);
            }
          }
        }
        if (d2 < bestD2) {
          bestD2 = d2;
          best = { kind: "spawn", idx: i, data: s };
        }
      }

      // Test portals (square doorway bounds centered above foothold)
      if (this.layers.portals) {
        const portals = this.detail.p || [];
        for (let i = 0; i < portals.length; i++) {
          const p = portals[i];
          const [px, py] = this.w2s(p[0], p[1]);
          const cy = py - 7;
          const d2 = (px - sx) ** 2 + (cy - sy) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            best = { kind: "portal", idx: i, data: p };
          }
        }
      }
      return best;
    }

    _updateInfoBar(hit) {
      if (!hit) {
        this.infoBar.innerHTML = `<span>💡 悬停或点击图中 <b>👾怪物点位</b> 或 <b>🟦方形传送门</b> 查看坐标与去向；点击下方图例可单怪筛选。</span>`;
        return;
      }
      if (hit.kind === "spawn") {
        const mid = hit.data[0];
        const x = hit.data[1];
        const cy = hit.data[2];
        const mt = hit.data[3] || 0;
        const hide = hit.data[4] || 0;
        const mb = mobById.get(mid);
        const col = this.mobColorMap.get(mid) || "#38bdf8";
        this.infoBar.innerHTML = `
          <span><span class="legend-dot" style="background:${col};display:inline-block;vertical-align:middle;margin-right:4px"></span><b>${esc(mb ? mb.n : "怪物_" + mid)}</b>${mb ? " Lv." + mb.lv : ""} (点位 #${hit.idx + 1})</span>
          <span>坐标 <b>(${x}, ${cy})</b></span>
          <span>${esc(formatMobTime(mt))}${hide ? " · 初始隐藏" : ""}</span>
        `;
      } else if (hit.kind === "portal") {
        const [px, py, pt, tm, pn, tLabel] = hit.data;
        const targetMap = mapById.get(tm);
        const jumpHtml = targetMap
          ? `<button type="button" class="portal-jump-btn" data-jump-map="${tm}">前往该图点位 →</button>`
          : "";
        this.infoBar.innerHTML = `
          <span>🚪 传送门 <b>${esc(pn || "出口")}</b> (${px}, ${py})</span>
          <span>通往：<b>${esc(tLabel || (tm !== 999999999 ? "地图 " + tm : "同图/脚本传送"))}</b></span>
          ${jumpHtml}
        `;
      }
    }

    _bindEvents() {
      let dragging = false;
      let moved = false;
      let lastX = 0, lastY = 0;
      let pinchDist = 0;

      const getLocal = (clientX, clientY) => {
        const r = this.canvas.getBoundingClientRect();
        return [clientX - r.left, clientY - r.top];
      };

      this.canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const [sx, sy] = getLocal(e.clientX, e.clientY);
        this.zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, sx, sy);
      }, { passive: false });

      this.canvas.addEventListener("mousedown", (e) => {
        dragging = true;
        moved = false;
        lastX = e.clientX;
        lastY = e.clientY;
      });

      window.addEventListener("mousemove", (e) => {
        if (!this.canvas.isConnected) return;
        if (dragging) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) moved = true;
          this.tx += dx;
          this.ty += dy;
          lastX = e.clientX;
          lastY = e.clientY;
          this.draw();
        }
      });

      window.addEventListener("mouseup", () => { dragging = false; });

      this.canvas.addEventListener("mousemove", (e) => {
        if (dragging) return;
        const [sx, sy] = getLocal(e.clientX, e.clientY);
        const hit = this._hitTest(sx, sy);
        if (hit !== this.hovered) {
          this.hovered = hit;
          this.canvas.style.cursor = hit ? "pointer" : "grab";
          if (!this.selected) this._updateInfoBar(hit);
          this.draw();
        }
      });

      this.canvas.addEventListener("click", (e) => {
        if (moved) return;
        const [sx, sy] = getLocal(e.clientX, e.clientY);
        const hit = this._hitTest(sx, sy);
        this.selected = hit;
        this._updateInfoBar(hit);
        this.draw();
      });

      // Touch gestures (pan + pinch zoom)
      this.canvas.addEventListener("touchstart", (e) => {
        if (e.touches.length === 1) {
          dragging = true;
          moved = false;
          lastX = e.touches[0].clientX;
          lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          dragging = false;
          pinchDist = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
        }
      }, { passive: true });

      this.canvas.addEventListener("touchmove", (e) => {
        e.preventDefault();
        if (e.touches.length === 1 && dragging) {
          const dx = e.touches[0].clientX - lastX;
          const dy = e.touches[0].clientY - lastY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
          this.tx += dx;
          this.ty += dy;
          lastX = e.touches[0].clientX;
          lastY = e.touches[0].clientY;
          this.draw();
        } else if (e.touches.length === 2) {
          const d = Math.hypot(
            e.touches[0].clientX - e.touches[1].clientX,
            e.touches[0].clientY - e.touches[1].clientY
          );
          if (pinchDist > 0) {
            const mx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
            const my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            const [sx, sy] = getLocal(mx, my);
            this.zoomAt(d / pinchDist, sx, sy);
          }
          pinchDist = d;
        }
      }, { passive: false });

      this.canvas.addEventListener("touchend", (e) => {
        if (!moved && e.changedTouches.length === 1 && e.touches.length === 0) {
          const [sx, sy] = getLocal(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
          const hit = this._hitTest(sx, sy);
          this.selected = hit;
          this._updateInfoBar(hit);
          this.draw();
        }
        dragging = false;
        pinchDist = 0;
      });
    }

    draw() {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Dark tactical canvas background
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, 0, this.cssW, this.cssH);

      // Subtle background grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
      ctx.lineWidth = 1;
      const gStep = 36;
      for (let gx = ((this.tx % gStep) + gStep) % gStep; gx < this.cssW; gx += gStep) {
        ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, this.cssH); ctx.stroke();
      }
      for (let gy = ((this.ty % gStep) + gStep) % gStep; gy < this.cssH; gy += gStep) {
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(this.cssW, gy); ctx.stroke();
      }

      // 1. Original MiniMap background overlay
      if (this.layers.minimap && this.detail.mm && this.mmAtlasImg) {
        const mm = this.detail.mm;
        const sf = 1 << (mm.mag || 4);
        const [x0, y0] = this.w2s(-mm.cx, -mm.cy);
        const w = mm.iw * sf * this.scale;
        const h = mm.ih * sf * this.scale;
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(this.mmAtlasImg, mm.x, mm.y, mm.iw, mm.ih, x0, y0, w, h);
        ctx.restore();
      }

      // 2. Footholds & Ladders/Ropes
      if (this.layers.foothold) {
        ctx.lineCap = "round";
        for (const f of this.detail.fh || []) {
          const [x1, y1] = this.w2s(f[0], f[1]);
          const [x2, y2] = this.w2s(f[2], f[3]);
          const isWall = Math.abs(f[2] - f[0]) < 2;
          ctx.strokeStyle = isWall ? "rgba(148, 163, 184, 0.25)" : "rgba(226, 232, 240, 0.62)";
          ctx.lineWidth = isWall ? 1 : 2;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        // Ladders & ropes
        ctx.strokeStyle = "rgba(250, 204, 21, 0.85)";
        ctx.lineWidth = 2;
        for (const lr of this.detail.lr || []) {
          const [lx, ly1] = this.w2s(lr[0], lr[1]);
          const [, ly2] = this.w2s(lr[0], lr[2]);
          ctx.beginPath();
          ctx.moveTo(lx, ly1);
          ctx.lineTo(lx, ly2);
          ctx.stroke();
        }
      }

      const activeHit = this.selected || this.hovered;

      // 3. Portals — distinct crisp square doorway markers (unmistakable vs circular spawn dots)
      if (this.layers.portals) {
        for (let i = 0; i < (this.detail.p || []).length; i++) {
          const p = this.detail.p[i];
          const [px, py] = this.w2s(p[0], p[1]);
          const isFocus = activeHit && activeHit.kind === "portal" && activeHit.idx === i;
          const w = isFocus ? 16 : 12;
          const h = isFocus ? 18 : 14;
          const rx = Math.round(px - w / 2);
          const ry = Math.round(py - h);

          ctx.save();
          if (isFocus) {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2.4;
            ctx.strokeRect(rx - 3, ry - 3, w + 6, h + 6);
          }
          // Outer square portal frame
          ctx.fillStyle = isFocus ? "#0ea5e9" : "rgba(2, 132, 199, 0.92)";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = isFocus ? 2 : 1.6;
          ctx.fillRect(rx, ry, w, h);
          ctx.strokeRect(rx, ry, w, h);

          // Inner bright square doorway core
          const iw = Math.max(4, w - 6);
          const ih = Math.max(5, h - 6);
          ctx.fillStyle = isFocus ? "#fef08a" : "#bae6fd";
          ctx.fillRect(Math.round(px - iw / 2), Math.round(ry + (h - ih) / 2), iw, ih);
          ctx.restore();
        }
      }

      // 4. Spawn Points (draw regular points first, then focused point on top)
      const spawns = this.detail.sp || [];
      const drawSpawnItem = (i, isFocus) => {
        const s = spawns[i];
        const mid = s[0];
        const [px, py] = this.w2s(s[1], s[2]);
        const mt = s[3] || 0;
        const mb = mobById.get(mid);
        const col = this.mobColorMap.get(mid) || "#ef4444";
        const isBoss = mb && mb.b;
        const spInfo = mb && mb.sp;
        const atlasImg = spInfo ? this.mobAtlasImgs.get(spInfo[0]) : null;
        const useSprite = this.layers.sprites && Boolean(spInfo && atlasImg);

        ctx.save();
        if (useSprite) {
          const [, sx, sy, sw, sh] = spInfo;
          const [dw, dh] = this._getSpriteDrawSize(mb, isFocus);
          const drawX = Math.round(px - dw / 2);
          const drawY = Math.round(py - dh - 2);

          // Colored ground anchor dot showing exact (x, cy) foothold coordinate
          if (isFocus) {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(px, py, 9, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.4;
          if (mt !== 0 && !isBoss) {
            const r = isFocus ? 5 : 3.8;
            ctx.beginPath();
            ctx.moveTo(px, py - r);
            ctx.lineTo(px + r, py);
            ctx.lineTo(px, py + r);
            ctx.lineTo(px - r, py);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(px, py, isFocus ? 4.5 : 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Highlight halo behind focused or BOSS monster sprite
          const strokeBox = (bx, by, bw, bh, br, fillCol, strokeCol, lw) => {
            ctx.beginPath();
            ctx.moveTo(bx + br, by);
            ctx.arcTo(bx + bw, by, bx + bw, by + bh, br);
            ctx.arcTo(bx + bw, by + bh, bx, by + bh, br);
            ctx.arcTo(bx, by + bh, bx, by, br);
            ctx.arcTo(bx, by, bx + bw, by, br);
            ctx.closePath();
            if (fillCol) { ctx.fillStyle = fillCol; ctx.fill(); }
            if (strokeCol) { ctx.strokeStyle = strokeCol; ctx.lineWidth = lw; ctx.stroke(); }
          };
          if (isFocus) {
            strokeBox(drawX - 3, drawY - 3, dw + 6, dh + 6, 7, "rgba(253, 224, 71, 0.22)", "#fde047", 1.8);
          } else if (isBoss) {
            strokeBox(drawX - 2, drawY - 2, dw + 4, dh + 4, 6, null, "rgba(251, 191, 36, 0.85)", 1.4);
          }

          // Subtle drop shadow so pixel art pops cleanly over dark minimap
          ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
          ctx.shadowBlur = isFocus ? 8 : 4;
          ctx.shadowOffsetY = 1;
          ctx.imageSmoothingEnabled = dw < sw * 0.75;
          ctx.drawImage(atlasImg, sx, sy, sw, sh, drawX, drawY, dw, dh);
        } else {
          if (isFocus) {
            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(px, py, 12, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = col;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = isFocus ? 2.4 : 1.6;

          if (isBoss) {
            const r = isFocus ? 9 : 7.5;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(px, py, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (mt !== 0) {
            const r = isFocus ? 7.5 : 6;
            ctx.beginPath();
            ctx.moveTo(px, py - r);
            ctx.lineTo(px + r, py);
            ctx.lineTo(px, py + r);
            ctx.lineTo(px - r, py);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else {
            const r = isFocus ? 7 : 5.2;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      };

      let focusIdx = -1;
      for (let i = 0; i < spawns.length; i++) {
        if (this.filterMobId != null && spawns[i][0] !== this.filterMobId) continue;
        if (activeHit && activeHit.kind === "spawn" && activeHit.idx === i) {
          focusIdx = i;
          continue;
        }
        drawSpawnItem(i, false);
      }
      if (focusIdx >= 0) {
        drawSpawnItem(focusIdx, true);
      }

      ctx.restore();
    }
  }

  // ==================== MODAL 2: MONSTER DETAIL DRAWER ====================
  async function openMobModal(mobId) {
    const m = mobById.get(Number(mobId));
    if (!m) return;

    closeAllModals(false);
    const modal = $("#mobModal");
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", `#mob=${m.id}`);

    $("#mobModalHead").innerHTML = `
      ${renderSpriteHtml(m, "lg")}
      <div style="min-width:0">
        <h2 class="modal-title" id="mobModalTitle">${esc(m.n)}</h2>
        <div class="modal-sub">
          <span>Lv.<b>${m.lv}</b></span>
          ${m.b ? `<span class="badge b-boss">👑 BOSS</span>` : ""}
          ${m.u ? `<span class="badge b-undead">✝ 不死系(吃治愈)</span>` : ""}
          ${m.fa ? `<span class="badge b-danger">⚔️ 主动攻击</span>` : ""}
          ${m.inv ? `<span class="badge b-imm">无敌</span>` : ""}
          ${m.ona ? `<span class="badge b-danger">仅受普通攻击</span>` : ""}
          ${m.fd ? `<span class="badge b-danger">固定掉血 ${m.fd}</span>` : ""}
        </div>
      </div>
    `;

    // 7-Element Matrix
    const matrixHtml = ELEM_ORDER.map((code) => {
      const em = ELEM_META[code];
      const lv = m._el.map[code];
      let cls = "st-norm", stText = "正常 100%";
      if (lv === 3) { cls = "st-weak"; stText = "弱点 150%"; }
      else if (lv === 2) { cls = "st-res"; stText = "抗性 50%"; }
      else if (lv === 1) { cls = "st-imm"; stText = "免疫 0%"; }
      return `
        <div class="elem-cell ${cls}">
          <div class="ec-ico">${em.icon}</div>
          <div class="ec-nm">${em.name}</div>
          <div class="ec-st">${stText}</div>
        </div>
      `;
    }).join("");

    // Combat stats grid
    const stats = [
      ["最大 HP", m.hp.toLocaleString("zh-CN")],
      ["最大 MP", m.mp.toLocaleString("zh-CN")],
      ["经验 EXP", m.exp.toLocaleString("zh-CN")],
      ["EXP / HP 比", m.hp > 0 ? (m.exp / m.hp).toFixed(3) : "-"],
      ["物理攻击", m.pa],
      ["魔法攻击", m.ma],
      ["物理防御", m.pdr ? `${m.pd} (减伤${m.pdr}%)` : m.pd],
      ["魔法防御", m.mdr ? `${m.md} (减伤${m.mdr}%)` : m.md],
      ["命中 / 回避", `${m.acc} / ${m.eva}`],
      ["击退线 (KB)", m.kb.toLocaleString("zh-CN")],
      ["移动 / 飞行", m.fspd ? `飞行 ${m.fspd}` : `${m.spd}`],
      ["自然回复", m.hpr || m.mpr ? `HP+${m.hpr || 0} / MP+${m.mpr || 0}` : "无"],
    ];
    const kvHtml = stats.map(([k, v]) => `<div class="kv-item"><div class="k">${k}</div><div class="v">${v}</div></div>`).join("");

    // Active Mob Skills
    let skillsHtml = "";
    if (m.sk && m.sk.length) {
      const chips = m.sk.map(([sid, dur]) => {
        const meta = MOB_SKILL_META[sid] || { name: `技能 #${sid}`, danger: false };
        const durTxt = dur > 0 ? ` (${dur}s)` : "";
        return `<span class="badge ${meta.danger ? "b-danger" : "b-reg"}">${meta.icon ? meta.icon + " " : ""}${esc(meta.name)}${durTxt}</span>`;
      }).join("");
      skillsHtml = `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">⚡ 怪物主动技能 (${m.sk.length})</div></div>
          <div class="skill-chips">${chips}</div>
        </div>
      `;
    }

    // Revive / Phase Chain
    let chainHtml = "";
    const prevs = (m.rvp || []).map((id) => mobById.get(id)).filter(Boolean);
    const nexts = (m.rv || []).map((id) => mobById.get(id)).filter(Boolean);
    if (prevs.length || nexts.length) {
      const prevBtns = prevs.map((pm) => `<button type="button" class="chain-btn" data-mob-id="${pm.id}">${renderSpriteHtml(pm, "sm")}<span>前阶段：${esc(pm.n)}</span></button>`).join("");
      const nextBtns = nexts.map((nm) => `<button type="button" class="chain-btn" data-mob-id="${nm.id}">${renderSpriteHtml(nm, "sm")}<span>死亡召唤/变身：${esc(nm.n)}</span></button>`).join("");
      chainHtml = `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">🔄 阶段演变 / 死亡召唤链</div></div>
          <div class="chain-chips">${prevBtns}${nextBtns}</div>
        </div>
      `;
    }

    // Spawn Maps Table
    let mapsHtml = "";
    if (m.maps && m.maps.length) {
      const mRows = m.maps.map(([mid, cnt]) => {
        const mp = mapById.get(mid);
        if (!mp) return "";
        const cat = CAT_LABELS[mp.cat] || CAT_LABELS.normal;
        return `
          <tr data-jump-map="${mid}" data-hl-mob="${m.id}">
            <td>
              <span class="badge ${cat.cls}">${cat.text}</span>
              <b style="margin-left:4px">${esc(mp.mn)}</b>
              <div style="font-size:11px;color:#64748b;margin-top:2px">${esc(mp._regLabel)}${mp.sn ? " · " + esc(mp.sn) : ""}</div>
            </td>
            <td style="font-weight:800;color:#0f766e;white-space:nowrap">×${cnt} <small style="color:#64748b">/ 共${mp.tot}</small></td>
            <td style="white-space:nowrap">×${mp.mr}</td>
            <td style="color:#1d4ed8;font-weight:700;white-space:nowrap">看点位 →</td>
          </tr>
        `;
      }).join("");
      mapsHtml = `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">🗺️ 刷怪出没地图 (${m.maps.length} 张 · 点击直接高亮该怪点位)</div></div>
          <div class="boss-table-wrap">
            <table class="detail-table">
              <thead><tr><th>地图名称</th><th>该怪点数</th><th>倍率</th><th>操作</th></tr></thead>
              <tbody>${mRows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      mapsHtml = `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">🗺️ 刷怪出没地图</div></div>
          <div style="font-size:12.5px;color:#64748b">该怪物未在野外常规地图固定刷新（通常为远征/副本召唤、BOSS 变身阶段或活动专属怪物）。</div>
        </div>
      `;
    }

    const body = $("#mobModalBody");
    body.innerHTML = `
      <div class="section-box">
        <div class="sec-head">
          <div class="sec-title">🔥 7 系元素弱点 / 抗性 / 免疫矩阵</div>
          ${m.ea ? `<span style="font-size:11.5px;color:#64748b">克制 150% · 抗性 50% · 免疫 0%</span>` : `<span style="font-size:11.5px;color:#94a3b8">全属性正常倍率</span>`}
        </div>
        <div class="elem-matrix">${matrixHtml}</div>
      </div>

      <div class="section-box">
        <div class="sec-head"><div class="sec-title">📊 完整战斗数值面板</div></div>
        <div class="kv-grid">${kvHtml}</div>
      </div>

      ${skillsHtml}
      ${chainHtml}
      ${mapsHtml}
      <div id="mobBookSlot"></div>
    `;

    // Lazy-load MonsterBook intro & reference drops
    if (m.hb) {
      const slot = $("#mobBookSlot");
      const book = await loadMobBook();
      const entry = book[String(m.id)];
      if (entry && slot.isConnected) {
        const drops = (entry.rw || []).map((nm) => `<span class="drop-pill">${esc(nm)}</span>`).join("");
        slot.innerHTML = `
          <div class="section-box">
            <div class="sec-head"><div class="sec-title">📖 怪物图鉴说明 & 参考掉落</div></div>
            ${entry.ep ? `<div class="book-ep">${esc(entry.ep)}</div>` : ""}
            ${drops ? `<div class="drop-chips">${drops}</div>` : ""}
          </div>
        `;
      }
    }
  }

  // ==================== TAB 4: QUEST WORKFLOW & GUIDE ====================
  function filterQuests() {
    if (!questIndexData) return [];
    const q = getActiveQuery("quests").trim().toLowerCase();
    const lvRange = parseLevelRange(state.questLevel);
    const out = [];

    for (const item of questIndexData.quests || []) {
      if (state.questScope === "regular") {
        if (item.a === 50) continue;
      } else if (state.questScope === "event") {
        if (item.a !== 50) continue;
      } else if (state.questScope === "mob") {
        if (item.a === 50 || !item.hm) continue;
      } else if (state.questScope === "item") {
        if (item.a === 50 || !item.hi) continue;
      } else if (state.questScope === "chain") {
        if (item.a === 50 || (!item.hp && !item.hn && !item.p)) continue;
      }

      if (state.questArea && String(item.a) !== String(state.questArea)) continue;

      if (lvRange) {
        const lv = item.lv || 0;
        if (lv < lvRange[0] || lv > lvRange[1]) continue;
      }

      if (q && !item._search.includes(q)) continue;
      out.push(item);
    }

    out.sort((a, b) => {
      if (q) {
        const ae = a.n.toLowerCase().includes(q) ? 1 : 0;
        const be = b.n.toLowerCase().includes(q) ? 1 : 0;
        if (be !== ae) return be - ae;
      }
      switch (state.questSort) {
        case "lv_desc": return (b.lv || 0) - (a.lv || 0) || a.id - b.id;
        case "exp_desc": return (b.ex || 0) - (a.ex || 0) || (a.lv || 999) - (b.lv || 999);
        case "chain_desc": {
          const sa = (a.p ? 3 : 0) + (a.hp ? 2 : 0) + (a.hn ? 2 : 0);
          const sb = (b.p ? 3 : 0) + (b.hp ? 2 : 0) + (b.hn ? 2 : 0);
          return sb - sa || (a.lv || 999) - (b.lv || 999);
        }
        default: {
          // Put localized Chinese quests before leftover English quests on default browsing
          const aCn = /[\u4e00-\u9fa5]/.test(a.n) ? 0 : 1;
          const bCn = /[\u4e00-\u9fa5]/.test(b.n) ? 0 : 1;
          if (!q && aCn !== bCn) return aCn - bCn;
          return (a.lv || 999) - (b.lv || 999) || a.a - b.a || a.id - b.id;
        }
      }
    });

    return out;
  }

  async function renderQuestsView() {
    const grid = $("#questsGrid");
    if (!questIndexData) {
      renderCrossHintBar(1);
      $("#questResultCount").textContent = "正在加载全服任务资料...";
      grid.innerHTML = `<div class="loading-box" style="grid-column:1/-1"><div class="spinner"></div><div>正在加载任务列表与前置链索引...</div></div>`;
      $("#questsMoreWrap").hidden = true;
      try {
        await ensureQuestIndex();
      } catch (err) {
        grid.innerHTML = `<div class="empty">任务索引加载失败：${esc(err.message)}</div>`;
        return;
      }
      if (state.tab !== "quests") return;
    }

    const items = filterQuests();
    const total = items.length;
    const shown = items.slice(0, state.questLimit);
    renderCrossHintBar(total);
    $("#questResultCount").innerHTML = `共找到 <b>${total}</b> 个任务${total > shown.length ? `（当前显示前 ${shown.length} 个）` : ""}`;

    if (!shown.length) {
      grid.innerHTML = `<div class="empty">没有找到匹配的任务，试试切到「全部任务」或更换关键词。</div>`;
      $("#questsMoreWrap").hidden = true;
      return;
    }

    grid.innerHTML = shown.map((q) => {
      const lvText = q.lv ? (q.lv1 ? `Lv.${q.lv}~${q.lv1}` : `Lv.${q.lv}+`) : "全等级";
      const badges = [
        `<span class="badge b-cat-normal">${esc(q._areaName)}</span>`,
        q.p ? `<span class="badge b-cat-hidden">系列：${esc(q.p)}</span>` : "",
        `<span class="badge b-reg">${lvText}</span>`,
        q.j ? `<span class="badge b-cat-custom">${esc(q.j)}</span>` : "",
        q.au ? `<span class="badge b-score">💡 自动接取</span>` : "",
        q.rp ? `<span class="badge b-reg">🔄 可重复</span>` : "",
      ].filter(Boolean).join("");

      const npcLines = [];
      if (q.sn) {
        npcLines.push(`<div class="qc-npc-line"><span>👤 接取：</span><b>${esc(q.sn)}</b>${q.sm ? `<span class="qc-npc-map">(${esc(q.sm)})</span>` : ""}</div>`);
      } else if (q.au) {
        npcLines.push(`<div class="qc-npc-line"><span>💡 接取：</span><b>头顶灯泡 / 到达等级自动触发</b></div>`);
      }
      if (q.en) {
        npcLines.push(`<div class="qc-npc-line"><span>🏁 交付：</span><b>${esc(q.en)}</b>${q.em ? `<span class="qc-npc-map">(${esc(q.em)})</span>` : ""}</div>`);
      }

      const tags = [];
      if (q.hp) tags.push(`<span class="badge b-res">🔗 前置 ×${q.hp}</span>`);
      if (q.hm) tags.push(`<span class="badge b-weak-F">⚔️ 杀怪 ×${q.hm}</span>`);
      if (q.hi) tags.push(`<span class="badge b-weak-I">🎒 收集 ×${q.hi}</span>`);
      if (q.hn) tags.push(`<span class="badge b-score">➡️ 后续 ×${q.hn}</span>`);

      const rewParts = [];
      if (q.ex) rewParts.push(`EXP ${fmtNum(q.ex)}`);
      if (q.ms) rewParts.push(`金币 ${fmtNum(q.ms)}`);
      if (q.po) rewParts.push(`人气 +${q.po}`);
      if (q.ri && q.ri.length) rewParts.push(q.ri.slice(0, 2).join("、"));

      return `
        <article class="quest-card" data-quest-id="${q.id}">
          <div class="qc-top">${badges}</div>
          <h3 class="qc-title">${esc(q.n)}</h3>
          ${npcLines.length ? `<div class="qc-npc-flow">${npcLines.join("")}</div>` : ""}
          ${tags.length ? `<div class="qc-tags">${tags.join("")}</div>` : ""}
          <div class="qc-foot">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${rewParts.length ? "🎁 " + esc(rewParts.join(" · ")) : "查看任务步骤与对话提示"}</span>
            <span class="mc-cta" style="flex-shrink:0">看流程 →</span>
          </div>
        </article>
      `;
    }).join("");

    const moreWrap = $("#questsMoreWrap");
    if (total > shown.length) {
      moreWrap.hidden = false;
      $("#questsMoreBtn").textContent = `加载更多任务（还有 ${total - shown.length} 个）`;
    } else {
      moreWrap.hidden = true;
    }
  }

  // ==================== MODAL 3: QUEST WORKFLOW DETAIL ====================
  async function openQuestModal(questId) {
    try {
      await ensureQuestIndex();
    } catch {
      return;
    }
    const q = questById.get(Number(questId));
    if (!q) return;

    closeAllModals(false);
    const modal = $("#questModal");
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", `#quest=${q.id}`);

    const lvText = q.lv ? (q.lv1 ? `Lv.${q.lv} ~ ${q.lv1}` : `Lv.${q.lv}+`) : "全等级";
    $("#questModalTitle").textContent = q.n;
    $("#questModalSub").innerHTML = [
      `<span class="badge b-cat-normal">${esc(q._areaName)}</span>`,
      q.p ? `<span class="badge b-cat-hidden">系列：${esc(q.p)}</span>` : "",
      `<span class="badge b-reg">${lvText}</span>`,
      q.j ? `<span class="badge b-cat-custom">${esc(q.j)}</span>` : "",
      q.au ? `<span class="badge b-score">💡 自动接取</span>` : "",
      q.rp ? `<span class="badge b-reg">🔄 可重复</span>` : "",
    ].filter(Boolean).join("");

    const body = $("#questModalBody");
    body.innerHTML = `<div class="loading-box"><div class="spinner"></div><div>正在加载任务详细步骤流程...</div></div>`;

    let det = null;
    try {
      det = await loadQuestDetail(q);
    } catch (err) {
      body.innerHTML = `<div class="empty">任务详情加载失败：${esc(err.message)}</div>`;
      return;
    }
    if (!det) {
      body.innerHTML = `<div class="empty">暂无该任务的详细流程数据。</div>`;
      return;
    }

    // Series stepper bar (if part of a multi-step quest series)
    let seriesHtml = "";
    if (det.ser && det.ser.length > 1) {
      const steps = det.ser.map((sid, idx) => {
        const sq = questById.get(sid);
        if (!sq) return "";
        const isCur = sid === q.id;
        return `<button type="button" class="q-series-step${isCur ? " current" : ""}" data-quest-id="${sid}">${idx + 1}. ${esc(sq.n)}</button>`;
      }).join("");
      seriesHtml = `
        <div class="section-box">
          <div class="sec-head"><div class="sec-title">🗂️ 同系列任务流程：「${esc(q.p)}」（共 ${det.ser.length} 步）</div></div>
          <div class="q-series-bar">${steps}</div>
        </div>
      `;
    }

    const timelineSteps = [];

    // Step 0: Prerequisites
    const preList = (det.pre || []).map((pid) => questById.get(pid)).filter(Boolean);
    if (preList.length) {
      const preBtns = preList.map((pq) => `<button type="button" class="q-link-btn" data-quest-id="${pq.id}">📜 ${esc(pq.n)}${pq.lv ? " (Lv." + pq.lv + ")" : ""}</button>`).join("");
      timelineSteps.push(`
        <div class="q-step">
          <span class="q-step-num pre">前</span>
          <div class="q-step-body">
            <div class="q-step-title"><span>🔗 前置任务（需先完成）</span></div>
            <div class="chain-chips">${preBtns}</div>
          </div>
        </div>
      `);
    }

    // Step 1: Accept Quest
    const startMapBtn = det.sm_id
      ? [
          mapById.has(det.sm_id) ? `<button type="button" class="mini-map-link" data-jump-map="${det.sm_id}">🗺️ 看点位</button>` : "",
          `<button type="button" class="route-cta-btn" data-route-to="${det.sm_id}">🧭 怎么去</button>`,
        ].filter(Boolean).join(" ")
      : "";
    const startNpcText = q.sn
      ? `前往 <b>${esc(q.sm || "对应区域")}</b> 找 NPC <b>${esc(q.sn)}</b> 接取任务`
      : q.au
      ? `达到等级条件后通过 <b>头顶任务灯泡</b> 自动接取`
      : `满足等级/前置条件后触发接取`;
    const sItemsHtml = (det.s_items && det.s_items.length)
      ? `<div style="font-size:12px;color:#0f766e">📦 接取即获得任务道具：${det.s_items.map(([n, c]) => `<b>${esc(n)} ×${c}</b>`).join("、")}</div>`
      : "";

    timelineSteps.push(`
      <div class="q-step">
        <span class="q-step-num">1</span>
        <div class="q-step-body">
          <div class="q-step-title"><span>接取任务</span><span style="font-size:11.5px;color:#64748b">${lvText}${q.j ? " · " + esc(q.j) : ""}</span></div>
          <div class="q-npc-card">
            <span>👤 ${startNpcText}</span>
            ${startMapBtn}
          </div>
          ${sItemsHtml}
          ${det.t0 ? `<div class="q-guide-text">${esc(det.t0)}</div>` : ""}
        </div>
      </div>
    `);

    // Step 2: Objectives & Walkthrough
    const step2Blocks = [];

    // 2a. Mob kill targets (linked directly to hunting maps & monster codex!)
    if (det.mobs && det.mobs.length) {
      const mobCards = det.mobs.map(([mid, cnt]) => {
        const mb = mobById.get(mid);
        const topMapId = mb && mb.maps && mb.maps.length ? mb.maps[0][0] : null;
        const topMap = topMapId ? mapById.get(topMapId) : null;
        const goMapBtn = topMap
          ? `<button type="button" class="mini-map-link" data-jump-map="${topMap.id}" data-hl-mob="${mid}">🗺️ ${esc(topMap.mn)} 刷最快 →</button>`
          : "";
        return `
          <div class="q-mob-item">
            <div style="cursor:pointer;display:flex;align-items:center;gap:8px;flex:1;min-width:140px" data-mob-id="${mid}">
              ${renderSpriteHtml(mb, "sm")}
              <div class="q-mob-item-info">
                <div style="font-weight:800;color:#0f172a">${esc(mb ? mb.n : "目标怪物")} <span style="color:#dc2626">×${cnt}</span></div>
                <div style="font-size:11.5px;color:#64748b">${mb ? "Lv." + mb.lv + " · HP " + fmtNum(mb.hp) : ""}</div>
                <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:2px">${renderElemBadges(mb, { compact: true })}</div>
              </div>
            </div>
            ${goMapBtn}
          </div>
        `;
      }).join("");
      step2Blocks.push(`<div class="q-target-list">${mobCards}</div>`);
    }

    // 2b. Item collection targets (with reverse MonsterBook drop mob suggestions!)
    if (det.items && det.items.length) {
      const itemCards = det.items.map((it) => {
        const dropBtns = (it.dm || []).map((mid) => {
          const mb = mobById.get(mid);
          if (!mb) return "";
          const topMapId = mb.maps && mb.maps.length ? mb.maps[0][0] : null;
          if (topMapId) {
            return `<button type="button" class="q-drop-mob-btn" data-jump-map="${topMapId}" data-hl-mob="${mid}">${renderSpriteHtml(mb, "xs")}<span>${esc(mb.n)}</span></button>`;
          }
          return `<button type="button" class="q-drop-mob-btn" data-mob-id="${mid}">${renderSpriteHtml(mb, "xs")}<span>${esc(mb.n)}</span></button>`;
        }).filter(Boolean).join("");
        return `
          <div class="q-item-row">
            <div class="q-item-head">
              <span>🎒 收集：${esc(it.n)}</span>
              <span style="color:#1e3a5f">×${it.c}</span>
            </div>
            ${dropBtns ? `<div class="q-drop-sources"><span>参考掉落怪（点击看刷怪点）：</span>${dropBtns}</div>` : ""}
          </div>
        `;
      }).join("");
      step2Blocks.push(`<div class="q-target-list">${itemCards}</div>`);
    }

    // 2c. Visit maps
    if (det.vmaps && det.vmaps.length) {
      const vmChips = det.vmaps.map(([mid, lbl]) => {
        if (mapById.has(mid)) {
          return `<button type="button" class="mini-map-link" data-jump-map="${mid}">🗺️ 前往：${esc(lbl)} →</button>`;
        }
        return `<span class="badge b-cat-normal">📍 前往：${esc(lbl)}</span>`;
      }).join("");
      step2Blocks.push(`<div class="chain-chips">${vmChips}</div>`);
    }

    // 2d. Main walkthrough guide text
    const guideMain = det.t1 || det.dem || det.sum;
    if (guideMain) {
      step2Blocks.push(`<div class="q-guide-text">${esc(guideMain)}</div>`);
    }

    // 2e. Collapsible NPC Dialogue clues
    const d0 = det.d0 || [];
    const d1 = det.d1 || [];
    if (d0.length || d1.length) {
      const linesHtml = [
        ...d0.map((l) => `<div class="q-dialogue-line"><b>接取对话：</b>${esc(l)}</div>`),
        ...d1.map((l) => `<div class="q-dialogue-line"><b>交付对话：</b>${esc(l)}</div>`),
      ].join("");
      step2Blocks.push(`
        <details class="q-dialogue-box">
          <summary>💬 展开 NPC 关键对话指引（共 ${d0.length + d1.length} 条）</summary>
          <div class="q-dialogue-lines">${linesHtml}</div>
        </details>
      `);
    }

    timelineSteps.push(`
      <div class="q-step">
        <span class="q-step-num">2</span>
        <div class="q-step-body">
          <div class="q-step-title"><span>执行任务目标与流程</span></div>
          ${step2Blocks.join("") || `<div class="q-guide-text">按接取 NPC 提示对话或前往指定区域即可推进完成。</div>`}
        </div>
      </div>
    `);

    // Step 3: Turn-in & Rewards
    const endNpcName = q.en || q.sn;
    const endMapName = q.em || q.sm;
    const endMapId = det.em_id || det.sm_id;
    const endMapBtn = endMapId
      ? [
          mapById.has(endMapId) ? `<button type="button" class="mini-map-link" data-jump-map="${endMapId}">🗺️ 看点位</button>` : "",
          `<button type="button" class="route-cta-btn" data-route-to="${endMapId}">🧭 怎么去</button>`,
        ].filter(Boolean).join(" ")
      : "";
    const endDesc = endNpcName
      ? (q.en && q.en !== q.sn
        ? `前往 <b>${esc(endMapName || "指定地图")}</b> 找 <b>${esc(endNpcName)}</b> 交付任务`
        : `返回 <b>${esc(endMapName || "原地")}</b> 找 <b>${esc(endNpcName)}</b> 交付任务`)
      : `完成目标后自动结算或与当前 NPC 对话完成`;

    const rew = det.rew || {};
    const rewPills = [];
    if (rew.exp) rewPills.push(`<span class="badge b-score">⭐ 基础经验 ${fmtNum(rew.exp)}</span>`);
    if (rew.meso) rewPills.push(`<span class="badge b-boss">💰 金币 ${fmtNum(rew.meso)}</span>`);
    if (rew.pop) rewPills.push(`<span class="badge b-weak-H">❤️ 人气 ${rew.pop > 0 ? "+" + rew.pop : rew.pop}</span>`);
    for (const ri of rew.items || []) {
      const kTag = ri.k === "select" ? " (自选)" : ri.k === "random" ? " (随机)" : "";
      rewPills.push(`<span class="badge b-cat-normal">🎁 ${esc(ri.n)} ×${ri.c}${kTag}</span>`);
    }
    if (!rewPills.length && det.rsum) {
      rewPills.push(`<span class="badge b-reg">${esc(det.rsum)}</span>`);
    }

    timelineSteps.push(`
      <div class="q-step">
        <span class="q-step-num rew">3</span>
        <div class="q-step-body">
          <div class="q-step-title"><span>交付任务 & 奖励</span></div>
          <div class="q-npc-card">
            <span>🏁 ${endDesc}</span>
            ${endMapBtn}
          </div>
          ${rewPills.length ? `<div class="q-reward-grid">${rewPills.join("")}</div>` : `<div style="font-size:12px;color:#64748b">无固定数值奖励或由任务剧情发放（详见下方完成记录）。</div>`}
          ${det.t2 ? `<div class="q-guide-text">${esc(det.t2)}</div>` : ""}
        </div>
      </div>
    `);

    // Step 4: Next quests
    const nextList = (det.next || []).map((nid) => questById.get(nid)).filter(Boolean);
    if (nextList.length) {
      const nextBtns = nextList.map((nq) => `<button type="button" class="q-link-btn" data-quest-id="${nq.id}">➡️ ${esc(nq.n)}${nq.lv ? " (Lv." + nq.lv + ")" : ""}</button>`).join("");
      timelineSteps.push(`
        <div class="q-step">
          <span class="q-step-num nxt">续</span>
          <div class="q-step-body">
            <div class="q-step-title"><span>➡️ 后续衔接任务（完成后开启）</span></div>
            <div class="chain-chips">${nextBtns}</div>
          </div>
        </div>
      `);
    }

    body.innerHTML = `
      ${seriesHtml}
      <div class="q-timeline">${timelineSteps.join("")}</div>
    `;
  }

  // ==================== TAB 5: ROUTE PLANNER & DIJKSTRA ENGINE ====================
  async function ensureNavGraph() {
    if (navGraphData) return navGraphData;
    if (!navGraphPromise) {
      navGraphPromise = fetch("data/nav_graph.json")
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d) => {
          navGraphData = d;
          navNodes.clear();
          navAdj.clear();
          const regKeys = d.reg_keys || [];
          const regLabels = (DATA && DATA.regions) || {};
          const list = [];
          for (const n of d.nodes || []) {
            const [id, rIdx, sn, mn, flags] = n;
            const regKey = regKeys[rIdx] || "unknown";
            const regCn = regLabels[regKey] || regKey;
            const obj = {
              id,
              reg: regKey,
              regCn,
              sn: sn || "",
              mn: mn || `地图 ${id}`,
              isTown: Boolean(flags & 1),
              hasMobs: Boolean(flags & 2),
              isHub: Boolean(flags & 4),
              _search: `${mn} ${sn} ${regCn}`.toLowerCase(),
            };
            navNodes.set(id, obj);
            navAdj.set(id, []);
            list.push(obj);
          }
          list.sort((a, b) => (b.isHub ? 1 : 0) - (a.isHub ? 1 : 0) || (b.isTown ? 1 : 0) - (a.isTown ? 1 : 0) || a.id - b.id);
          navSearchList = list;

          const labels = d.labels || [];
          const notes = d.notes || [];
          for (const e of d.edges || []) {
            const [u, v, kind, li, cost, ni] = e;
            const arr = navAdj.get(u);
            if (arr) {
              arr.push({
                to: v,
                kind,
                label: li >= 0 ? labels[li] : "",
                cost,
                note: ni >= 0 ? notes[ni] : "",
              });
            }
          }
          return navGraphData;
        })
        .catch((err) => {
          navGraphPromise = null;
          throw err;
        });
    }
    return navGraphPromise;
  }

  function formatDurationCn(sec) {
    const s = Math.max(0, Math.round(sec));
    if (s < 60) return `约 ${s} 秒`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem >= 10 ? `约 ${m} 分 ${rem} 秒` : `约 ${m} 分钟`;
  }

  function computeRoute(fromId, toId, allowShortcuts) {
    if (!navNodes.has(fromId) || !navNodes.has(toId)) return null;
    if (fromId === toId) return { cost: 0, steps: [] };

    // Lightweight binary min-heap for fast <2ms Dijkstra across 1,623 nodes
    const heap = [[0, fromId]];
    const push = (item) => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        let i = 0;
        while (true) {
          let l = i * 2 + 1, r = l + 1, best = i;
          if (l < heap.length && heap[l][0] < heap[best][0]) best = l;
          if (r < heap.length && heap[r][0] < heap[best][0]) best = r;
          if (best === i) break;
          const tmp = heap[i]; heap[i] = heap[best]; heap[best] = tmp;
          i = best;
        }
      }
      return top;
    };

    const dist = new Map([[fromId, 0]]);
    const prev = new Map();

    while (heap.length > 0) {
      const [d, u] = pop();
      if (u === toId) break;
      if (d > (dist.get(u) ?? Infinity)) continue;
      const edges = navAdj.get(u);
      if (!edges) continue;
      for (let i = 0; i < edges.length; i++) {
        const ed = edges[i];
        if (!allowShortcuts && ed.kind === 5) continue;
        const nd = d + ed.cost;
        if (nd < (dist.get(ed.to) ?? Infinity)) {
          dist.set(ed.to, nd);
          prev.set(ed.to, { from: u, edge: ed });
          push([nd, ed.to]);
        }
      }
    }

    if (!dist.has(toId)) return null;
    const steps = [];
    let cur = toId;
    while (cur !== fromId) {
      const rec = prev.get(cur);
      if (!rec) return null;
      steps.push({ from: rec.from, to: cur, edge: rec.edge });
      cur = rec.from;
    }
    steps.reverse();
    return { cost: dist.get(toId), steps };
  }

  function renderQuickHubChips() {
    const wrap = $("#routeQuickHubs");
    if (!wrap || !navGraphData) return;
    wrap.innerHTML = (navGraphData.hubs || []).map((h) => {
      const cls = h.id === state.routeFromId ? " is-from" : h.id === state.routeToId ? " is-to" : "";
      return `<button type="button" class="hub-chip${cls}" data-rhub="${h.id}">${esc(h.name)}</button>`;
    }).join("");
  }

  function syncRouteInputsFromState() {
    const fi = $("#routeFromInput");
    const ti = $("#routeToInput");
    if (fi && state.routeFromId != null && navNodes.has(state.routeFromId)) {
      const n = navNodes.get(state.routeFromId);
      fi.value = n.sn && n.sn !== n.mn ? `${n.mn} (${n.sn})` : n.mn;
    }
    if (ti && state.routeToId != null && navNodes.has(state.routeToId)) {
      const n = navNodes.get(state.routeToId);
      ti.value = n.sn && n.sn !== n.mn ? `${n.mn} (${n.sn})` : n.mn;
    }
    $$("#routeModeGroup .rm-btn").forEach((b) => b.classList.toggle("active", b.dataset.rmode === state.routeMode));
    $$(".rt-btn").forEach((b) => b.classList.toggle("active", b.dataset.rtarget === state.routePickTarget));
    renderQuickHubChips();
  }

  function renderRouteDropdown(which, rawQuery) {
    const drop = $(which === "from" ? "#routeFromDrop" : "#routeToDrop");
    if (!drop || !navGraphData) return;
    const q = (rawQuery || "").trim().toLowerCase();
    const rows = [];

    if (!q) {
      // Show curated popular hubs when focused empty
      for (const h of (navGraphData.hubs || []).slice(0, 14)) {
        const nd = navNodes.get(h.id);
        if (!nd) continue;
        rows.push(`
          <button type="button" class="route-opt" data-rpick="${which}" data-rmap="${nd.id}">
            <span class="route-opt-main">
              <span>🏙️</span>
              <span class="route-opt-name">${esc(nd.mn)}</span>
            </span>
            <span class="route-opt-sub">${esc(h.area)}</span>
          </button>
        `);
      }
    } else {
      // 1. Match navigable maps (towns/hubs & exact matches prioritized)
      const mapMatches = [];
      for (const nd of navSearchList) {
        if (nd._search.includes(q)) mapMatches.push(nd);
      }
      mapMatches.sort((a, b) => {
        const ae = a.mn.toLowerCase() === q ? 1 : 0;
        const be = b.mn.toLowerCase() === q ? 1 : 0;
        if (be !== ae) return be - ae;
        const as = a.mn.toLowerCase().startsWith(q) ? 1 : 0;
        const bs = b.mn.toLowerCase().startsWith(q) ? 1 : 0;
        if (bs !== as) return bs - as;
        return (b.isHub ? 1 : 0) - (a.isHub ? 1 : 0) || (b.isTown ? 1 : 0) - (a.isTown ? 1 : 0) || (b.hasMobs ? 1 : 0) - (a.hasMobs ? 1 : 0);
      });

      for (const nd of mapMatches.slice(0, 10)) {
        const ico = nd.isTown ? "🏙️" : nd.hasMobs ? "⚔️" : "🗺️";
        rows.push(`
          <button type="button" class="route-opt" data-rpick="${which}" data-rmap="${nd.id}">
            <span class="route-opt-main">
              <span>${ico}</span>
              <span class="route-opt-name">${esc(nd.mn)}</span>
            </span>
            <span class="route-opt-sub">${esc(nd.sn || nd.regCn)}</span>
          </button>
        `);
      }

      // 2. For Destination box, ALSO suggest top spawn maps when user types a monster name!
      if (which === "to" && DATA && DATA.mobs) {
        const mobMatches = [];
        for (const m of DATA.mobs) {
          if (m.maps && m.maps.length && m._search.includes(q)) {
            mobMatches.push(m);
          }
        }
        mobMatches.sort((a, b) => (b.n.toLowerCase() === q ? 1 : 0) - (a.n.toLowerCase() === q ? 1 : 0) || (b.mc || 0) - (a.mc || 0));
        for (const m of mobMatches.slice(0, 5)) {
          const topEntry = m.maps.find(([mid]) => navNodes.has(mid));
          if (!topEntry) continue;
          const [mid, cnt] = topEntry;
          const nd = navNodes.get(mid);
          rows.push(`
            <button type="button" class="route-opt" data-rpick="to" data-rmap="${nd.id}">
              <span class="route-opt-main">
                ${renderSpriteHtml(m, "xs")}
                <span class="route-opt-name">刷「${esc(m.n)}」→ ${esc(nd.mn)}</span>
              </span>
              <span class="route-opt-sub">×${cnt}点 · ${esc(nd.sn || nd.regCn)}</span>
            </button>
          `);
        }
      }
    }

    if (rows.length) {
      drop.innerHTML = rows.join("");
      drop.hidden = false;
    } else {
      drop.innerHTML = `<div style="padding:10px;font-size:12.5px;color:#64748b;text-align:center">未找到匹配地图，试试输入城镇或地图关键字</div>`;
      drop.hidden = false;
    }
  }

  function closeRouteDropdowns() {
    const fd = $("#routeFromDrop");
    const td = $("#routeToDrop");
    if (fd) fd.hidden = true;
    if (td) td.hidden = true;
  }

  function _towerKey(mapName) {
    if (!mapName) return "";
    if (mapName.startsWith("通天塔<")) return "通天塔";
    if (mapName.startsWith("玩具塔") && mapName.includes("层")) return "玩具塔";
    return "";
  }

  function _buildRouteStepHtml(stepNum, st) {
    const uNode = navNodes.get(st.from);
    const vNode = navNodes.get(st.to);
    const ed = st.edge;
    const isShip = ed.kind === 3;
    const isFast = ed.kind === 4;
    const isShortcut = ed.kind === 5;
    const rowCls = isShortcut ? "is-shortcut" : isShip ? "is-transit" : isFast ? "is-fast" : "";

    const actionText = ed.kind <= 2
      ? `进入【${ed.label || "传送门"}】→ ${vNode ? vNode.mn : ""}`
      : `${ed.label}`;

    const mapBtn = mapById.has(st.from)
      ? `<button type="button" class="mini-map-link" data-jump-map="${st.from}">📍 看点位图</button>`
      : "";

    return `
      <div class="r-step ${rowCls}">
        <span class="r-step-idx">${stepNum}</span>
        <div class="r-step-body">
          <div class="r-step-top">
            <span class="r-map-name">${esc(uNode ? uNode.mn : String(st.from))}</span>
            ${uNode && uNode.sn ? `<span class="badge b-reg">${esc(uNode.sn)}</span>` : ""}
            <span class="r-action-pill">${esc(actionText)}</span>
            ${mapBtn}
          </div>
          ${ed.note ? `<div class="r-step-note">💡 ${esc(ed.note)}</div>` : ""}
        </div>
      </div>
    `;
  }

  function renderRouteResult() {
    const box = $("#routeResultBox");
    if (!box || !navGraphData) return;

    if (state.routeFromId == null || state.routeToId == null) {
      box.innerHTML = `
        <div class="route-result-card" style="text-align:center;color:#64748b;padding:22px 14px">
          <div style="font-size:14px;font-weight:700;color:#1e3a5f;margin-bottom:5px">请选择起点和终点地图（可点上方主城胶囊或下方大区交通图）</div>
          <div style="font-size:12.5px">示例：从 <b>射手村</b> → <b>被遗忘的龙之巢穴</b>（自动对比「魔法种子 2分钟」与「常规坐船 34分钟」）</div>
        </div>
      `;
      return;
    }

    const fromNode = navNodes.get(state.routeFromId);
    const toNode = navNodes.get(state.routeToId);
    if (!fromNode || !toNode) return;

    if (state.routeFromId === state.routeToId) {
      box.innerHTML = `<div class="route-result-card"><div class="rr-title">🏁 起点和终点相同：<b>${esc(fromNode.mn)}</b>，已在目的地！</div></div>`;
      return;
    }

    const fastRes = computeRoute(state.routeFromId, state.routeToId, true);
    const regRes = computeRoute(state.routeFromId, state.routeToId, false);
    const activeRes = state.routeMode === "fast" ? (fastRes || regRes) : (regRes || fastRes);

    if (!activeRes) {
      box.innerHTML = `
        <div class="route-result-card">
          <div style="color:#b91c1c;font-weight:700;margin-bottom:4px">暂未找到从「${esc(fromNode.mn)}」到「${esc(toNode.mn)}」的连通路线</div>
          <div style="font-size:12.5px;color:#64748b">可能是特殊活动地图、单向出岛（如返回彩虹岛）或仅限任务/副本 NPC 传送的独立空间。</div>
        </div>
      `;
      return;
    }

    const sameRoute = Boolean(
      fastRes && regRes &&
      fastRes.steps.length === regRes.steps.length &&
      fastRes.cost === regRes.cost
    );

    const compareHtml = (!sameRoute && fastRes && regRes) ? `
      <div class="rr-compare-bar">
        <button type="button" class="rr-cmp-btn${state.routeMode === "fast" ? " active" : ""}" data-rmode="fast">
          ⚡ 最快捷径：${fastRes.steps.length} 步 · ${formatDurationCn(fastRes.cost)}（含魔法种子/出租车/塔卷等）
        </button>
        <button type="button" class="rr-cmp-btn${state.routeMode === "regular" ? " active" : ""}" data-rmode="regular">
          🚢 常规路线：${regRes.steps.length} 步 · ${formatDurationCn(regRes.cost)}（免消耗道具）
        </button>
      </div>
    ` : "";

    const transitCount = activeRes.steps.filter((s) => s.edge.kind >= 3).length;

    // Build step list with automatic collapsible folding for consecutive long tower climbs (>= 4 floors)
    const stepsHtml = [];
    const steps = activeRes.steps;
    let i = 0;
    while (i < steps.length) {
      const tk = steps[i].edge.kind <= 2 ? _towerKey((navNodes.get(steps[i].from) || {}).mn) : "";
      if (tk) {
        let j = i;
        while (j < steps.length && steps[j].edge.kind <= 2 && _towerKey((navNodes.get(steps[j].from) || {}).mn) === tk) {
          j++;
        }
        if (j - i >= 4) {
          const firstFrom = navNodes.get(steps[i].from);
          const lastTo = navNodes.get(steps[j - 1].to);
          const tip = tk === "通天塔"
            ? "通天塔提示：20层~8层回城→天空之城；7层~地下2层回城→冰峰雪域；出地下2层回城→水下世界。"
            : "玩具塔提示：100层~56层回城→玩具城；55层~1层回城→地球防御本部。";
          const inner = [];
          for (let k = i; k < j; k++) {
            inner.push(_buildRouteStepHtml(k + 1, steps[k]));
          }
          stepsHtml.push(`
            <details class="r-tower-group">
              <summary>🗼 连续沿「${tk}」通行 ${j - i} 层（${esc(firstFrom.mn)} → ${esc(lastTo.mn)}）· 点击展开逐层明细</summary>
              <div class="r-step-note" style="margin-top:5px">💡 ${tip}</div>
              <div class="r-tower-inner">${inner.join("")}</div>
            </details>
          `);
          i = j;
          continue;
        }
      }
      stepsHtml.push(_buildRouteStepHtml(i + 1, steps[i]));
      i++;
    }

    const destMapBtn = mapById.has(toNode.id)
      ? `<button type="button" class="mini-map-link" data-jump-map="${toNode.id}">📍 查看终点刷怪点位图</button>`
      : "";

    stepsHtml.push(`
      <div class="r-step is-dest">
        <span class="r-step-idx">终</span>
        <div class="r-step-body">
          <div class="r-step-top">
            <span class="r-map-name">🏁 抵达终点：${esc(toNode.mn)}</span>
            ${toNode.sn ? `<span class="badge b-reg">${esc(toNode.sn)}</span>` : ""}
            ${destMapBtn}
          </div>
        </div>
      </div>
    `);

    box.innerHTML = `
      <div class="route-result-card">
        <div class="rr-summary-head">
          <div class="rr-title">
            <span>${esc(fromNode.mn)}</span>
            <span style="color:#0284c7">→</span>
            <span>${esc(toNode.mn)}</span>
          </div>
          <div class="rr-metrics">
            <span class="badge b-cat-normal">共 ${steps.length} 步</span>
            <span class="badge b-score">⏱ ${formatDurationCn(activeRes.cost)}</span>
            ${transitCount > 0 ? `<span class="badge b-boss">🚢 含 ${transitCount} 次交通/快捷换乘</span>` : `<span class="badge b-reg">🚶 纯步行直达</span>`}
          </div>
        </div>
        ${compareHtml}
        <div class="route-steps">${stepsHtml.join("")}</div>
      </div>
    `;
  }

  async function renderRouteView() {
    const box = $("#routeResultBox");
    if (!navGraphData) {
      if (box) {
        box.innerHTML = `<div class="loading-box"><div class="spinner"></div><div>正在加载全服 1,600+ 地图传送门与跨大区交通网...</div></div>`;
      }
      try {
        await ensureNavGraph();
      } catch (err) {
        if (box) box.innerHTML = `<div class="empty">导航数据加载失败：${esc(err.message)}</div>`;
        return;
      }
      if (state.tab !== "route") return;
    }
    syncRouteInputsFromState();
    renderRouteResult();
  }

  async function planRouteToMap(destMapId) {
    closeAllModals(true);
    state.routeToId = Number(destMapId);
    if (state.routeFromId == null) state.routeFromId = 100000000;
    switchTab("route");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeAllModals(clearHash = true) {
    $("#mapModal").classList.remove("open");
    $("#mobModal").classList.remove("open");
    $("#questModal").classList.remove("open");
    document.body.style.overflow = "";
    activeMapViewer = null;
    if (clearHash && location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  // ==================== NAVIGATION & VIEW SWITCH ====================
  function switchTab(tab, { carryQuery = null } = {}) {
    state.tab = tab;
    if (carryQuery !== null && Object.prototype.hasOwnProperty.call(state.queries, tab)) {
      state.queries[tab] = carryQuery;
    }
    $$(".dtab, .mnav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    $$(".view").forEach((sec) => {
      const on = sec.id === `view-${tab}`;
      sec.hidden = !on;
      sec.classList.toggle("active", on);
    });

    updateSearchUI();
    renderCurrentView();
  }

  function renderCurrentView() {
    if (!DATA) return;
    if (state.tab === "maps") renderMapsView();
    else if (state.tab === "mobs") renderMobsView();
    else if (state.tab === "boss") renderBossView();
    else if (state.tab === "quests") renderQuestsView();
    else if (state.tab === "route") renderRouteView();
    else if (state.tab === "finder") renderFinderView();
  }

  // ==================== EVENT WIRING ====================
  function bindEvents() {
    // Per-tab contextual search
    let searchTimer = null;
    const searchInput = $("#searchInput");
    const searchClear = $("#searchClear");

    const onSearchChange = (immediate = false) => {
      if (Object.prototype.hasOwnProperty.call(state.queries, state.tab)) {
        state.queries[state.tab] = searchInput.value;
      }
      searchClear.classList.toggle("show", Boolean(searchInput.value));
      state.mapLimit = 36;
      state.mobLimit = 48;
      state.questLimit = 48;
      clearTimeout(searchTimer);
      if (immediate) renderCurrentView();
      else searchTimer = setTimeout(renderCurrentView, 70);
    };

    searchInput.addEventListener("input", () => onSearchChange(false));
    searchInput.addEventListener("search", () => onSearchChange(true));

    searchClear.addEventListener("click", () => {
      searchInput.value = "";
      if (Object.prototype.hasOwnProperty.call(state.queries, state.tab)) {
        state.queries[state.tab] = "";
      }
      searchClear.classList.remove("show");
      renderCurrentView();
      searchInput.focus();
    });

    // Tab switchers & global click delegation
    document.addEventListener("click", (e) => {
      const carryBtn = e.target.closest("[data-carry-tab]");
      if (carryBtn) {
        const targetTab = carryBtn.dataset.carryTab;
        const curQ = getActiveQuery();
        switchTab(targetTab, { carryQuery: curQ });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const tabBtn = e.target.closest("[data-tab]");
      if (tabBtn) {
        switchTab(tabBtn.dataset.tab);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // Close modal
      const closeBtn = e.target.closest("[data-close]");
      if (closeBtn) {
        closeAllModals(true);
        return;
      }
      if (e.target.classList.contains("modal-mask")) {
        closeAllModals(true);
        return;
      }

      // One-click "规划去这里的路线" from Map/Quest modals
      const routeToBtn = e.target.closest("[data-route-to]");
      if (routeToBtn) {
        e.stopPropagation();
        planRouteToMap(Number(routeToBtn.dataset.routeTo));
        return;
      }

      // Route Planner dropdown option pick
      const rpick = e.target.closest("[data-rpick]");
      if (rpick) {
        const which = rpick.dataset.rpick;
        const mid = Number(rpick.dataset.rmap);
        if (which === "from") state.routeFromId = mid;
        else state.routeToId = mid;
        closeRouteDropdowns();
        syncRouteInputsFromState();
        renderRouteResult();
        return;
      }

      // Route Planner quick hub chip or interactive SVG hub click
      const rhub = e.target.closest("[data-rhub],[data-hub-id]");
      if (rhub) {
        const mid = Number(rhub.dataset.rhub || rhub.dataset.hubId);
        if (state.routePickTarget === "from") {
          state.routeFromId = mid;
          state.routePickTarget = "to";
        } else {
          state.routeToId = mid;
        }
        closeRouteDropdowns();
        syncRouteInputsFromState();
        renderRouteResult();
        if (rhub.dataset.hubId) {
          const card = document.querySelector(".route-planner-card");
          if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      // Route mode toggle (in toolbar or comparison bar)
      const rmode = e.target.closest("[data-rmode]");
      if (rmode) {
        state.routeMode = rmode.dataset.rmode;
        syncRouteInputsFromState();
        renderRouteResult();
        return;
      }

      // Route quick-pick target toggle (起点 / 终点)
      const rtBtn = e.target.closest("[data-rtarget]");
      if (rtBtn) {
        state.routePickTarget = rtBtn.dataset.rtarget;
        syncRouteInputsFromState();
        return;
      }

      // Route input clear buttons
      const rclear = e.target.closest("[data-rclear]");
      if (rclear) {
        const w = rclear.dataset.rclear;
        if (w === "from") {
          state.routeFromId = null;
          const el = $("#routeFromInput");
          if (el) { el.value = ""; el.focus(); }
        } else {
          state.routeToId = null;
          const el = $("#routeToInput");
          if (el) { el.value = ""; el.focus(); }
        }
        renderRouteDropdown(w, "");
        renderQuickHubChips();
        renderRouteResult();
        return;
      }

      // Close route dropdowns when clicking outside combo
      if (!e.target.closest(".route-combo")) {
        closeRouteDropdowns();
      }

      // Jump map link inside mob cards/modals/portals
      const jumpMap = e.target.closest("[data-jump-map]");
      if (jumpMap) {
        e.stopPropagation();
        const mid = Number(jumpMap.dataset.jumpMap);
        const hlMob = jumpMap.dataset.hlMob ? Number(jumpMap.dataset.hlMob) : null;
        openMapModal(mid, hlMob);
        return;
      }

      // Open quest modal
      const questTarget = e.target.closest("[data-quest-id]");
      if (questTarget) {
        openQuestModal(Number(questTarget.dataset.questId));
        return;
      }

      // Open mob modal
      const mobTarget = e.target.closest("[data-mob-id]");
      if (mobTarget) {
        openMobModal(Number(mobTarget.dataset.mobId));
        return;
      }

      // Open map modal (carrying optional highlight mob id when in "按怪物" search mode)
      const mapTarget = e.target.closest("[data-map-id]");
      if (mapTarget) {
        const hlMob = mapTarget.dataset.hlMob ? Number(mapTarget.dataset.hlMob) : null;
        openMapModal(Number(mapTarget.dataset.mapId), hlMob);
        return;
      }

      // Map Canvas Viewer toolbar controls
      const toggleBtn = e.target.closest("[data-toggle]");
      if (toggleBtn && activeMapViewer) {
        const k = toggleBtn.dataset.toggle;
        activeMapViewer.layers[k] = !activeMapViewer.layers[k];
        toggleBtn.classList.toggle("on", activeMapViewer.layers[k]);
        activeMapViewer.draw();
        return;
      }

      const zoomBtn = e.target.closest("[data-zoom]");
      if (zoomBtn && activeMapViewer) {
        const z = zoomBtn.dataset.zoom;
        if (z === "in") activeMapViewer.zoomAt(1.3);
        else if (z === "out") activeMapViewer.zoomAt(1 / 1.3);
        else activeMapViewer.fitView();
        return;
      }

      const legBtn = e.target.closest("[data-legend-mob]");
      if (legBtn && activeMapViewer) {
        const mid = Number(legBtn.dataset.legendMob);
        activeMapViewer.filterMobId = activeMapViewer.filterMobId === mid ? null : mid;
        activeMapViewer.selected = null;
        updateLegendVisuals(activeMapViewer.filterMobId);
        activeMapViewer.draw();
        return;
      }

      // Boss group anchor jump
      const anchorBtn = e.target.closest("[data-anchor]");
      if (anchorBtn) {
        const el = document.getElementById(`boss-grp-${anchorBtn.dataset.anchor}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    });

    // Map filters
    $("#mapCatChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#mapCatChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.mapCat = btn.dataset.cat;
      state.mapLimit = 36;
      renderMapsView();
    });

    $("#mapWeakChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#mapWeakChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.mapWeak = btn.dataset.weak;
      state.mapLimit = 36;
      renderMapsView();
    });

    $("#mapRegionSelect").addEventListener("change", (e) => { state.mapRegion = e.target.value; state.mapLimit = 36; renderMapsView(); });
    $("#mapLevelSelect").addEventListener("change", (e) => { state.mapLevel = e.target.value; state.mapLimit = 36; renderMapsView(); });
    $("#mapSortSelect").addEventListener("change", (e) => { state.mapSort = e.target.value; state.mapLimit = 36; renderMapsView(); });
    $("#mapAvoidResist").addEventListener("change", (e) => { state.mapAvoidResist = e.target.checked; state.mapLimit = 36; renderMapsView(); });

    $("#mapResetBtn").addEventListener("click", () => {
      state.mapCat = "recommended";
      state.mapWeak = "";
      state.mapRegion = "";
      state.mapLevel = "";
      state.mapSort = "default";
      state.mapAvoidResist = false;
      state.mapLimit = 36;
      $$("#mapCatChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.cat === "recommended"));
      $$("#mapWeakChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.weak === ""));
      $("#mapRegionSelect").value = "";
      $("#mapLevelSelect").value = "";
      $("#mapSortSelect").value = "default";
      $("#mapAvoidResist").checked = false;
      renderMapsView();
    });

    $("#mapsMoreBtn").addEventListener("click", () => {
      state.mapLimit += 36;
      renderMapsView();
    });

    // Mob filters
    $("#mobWeakChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#mobWeakChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.mobWeak = btn.dataset.weak;
      state.mobLimit = 48;
      renderMobsView();
    });

    $("#mobTraitChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#mobTraitChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.mobTrait = btn.dataset.trait;
      state.mobLimit = 48;
      renderMobsView();
    });

    $("#mobLevelSelect").addEventListener("change", (e) => { state.mobLevel = e.target.value; state.mobLimit = 48; renderMobsView(); });
    $("#mobSortSelect").addEventListener("change", (e) => { state.mobSort = e.target.value; state.mobLimit = 48; renderMobsView(); });
    $("#mobOnlyField").addEventListener("change", (e) => { state.mobOnlyField = e.target.checked; state.mobLimit = 48; renderMobsView(); });

    $("#mobResetBtn").addEventListener("click", () => {
      state.mobWeak = "";
      state.mobTrait = "";
      state.mobLevel = "";
      state.mobSort = "lv_asc";
      state.mobOnlyField = true;
      state.mobLimit = 48;
      $$("#mobWeakChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.weak === ""));
      $$("#mobTraitChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.trait === ""));
      $("#mobLevelSelect").value = "";
      $("#mobSortSelect").value = "lv_asc";
      $("#mobOnlyField").checked = true;
      renderMobsView();
    });

    $("#mobsMoreBtn").addEventListener("click", () => {
      state.mobLimit += 48;
      renderMobsView();
    });

    // Boss weakness chips
    $("#bossWeakChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#bossWeakChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.bossWeak = btn.dataset.weak;
      renderBossView();
    });

    // Route Planner dual inputs & swap button
    const rFromIn = $("#routeFromInput");
    const rToIn = $("#routeToInput");
    if (rFromIn) {
      rFromIn.addEventListener("focus", () => {
        state.routePickTarget = "from";
        syncRouteInputsFromState();
        renderRouteDropdown("from", rFromIn.value.includes("(") ? "" : rFromIn.value);
      });
      rFromIn.addEventListener("input", () => renderRouteDropdown("from", rFromIn.value));
    }
    if (rToIn) {
      rToIn.addEventListener("focus", () => {
        state.routePickTarget = "to";
        syncRouteInputsFromState();
        renderRouteDropdown("to", rToIn.value.includes("(") ? "" : rToIn.value);
      });
      rToIn.addEventListener("input", () => renderRouteDropdown("to", rToIn.value));
    }
    const rSwap = $("#routeSwapBtn");
    if (rSwap) {
      rSwap.addEventListener("click", () => {
        const tmp = state.routeFromId;
        state.routeFromId = state.routeToId;
        state.routeToId = tmp;
        const fi = $("#routeFromInput"), ti = $("#routeToInput");
        if (fi && state.routeFromId == null) fi.value = "";
        if (ti && state.routeToId == null) ti.value = "";
        syncRouteInputsFromState();
        renderRouteResult();
      });
    }

    // Quest filters
    $("#questScopeChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#questScopeChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.questScope = btn.dataset.qscope;
      state.questLimit = 48;
      renderQuestsView();
    });

    $("#questAreaChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#questAreaChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.questArea = btn.dataset.qarea;
      state.questLimit = 48;
      renderQuestsView();
    });

    $("#questLevelSelect").addEventListener("change", (e) => { state.questLevel = e.target.value; state.questLimit = 48; renderQuestsView(); });
    $("#questSortSelect").addEventListener("change", (e) => { state.questSort = e.target.value; state.questLimit = 48; renderQuestsView(); });

    $("#questResetBtn").addEventListener("click", () => {
      state.questScope = "regular";
      state.questArea = "";
      state.questLevel = "";
      state.questSort = "lv_asc";
      state.questLimit = 48;
      $$("#questScopeChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.qscope === "regular"));
      $$("#questAreaChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.qarea === ""));
      $("#questLevelSelect").value = "";
      $("#questSortSelect").value = "lv_asc";
      renderQuestsView();
    });

    $("#questsMoreBtn").addEventListener("click", () => {
      state.questLimit += 48;
      renderQuestsView();
    });

    // Finder controls
    $("#jobPresets").addEventListener("click", (e) => {
      const btn = e.target.closest(".preset-btn");
      if (!btn) return;
      $$("#jobPresets .preset-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.finderJob = btn.dataset.job;
      renderFinderView();
    });

    const lvSlider = $("#finderLevelSlider");
    const lvInput = $("#finderLevelInput");
    lvSlider.addEventListener("input", () => {
      lvInput.value = lvSlider.value;
      state.finderLevel = Number(lvSlider.value);
      renderFinderView();
    });
    lvInput.addEventListener("input", () => {
      const v = Math.max(1, Math.min(200, Number(lvInput.value) || 1));
      lvSlider.value = String(v);
      state.finderLevel = v;
      renderFinderView();
    });
    $("#finderRangeSelect").addEventListener("change", (e) => { state.finderRange = Number(e.target.value); renderFinderView(); });
    $("#finderAvoidResist").addEventListener("change", (e) => { state.finderAvoidResist = e.target.checked; renderFinderView(); });
    $("#finderIncludeCustom").addEventListener("change", (e) => { state.finderIncludeCustom = e.target.checked; renderFinderView(); });
    $("#finderNoImmSkill").addEventListener("change", (e) => { state.finderNoImmSkill = e.target.checked; renderFinderView(); });

    // Hover & touchstart triple-prefetch: warm map chunk + minimap atlas + mob sprite atlases before click!
    const handleCardPrefetch = (e) => {
      if (!DATA || !(e.target instanceof Element)) return;
      const el = e.target.closest("[data-map-id],[data-jump-map]");
      if (!el) return;
      const mid = Number(el.dataset.mapId || el.dataset.jumpMap);
      const mp = mapById.get(mid);
      if (mp) prefetchMapAssets(mp);
    };
    document.addEventListener("pointerenter", handleCardPrefetch, true);
    document.addEventListener("touchstart", handleCardPrefetch, { capture: true, passive: true });

    // ESC key & resize
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllModals(true);
    });
    window.addEventListener("resize", () => {
      if (activeMapViewer) {
        activeMapViewer._resize();
        activeMapViewer.draw();
      }
    });
  }

  function handleInitialHash() {
    const h = location.hash || "";
    const mMap = h.match(/^#map=(\d+)/);
    if (mMap) {
      openMapModal(Number(mMap[1]));
      return;
    }
    const mMob = h.match(/^#mob=(\d+)/);
    if (mMob) {
      openMobModal(Number(mMob[1]));
      return;
    }
    const mQuest = h.match(/^#quest=(\d+)/);
    if (mQuest) {
      switchTab("quests");
      openQuestModal(Number(mQuest[1]));
    }
  }

  // ==================== BOOT ====================
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    // Register SW on HTTPS/public hosts for instant repeat loads; skip localhost dev preview
    const isLocal = location.hostname === "127.0.0.1" || location.hostname === "localhost";
    if (isLocal || location.protocol === "file:") return;
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  function warmSecondaryDataInIdle() {
    const run = () => {
      // Quietly warm quests index after first paint so switching to 任务攻略 opens instantly
      ensureQuestIndex().catch(() => {});
    };
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(run, { timeout: 2500 });
    } else {
      setTimeout(run, 1600);
    }
  }

  async function boot() {
    bindEvents();
    registerServiceWorker();
    try {
      const raw = window.__INDEX_PROMISE__
        ? await window.__INDEX_PROMISE__
        : await fetch("./data/index.json").then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status} 加载 data/index.json 失败`);
            return res.json();
          });
      prepareData(raw);
      $("#loadingBox").hidden = true;
      switchTab("maps");
      handleInitialHash();
      warmSecondaryDataInIdle();
    } catch (err) {
      $("#loadingBox").innerHTML = `
        <div style="color:#dc2626;font-weight:700;margin-bottom:6px">数据加载失败</div>
        <div style="font-size:12.5px;color:#64748b">${esc(err.message)}</div>
        <div style="font-size:12px;color:#64748b;margin-top:8px">如在本地查看，请运行 <code>启动本地预览.bat</code> 打开（浏览器安全策略禁止 file:// 直接读取 JSON）。</div>
      `;
    }
  }

  boot();
})();
