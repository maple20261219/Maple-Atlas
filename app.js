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
    custom: { text: "✨ 特色地图", cls: "b-cat-custom" },
    boss: { text: "👑 BOSS图", cls: "b-cat-boss" },
    event: { text: "副本/活动", cls: "b-cat-event" },
  };

  const BUILD_VER_QS = (window.__ATLAS_VER__ && !String(window.__ATLAS_VER__).includes("__BUILD"))
    ? `?v=${encodeURIComponent(window.__ATLAS_VER__)}`
    : "";

  function withVer(url) {
    if (!url || !BUILD_VER_QS || url.includes("?")) return url;
    return `${url}${BUILD_VER_QS}`;
  }

  const MOB_SKILL_META = {
    100: { name: "物攻提升", danger: false },
    101: { name: "魔攻提升", danger: false },
    102: { name: "物防提升", danger: false },
    103: { name: "魔防提升", danger: false },
    105: { name: "吞噬回血", danger: true, icon: "🩸" },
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
    134: { name: "禁药", danger: true, icon: "🧪" },
    135: { name: "移动封锁/暗影", danger: true, icon: "⛓️" },
    136: { name: "恐惧/失明", danger: false },
    140: { name: "物理免疫", danger: true, icon: "🛡️" },
    141: { name: "魔法免疫", danger: true, icon: "🔮" },
    142: { name: "皮肤硬化", danger: false },
    143: { name: "物理反伤", danger: true, icon: "💥" },
    144: { name: "魔法反伤", danger: true, icon: "💥" },
    145: { name: "全伤反射", danger: true, icon: "💥" },
    156: { name: "移速提升", danger: false },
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
  let wmIndexData = null;
  let wmIndexPromise = null;
  let activeRouteStops = [];
  let activeWmIdx = 0;
  let wmRoutePointsByIdx = new Map();
  let wmRouteOrder = [];
  let wmRenderedSpots = [];
  let wmRenderedLinks = [];
  let wmProjectedRoute = [];
  let wmStageW = 640;
  let wmStageH = 470;
  let wmZoom = 1;
  let wmPanX = 0;
  let wmPanY = 0;
  let wmDragMoved = false;
  let wmCurrentImgUrl = "";
  let wmRafId = 0;
  let wmHoveredSpot = null;
  let wmHoveredLink = null;
  let wmCanvasBound = false;
  let wmRegionSelectReady = false;
  let miniCanvasObserver = null;

  // Authoritative BOSS-group -> navigable BOSS room map_id (zero spawn-point clutter, direct navigation!)
  const BOSS_GROUP_DEST_MAP = {
    zakum:    { mapId: 280030000, label: "扎昆的祭台" },
    horntail: { mapId: 240060200, label: "暗黑龙王洞穴" },
    magnus:   { mapId: 401060200, label: "暴君之王座" },
    pinkbean: { mapId: 270050100, label: "神的黄昏" },
    vonleon:  { mapId: 211070100, label: "班·雷昂接见室" },
    cwkpq:    { mapId: 610030010, label: "绯红大师之厅" },
    tokyo:    { mapId: 802000101, label: "未来东京(卡姆那)" },
  };

  function getBossNavDestForMob(m) {
    if (!m || !DATA || !m.b) return null;
    const nm = m.n || "";
    // Exclude event / Mu Lung Dojo / ability clone mobs so they never link to permanent BOSS rooms
    if (
      nm.startsWith("活动") || nm.startsWith("能力之") ||
      (m.id >= 9500000 && m.id < 9600000) ||
      (m.id >= 9300180 && m.id <= 9300300)
    ) {
      return null;
    }
    // Exact mob ID matches first (disambiguates Future City / Tera Forest multi-phase revive chains vs Neo Tokyo twins!)
    if (m.id === 7220003 || m.id === 7220004 || m.id === 7220005) return { mapId: 240070203, label: "2099年深夜港口码头(未来之城)" };
    if (m.id === 8220010) return { mapId: 240070303, label: "2215年遭到攻击的城区中心(未来之城)" };
    if (m.id === 8220011) return { mapId: 240070403, label: "2216年变成废墟的城市地标(未来之城)" };
    if (m.id === 8220012) return { mapId: 240070503, label: "2230年危险的塔画室(未来之城)" };
    if (m.id === 8220013 || m.id === 8220014 || m.id === 8220015) return { mapId: 240070603, label: "2503年天空战舰船尾(未来之城)" };
    if (m.id === 9400295) return { mapId: 802000701, label: "核心商业区 都纳斯组件" };
    if (m.id === 4300013) return { mapId: 103040460, label: "废都广场 VIP区C区(摇滚之魂)" };
    if (m.id === 8150000) return { mapId: 101000300, label: "魔法密林码头（天空之城飞艇）" };
    if (m.id === 8840003 || m.id === 8840004) return { mapId: 211070100, label: "班·雷昂接见室" };
    if (m.id === 8210013 || m.id === 8210014 || m.id === 8210015) {
      return { mapId: 211060801, label: "狮子王之城 第四座塔楼" };
    }

    // Specific individual BOSS room targets (more precise than group-level hub)
    if (nm.includes("贝尔加莫特")) return { mapId: 802000211, label: "防御塔 贝尔加莫特" };
    if (nm.includes("再生都纳斯") || nm.includes("都纳斯组件")) return { mapId: 802000701, label: "核心商业区 都纳斯组件" };
    if (nm.includes("都纳斯")) return { mapId: 802000410, label: "高科区域 都纳斯" };
    if (nm.includes("尼贝隆")) return { mapId: 802000611, label: "天空大战舰 尼贝隆" };
    if (nm.includes("努克斯")) return { mapId: 802000111, label: "卡姆那 努克斯" };
    if (nm.includes("布雷兹首脑")) return { mapId: 802000803, label: "商贸中心 布雷兹首脑" };
    if (nm.includes("欧碧拉")) return { mapId: 802000806, label: "商贸中心 欧碧拉" };
    if (nm.includes("皇家护卫")) return { mapId: 802000801, label: "商贸中心 走廊" };
    if (nm === "维克特") return { mapId: 401051200, label: "维克特的工坊" };
    if (nm === "特雷格罗") return { mapId: 401052200, label: "特雷格罗的实验室" };
    if (nm === "贝德罗斯") return { mapId: 401053100, label: "贝德罗斯的办公室" };
    if (nm.includes("第一座塔的阿尼")) return { mapId: 211060201, label: "第一座塔楼" };
    if (nm.includes("第二座塔的阿尼")) return { mapId: 211060401, label: "第二座塔楼" };
    if (nm.includes("第三座塔的阿尼")) return { mapId: 211060601, label: "第三座塔楼" };
    if (nm.includes("摇滚之魂")) return { mapId: 103040460, label: "废都广场 VIP区C区(摇滚之魂)" };
    if (nm.includes("帕普拉图斯")) return { mapId: 220080001, label: "时间塔的本源(闹钟)" };
    if (nm.includes("皮亚奴斯")) return { mapId: 230040420, label: "皮亚奴斯洞穴" };
    if (nm.includes("武林妖僧")) return { mapId: 702060000, label: "少林秘室" };
    if (nm.includes("大王蜈蚣")) return { mapId: 701010323, label: "危险的山丘(大王蜈蚣)" };
    if (nm.includes("女老板")) return { mapId: 801040003, label: "昭和村·应接间(女老板)" };
    if (nm.includes("大头头") || nm.includes("保镖")) return { mapId: 801040100, label: "恶梦的尽头(保镖/大头头)" };
    if (nm.includes("拉瓦那")) return { mapId: 252030100, label: "拉瓦那黄金祭坛" };
    if (nm.includes("巨魔蝙蝠怪")) return { mapId: 105100100, label: "寺院地下(蝙蝠魔)" };
    if ((nm.includes("暴力熊") && !/高帽|可乐|海盗船|马戏团/.test(nm)) || nm.includes("心疤狮王")) {
      return { mapId: 551030200, label: "阴森世界(熊狮)" };
    }
    if (nm.includes("幽灵船长")) return { mapId: 541010100, label: "轮机舱(船长)" };
    if (nm.includes("克雷塞尔")) return { mapId: 541020800, label: "千年树精王遗迹Ⅱ" };
    if (nm.includes("天皇")) return { mapId: 800040410, label: "枫城天守阁最上阶" };
    if (nm.includes("艾菲尼娅")) return { mapId: 300030500, label: "女王藏身处" };
    if (nm.includes("查乌")) return { mapId: 300010420, label: "岩山洞穴深处" };
    if (nm.includes("天鹰")) return { mapId: 240020101, label: "格瑞芬多森林" };
    if (nm.includes("火焰龙") || nm.includes("喷火龙")) return { mapId: 240020401, label: "喷火龙栖息地" };
    if (nm.includes("大海兽")) return { mapId: 240040401, label: "大海兽 峡谷" };
    if (nm.includes("皮埃尔")) return { mapId: 682000720, label: "皮埃尔的茶会" };
    if (nm.includes("暗黑龙王")) return { mapId: 240060200, label: "暗黑龙王洞穴" };
    if (
      nm.includes("品克缤") || nm.includes("阿莉尔") || nm.includes("女神雕像") ||
      nm.includes("火鹰雕像") || nm.includes("冰鹰雕像") || nm.includes("贤者所罗门") ||
      nm.includes("贤者莱克斯") || nm.includes("穆宁")
    ) {
      return { mapId: 270050100, label: "神的黄昏" };
    }
    if (nm.includes("班·雷昂") || nm.includes("城堡石头人王")) return { mapId: 211070100, label: "班·雷昂接见室" };
    if (nm.includes("麦格纳斯")) return { mapId: 401060200, label: "暴君之王座" };
    if (nm.includes("扎昆")) return { mapId: 280030000, label: "扎昆的祭台" };
    for (const grp of DATA.boss_presets || []) {
      const dest = BOSS_GROUP_DEST_MAP[grp.key];
      if (!dest) continue;
      if ((grp.mobs || []).some((it) => it.id === m.id)) return dest;
    }
    return null;
  }

  // Scoped region & map nicknames (STRICTLY by mapId + street/map name — NEVER contaminated by multi-zone regLabel!)
  function getScopedRegionSearch(regKey, regLabel, mapId) {
    const id = Number(mapId) || 0;
    if (id >= 10006000 && id < 10006090) return "浅谷 遗忘之谷 特色";
    if (id >= 10006090 && id < 10007000) return "深谷 特色";
    if (id < 2000000) return "彩虹岛";
    if (id >= 200000000 && id < 210000000) return "神秘岛 天空之城 天空 天空城";
    if (id >= 211060000 && id < 211090000) return "神秘岛 冰峰雪域 冰封雪域 雪域 狮子王之城 狮子王城 狮城 班雷昂 玫瑰园 lhc";
    if ((id >= 211000000 && id < 220000000) || (id >= 280000000 && id < 281000000)) return "神秘岛 冰峰雪域 冰封雪域 雪域";
    if (id >= 220000000 && id < 221000000) return "时间湖 玩具城 玩具";
    if (id >= 221000000 && id < 222000000) return "时间湖 地球防御本部 防御本部 司令室 本部 地球本部";
    if ((id >= 222000000 && id < 223000000) || id === 922200000) return "时间湖 童话村";
    if (id >= 230000000 && id < 240000000) return "神秘岛 水下世界 水下";
    if (id >= 240070000 && id < 240080000) return "未来之城 塔拉森林";
    if (id >= 240000000 && id < 250000000) return "神木村 神木 米纳尔森林";
    if (id >= 250000000 && id < 251000000) return "武陵 桃园";
    if (id >= 251000000 && id < 252000000) return "武陵 百草堂";
    if (id >= 252000000 && id < 253000000) return "黄金寺院 泰国 拉瓦那";
    if (id >= 260020500 && id <= 260020799) return "尼哈沙漠 玛加提亚 莎翁小镇";
    if (id >= 260000000 && id < 261000000) return "尼哈沙漠 阿里安特";
    if (id >= 261000000 && id < 262000000) return "尼哈沙漠 玛加提亚";
    if (id >= 270000000 && id < 280000000) return "时间神殿";
    if (id >= 400000000 && id < 401000000) return "次元世界 万神殿";
    if (id >= 401000000 && id < 402000000) return "次元世界 赫里希安 暴君城堡";
    if (id >= 540000000 && id < 542000000) return "新加坡";
    if (id >= 550000000 && id < 552000000) return "马来西亚 马来";
    if (id >= 701000000 && id < 702000000) return "中国 东方神州 上海";
    if (id >= 702000000 && id < 703000000) return "中国 东方神州 少林 少林寺 嵩山镇";
    if (id >= 800040000 && id < 800050000) return "日本 枫叶城 枫城 天守阁 江户";
    if (id >= 800000000 && id < 801000000) return "日本 古代神社 蘑菇神社 神社 江户 江户村";
    if (id >= 801000000 && id < 802000000) return "日本 昭和 昭和村";
    if (id >= 802000000 && id < 803000000) return "日本 未来东京 逆奥之城";
    return regLabel || regKey || "";
  }

  function expandMapAliases(sn, mn, mapId) {
    const id = Number(mapId) || 0;
    const src = `${sn || ""} ${mn || ""}`;
    const extra = [];
    if (src.includes("长老公馆")) extra.push("三转 3转 转职 安全区");
    if (src.includes("诺特勒斯")) extra.push("鲸鱼号 海盗");
    if (src.includes("废弃都市")) extra.push("废都");
    if (src.includes("废都广场") && (src.includes("7层") || src.includes("8层") || src.includes("VIP"))) {
      extra.push("cd 音响 唱片");
    }
    if (src.includes("猪的海岸")) extra.push("猪猪海滩 猪海滩");
    if (src.includes("林中之城")) extra.push("林中 蚂蚁洞");
    if (id === 270050000 || id === 270050100 || src.includes("神的黄昏") || src.includes("忘却的黄昏")) {
      extra.push("品克缤 pb boss");
    }
    if (src.includes("后悔之路") || src.includes("悔恨之路")) extra.push("悔恨之路 后悔之路");
    if (src.includes("生命之穴") || src.includes("龙之巢穴") || src.includes("龙林") || src.includes("暗黑龙王")) {
      extra.push("黑龙 暗黑龙王");
    }
    if (
      src.includes("被遗忘的龙之巢穴") || src.includes("死龙巢穴") ||
      src.includes("遭破坏的龙之巢穴") || src.includes("危险的龙之巢穴") ||
      src.includes("龙的峡谷") || src.includes("飞龙的峡谷")
    ) extra.push("骨龙 蛋龙 龙林");
    if (src.includes("祭司之林")) extra.push("4转 四转 转职");
    if (src.includes("格瑞芬多")) extra.push("天鹰 boss");
    if (src.includes("喷火龙栖息地")) extra.push("火焰龙 boss");
    if (src.includes("大海兽")) extra.push("大海兽 boss");
    if (id === 220080000 || id === 220080001 || src.includes("时间塔的本源") || src.includes("时间塔的隐秘场所")) {
      extra.push("闹钟 帕普拉图斯 boss");
    }
    if (src.includes("皮亚奴斯")) extra.push("鱼王 boss");
    if (src.includes("扎昆")) extra.push("扎昆 boss");
    if (id === 401060000 || id === 401060200 || src.includes("暴君之王座") || src.includes("暴君城堡")) {
      extra.push("麦格纳斯 老麦 boss");
    }
    if (src.includes("新叶城") || src.includes("幻影森林") || src.includes("绯红") || src.includes("大师之厅")) {
      extra.push("nlc 绯红 五王");
    }
    if (id === 702060000 || id === 702070400 || src.includes("少林秘室")) extra.push("武林妖僧 妖僧 boss");
    if (id === 701010323 || src.includes("危险的山丘")) extra.push("大王蜈蚣 蜈蚣 boss");
    if (id === 252030000 || id === 252030100 || src.includes("拉瓦那")) extra.push("拉瓦那 boss");
    if (id === 541010100 || src.includes("轮机舱") || src.includes("幽灵船")) extra.push("幽灵船长 船长 新加坡 boss");
    if (id === 541020800 || src.includes("树精王") || src.includes("克雷塞尔")) extra.push("克雷塞尔 树精 boss");
    if (id === 551030100 || id === 551030200 || src.includes("阴森世界")) extra.push("暴力熊 心疤狮王 熊狮 马来 boss");
    if (id === 800010100) extra.push("蓝蘑菇王 boss");
    if (id === 800020130) extra.push("天球 boss");
    if (src.includes("江戶")) extra.push("江户 江户村");
    if (id >= 801000100 && id <= 801000201) extra.push("澡堂 温泉");
    if (id === 801040000) extra.push("火狸金融 秘密据点");
    if (id === 801040003 || src.includes("応接間")) extra.push("女老板 大姐大 应接间 boss");
    if (id === 801040004 || src.includes("武器庫")) extra.push("武器库");
    if (id === 801040100 || src.includes("悪夢の果て")) extra.push("恶梦 恶梦的尽头 保镖 大头头 boss");
    if (id === 800040401 || id === 800040410 || src.includes("天守閣最上階")) extra.push("天皇 蟾蜍天皇 boss");
    if (id === 802000210 || id === 802000211) extra.push("贝尔加莫特 boss");
    if (id === 802000410 || id === 802000500 || id === 802000700 || id === 802000701) extra.push("都纳斯 boss");
    if (id === 802000602 || id === 802000611) extra.push("尼贝隆 boss");
    if (id === 802000101 || id === 802000111) extra.push("努克斯 boss");
    if (id >= 802000800 && id <= 802000803) extra.push("布雷兹首脑 皇家护卫 boss");
    if (id === 802000805 || id === 802000806) extra.push("欧碧拉 boss");
    if (src.includes("女王藏身处")) extra.push("艾菲尼娅 艾琳 boss");
    if (src.includes("岩山洞穴") || src.includes("洞穴深处")) extra.push("查乌 艾琳 boss");
    if (src.includes("特里斯坦") || src.includes("寺院地下")) extra.push("蝙蝠魔 神殿 隐藏 安全区");
    if (src.includes("自由市场")) extra.push("fm 市场 安全区");
    if (src.includes("培训中心") || src.includes("魔法密林图书馆") || src.includes("圣殿") || src.includes("酒吧") || src.includes("殿堂")) {
      extra.push("转职 安全区");
    }
    if (id >= 682000000 && id < 683000000) {
      extra.push("鬼屋 闹鬼宅邸");
      if (id >= 682010200 && id <= 682010203) extra.push("烟囱");
      if (id === 682010201) extra.push("腐烂骨怪");
      if (id === 682010202) extra.push("稻草人 死亡稻草人");
      if (id === 682010203) extra.push("小丑 扭曲小丑");
      if (id === 682000720) extra.push("皮埃尔 boss");
    }
    return extra.length ? ` ${extra.join(" ")}` : "";
  }

  function expandMobAliases(m) {
    const nm = (m && m.n) || "";
    const extra = [];
    if (nm.includes("品克缤")) extra.push("pb");
    if (nm.includes("麦格纳斯")) extra.push("老麦");
    if (nm.includes("皮亚奴斯")) extra.push("鱼王");
    if (nm.includes("帕普拉图斯")) extra.push("闹钟");
    if ((nm.includes("暴力熊") && !/高帽|可乐|海盗船|马戏团/.test(nm)) || nm.includes("心疤狮王")) extra.push("熊狮");
    if (nm.includes("班·雷昂")) extra.push("班雷昂 狮城 狮子王");
    if (nm.includes("暗黑龙王")) extra.push("黑龙");
    if (nm.includes("幼年龙") || nm.includes("骷髅龙") || nm.includes("化石龙") || nm.includes("黑飞龙")) extra.push("骨龙 蛋龙");
    if (nm.includes("武林妖僧")) extra.push("妖僧");
    if (nm.includes("幽灵船长")) extra.push("船长");
    if (nm.includes("女老板")) extra.push("大姐大");
    if (nm.includes("大王蜈蚣")) extra.push("蜈蚣");
    if (nm.includes("克雷塞尔")) extra.push("树精");
    return extra.length ? ` ${extra.join(" ")}` : "";
  }

  function isEventOrCloneMob(m) {
    if (!m) return false;
    const nm = m.n || "";
    return (
      nm.startsWith("活动") || nm.startsWith("死亡") || nm.startsWith("能力之") ||
      (m.id >= 9500000 && m.id < 9600000) ||
      (m.id >= 9300180 && m.id <= 9300300)
    );
  }

  function matchesSearchQuery(haystack, rawQuery) {
    const q = (rawQuery || "").trim().toLowerCase();
    if (!q) return true;
    const tokens = q.split(/\s+/);
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] && !haystack.includes(tokens[i])) return false;
    }
    return true;
  }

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
    routeShowStepMaps: true,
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
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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

  function _rawPaths() {
    return (DATA && DATA.raw_paths) || null;
  }

  function getMinimapUrlById(mapId, mmIdx) {
    if (mmIdx == null || mmIdx < 0) return null;
    const rp = _rawPaths();
    if (rp && rp.minimaps) return withVer(`${rp.minimaps}/${mapId}.png`);
    return getAtlasUrlByIdx(mmIdx);
  }

  function renderSpriteHtml(mob, boxClass = "sm") {
    const boxSize = boxClass === "lg" ? 80 : boxClass === "md" ? 56 : boxClass === "xs" ? 20 : 32;
    if (!mob || !DATA) {
      return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
    }
    const rp = _rawPaths();
    if (rp && rp.mobs) {
      if (!mob.sp) {
        return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
      }
      return `<span class="spr-box ${boxClass}"><img class="spr-raw-img" src="${esc(withVer(`${rp.mobs}/${mob.id}.png`))}" alt="${esc(mob.n)}" loading="lazy" decoding="async" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'spr-fallback',textContent:'👾'}))" /></span>`;
    }
    if (!mob.sp || !DATA.mob_atlases) {
      return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
    }
    const [aIdx, sx, sy, sw, sh] = mob.sp;
    const atlas = DATA.mob_atlases[aIdx];
    if (!atlas) {
      return `<span class="spr-box ${boxClass}"><span class="spr-fallback">👾</span></span>`;
    }
    const [rawUrl, aw, ah] = Array.isArray(atlas) ? atlas : [atlas, 1024, 1024];
    const url = withVer(rawUrl);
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
    if (!mp || !DATA) return null;
    const rp = _rawPaths();
    if (rp && rp.minimaps && mp.mm != null) {
      return withVer(`${rp.minimaps}/${mp.id}.png`);
    }
    if (!DATA.mm_atlases) return null;
    const mmIdx = Array.isArray(mp.mm) ? mp.mm[0] : (typeof mp.mm === "number" ? mp.mm : null);
    if (mmIdx == null) return null;
    const entry = DATA.mm_atlases[mmIdx];
    return entry ? withVer(Array.isArray(entry) ? entry[0] : entry) : null;
  }

  const prefetchedMaps = new Set();
  function prefetchMapAssets(mp) {
    if (!mp || !DATA) return;
    if (prefetchedMaps.has(mp.id)) return;
    prefetchedMaps.add(mp.id);
    // 1. Prefetch compact map detail chunk (~10KB gz)
    loadMapDetail(mp).catch(() => prefetchedMaps.delete(mp.id));
    // 2. Prefetch minimap (raw PNG or WebP atlas) in parallel
    const mmUrl = getMinimapAtlasUrl(mp);
    if (mmUrl) loadImageCached(mmUrl);
    // 3. Prefetch monster sprites needed by this map
    const rp = _rawPaths();
    if (rp && rp.mobs) {
      for (const [mid] of mp.mobs || []) {
        const mb = mobById.get(mid);
        if (mb && mb.sp) loadImageCached(withVer(`${rp.mobs}/${mid}.png`));
      }
      return;
    }
    const mobAtlases = new Set();
    for (const [mid] of mp.mobs || []) {
      const mb = mobById.get(mid);
      if (mb && mb.sp) mobAtlases.add(mb.sp[0]);
    }
    for (const aIdx of mobAtlases) {
      const entry = DATA.mob_atlases && DATA.mob_atlases[aIdx];
      if (entry) loadImageCached(withVer(Array.isArray(entry) ? entry[0] : entry));
    }
  }

  async function loadMapDetailByChunk(mapId, ck) {
    if (ck == null || ck < 0) return null;
    if (!chunkCache.has(ck)) {
      const fname = withVer(`data/map_chunks/c_${String(ck).padStart(2, "0")}.json`);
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
    return chunk[String(mapId)] || null;
  }

  async function loadMapDetail(mapObj) {
    return loadMapDetailByChunk(mapObj.id, mapObj.ck);
  }

  function getAtlasUrlByIdx(mmIdx) {
    if (mmIdx == null || mmIdx < 0 || !DATA || !DATA.mm_atlases) return null;
    const entry = DATA.mm_atlases[mmIdx];
    return entry ? withVer(Array.isArray(entry) ? entry[0] : entry) : null;
  }

  async function loadMobBook() {
    if (mobBookData) return mobBookData;
    if (!mobBookPromise) {
      mobBookPromise = fetch(`data/mob_book.json${BUILD_VER_QS}`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d) => {
          mobBookData = d || {};
          return mobBookData;
        })
        .catch(() => {
          mobBookPromise = null;
          return {};
        });
    }
    return mobBookPromise;
  }

  async function ensureQuestIndex() {
    if (questIndexData) return questIndexData;
    if (!questIndexPromise) {
      questIndexPromise = fetch(`data/quests_index.json${BUILD_VER_QS}`)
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
      const fname = withVer(`data/quest_chunks/q_${String(ck).padStart(2, "0")}.json`);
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
      m._search = `${m.n}${expandMobAliases(m)}`.toLowerCase();
      mobById.set(m.id, m);
    }

    const regionCounts = {};
    const mobMapsAcc = new Map();
    const catRank = { normal: 0, hidden: 1, custom: 2, boss: 3, event: 4 };
    let maxRegularFieldLv = 160;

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
      let regWeightedExp = 0;
      let regCnt = 0;

      for (const [mid, cnt, rc] of mp.mobs) {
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
        const effRc = rc != null ? rc : cnt;
        weightedExp += (mb.exp || 0) * cnt;
        totalCnt += cnt;
        if (effRc > 0) {
          regWeightedExp += (mb.exp || 0) * effRc;
          regCnt += effRc;
        }
      }

      mp._weakSet = weakSet;
      mp._resOrImmSet = resOrImmSet;
      mp._hasUndead = hasUndead;
      const expBase = regCnt > 0 ? regWeightedExp : weightedExp;
      const cntBase = regCnt > 0 ? regCnt : totalCnt;
      mp._avgExp = cntBase > 0 ? Math.round(expBase / cntBase) : 0;
      mp._totalExp = Math.round(expBase * (mp.mr || 1));
      mp._mapSearch = `${mp.mn} ${mp.sn} ${getScopedRegionSearch(mp.reg, mp._regLabel, mp.id)}${expandMapAliases(mp.sn, mp.mn, mp.id)}`.toLowerCase();
      mp._mobSearch = mp.mobs.map(([mid]) => `${(mobById.get(mid) || {}).n || ""}`).join(" ").toLowerCase();
      mp._search = `${mp._mapSearch} ${mp._mobSearch}`;
      mapById.set(mp.id, mp);

      if (mp.cat !== "event") {
        regionCounts[mp.reg] = (regionCounts[mp.reg] || 0) + 1;
        if (mp.cat !== "boss" && mp.rc >= 4 && mp.lv1 > maxRegularFieldLv) {
          maxRegularFieldLv = mp.lv1;
        }
      }
    }
    DATA._maxRegularFieldLv = maxRegularFieldLv;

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
    $("#heroSub").textContent = "全服刷怪地图点位 · 怪物弱点抗性图鉴 · 任务步骤流程攻略";
    $("#heroMeta").textContent = `资料更新：${raw.meta.generated_at}`;
    const expRate = Number(raw.meta.exp_rate || 1);
    $("#heroBadges").innerHTML = [
      `<span class="hbadge">🗺️ 推荐刷怪图 <strong>${st.normal_maps + st.hidden_maps + st.custom_maps}</strong></span>`,
      `<span class="hbadge">✨ 特色刷怪图 <strong>${st.custom_maps}</strong></span>`,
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
        if (matchesSearchQuery(m._search, q)) {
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
      } else if (currentCount === 0 && /自由市场|fm|长老公馆|祭司之林|三转|3转|四转|4转|转职|安全区|码头|售票处/.test(q)) {
        parts.push(`<span class="ch-label">💡 “${esc(qRaw)}”属于城镇/安全区或转职殿堂（无刷怪点）：</span>`);
        parts.push(`<button type="button" class="ch-jump-btn to-maps" data-tab="route">🧭 去「地图导航」规划路线 →</button>`);
      }
    } else if (state.tab === "mobs") {
      // User is on Mobs tab (mob-only search) — check if query matches Maps or BOSSes
      let mapHitCount = 0;
      for (const mp of DATA.maps) {
        if (matchesSearchQuery(mp._mapSearch, q)) mapHitCount++;
      }
      let bossHitCount = 0;
      for (const grp of DATA.boss_presets || []) {
        for (const it of grp.mobs) {
          const m = mobById.get(it.id);
          if (m && matchesSearchQuery(`${it.alias} ${m.n} ${grp.title}`.toLowerCase(), q)) {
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
      for (const m of DATA.mobs) if (matchesSearchQuery(m._search, q)) mobCount++;
      for (const mp of DATA.maps) if (matchesSearchQuery(mp._mapSearch, q)) mapCount++;
      if (mobCount > 0 || mapCount > 0) {
        parts.push(`<span class="ch-label">💡 未在 BOSS 列表中找到“${esc(qRaw)}”，试试其他专区：</span>`);
        if (mobCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-mobs" data-carry-tab="mobs">👾 去「怪物图鉴」(${mobCount}) →</button>`);
        if (mapCount > 0) parts.push(`<button type="button" class="ch-jump-btn to-maps" data-carry-tab="maps">🗺️ 去「刷怪地图」(${mapCount}) →</button>`);
      }
    } else if (state.tab === "quests" && currentCount === 0) {
      let mobCount = 0;
      let mapCount = 0;
      for (const m of DATA.mobs) if (matchesSearchQuery(m._search, q)) mobCount++;
      for (const mp of DATA.maps) if (matchesSearchQuery(mp._mapSearch, q)) mapCount++;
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
            if (state.mapAvoidResist && mp._resOrImmSet.has("H")) continue;
          } else {
            if (!mp._weakSet.has(state.mapWeak)) continue;
            if (state.mapAvoidResist && mp._resOrImmSet.has(state.mapWeak)) continue;
          }
        }

        if (q && !matchesSearchQuery(mp._mapSearch, q)) continue;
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
      const name = mb ? mb.n : "未知怪物";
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
    const avoidWrap = $("#mapAvoidWrap");
    const avoidInput = $("#mapAvoidResist");
    if (avoidWrap && avoidInput) {
      const hasWeak = Boolean(state.mapWeak);
      avoidInput.disabled = !hasWeak;
      avoidWrap.style.opacity = hasWeak ? "" : "0.48";
      avoidWrap.title = hasWeak
        ? "勾选后排除图内存在对应属性抗性/免疫怪的地图"
        : "请先在上方「克制」栏选择一种属性后再勾选";
    }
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

        if (q && !matchesSearchQuery(m._search, q)) continue;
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
        const aClone = isEventOrCloneMob(a) ? 1 : 0;
        const bClone = isEventOrCloneMob(b) ? 1 : 0;
        if (aClone !== bClone) return aClone - bClone;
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
        if (q && !matchesSearchQuery(`${item.alias} ${m._search} ${grp.title}`.toLowerCase(), q)) continue;
        rows.push(_buildBossRowHtml(m, item.alias));
      }

      if (rows.length) {
        totalMatchedRows += rows.length;
        const navDest = BOSS_GROUP_DEST_MAP[grp.key];
        const navBtnHtml = navDest
          ? `<button type="button" class="route-cta-btn" data-route-to="${navDest.mapId}" title="无需点位，直接导航前往 ${esc(navDest.label)}">🧭 导航去打 (${esc(navDest.label)})</button>`
          : "";
        blocks.push(`
          <div class="boss-group-card" id="boss-grp-${esc(grp.key)}">
            <div class="boss-group-head">
              <h3 class="boss-group-title">${esc(grp.title)}</h3>
              <div class="boss-head-actions">
                ${navBtnHtml}
                <span class="badge b-boss">${esc(grp.tag)} · ${rows.length}项</span>
              </div>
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
        .filter((m) => m.b && !shownIds.has(m.id) && !isEventOrCloneMob(m) && m.hp > 1 && m.lv > 1 && matchesSearchQuery(m._search, q))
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
    const maxFieldLv = (DATA && DATA._maxRegularFieldLv) || 178;
    const effLv = Math.min(lv, maxFieldLv);
    const span = Number(state.finderRange) || 15;
    const downSpan = span === 25 ? 15 : Math.min(10, span);
    const minLv = span >= 999 ? 1 : Math.max(1, effLv - downSpan);
    const maxLv = span >= 999 ? 999 : lv + span;

    const getEffMobExpHp = (mb) => {
      let exp = mb.exp || 0;
      let hp = mb.hp || 1;
      if (exp === 0 && mb.rv && mb.rv.length) {
        for (const rid of mb.rv) {
          if (rid === mb.id) continue;
          const rm = mobById.get(rid);
          if (rm) {
            exp += rm.exp || 0;
            hp += rm.hp || 0;
          }
        }
      }
      return [exp, Math.max(1, hp)];
    };

    const runFinderPass = (requireWeak) => {
      const list = [];
      for (const mp of DATA.maps) {
        if (mp.cat === "event" || mp.cat === "boss") continue;
        if (lv >= 8 && mp.id < 2000000) continue; // Maple Island is unreachable after leaving for 1st job
        if (!state.finderIncludeCustom && (mp.cat === "custom" || mp.cat === "hidden")) continue;
        if (mp.rc < 4) continue;

        // Evaluate each mob in this map (regular spawns only; prevent high-level maps with 1 stray low-level mob)
        let inRangeSpawns = 0;
        let overLevelSpawns = 0;
        let inRangeWeakSpawns = 0;
        let weakSpawns = 0;
        let resistSpawns = 0;
        let immSpawns = 0;
        let hasDangerousImm = false;
        let weightedExp = 0;
        let inRangeLvSum = 0;

        for (const [mid, cnt, rc] of mp.mobs) {
          const mb = mobById.get(mid);
          if (!mb || rc <= 0) continue;
          const inRange = mb.lv >= minLv && mb.lv <= maxLv;
          if (inRange) {
            inRangeSpawns += rc;
            inRangeLvSum += mb.lv * rc;
          } else if (mb.lv > maxLv) {
            overLevelSpawns += rc;
          }
          if (mb._hasPhyImm || mb._hasMagImm || mb._hasReflect) hasDangerousImm = true;

          let isWeak = false;
          let isRes = false;
          let isImm = false;
          let partialPenalty = 1.0;
          if (preset.undead && mb.u) isWeak = true;
          if (preset.weak.length > 0) {
            let elemNeutral = false;
            let elemResCnt = 0;
            let elemImmCnt = 0;
            for (const el of preset.weak) {
              const v = mb._el.map[el];
              if (v === 3) isWeak = true;
              else if (v === 2) elemResCnt++;
              else if (v === 1) elemImmCnt++;
              else elemNeutral = true;
            }
            // Multi-element jobs (冰雷/火毒/圣骑): blocked if ALL elements resisted/immune; soft penalty if one core element is blocked
            if (!isWeak) {
              if (!elemNeutral) {
                if (elemImmCnt === preset.weak.length) isImm = true;
                else if (elemResCnt + elemImmCnt === preset.weak.length) isRes = true;
              } else if (elemImmCnt > 0) {
                partialPenalty = 0.72;
              } else if (elemResCnt > 0) {
                partialPenalty = 0.85;
              }
            }
          }
          if (preset.isPhys) {
            const pv = mb._el.map.P;
            if (pv === 2) isRes = true;
            if (pv === 1 || mb._hasPhyImm) {
              isImm = true;
              isWeak = false; // Physical-immune monster cannot be hit even with elemental charge
            }
          } else if (mb._hasMagImm) {
            isImm = true;
            isWeak = false; // Symmetrical magic-immunity check for mages
          }

          if (isWeak) {
            weakSpawns += rc;
            if (inRange) inRangeWeakSpawns += rc;
          }
          if (isRes && !isWeak) resistSpawns += rc;
          if (isImm && !isWeak) immSpawns += rc;
          if (inRange) {
            const [mExp, mHp] = getEffMobExpHp(mb);
            if (mExp > 0) {
              const hpEff = Math.sqrt(Math.max(0.01, mExp / mHp));
              weightedExp += mExp * hpEff * rc * (isWeak ? 1.45 : isImm ? 0.1 : isRes ? 0.55 : partialPenalty);
            }
          }
        }

        if (inRangeSpawns <= 0 || weightedExp <= 0) continue;
        if (span < 999) {
          if (inRangeSpawns / mp.rc < 0.4) continue;
          if (overLevelSpawns / mp.rc > 0.35) continue;
        }
        if (state.finderNoImmSkill && hasDangerousImm) continue;
        if (state.finderAvoidResist && (immSpawns > 0 || resistSpawns / mp.rc > 0.25)) continue;

        const weakRatio = mp.rc > 0 ? weakSpawns / mp.rc : 0;
        const inRangeWeakRatio = inRangeSpawns > 0 ? inRangeWeakSpawns / inRangeSpawns : 0;
        if (requireWeak && !preset.isPhys && preset.weak.length > 0 && (inRangeWeakSpawns === 0 || inRangeWeakRatio < 0.35)) continue;

        // Level closeness bonus (steeper penalty for over-level mobs due to pre-BB accuracy MISS rate)
        const avgLv = inRangeLvSum / inRangeSpawns;
        let lvFactor = 1.0;
        if (span < 999) {
          lvFactor = avgLv > effLv
            ? Math.max(0.18, 1.15 - (avgLv - effLv) * 0.068)
            : Math.max(0.45, 1.15 - (effLv - avgLv) * 0.028);
        }
        const effExp = weightedExp * (mp.mr || 1);
        const score = effExp * (1 + weakRatio * 1.1) * lvFactor * Math.sqrt(Math.min(inRangeSpawns, 50));

        list.push({ mp, score, weakRatio, weakSpawns, effExp });
      }
      return list;
    };

    let usedNeutralFallback = false;
    let scored = runFinderPass(true);
    if (scored.length === 0 && !preset.isPhys && preset.weak.length > 0) {
      scored = runFinderPass(false);
      usedNeutralFallback = scored.length > 0;
    }

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 36);

    const lvHead = span >= 999 ? `全等级段 <b>${esc(preset.name)}</b>` : `<b>Lv.${lv} ${esc(preset.name)}</b>`;
    const capNote = (span < 999 && lv > maxFieldLv) ? `（当前版本最高常规野外怪为 Lv.${maxFieldLv}，已自动匹配满级高收益刷怪区）` : "";
    const fbNote = usedNeutralFallback ? `（当前等级段暂无高比例克制图，已自动推荐无抗性高效练级图）` : "";
    $("#finderResultCount").innerHTML = `为 ${lvHead} 推荐 <b>${scored.length}</b> 张高匹配刷怪图（展示 Top ${top.length}）${capNote}${fbNote}`;

    const grid = $("#finderGrid");
    if (!top.length) {
      const emptyHint = preset.isPhys
        ? "当前等级段没有找到符合条件的刷怪图，试着调大「等级跨度」或取消「避开抗性/免疫图」。"
        : "当前等级段没有找到高匹配克制地图，试着调大「等级跨度」或取消「避开抗性/免疫图」。";
      grid.innerHTML = `<div class="empty">${emptyHint}</div>`;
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

    closeAllModals(false);
    const reqSeq = ++mapModalOpenSeq;
    const modal = $("#mapModal");
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    history.replaceState(null, "", `#map=${mp.id}`);

    const cat = CAT_LABELS[mp.cat] || CAT_LABELS.normal;
    const canRouteToMap = mp.cat !== "event" && (!navGraphData || navNodes.has(mp.id));
    $("#mapModalTitle").textContent = mp.mn;
    $("#mapModalSub").innerHTML = [
      `<span class="badge ${cat.cls}">${cat.text}</span>`,
      `<span>${esc(mp._regLabel)}${mp.sn ? " · " + esc(mp.sn) : ""}</span>`,
      mp.lc ? `<span>关联镜像副本: ${mp.lc} 个</span>` : "",
      canRouteToMap ? `<button type="button" class="route-cta-btn" data-route-to="${mp.id}">🧭 规划去这里的路线</button>` : "",
    ].filter(Boolean).join("");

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
          <span>${esc(mb ? mb.n : "未知怪物")} ×${cnt}</span>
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
                <div style="font-weight:700;color:#0f172a">${esc(mb ? mb.n : "未知怪物")}</div>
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

  // ==================== SHARED PORTAL SCENE RENDERING (ROUTE + HUNTING MODES) ====================
  function _drawFloatingPill(ctx, cx, cy, text, bgFill, strokeCol, textCol, fontPx, cssW, cssH) {
    if (!text) return;
    ctx.save();
    ctx.font = `800 ${fontPx}px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    const padX = fontPx <= 10.5 ? 6 : 8;
    const h = fontPx + 8;
    const tw = ctx.measureText(text).width;
    const w = Math.ceil(tw + padX * 2);
    const x = Math.max(4, Math.min(cssW - w - 4, Math.round(cx - w / 2)));
    const y = Math.max(4, Math.min(cssH - h - 4, Math.round(cy - h / 2)));
    const r = Math.min(7, h / 2);

    ctx.shadowColor = "rgba(2, 6, 23, 0.72)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 1;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = bgFill;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  function _classifyRoutePortals(detail, routeContext) {
    const portals = (detail && detail.p) || [];
    const roles = new Array(portals.length).fill("other");
    let entryIdx = -1;
    let exitIdx = -1;

    if (routeContext) {
      // 1. Match Exit portal only when departing through a physical doorway (not an NPC/taxi/mirror)
      if (!routeContext.outIsNpc) {
        if (routeContext.outCoord) {
          const [ox, oy] = routeContext.outCoord;
          let bestD = 48;
          for (let i = 0; i < portals.length; i++) {
            const d = Math.hypot(portals[i][0] - ox, portals[i][1] - oy);
            if (d < bestD) {
              bestD = d;
              exitIdx = i;
            }
          }
        }
        if (exitIdx < 0 && routeContext.nextMapId != null) {
          for (let i = 0; i < portals.length; i++) {
            if (portals[i][3] === routeContext.nextMapId) {
              exitIdx = i;
              break;
            }
          }
        }
        if (exitIdx >= 0) roles[exitIdx] = "exit";
      }

      // 2. Match Entry portal (exact arrival coordinate first, then prevMapId)
      if (routeContext.inCoord) {
        const [ix, iy] = routeContext.inCoord;
        let bestD = 48;
        for (let i = 0; i < portals.length; i++) {
          if (i === exitIdx) continue;
          const d = Math.hypot(portals[i][0] - ix, portals[i][1] - iy);
          if (d < bestD) {
            bestD = d;
            entryIdx = i;
          }
        }
      }
      if (entryIdx < 0 && routeContext.prevMapId != null) {
        for (let i = 0; i < portals.length; i++) {
          if (i === exitIdx) continue;
          if (portals[i][3] === routeContext.prevMapId) {
            entryIdx = i;
            break;
          }
        }
      }
      if (entryIdx >= 0) roles[entryIdx] = "entry";
    }

    const entryPos = entryIdx >= 0
      ? [portals[entryIdx][0], portals[entryIdx][1]]
      : (routeContext && routeContext.inCoord ? routeContext.inCoord : null);
    const exitPos = exitIdx >= 0
      ? [portals[exitIdx][0], portals[exitIdx][1]]
      : (routeContext && routeContext.outCoord ? routeContext.outCoord : null);

    return {
      roles,
      entryIdx,
      exitIdx,
      entryPos,
      exitPos,
      hasSyntheticEntry: Boolean(entryIdx < 0 && entryPos),
      hasSyntheticExit: Boolean(exitIdx < 0 && exitPos),
    };
  }

  function _drawSquareDoor(ctx, px, py, w, h, fillCol, borderCol, coreCol, borderW, outerGlowFill, outerFrameCol) {
    const rx = Math.round(px - w / 2);
    const ry = Math.round(py - h);
    ctx.save();
    if (outerGlowFill) {
      ctx.fillStyle = outerGlowFill;
      ctx.fillRect(rx - 5, ry - 5, w + 10, h + 10);
    }
    if (outerFrameCol) {
      ctx.strokeStyle = outerFrameCol;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(rx - 3, ry - 3, w + 6, h + 6);
    }
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = borderW;
    ctx.fillRect(rx, ry, w, h);
    ctx.strokeRect(rx, ry, w, h);

    const iw = Math.max(4, w - 6);
    const ih = Math.max(5, h - 6);
    ctx.fillStyle = coreCol;
    ctx.fillRect(Math.round(px - iw / 2), Math.round(ry + (h - ih) / 2), iw, ih);
    ctx.restore();
  }

  function _drawNpcBeacon(ctx, px, py, compact) {
    const cy = py - (compact ? 9 : 11);
    const r = compact ? 7.5 : 9.5;
    ctx.save();
    // Soft radiant purple-gold halo
    ctx.fillStyle = "rgba(192, 132, 252, 0.36)";
    ctx.beginPath();
    ctx.arc(px, cy, r + (compact ? 7 : 9), 0, Math.PI * 2);
    ctx.fill();
    // Crisp golden outer ring
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = compact ? 2 : 2.4;
    ctx.beginPath();
    ctx.arc(px, cy, r + 3, 0, Math.PI * 2);
    ctx.stroke();
    // Vivid violet pin body
    ctx.fillStyle = "#9333ea";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = compact ? 1.8 : 2.2;
    ctx.beginPath();
    ctx.arc(px, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Bright gold center diamond
    const dr = compact ? 3.2 : 4;
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.moveTo(px, cy - dr);
    ctx.lineTo(px + dr, cy);
    ctx.lineTo(px, cy + dr);
    ctx.lineTo(px - dr, cy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return cy - r - 3;
  }

  function _drawGuideArrow(ctx, x1, y1, x2, y2) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 26) return;
    // Slight upward quadratic arch so the walking direction reads clearly over flat floors
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - Math.min(46, Math.max(14, dist * 0.16));

    ctx.save();
    ctx.strokeStyle = "rgba(251, 146, 60, 0.78)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1 - 8);
    ctx.quadraticCurveTo(mx, my - 8, x2, y2 - 8);
    ctx.stroke();
    ctx.setLineDash([]);

    // Arrowhead near exit end (t = 0.90)
    const t = 0.88;
    const ax = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * mx + t * t * x2;
    const ay = (1 - t) * (1 - t) * (y1 - 8) + 2 * (1 - t) * t * (my - 8) + t * t * (y2 - 8);
    const dx = 2 * (1 - t) * (mx - x1) + 2 * t * (x2 - mx);
    const dy = 2 * (1 - t) * (my - y1) + 2 * t * (y2 - my);
    const ang = Math.atan2(dy, dx);
    const head = 8;
    ctx.fillStyle = "#fdba74";
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(ang) * 4, ay + Math.sin(ang) * 4);
    ctx.lineTo(ax - Math.cos(ang - 0.52) * head, ay - Math.sin(ang - 0.52) * head);
    ctx.lineTo(ax - Math.cos(ang + 0.52) * head, ay - Math.sin(ang + 0.52) * head);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPortalLayer(ctx, {
    detail, mapId, routeContext, w2s, cssW, cssH, activeHit = null, compact = false,
  }) {
    const portals = (detail && detail.p) || [];
    if (!routeContext) {
      // Normal hunting map mode: fade non-exit/same-map portals, keep real inter-map exits bright cyan
      for (let i = 0; i < portals.length; i++) {
        const p = portals[i];
        const [px, py] = w2s(p[0], p[1]);
        const isFocus = activeHit && activeHit.kind === "portal" && activeHit.idx === i;
        const isRealExit = p[3] !== 999999999 && p[3] !== mapId;
        ctx.save();
        if (!isRealExit && !isFocus) {
          ctx.globalAlpha = 0.25;
          _drawSquareDoor(ctx, px, py, 9, 11, "rgba(100, 116, 139, 0.85)", "rgba(226, 232, 240, 0.7)", "#cbd5e1", 1.1, null, null);
        } else {
          const w = isFocus ? 16 : 12;
          const h = isFocus ? 18 : 14;
          _drawSquareDoor(
            ctx, px, py, w, h,
            isFocus ? "#0ea5e9" : "rgba(2, 132, 199, 0.94)",
            "#ffffff",
            isFocus ? "#fef08a" : "#bae6fd",
            isFocus ? 2 : 1.6,
            null,
            isFocus ? "#fde047" : null
          );
        }
        ctx.restore();
      }
      return;
    }

    // Route Portal Mode: heavily fade irrelevant portals; prominently spotlight Green Entry & Glowing Orange Exit!
    const info = _classifyRoutePortals(detail, routeContext);

    // 1. Draw all irrelevant portals heavily faded first
    for (let i = 0; i < portals.length; i++) {
      if (info.roles[i] !== "other") continue;
      const p = portals[i];
      const [px, py] = w2s(p[0], p[1]);
      const isFocus = activeHit && activeHit.kind === "portal" && activeHit.idx === i;
      ctx.save();
      ctx.globalAlpha = isFocus ? 0.95 : 0.20;
      _drawSquareDoor(
        ctx, px, py,
        isFocus ? 13 : (compact ? 7 : 9),
        isFocus ? 15 : (compact ? 9 : 11),
        isFocus ? "#38bdf8" : "rgba(100, 116, 139, 0.85)",
        "#e2e8f0",
        isFocus ? "#fef08a" : "#cbd5e1",
        isFocus ? 1.8 : 1.1,
        null,
        isFocus ? "#fde047" : null
      );
      ctx.restore();
    }

    const entryScreen = info.entryPos ? w2s(info.entryPos[0], info.entryPos[1]) : null;
    const exitScreen = info.exitPos ? w2s(info.exitPos[0], info.exitPos[1]) : null;

    // 2. Curved dashed walking direction arrow from Entry -> Exit
    if (entryScreen && exitScreen) {
      _drawGuideArrow(ctx, entryScreen[0], entryScreen[1], exitScreen[0], exitScreen[1]);
    }

    // Check whether entry & exit labels would collide
    const labelsClose = Boolean(
      entryScreen && exitScreen &&
      Math.abs(entryScreen[0] - exitScreen[0]) < (compact ? 95 : 150) &&
      Math.abs(entryScreen[1] - exitScreen[1]) < 42
    );

    // 3. Draw Bright Emerald Green ENTRY Portal
    if (entryScreen) {
      const [ex, ey] = entryScreen;
      const isFocus = activeHit && activeHit.kind === "portal" && activeHit.idx === info.entryIdx;
      const w = compact ? 13 : (isFocus ? 18 : 15);
      const h = compact ? 15 : (isFocus ? 20 : 18);
      _drawSquareDoor(
        ctx, ex, ey, w, h,
        "#10b981",
        "#ffffff",
        "#d1fae5",
        compact ? 1.8 : 2.2,
        "rgba(16, 185, 129, 0.32)",
        isFocus ? "#fde047" : "rgba(110, 231, 183, 0.9)"
      );
      const entryTxt = routeContext.isDest
        ? (compact ? "🟢 抵达入口" : `🟢 抵达位置 ← ${routeContext.prevMapName || ""}`)
        : (compact ? "🟢 进" : `🟢 入口 ← ${routeContext.prevMapName || "上一图"}`);
      const pillY = labelsClose ? ey + 15 : ey - h - 13;
      _drawFloatingPill(ctx, ex, pillY, entryTxt, "rgba(6, 78, 59, 0.94)", "#34d399", "#ecfdf5", compact ? 10 : 11.5, cssW, cssH);
    }

    // 4. Draw Prominent Glowing EXIT Portal OR Non-Portal NPC/Ride/Mirror Beacon LAST (highest z-order!)
    if (exitScreen) {
      const [ox, oy] = exitScreen;
      if (routeContext.outIsNpc) {
        const topY = _drawNpcBeacon(ctx, ox, oy, compact);
        const npcTxt = routeContext.outNpcLabel || "🟣 乘车/传送点";
        const pillY = topY - (compact ? 11 : 13);
        _drawFloatingPill(ctx, ox, pillY, npcTxt, "rgba(88, 28, 135, 0.96)", "#fde047", "#faf5ff", compact ? 10.5 : 12, cssW, cssH);
      } else {
        const isFocus = activeHit && activeHit.kind === "portal" && activeHit.idx === info.exitIdx;
        const w = compact ? 15 : (isFocus ? 20 : 17);
        const h = compact ? 17 : (isFocus ? 22 : 20);
        _drawSquareDoor(
          ctx, ox, oy, w, h,
          "#f97316",
          "#ffffff",
          "#fef08a",
          compact ? 2.0 : 2.4,
          "rgba(249, 115, 22, 0.36)",
          "#fde047"
        );
        const nextShort = routeContext.nextMapName
          ? (routeContext.nextMapName.length > 8 && compact ? routeContext.nextMapName.slice(0, 8) + "…" : routeContext.nextMapName)
          : "下一图";
        const exitTxt = compact ? `🟠 出 → ${nextShort}` : `🟠 走这里 → ${routeContext.nextMapName || "下一图"}`;
        const pillY = oy - h - 14;
        _drawFloatingPill(ctx, ox, pillY, exitTxt, "rgba(154, 52, 18, 0.96)", "#fde047", "#fffbeb", compact ? 10.5 : 12, cssW, cssH);
      }
    }
  }

  function renderMiniPortalScene(canvas, detail, mmAtlasImg, mapId, routeContext) {
    if (!canvas || !canvas.isConnected) return;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(220, rect.width || 320);
    const cssH = Math.max(140, rect.height || 176);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark tactical backdrop
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, cssW, cssH);

    // Compute bounds anchored on minimap box (ignoring >240px sky/ceiling outlier footholds like Magnus meteor spawners)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const addPt = (x, y) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    };
    let mmBox = null;
    if (detail && detail.mm) {
      const mm = detail.mm;
      const sf = 1 << (mm.mag || 4);
      const iw = mm.iw || mm.cw || 0;
      const ih = mm.ih || mm.ch || 0;
      if (iw > 0 && ih > 0) {
        mmBox = [-mm.cx, -mm.cx + iw * sf, -mm.cy, -mm.cy + ih * sf];
        addPt(mmBox[0], mmBox[2]);
        addPt(mmBox[1], mmBox[3]);
      }
    }
    const withinMm = (x, y, pad = 240) => (
      !mmBox || (x >= mmBox[0] - pad && x <= mmBox[1] + pad && y >= mmBox[2] - pad && y <= mmBox[3] + pad)
    );
    for (const f of (detail && detail.fh) || []) {
      if (withinMm(f[0], f[1]) && withinMm(f[2], f[3])) {
        addPt(f[0], f[1]);
        addPt(f[2], f[3]);
      }
    }
    for (const p of (detail && detail.p) || []) {
      if (withinMm(p[0], p[1])) addPt(p[0], p[1]);
    }
    if (routeContext && routeContext.inCoord) addPt(routeContext.inCoord[0], routeContext.inCoord[1]);
    if (routeContext && routeContext.outCoord) addPt(routeContext.outCoord[0], routeContext.outCoord[1]);
    if (!Number.isFinite(minX)) { minX = -500; maxX = 500; minY = -300; maxY = 300; }
    if (maxX - minX < 120) { minX -= 100; maxX += 100; }
    if (maxY - minY < 100) { minY -= 80; maxY += 80; }

    const padX = 24, padTop = 32, padBot = 20;
    const scale = Math.min((cssW - padX * 2) / (maxX - minX), (cssH - padTop - padBot) / (maxY - minY));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const tx = cssW / 2 - cx * scale;
    const ty = padTop + (cssH - padTop - padBot) / 2 - cy * scale;
    const w2s = (wx, wy) => [wx * scale + tx, wy * scale + ty];

    // Subtle grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.07)";
    ctx.lineWidth = 1;
    for (let gx = 32; gx < cssW; gx += 32) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, cssH); ctx.stroke();
    }
    for (let gy = 32; gy < cssH; gy += 32) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(cssW, gy); ctx.stroke();
    }

    // 1. MiniMap background (supports both original standalone PNG and sprite-sheet atlas)
    if (detail && detail.mm && mmAtlasImg) {
      const mm = detail.mm;
      const sf = 1 << (mm.mag || 4);
      const [x0, y0] = w2s(-mm.cx, -mm.cy);
      const iw = mm.iw || mm.cw || mmAtlasImg.naturalWidth;
      const ih = mm.ih || mm.ch || mmAtlasImg.naturalHeight;
      const isRawMm = Boolean(_rawPaths() && _rawPaths().minimaps);
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.imageSmoothingEnabled = false;
      if (!isRawMm && mm.a != null && mm.x != null) {
        ctx.drawImage(mmAtlasImg, mm.x, mm.y, iw, ih, x0, y0, iw * sf * scale, ih * sf * scale);
      } else {
        ctx.drawImage(mmAtlasImg, x0, y0, iw * sf * scale, ih * sf * scale);
      }
      ctx.restore();
    }

    // 2. Clean footholds & ladders
    ctx.lineCap = "round";
    for (const f of (detail && detail.fh) || []) {
      const [x1, y1] = w2s(f[0], f[1]);
      const [x2, y2] = w2s(f[2], f[3]);
      const isWall = Math.abs(f[2] - f[0]) < 2;
      ctx.strokeStyle = isWall ? "rgba(148, 163, 184, 0.2)" : "rgba(226, 232, 240, 0.55)";
      ctx.lineWidth = isWall ? 1 : 1.6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 1.6;
    for (const lr of (detail && detail.lr) || []) {
      const [lx, ly1] = w2s(lr[0], lr[1]);
      const [, ly2] = w2s(lr[0], lr[2]);
      ctx.beginPath();
      ctx.moveTo(lx, ly1);
      ctx.lineTo(lx, ly2);
      ctx.stroke();
    }

    // 3. Portals (ONLY entry/exit prominently highlighted, others faded, ZERO monsters!)
    drawPortalLayer(ctx, { detail, mapId, routeContext, w2s, cssW, cssH, activeHit: null, compact: true });
    ctx.restore();
  }

  class MapCanvasViewer {
    constructor({
      canvas, frame, infoBar, mapObj, detail, mobColorMap,
      initialFilterMobId = null, routeContext = null, portalOnly = false,
    }) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.frame = frame;
      this.infoBar = infoBar;
      this.mp = mapObj;
      this.detail = detail;
      this.mobColorMap = mobColorMap || new Map();
      this.filterMobId = initialFilterMobId;
      this.routeContext = routeContext;
      this.portalOnly = Boolean(portalOnly);

      this.layers = {
        sprites: !this.portalOnly,
        spawns: !this.portalOnly,
        minimap: Boolean(detail.mm),
        foothold: true,
        portals: true,
      };
      this.scale = 1;
      this.tx = 0;
      this.ty = 0;
      this.hovered = null;
      this.selected = null;
      this.mmAtlasImg = null;
      this.mobAtlasImgs = new Map();
      this.rawMobImgs = new Map();
      this._destroyed = false;

      this.bounds = this._computeBounds();
      this._resize();
      this.fitView();
      this._bindEvents();

      const rp = _rawPaths();
      if (detail.mm) {
        let mmUrl = null;
        if (rp && rp.minimaps && mapObj && mapObj.id != null) {
          mmUrl = withVer(`${rp.minimaps}/${mapObj.id}.png`);
        } else if (DATA.mm_atlases && detail.mm.a != null && DATA.mm_atlases[detail.mm.a]) {
          const atlasEntry = DATA.mm_atlases[detail.mm.a];
          mmUrl = withVer(Array.isArray(atlasEntry) ? atlasEntry[0] : atlasEntry);
        }
        if (mmUrl) {
          loadImageCached(mmUrl).then((img) => {
            if (this._destroyed) return;
            this.mmAtlasImg = img;
            this.draw();
          });
        }
      }

      // Skip loading any monster sprites in pure Route Portal mode!
      if (!this.portalOnly) {
        if (rp && rp.mobs) {
          const mobIds = new Set();
          for (const [mid] of (mapObj && mapObj.mobs) || []) {
            const mb = mobById.get(mid);
            if (mb && mb.sp) mobIds.add(mid);
          }
          for (const mid of mobIds) {
            loadImageCached(withVer(`${rp.mobs}/${mid}.png`)).then((img) => {
              if (this._destroyed || !img) return;
              this.rawMobImgs.set(mid, img);
              this.draw();
            });
          }
        } else {
          const neededAtlases = new Set();
          for (const [mid] of (mapObj && mapObj.mobs) || []) {
            const mb = mobById.get(mid);
            if (mb && mb.sp) neededAtlases.add(mb.sp[0]);
          }
          for (const aIdx of neededAtlases) {
            const atlasEntry = DATA.mob_atlases && DATA.mob_atlases[aIdx];
            if (!atlasEntry) continue;
            const url = withVer(Array.isArray(atlasEntry) ? atlasEntry[0] : atlasEntry);
            loadImageCached(url).then((img) => {
              if (this._destroyed || !img) return;
              this.mobAtlasImgs.set(aIdx, img);
              this.draw();
            });
          }
        }
      }
    }

    _getSpriteDrawSize(mb, isFocus = false) {
      if (!mb) return null;
      let sw = 0, sh = 0;
      const rawImg = this.rawMobImgs.get(mb.id);
      if (rawImg && rawImg.naturalWidth > 0) {
        sw = rawImg.naturalWidth;
        sh = rawImg.naturalHeight;
      } else if (Array.isArray(mb.sp)) {
        sw = mb.sp[3];
        sh = mb.sp[4];
      } else {
        return null;
      }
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
      let mmBox = null;
      if (this.detail.mm) {
        const mm = this.detail.mm;
        const sf = 1 << (mm.mag || 4);
        const iw = mm.iw || mm.cw || 0;
        const ih = mm.ih || mm.ch || 0;
        if (iw > 0 && ih > 0) {
          mmBox = [-mm.cx, -mm.cx + iw * sf, -mm.cy, -mm.cy + ih * sf];
          addPt(mmBox[0], mmBox[2]);
          addPt(mmBox[1], mmBox[3]);
        }
      }
      const withinMm = (x, y, pad = 240) => (
        !mmBox || (x >= mmBox[0] - pad && x <= mmBox[1] + pad && y >= mmBox[2] - pad && y <= mmBox[3] + pad)
      );
      if (!this.portalOnly) {
        for (const s of this.detail.sp || []) {
          if (withinMm(s[1], s[2], 320)) addPt(s[1], s[2]);
        }
      }
      for (const f of this.detail.fh || []) {
        if (withinMm(f[0], f[1]) && withinMm(f[2], f[3])) {
          addPt(f[0], f[1]);
          addPt(f[2], f[3]);
        }
      }
      for (const p of this.detail.p || []) {
        if (withinMm(p[0], p[1])) addPt(p[0], p[1]);
      }
      if (this.routeContext && this.routeContext.inCoord) {
        addPt(this.routeContext.inCoord[0], this.routeContext.inCoord[1]);
      }
      if (this.routeContext && this.routeContext.outCoord) {
        addPt(this.routeContext.outCoord[0], this.routeContext.outCoord[1]);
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
      const pad = this.portalOnly ? 36 : 28;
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
      let bestD2 = 20 * 20;

      // Test spawn points only when NOT in portalOnly route mode
      if (!this.portalOnly && this.layers.spawns) {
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
                d2 = Math.min(d2, Math.min((cx - sx) ** 2 + (cy - sy) ** 2, 18 * 18));
              }
            }
          }
          if (d2 < bestD2) {
            bestD2 = d2;
            best = { kind: "spawn", idx: i, data: s };
          }
        }
      }

      // Test route NPC/Ride/Mirror beacon FIRST with full 24px priority in portalOnly mode
      if (this.portalOnly && this.routeContext && this.routeContext.outIsNpc && this.routeContext.outCoord) {
        const [nx, ny] = this.w2s(this.routeContext.outCoord[0], this.routeContext.outCoord[1]);
        const ncy = ny - 11;
        const nd2 = (nx - sx) ** 2 + (ncy - sy) ** 2;
        if (nd2 < 24 * 24) {
          return { kind: "npc", idx: -1, data: this.routeContext };
        }
      }

      // Test portals (square doorway bounds centered above foothold; prioritize route entry/exit doors)
      if (this.layers.portals) {
        const portals = this.detail.p || [];
        const routeRoles = this.routeContext ? _classifyRoutePortals(this.detail, this.routeContext).roles : null;
        let bestRoute = null;
        let bestRouteD2 = 22 * 22;
        for (let i = 0; i < portals.length; i++) {
          const p = portals[i];
          const [px, py] = this.w2s(p[0], p[1]);
          const cy = py - 8;
          const d2 = (px - sx) ** 2 + (cy - sy) ** 2;
          if (routeRoles && routeRoles[i] !== "other" && d2 < bestRouteD2) {
            bestRouteD2 = d2;
            bestRoute = { kind: "portal", idx: i, data: p };
          }
          if (d2 < bestD2) {
            bestD2 = d2;
            best = { kind: "portal", idx: i, data: p };
          }
        }
        if (bestRoute) return bestRoute;
      }
      return best;
    }

    _updateInfoBar(hit) {
      if (!hit) {
        if (this.portalOnly) {
          const rc = this.routeContext;
          const isNpc = Boolean(rc && rc.outIsNpc);
          const hasIn = Boolean(rc && (rc.inCoord || rc.prevMapId != null));
          const hasOutPortal = Boolean(rc && !rc.isDest && !isNpc && (rc.outCoord || rc.nextMapId != null));
          const tips = [];
          if (hasIn) tips.push(`<b>🟢 绿色方块 = 进图入口</b>`);
          if (isNpc) tips.push(`<b>🟣 紫色发光圆点 = ${esc(rc.outNpcLabel || "乘车/传送NPC")}</b>`);
          else if (hasOutPortal) tips.push(`<b>🟠 橙色发光方块 = 下一图出口</b>`);
          else if (rc && !rc.isDest) {
            const scTxt = rc.outScrollLabel || (rc.nextMapName ? `使用回城卷/快捷传送 → ${rc.nextMapName}` : "使用回城卷/快捷传送");
            tips.push(`<b>📜 本步快捷操作：${esc(scTxt)}</b>`);
          }
          tips.push(`其余无关传送门已淡化`);
          this.infoBar.innerHTML = `<span>💡 ${tips.join(" · ")}；点击任意点位或传送门可查看去向。</span>`;
        } else {
          this.infoBar.innerHTML = `<span>💡 悬停或点击图中 <b>👾怪物点位</b> 或 <b>🟦方形传送门</b> 查看坐标与去向；点击下方图例可单怪筛选。</span>`;
        }
        return;
      }
      if (hit.kind === "npc") {
        const rc = hit.data;
        this.infoBar.innerHTML = `
          <span>🟣 乘车/传送点：<b>${esc(rc.outNpcLabel || "交通/传送NPC")}</b> (${rc.outCoord[0]}, ${rc.outCoord[1]})</span>
          <span>前往：<b>${esc(rc.nextMapName || "下一站")}</b></span>
        `;
      } else if (hit.kind === "spawn") {
        const mid = hit.data[0];
        const x = hit.data[1];
        const cy = hit.data[2];
        const mt = hit.data[3] || 0;
        const hide = hit.data[4] || 0;
        const mb = mobById.get(mid);
        const col = this.mobColorMap.get(mid) || "#38bdf8";
        this.infoBar.innerHTML = `
          <span><span class="legend-dot" style="background:${col};display:inline-block;vertical-align:middle;margin-right:4px"></span><b>${esc(mb ? mb.n : "未知怪物")}</b>${mb ? " Lv." + mb.lv : ""} (点位 #${hit.idx + 1})</span>
          <span>坐标 <b>(${x}, ${cy})</b></span>
          <span>${esc(formatMobTime(mt))}${hide ? " · 初始隐藏" : ""}</span>
        `;
      } else if (hit.kind === "portal") {
        const [px, py, pt, tm, pn, tLabel] = hit.data;
        const targetMap = mapById.get(tm);
        const targetNav = navNodes.get(tm);
        const destName = tLabel || (targetNav ? targetNav.mn : "") || (tm !== 999999999 ? "未知地图" : "特殊光门");
        const cleanPn = pn && !/^[A-Za-z0-9_.-]+$/.test(pn) ? pn : "出口";
        const jumpHtml = (!this.portalOnly && targetMap)
          ? `<button type="button" class="portal-jump-btn" data-jump-map="${tm}">前往该图点位 →</button>`
          : "";
        this.infoBar.innerHTML = `
          <span>🚪 传送门${cleanPn !== "出口" ? ` <b>${esc(cleanPn)}</b>` : ""} (${px}, ${py})</span>
          <span>通往：<b>${esc(destName)}</b></span>
          ${jumpHtml}
        `;
      }
    }

    destroy() {
      this._destroyed = true;
      if (this._onWinMove) window.removeEventListener("mousemove", this._onWinMove);
      if (this._onWinUp) window.removeEventListener("mouseup", this._onWinUp);
      this._onWinMove = null;
      this._onWinUp = null;
    }

    _bindEvents() {
      let dragging = false;
      let moved = false;
      let lastX = 0, lastY = 0;
      let pinchDist = 0;
      let lastTouchTapTs = 0;

      const getLocal = (clientX, clientY) => {
        const r = this.canvas.getBoundingClientRect();
        return [clientX - r.left, clientY - r.top];
      };

      const isSameHit = (a, b) => {
        if (!a && !b) return true;
        if (!a || !b) return false;
        return a.kind === b.kind && a.idx === b.idx;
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

      this._onWinMove = (e) => {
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
      };

      this._onWinUp = () => { dragging = false; };

      window.addEventListener("mousemove", this._onWinMove);
      window.addEventListener("mouseup", this._onWinUp);

      this.canvas.addEventListener("mousemove", (e) => {
        if (dragging) return;
        const [sx, sy] = getLocal(e.clientX, e.clientY);
        const hit = this._hitTest(sx, sy);
        if (!isSameHit(hit, this.hovered)) {
          this.hovered = hit;
          this.canvas.style.cursor = hit ? "pointer" : "grab";
          if (!this.selected) this._updateInfoBar(hit);
          this.draw();
        }
      });

      this.canvas.addEventListener("mouseleave", () => {
        if (this.hovered) {
          this.hovered = null;
          this.canvas.style.cursor = "grab";
          if (!this.selected) this._updateInfoBar(null);
          this.draw();
        }
      });

      this.canvas.addEventListener("click", (e) => {
        if (moved || Date.now() - lastTouchTapTs < 450) return;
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
          moved = true;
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
          moved = true;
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
          lastTouchTapTs = Date.now();
          const [sx, sy] = getLocal(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
          const hit = this._hitTest(sx, sy);
          this.selected = hit;
          this._updateInfoBar(hit);
          this.draw();
        }
        dragging = false;
        pinchDist = 0;
      });

      this.canvas.addEventListener("touchcancel", () => {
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

      // 1. Original MiniMap background overlay (supports both standalone PNG and sprite-sheet atlas)
      if (this.layers.minimap && this.detail.mm && this.mmAtlasImg) {
        const mm = this.detail.mm;
        const sf = 1 << (mm.mag || 4);
        const [x0, y0] = this.w2s(-mm.cx, -mm.cy);
        const iw = mm.iw || mm.cw || this.mmAtlasImg.naturalWidth;
        const ih = mm.ih || mm.ch || this.mmAtlasImg.naturalHeight;
        const w = iw * sf * this.scale;
        const h = ih * sf * this.scale;
        const isRawMm = Boolean(_rawPaths() && _rawPaths().minimaps);
        ctx.save();
        ctx.globalAlpha = this.portalOnly ? 0.68 : 0.72;
        ctx.imageSmoothingEnabled = false;
        if (!isRawMm && mm.a != null && mm.x != null) {
          ctx.drawImage(this.mmAtlasImg, mm.x, mm.y, iw, ih, x0, y0, w, h);
        } else {
          ctx.drawImage(this.mmAtlasImg, x0, y0, w, h);
        }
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

      // 3. Portals — distinct Entry/Exit spotlight in route mode, faded irrelevant portals
      if (this.layers.portals) {
        drawPortalLayer(ctx, {
          detail: this.detail,
          mapId: this.mp ? this.mp.id : -1,
          routeContext: this.routeContext,
          w2s: (wx, wy) => this.w2s(wx, wy),
          cssW: this.cssW,
          cssH: this.cssH,
          activeHit,
          compact: false,
        });
      }

      // 4. Spawn Points (COMPLETELY SKIPPED in Route Portal Mode!)
      if (!this.portalOnly && this.layers.spawns) {
        const spawns = this.detail.sp || [];
        const drawSpawnItem = (i, isFocus) => {
          const s = spawns[i];
          const mid = s[0];
          const [px, py] = this.w2s(s[1], s[2]);
          const mt = s[3] || 0;
          const mb = mobById.get(mid);
          const col = this.mobColorMap.get(mid) || "#ef4444";
          const isBoss = mb && mb.b;
          const rawImg = this.rawMobImgs.get(mid);
          const spInfo = mb && mb.sp;
          const atlasImg = spInfo ? this.mobAtlasImgs.get(spInfo[0]) : null;
          const useRaw = this.layers.sprites && Boolean(rawImg && rawImg.naturalWidth > 0);
          const useSprite = useRaw || (this.layers.sprites && Boolean(spInfo && atlasImg));

          ctx.save();
          if (useSprite) {
            const [dw, dh] = this._getSpriteDrawSize(mb, isFocus);
            const drawX = Math.round(px - dw / 2);
            const drawY = Math.round(py - dh - 2);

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

            ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
            ctx.shadowBlur = isFocus ? 8 : 4;
            ctx.shadowOffsetY = 1;
            if (useRaw) {
              ctx.imageSmoothingEnabled = dw < rawImg.naturalWidth * 0.75;
              ctx.drawImage(rawImg, drawX, drawY, dw, dh);
            } else {
              const [, sx, sy, sw, sh] = spInfo;
              ctx.imageSmoothingEnabled = dw < sw * 0.75;
              ctx.drawImage(atlasImg, sx, sy, sw, sh, drawX, drawY, dw, dh);
            }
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
      }

      ctx.restore();
    }
  }

  // ==================== MODAL 1B: ROUTE PORTAL NAVIGATION MODAL (PORTALS ONLY, NO MONSTERS) ====================
  function formatNonPortalArrival(prevEdge) {
    if (!prevEdge || !prevEdge.label) return "快捷抵达";
    let head = prevEdge.label.split("→")[0].trim();
    head = head.replace(/[（(][^）)]*[）)]\s*$/, "").trim();
    if (!head) return "快捷抵达";
    if (/抵达|到达|直达/.test(head)) return head;
    return `${head} · 抵达`;
  }

  async function openRouteMapModal(stepIdx) {
    const stop = activeRouteStops[stepIdx];
    if (!stop) return;
    const nd = navNodes.get(stop.mapId);
    if (!nd) return;

    closeAllModals(false);
    const reqSeq = ++mapModalOpenSeq;
    const modal = $("#mapModal");
    modal.classList.add("open");
    document.body.style.overflow = "hidden";

    const total = activeRouteStops.length;
    const stepLabel = stop.isDest ? `终点（第 ${total}/${total} 站）` : `第 ${stepIdx + 1} / ${total} 站`;
    $("#mapModalTitle").textContent = `${nd.mn}`;
    $("#mapModalSub").innerHTML = [
      `<span class="badge b-cat-normal">🧭 路径传送门视图 · ${stepLabel}</span>`,
      `<span>${esc(nd.regCn)}${nd.sn && nd.sn !== nd.mn ? " · " + esc(nd.sn) : ""}</span>`,
    ].join("");

    // Parallel load chunk + minimap only (NO mob sprites!)
    const mmUrl = getMinimapUrlById(nd.id, nd.mmIdx);
    if (mmUrl) loadImageCached(mmUrl);
    const detailPromise = loadMapDetailByChunk(nd.id, nd.ck);

    const prevNode = stop.fromMapId != null ? navNodes.get(stop.fromMapId) : null;
    const nextNode = stop.toMapId != null ? navNodes.get(stop.toMapId) : null;
    const prevRideTag = formatNonPortalArrival(stop.prevEdge);
    const inTagCls = stop.isStart ? "is-start" : stop.hasInPortal ? "is-in" : "is-start";
    const inText = stop.isStart
      ? "🚩 本路线起点"
      : stop.hasInPortal
        ? `🟢 进图：${stop.inLabel || "入口"}（从 ${prevNode ? prevNode.mn : "上一图"} 来）`
        : `${prevRideTag}（自 ${prevNode ? prevNode.mn : "上一图"}）`;
    const outText = stop.isDest
      ? "🏁 已抵达本次路线终点"
      : stop.hasOutPortal
        ? (stop.edge.kind <= 2
          ? `🟠 出口：进入【${stop.edge.label || "传送门"}】→ ${nextNode ? nextNode.mn : ""}`
          : `🟠 出口：${stop.edge.label}`)
        : `${stop.edge.label}`;

    const outScrollLabel = (!stop.isDest && !stop.hasOutPortal && !stop.hasOutNpc && stop.edge)
      ? stop.edge.label
      : "";
    const initTips = [];
    if (stop.hasInPortal) initTips.push(`<b>🟢 绿色方块 = 进图入口</b>`);
    if (stop.hasOutNpc) initTips.push(`<b>🟣 紫色发光圆点 = ${esc(stop.outNpcLabel || "乘车/传送NPC")}</b>`);
    else if (stop.hasOutPortal) initTips.push(`<b>🟠 橙色发光方块 = 下一图出口</b>`);
    else if (!stop.isDest) initTips.push(`<b>📜 本步快捷操作：${esc(outScrollLabel || "使用回城卷/快捷传送")}</b>`);
    initTips.push(`其余无关传送门已淡化`);

    const body = $("#mapModalBody");
    const hasMm = nd.mmIdx != null && nd.mmIdx >= 0;
    body.innerHTML = `
      <div class="route-modal-nav">
        <div class="route-modal-io">
          <span class="r-io-tag ${inTagCls}">${esc(inText)}</span>
          <span class="r-io-tag ${stop.isDest ? "is-arrive" : "is-out"}">${esc(outText)}</span>
        </div>
        <div class="route-modal-btns">
          <button type="button" class="rmodal-step-btn" data-route-step="${stepIdx - 1}" ${stepIdx <= 0 ? "disabled" : ""}>← 上一步</button>
          <button type="button" class="rmodal-step-btn" data-route-step="${stepIdx + 1}" ${stepIdx >= total - 1 ? "disabled" : ""}>下一步 →</button>
        </div>
      </div>

      ${stop.edge && stop.edge.note ? `<div class="r-step-note" style="padding:2px 4px">💡 ${esc(stop.edge.note)}</div>` : ""}

      <div class="section-box">
        <div class="sec-head">
          <div class="sec-title">🚪 传送门进出分布图（已隐藏怪物 · 可拖拽缩放）</div>
        </div>
        <div class="viewer-toolbar">
          <div class="viewer-toggles">
            ${hasMm ? `<button type="button" class="vbtn on" data-toggle="minimap">🗺️ 小地图</button>` : ""}
            <button type="button" class="vbtn on" data-toggle="foothold">📐 地形线</button>
            <button type="button" class="vbtn on" data-toggle="portals">🚪 传送门</button>
          </div>
          <div class="viewer-zoom">
            <button type="button" class="vbtn" data-zoom="in">＋</button>
            <button type="button" class="vbtn" data-zoom="out">－</button>
            <button type="button" class="vbtn" data-zoom="fit">适应窗口</button>
          </div>
        </div>
        <div class="spawn-info-bar" id="spawnInfoBar">
          <span>💡 ${initTips.join(" · ")}；点击任意点位或传送门可查看去向。</span>
        </div>
        <div class="canvas-frame" id="canvasFrame">
          <canvas id="mapCanvas"></canvas>
          <div class="canvas-loading-overlay" id="canvasLoadingOverlay">
            <div class="spinner"></div>
            <div>正在加载地形与传送门坐标...</div>
          </div>
        </div>
      </div>

      <div id="routeModalPortalList"></div>
    `;

    let detail = null;
    try {
      detail = await detailPromise;
    } catch (e) {
      if (reqSeq !== mapModalOpenSeq) return;
      const ov = $("#canvasLoadingOverlay");
      if (ov) ov.innerHTML = `<div style="color:#fca5a5">传送门坐标加载失败：${esc(e.message)}</div>`;
      return;
    }
    if (reqSeq !== mapModalOpenSeq) return;
    if (!detail) {
      const ov = $("#canvasLoadingOverlay");
      if (ov) ov.innerHTML = `<div>该地图暂无地形坐标数据。</div>`;
      return;
    }

    const ov = $("#canvasLoadingOverlay");
    if (ov) ov.hidden = true;

    const routeContext = {
      prevMapId: stop.hasInPortal ? stop.fromMapId : null,
      prevMapName: stop.hasInPortal && prevNode ? prevNode.mn : "",
      nextMapId: stop.hasOutPortal ? stop.toMapId : null,
      nextMapName: (stop.hasOutPortal || stop.hasOutNpc || outScrollLabel) && nextNode ? nextNode.mn : "",
      inCoord: stop.inCoord,
      outCoord: stop.outCoord,
      outIsNpc: Boolean(stop.hasOutNpc),
      outNpcLabel: stop.outNpcLabel || "",
      outScrollLabel,
      isStart: stop.isStart,
      isDest: stop.isDest,
    };

    activeMapViewer = new MapCanvasViewer({
      canvas: $("#mapCanvas"),
      frame: $("#canvasFrame"),
      infoBar: $("#spawnInfoBar"),
      mapObj: { id: nd.id, mobs: [] },
      detail,
      mobColorMap: new Map(),
      routeContext,
      portalOnly: true,
    });

    // Render clean portal / transit-NPC summary list (NPC/Exit & Entry pinned first, NO monsters!)
    const pSlot = $("#routeModalPortalList");
    if (pSlot && ((detail.p && detail.p.length) || stop.hasOutNpc)) {
      const cls = _classifyRoutePortals(detail, routeContext);
      const sortedIdx = (detail.p || [])
        .map((p, idx) => ({ p, idx, role: cls.roles[idx] }))
        .filter((x) => x.role !== "other" || (x.p[3] !== 999999999 && x.p[3] !== nd.id))
        .sort((a, b) => {
          const rk = { exit: 0, entry: 1, other: 2 };
          return rk[a.role] - rk[b.role] || a.p[0] - b.p[0];
        });
      const rows = [];
      if (stop.hasOutNpc && stop.outCoord) {
        rows.push(`
          <tr style="background:#faf5ff">
            <td><span class="badge" style="background:#f3e8ff;color:#6b21a8;border:1px solid #c084fc">🟣 乘车/传送点</span></td>
            <td style="font-weight:800;color:#581c87">${esc(stop.outNpcLabel)}${nextNode ? " → " + esc(nextNode.mn) : ""}</td>
            <td style="color:#64748b;white-space:nowrap">(${stop.outCoord[0]}, ${stop.outCoord[1]})</td>
          </tr>
        `);
      }
      for (const { p, role } of sortedIdx) {
        const badge = role === "exit"
          ? `<span class="badge" style="background:#ffedd5;color:#c2410c;border:1px solid #fb923c">🟠 本步出口</span>`
          : role === "entry"
            ? `<span class="badge" style="background:#d1fae5;color:#065f46;border:1px solid #34d399">🟢 本步入口</span>`
            : `<span class="badge b-reg" style="opacity:0.7">其他传送门</span>`;
        const tNode = navNodes.get(p[3]);
        const destNm = p[5] || (tNode ? tNode.mn : (role === "exit" && nextNode ? nextNode.mn : "特殊光门"));
        rows.push(`
          <tr style="${role === "other" ? "opacity:0.65" : "background:#fffbeb"}">
            <td>${badge}</td>
            <td style="font-weight:700;color:#0f172a">${esc(destNm)}</td>
            <td style="color:#64748b;white-space:nowrap">(${p[0]}, ${p[1]})</td>
          </tr>
        `);
      }
      if (rows.length) {
        pSlot.innerHTML = `
          <div class="section-box">
            <div class="sec-head"><div class="sec-title">🚪 本图导航点位与传送门 (${rows.length})</div></div>
            <div class="boss-table-wrap">
              <table class="detail-table">
                <thead><tr><th>路线标记</th><th>目标 / 去向</th><th>坐标</th></tr></thead>
                <tbody>${rows.join("")}</tbody>
              </table>
            </div>
          </div>
        `;
      }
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
        const meta = MOB_SKILL_META[sid] || { name: "特殊技能", danger: false };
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

    // Revive / Phase Chain (exclude self-loops like 9400335)
    let chainHtml = "";
    const prevs = (m.rvp || []).filter((id) => id !== m.id).map((id) => mobById.get(id)).filter(Boolean);
    const nexts = (m.rv || []).filter((id) => id !== m.id).map((id) => mobById.get(id)).filter(Boolean);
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
      const eventOnlyBossNav = (!m.mc && m.b) ? getBossNavDestForMob(m) : null;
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
          <div class="sec-head">
            <div class="sec-title">🗺️ 刷怪出没地图 (${m.maps.length} 张 · 点击直接高亮该怪点位)</div>
            ${eventOnlyBossNav ? `<button type="button" class="route-cta-btn" data-route-to="${eventOnlyBossNav.mapId}">🧭 导航前往「${esc(eventOnlyBossNav.label)}」</button>` : ""}
          </div>
          <div class="boss-table-wrap">
            <table class="detail-table">
              <thead><tr><th>地图名称</th><th>该怪点数</th><th>倍率</th><th>操作</th></tr></thead>
              <tbody>${mRows}</tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      const bossNav = getBossNavDestForMob(m);
      mapsHtml = `
        <div class="section-box">
          <div class="sec-head">
            <div class="sec-title">🗺️ ${bossNav ? "BOSS 所在房间导航" : "刷怪出没地图"}</div>
            ${bossNav ? `<button type="button" class="route-cta-btn" data-route-to="${bossNav.mapId}">🧭 导航前往「${esc(bossNav.label)}」</button>` : ""}
          </div>
          <div style="font-size:12.5px;color:#64748b">${bossNav
            ? `BOSS 房无需刷怪点位图，点击右上角即可直接规划全服传送门与跨区导航路线前往 <b>${esc(bossNav.label)}</b>。`
            : `该怪物未在野外常规地图固定刷新（通常为远征/副本召唤、BOSS 变身阶段或活动专属怪物）。`}</div>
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

      if (q && !matchesSearchQuery(item._search, q)) continue;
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

  let questRenderSeq = 0;

  async function renderQuestsView() {
    const seq = ++questRenderSeq;
    const grid = $("#questsGrid");
    if (!questIndexData) {
      renderCrossHintBar(1);
      $("#questResultCount").textContent = "正在加载全服任务资料...";
      if (!grid.querySelector(".loading-box")) {
        grid.innerHTML = `<div class="loading-box" style="grid-column:1/-1"><div class="spinner"></div><div>正在加载任务列表与前置链索引...</div></div>`;
      }
      $("#questsMoreWrap").hidden = true;
      try {
        await ensureQuestIndex();
      } catch (err) {
        if (seq !== questRenderSeq) return;
        grid.innerHTML = `<div class="empty">任务索引加载失败：${esc(err.message)}</div>`;
        return;
      }
      if (seq !== questRenderSeq || state.tab !== "quests") return;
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
      if (q.ms > 0) rewParts.push(`金币 ${fmtNum(q.ms)}`);
      else if (q.ms < 0) rewParts.push(`需花费金币 ${fmtNum(-q.ms)}`);
      if (q.po) rewParts.push(`人气 ${q.po > 0 ? "+" + q.po : q.po}`);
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
  let questModalOpenSeq = 0;

  async function openQuestModal(questId) {
    const startSeq = ++questModalOpenSeq;
    try {
      await ensureQuestIndex();
    } catch {
      return;
    }
    if (startSeq !== questModalOpenSeq) return;
    const q = questById.get(Number(questId));
    if (!q) return;

    closeAllModals(false);
    const reqSeq = ++questModalOpenSeq;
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
      if (reqSeq !== questModalOpenSeq) return;
      body.innerHTML = `<div class="empty">任务详情加载失败：${esc(err.message)}</div>`;
      return;
    }
    if (reqSeq !== questModalOpenSeq) return;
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
    const startNavOk = Boolean(det.sm_id && det.sm_nav === 1 && (!navGraphData || navNodes.has(det.sm_id)));
    const startMapBtn = det.sm_id
      ? [
          mapById.has(det.sm_id) ? `<button type="button" class="mini-map-link" data-jump-map="${det.sm_id}">🗺️ 看点位</button>` : "",
          startNavOk ? `<button type="button" class="route-cta-btn" data-route-to="${det.sm_id}">🧭 怎么去</button>` : "",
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
      const vmChips = det.vmaps.map(([mid, lbl, vNav]) => {
        const hasHunt = mapById.has(mid);
        const canNav = vNav === 1 || (navGraphData && navNodes.has(mid));
        if (hasHunt && canNav) {
          return `<span class="q-vmap-pair"><button type="button" class="mini-map-link" data-jump-map="${mid}">🗺️ ${esc(lbl)}</button><button type="button" class="route-cta-btn" data-route-to="${mid}">🧭 怎么去</button></span>`;
        }
        if (hasHunt) {
          return `<button type="button" class="mini-map-link" data-jump-map="${mid}">🗺️ 前往：${esc(lbl)} →</button>`;
        }
        if (canNav) {
          return `<button type="button" class="route-cta-btn" data-route-to="${mid}">🧭 前往：${esc(lbl)}</button>`;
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
    const sameEndNpc = !q.en || q.en === q.sn;
    const endMapName = q.em || (sameEndNpc ? q.sm : "");
    const endMapId = det.em_id || (sameEndNpc ? det.sm_id : 0);
    const endNavFlag = det.em_id ? det.em_nav : (sameEndNpc ? det.sm_nav : 0);
    const endNavOk = Boolean(endMapId && endNavFlag === 1 && (!navGraphData || navNodes.has(endMapId)));
    const endMapBtn = endMapId
      ? [
          mapById.has(endMapId) ? `<button type="button" class="mini-map-link" data-jump-map="${endMapId}">🗺️ 看点位</button>` : "",
          endNavOk ? `<button type="button" class="route-cta-btn" data-route-to="${endMapId}">🧭 怎么去</button>` : "",
        ].filter(Boolean).join(" ")
      : "";
    const movedTurnIn = Boolean(
      (q.en && q.en !== q.sn) || (endMapId && det.sm_id && endMapId !== det.sm_id)
    );
    const endDesc = endNpcName
      ? (movedTurnIn
        ? `前往 <b>${esc(endMapName || "指定地图")}</b> 找 <b>${esc(endNpcName)}</b> 交付任务`
        : `返回 <b>${esc(endMapName || "原地")}</b> 找 <b>${esc(endNpcName)}</b> 交付任务`)
      : `完成目标后自动结算或与当前 NPC 对话完成`;

    const rew = det.rew || {};
    const rewPills = [];
    if (rew.exp) rewPills.push(`<span class="badge b-score">⭐ 基础经验 ${fmtNum(rew.exp)}</span>`);
    if (rew.meso > 0) rewPills.push(`<span class="badge b-boss">💰 金币 ${fmtNum(rew.meso)}</span>`);
    else if (rew.meso < 0) rewPills.push(`<span class="badge b-danger">💸 需花费金币 ${fmtNum(-rew.meso)}</span>`);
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

  // ==================== TAB 5: ROUTE PLANNER, W-WORLDMAP OVERVIEW & GEO TRANSIT ====================
  let lastRenderedRouteKey = "";

  async function ensureWorldMapIndex() {
    if (wmIndexData) return wmIndexData;
    if (!wmIndexPromise) {
      wmIndexPromise = fetch(`data/worldmaps/wm_index.json${BUILD_VER_QS}`)
        .then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        })
        .then((d) => {
          wmIndexData = d;
          return wmIndexData;
        })
        .catch(() => {
          wmIndexPromise = null;
          return null;
        });
    }
    return wmIndexPromise;
  }

  async function ensureNavGraph() {
    // Warm W-WorldMap coordinate index in parallel
    ensureWorldMapIndex();
    if (navGraphData) return navGraphData;
    if (!navGraphPromise) {
      navGraphPromise = fetch(`data/nav_graph.json${BUILD_VER_QS}`)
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
            const [id, rIdx, sn, mn, flags, ck, mmIdx] = n;
            const regKey = regKeys[rIdx] || "unknown";
            const regCn = regLabels[regKey] || regKey;
            const obj = {
              id,
              reg: regKey,
              regCn,
              sn: sn || "",
              mn: mn || "未知地图",
              isTown: Boolean(flags & 1),
              hasMobs: Boolean(flags & 2),
              isHub: Boolean(flags & 4),
              isHidden: Boolean(flags & 8),
              isBossRoom: Boolean(flags & 16),
              ck: ck != null ? ck : -1,
              mmIdx: mmIdx != null ? mmIdx : -1,
              _search: `${mn} ${sn} ${getScopedRegionSearch(regKey, regCn, id)}${expandMapAliases(sn, mn, id)}`.toLowerCase(),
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
            const [u, v, kind, li, cost, ni, inLi, sx, sy, tx, ty, npcLi] = e;
            const arr = navAdj.get(u);
            if (arr) {
              arr.push({
                to: v,
                kind,
                label: li >= 0 ? labels[li] : "",
                cost,
                note: ni >= 0 ? notes[ni] : "",
                inLabel: inLi != null && inLi >= 0 ? labels[inLi] : "",
                sx: sx != null ? sx : null,
                sy: sy != null ? sy : null,
                tx: tx != null ? tx : null,
                ty: ty != null ? ty : null,
                npcTag: npcLi != null && npcLi >= 0 ? labels[npcLi] : "",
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

  function formatCommittedRouteLabel(n) {
    if (!n) return "";
    return n.sn && n.sn !== n.mn ? `${n.mn} (${n.sn})` : n.mn;
  }

  function syncRouteTargetButtons() {
    $$("#routeModeGroup .rm-btn").forEach((b) => b.classList.toggle("active", b.dataset.rmode === state.routeMode));
    $$(".rt-btn, .wm-mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.rtarget === state.routePickTarget));
    updateWmIdleHoverTip();
  }

  function revertUncommittedRouteInputs() {
    const fi = $("#routeFromInput");
    const ti = $("#routeToInput");
    if (fi && fi.value !== (fi.dataset.committed || "")) fi.value = fi.dataset.committed || "";
    if (ti && ti.value !== (ti.dataset.committed || "")) ti.value = ti.dataset.committed || "";
  }

  function syncRouteInputsFromState() {
    const fi = $("#routeFromInput");
    const ti = $("#routeToInput");
    const active = document.activeElement;
    if (fi && state.routeFromId != null && navNodes.has(state.routeFromId)) {
      const lbl = formatCommittedRouteLabel(navNodes.get(state.routeFromId));
      const userTyping = active === fi && fi.value !== (fi.dataset.committed || "");
      fi.dataset.committed = lbl;
      if (!userTyping) fi.value = lbl;
    } else if (fi) {
      const userTyping = active === fi && fi.value !== (fi.dataset.committed || "");
      fi.dataset.committed = "";
      if (!userTyping) fi.value = "";
    }
    if (ti && state.routeToId != null && navNodes.has(state.routeToId)) {
      const lbl = formatCommittedRouteLabel(navNodes.get(state.routeToId));
      const userTyping = active === ti && ti.value !== (ti.dataset.committed || "");
      ti.dataset.committed = lbl;
      if (!userTyping) ti.value = lbl;
    } else if (ti) {
      const userTyping = active === ti && ti.value !== (ti.dataset.committed || "");
      ti.dataset.committed = "";
      if (!userTyping) ti.value = "";
    }
    syncRouteTargetButtons();
    renderQuickHubChips();
  }

  // Clean Map & Town-only route dropdown (zero monster clutter)
  function renderRouteDropdown(which, rawQuery) {
    const drop = $(which === "from" ? "#routeFromDrop" : "#routeToDrop");
    if (!drop) return;
    if (!navGraphData) {
      drop.innerHTML = `<div class="route-opt-empty">正在加载全服地图索引...</div>`;
      drop.hidden = false;
      return;
    }
    const q = (rawQuery || "").trim().toLowerCase();
    const rows = [];

    if (!q) {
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
      const mapMatches = [];
      for (const nd of navSearchList) {
        if (matchesSearchQuery(nd._search, q)) mapMatches.push(nd);
      }
      mapMatches.sort((a, b) => {
        const ae = a.mn.toLowerCase() === q ? 1 : 0;
        const be = b.mn.toLowerCase() === q ? 1 : 0;
        if (be !== ae) return be - ae;
        const as = a.mn.toLowerCase().startsWith(q) ? 1 : 0;
        const bs = b.mn.toLowerCase().startsWith(q) ? 1 : 0;
        if (bs !== as) return bs - as;
        return (b.isHub ? 1 : 0) - (a.isHub ? 1 : 0) || (b.isTown ? 1 : 0) - (a.isTown ? 1 : 0);
      });

      for (const nd of mapMatches.slice(0, 36)) {
        const ico = nd.isBossRoom ? "👑" : nd.isHidden ? "🔒" : nd.isTown ? "🏙️" : nd.hasMobs ? "⚔️" : "🛡️";
        const typeSuffix = nd.isBossRoom ? " · BOSS房" : nd.isHidden ? " · 隐藏/安全区" : (!nd.hasMobs && !nd.isTown ? " · 安全区/过道" : "");
        rows.push(`
          <button type="button" class="route-opt" data-rpick="${which}" data-rmap="${nd.id}">
            <span class="route-opt-main">
              <span>${ico}</span>
              <span class="route-opt-name">${esc(nd.mn)}</span>
            </span>
            <span class="route-opt-sub">${esc((nd.sn || nd.regCn) + typeSuffix)}</span>
          </button>
        `);
      }
    }

    if (rows.length) {
      drop.innerHTML = rows.join("");
      drop.hidden = false;
    } else {
      drop.innerHTML = `<div style="padding:10px;font-size:12.5px;color:#64748b;text-align:center">未找到匹配地图，试试输入城镇或地图名称</div>`;
      drop.hidden = false;
    }
  }

  function closeRouteDropdowns() {
    const fd = $("#routeFromDrop");
    const td = $("#routeToDrop");
    if (fd) fd.hidden = true;
    if (td) td.hidden = true;
  }

  // ==================== INTERACTIVE 'W' WORLDMAP POINT-PICKER & ROUTE LINE OVERVIEW ====================
  const WM_POPULAR_KEYS = [
    ["WorldMap", "🌍 全服总图"],
    ["WorldMap010", "金银岛"],
    ["WorldMap012", "林中迷宫"],
    ["WorldMap020", "天空/雪域"],
    ["WorldMap022", "狮子王之城"],
    ["WorldMap030", "玩具城"],
    ["WorldMap050", "神木村"],
    ["WorldMap080", "时间神殿"],
    ["WorldMap100", "赫里希安"],
    ["WorldMap101", "暴君城堡"],
    ["WorldMap141", "新叶城"],
    ["WorldMap090", "日本"],
    ["WorldMap013", "新加坡"],
  ];

  const WM_SELECT_GROUPS = [
    { label: "🌍 全服总览", keys: ["WorldMap", "WorldMap000"] },
    { label: "🏝️ 金银岛及周边", keys: ["WorldMap010", "WorldMap011", "WorldMap012", "WorldMap017", "WorldMap018"] },
    { label: "❄️ 神秘岛 · 雪域 · 狮子王之城", keys: ["WorldMap020", "WorldMap021", "WorldMap022", "WorldMap040"] },
    { label: "⏰ 时间湖 · 神木村 · 武陵 · 沙漠 · 神殿", keys: ["WorldMap030", "WorldMap031", "WorldMap032", "WorldMap050", "WorldMap051", "WorldMap060", "WorldMap070", "WorldMap080"] },
    { label: "✈️ 海外 · 次元世界 · 特色区域", keys: ["WorldMap100", "WorldMap101", "WorldMap110", "WorldMap141", "WorldMap142", "WorldMap013", "WorldMap014", "WorldMap015", "WorldMap016", "WorldMap090", "WorldMap091", "WorldMap092", "WorldMap093", "WorldMap094", "WorldMap143", "WorldMap140"] },
  ];

  function updateWmIdleHoverTip(customMsg = null) {
    const tip = $("#wmHoverTip");
    if (!tip) return;
    if (customMsg) {
      tip.textContent = customMsg;
      return;
    }
    const modeTxt = state.routePickTarget === "from" ? "🟢 起点" : "🔴 终点";
    const meta = wmIndexData && wmIndexData.maps && wmIndexData.maps[activeWmIdx];
    const hasParent = Boolean(meta && meta[4] >= 0);
    const isDesktop = window.innerWidth >= 720;
    tip.textContent = `当前点击圆点设为【${modeTxt}】· 点击子区域可钻取细化地图${hasParent && isDesktop ? " · 右键返回上级" : ""}`;
  }

  function closeWmSpotPopover() {
    const pop = $("#wmSpotPopover");
    const mask = $("#wmSheetMask");
    if (pop) {
      pop.hidden = true;
      pop.innerHTML = "";
    }
    if (mask) mask.hidden = true;
    if (!document.querySelector(".modal-mask.open")) {
      document.body.style.overflow = "";
    }
  }

  function applyWmZoomTransform() {
    const layer = $("#wmZoomLayer");
    const stage = $("#wmCanvasStage");
    const resetBtn = $("#wmZoomResetBtn");
    wmZoom = Math.max(1, Math.min(3.2, wmZoom));
    if (wmZoom <= 1.01) {
      wmZoom = 1;
      wmPanX = 0;
      wmPanY = 0;
    } else {
      const minX = wmStageW * (1 - wmZoom);
      const minY = wmStageH * (1 - wmZoom);
      wmPanX = Math.min(0, Math.max(minX, wmPanX));
      wmPanY = Math.min(0, Math.max(minY, wmPanY));
    }
    if (layer) {
      layer.style.transform = wmZoom === 1
        ? "translate3d(0, 0, 0) scale(1)"
        : `translate3d(${wmPanX.toFixed(1)}px, ${wmPanY.toFixed(1)}px, 0) scale(${wmZoom.toFixed(3)})`;
    }
    if (stage) stage.classList.toggle("is-zoomed", wmZoom > 1);
    if (resetBtn) {
      resetBtn.hidden = wmZoom <= 1;
      if (wmZoom > 1) resetBtn.textContent = `${Math.round(wmZoom * 100)}% 复原`;
    }
  }

  function zoomWmAt(factor, focalX = null, focalY = null) {
    const oldZ = wmZoom;
    const newZ = Math.max(1, Math.min(3.2, oldZ * factor));
    const cx = focalX != null ? focalX : wmStageW / 2;
    const cy = focalY != null ? focalY : wmStageH / 2;
    wmPanX = cx - (cx - wmPanX) * (newZ / oldZ);
    wmPanY = cy - (cy - wmPanY) * (newZ / oldZ);
    wmZoom = newZ;
    applyWmZoomTransform();
  }

  function resetWmZoom() {
    wmZoom = 1;
    wmPanX = 0;
    wmPanY = 0;
    applyWmZoomTransform();
  }

  function renderWmSidePanel() {
    const listEl = $("#wmSideSpotList");
    const titleEl = $("#wmSideTitle");
    const filterIn = $("#wmSpotFilterInput");
    if (!listEl || !wmIndexData || !wmIndexData.maps) return;
    const meta = wmIndexData.maps[activeWmIdx];
    const q = (filterIn ? filterIn.value : "").trim().toLowerCase();

    // Collect deduplicated navigable maps present on this WorldMap (preserving spot coordinate mapping)
    const entries = [];
    const seen = new Set();
    for (let i = 0; i < wmRenderedSpots.length; i++) {
      const sp = wmRenderedSpots[i];
      for (let j = 0; j < sp.mids.length; j++) {
        const mid = sp.mids[j];
        if (seen.has(mid)) continue;
        const nd = navNodes.get(mid);
        if (!nd) continue;
        seen.add(mid);
        if (q && !matchesSearchQuery(nd._search, q)) continue;
        entries.push({ nd, spIdx: i });
      }
    }

    if (titleEl) {
      titleEl.innerHTML = `<span>📍 ${esc(meta ? meta[1] : "本图点位")}</span><span style="color:#94a3b8;font-size:11px">${entries.length} 图</span>`;
    }

    // Include drill-down sub-regions at the top when not filtering (essential for hub-only maps like WorldMap090!)
    const drillRows = (!q && wmRenderedLinks.length)
      ? wmRenderedLinks.map((lk) => `
          <button type="button" class="wm-pop-drill-btn" data-wm-goto="${lk.targetIdx}">🔍 进入「${esc(lk.label)}」细化大地图 →</button>
        `).join("")
      : "";

    if (!entries.length && !drillRows) {
      listEl.innerHTML = `<div class="wm-side-empty">${q ? "未筛选到匹配地图" : "当前大地图暂无直达点位"}</div>`;
      return;
    }

    const mapRows = entries.map(({ nd, spIdx }) => {
      const isFrom = state.routeFromId === nd.id;
      const isTo = state.routeToId === nd.id;
      const ico = nd.isBossRoom ? "👑" : nd.isHidden ? "🔒" : nd.isTown ? "🏙️" : (nd.hasMobs ? "⚔️" : "🛡️");
      const sub = (nd.sn && nd.sn !== nd.mn ? nd.sn : nd.regCn) + (isFrom ? " · 起点" : isTo ? " · 终点" : "");
      return `
        <div class="wm-side-row${isFrom ? " is-from" : isTo ? " is-to" : ""}" data-wm-side-spot="${spIdx}" data-wm-side-map="${nd.id}">
          <div class="wm-side-info">
            <div class="wm-side-nm">${ico} ${esc(nd.mn)}</div>
            <div class="wm-side-sn">${esc(sub)}</div>
          </div>
          <div class="wm-side-btns">
            <button type="button" class="wm-pop-set-btn start" data-wm-pick="from" data-wm-map="${nd.id}">起</button>
            <button type="button" class="wm-pop-set-btn end" data-wm-pick="to" data-wm-map="${nd.id}">终</button>
          </div>
        </div>
      `;
    }).join("");

    listEl.innerHTML = `${drillRows ? `<div style="display:flex;flex-direction:column;gap:4px;margin-bottom:5px">${drillRows}</div>` : ""}${mapRows}`;
  }

  function populateWmRegionSelect() {
    const sel = $("#wmRegionSelect");
    if (!sel || !wmIndexData || !wmIndexData.maps || wmRegionSelectReady) return;
    const keyToIdx = new Map();
    wmIndexData.maps.forEach((m, idx) => keyToIdx.set(m[0], idx));
    const used = new Set();
    const groupsHtml = [];

    for (const grp of WM_SELECT_GROUPS) {
      const opts = [];
      for (const k of grp.keys) {
        const idx = keyToIdx.get(k);
        if (idx == null) continue;
        used.add(idx);
        const m = wmIndexData.maps[idx];
        const sc = (wmIndexData.spots && wmIndexData.spots[idx]) ? wmIndexData.spots[idx].length : 0;
        opts.push(`<option value="${idx}">${esc(m[1])}${sc ? ` (${sc}点)` : ""}</option>`);
      }
      if (opts.length) {
        groupsHtml.push(`<optgroup label="${esc(grp.label)}">${opts.join("")}</optgroup>`);
      }
    }
    // Any remaining WorldMaps not in predefined groups
    const extraOpts = [];
    wmIndexData.maps.forEach((m, idx) => {
      if (!used.has(idx)) {
        extraOpts.push(`<option value="${idx}">${esc(m[1])}</option>`);
      }
    });
    if (extraOpts.length) {
      groupsHtml.push(`<optgroup label="其他大地图">${extraOpts.join("")}</optgroup>`);
    }
    sel.innerHTML = groupsHtml.join("");
    wmRegionSelectReady = true;
  }

  function computeWmRouteOverlay(stops) {
    wmRoutePointsByIdx = new Map();
    wmRouteOrder = [];
    if (!wmIndexData || !wmIndexData.maps || !stops || !stops.length) return;

    const detailMap = wmIndexData.detail || {};
    const masterMap = wmIndexData.master || {};
    const mapsMeta = wmIndexData.maps;

    const hasTransitBetween = (fromStopIdx, toStopIdx) => {
      for (let k = fromStopIdx + 1; k <= toStopIdx; k++) {
        const s = stops[k];
        if (s && s.prevEdge && s.prevEdge.kind >= 3) return true;
      }
      return false;
    };

    // Walk parent chain up to top-level regional WorldMap directly under Master (idx 0)
    const getTopRegionRoot = (wmIdx) => {
      let cur = wmIdx;
      let guard = 0;
      while (cur > 0 && guard++ < 8) {
        const p = mapsMeta[cur] ? mapsMeta[cur][4] : -1;
        if (p == null || p <= 0) break;
        cur = p;
      }
      return cur;
    };

    // 1. Per-regional WorldMap polyline points
    const regOrder = [];
    const topRegionRoots = new Set();
    for (let i = 0; i < stops.length; i++) {
      const st = stops[i];
      const hit = detailMap[String(st.mapId)];
      if (!hit) continue;
      const [wmIdx, px, py] = hit;
      topRegionRoots.add(getTopRegionRoot(wmIdx));
      if (!wmRoutePointsByIdx.has(wmIdx)) {
        wmRoutePointsByIdx.set(wmIdx, []);
        regOrder.push(wmIdx);
      }
      const arr = wmRoutePointsByIdx.get(wmIdx);
      const nd = navNodes.get(st.mapId);
      const prev = arr[arr.length - 1];
      const isTransitFromPrev = prev
        ? hasTransitBetween(prev.endStopIdx, i)
        : Boolean(st.prevEdge && st.prevEdge.kind >= 3);
      if (prev && prev.px === px && prev.py === py) {
        prev.endStopIdx = i;
        prev.isDest = prev.isDest || st.isDest;
        if (st.isDest) prev.destName = nd ? nd.mn : prev.name;
      } else {
        arr.push({
          px, py,
          stopIdx: i,
          endStopIdx: i,
          mapId: st.mapId,
          name: nd ? nd.mn : "未知地图",
          destName: st.isDest ? (nd ? nd.mn : "未知地图") : "",
          isStart: st.isStart,
          isDest: st.isDest,
          isTransit: isTransitFromPrev,
        });
      }
    }

    // 2. Master WorldMap ('WorldMap', idx 0) points for cross-region overview
    const masterPts = [];
    const masterRegionRoots = new Set();
    for (let i = 0; i < stops.length; i++) {
      const st = stops[i];
      const hit = masterMap[String(st.mapId)];
      if (!hit) continue;
      const [px, py] = hit;
      const detHit = detailMap[String(st.mapId)];
      if (detHit) masterRegionRoots.add(getTopRegionRoot(detHit[0]));
      const nd = navNodes.get(st.mapId);
      const prev = masterPts[masterPts.length - 1];
      const isTransitFromPrev = prev
        ? hasTransitBetween(prev.endStopIdx, i)
        : Boolean(st.prevEdge && st.prevEdge.kind >= 3);
      if (prev && prev.px === px && prev.py === py) {
        prev.endStopIdx = i;
        prev.isDest = prev.isDest || st.isDest;
        if (st.isDest) prev.destName = nd ? nd.mn : prev.name;
      } else {
        masterPts.push({
          px, py,
          stopIdx: i,
          endStopIdx: i,
          mapId: st.mapId,
          name: nd ? nd.mn : "未知地图",
          destName: st.isDest ? (nd ? nd.mn : "未知地图") : "",
          isStart: st.isStart,
          isDest: st.isDest,
          isTransit: isTransitFromPrev,
        });
      }
    }

    const masterMeta = wmIndexData.maps[0];
    const isMultiRegion = topRegionRoots.size >= 2 && masterRegionRoots.size >= 2;
    if (isMultiRegion && masterMeta && masterMeta[0] === "WorldMap" && masterPts.length >= 2) {
      wmRoutePointsByIdx.set(0, masterPts);
      wmRouteOrder.push(0);
    }
    for (const idx of regOrder) {
      wmRouteOrder.push(idx);
    }
  }

  function renderWmBrowserControls() {
    const card = $("#wmPickerCard");
    if (!card || !wmIndexData || !wmIndexData.maps) return;
    card.hidden = false;
    populateWmRegionSelect();

    const mapsMeta = wmIndexData.maps;
    if (activeWmIdx < 0 || activeWmIdx >= mapsMeta.length) activeWmIdx = 0;
    const curMeta = mapsMeta[activeWmIdx];

    const sel = $("#wmRegionSelect");
    if (sel) sel.value = String(activeWmIdx);

    const backBtn = $("#wmBackBtn");
    if (backBtn) {
      const parentIdx = curMeta[4] != null ? curMeta[4] : -1;
      if (parentIdx >= 0 && mapsMeta[parentIdx]) {
        backBtn.hidden = false;
        backBtn.dataset.wmGoto = String(parentIdx);
        backBtn.textContent = `↩ 返回 ${mapsMeta[parentIdx][1]}`;
      } else {
        backBtn.hidden = true;
      }
    }

    const tabsEl = $("#wmRouteTabs");
    if (tabsEl) {
      const parts = [];
      const routeIdxSet = new Set(wmRouteOrder);
      if (wmRouteOrder.length) {
        for (const rIdx of wmRouteOrder) {
          const rm = mapsMeta[rIdx];
          if (!rm) continue;
          const lbl = rIdx === 0 ? "📍 全服路线总览" : `📍 ${rm[1]}`;
          parts.push(`<button type="button" class="wm-tab-btn is-route-tab${rIdx === activeWmIdx ? " active" : ""}" data-wm-goto="${rIdx}">${esc(lbl)}</button>`);
        }
        parts.push(`<span class="wm-tab-divider" aria-hidden="true"></span>`);
      }

      const keyToIdx = new Map();
      mapsMeta.forEach((m, idx) => keyToIdx.set(m[0], idx));
      for (const [key, shortName] of WM_POPULAR_KEYS) {
        const idx = keyToIdx.get(key);
        if (idx == null || routeIdxSet.has(idx)) continue;
        parts.push(`<button type="button" class="wm-tab-btn${idx === activeWmIdx ? " active" : ""}" data-wm-goto="${idx}">${esc(shortName)}</button>`);
      }
      tabsEl.innerHTML = parts.join("");
    }
  }

  function _drawArrowAt(ctx, x1, y1, x2, y2, col) {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (dist < 24) return;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const sz = 7.5;
    ctx.save();
    ctx.fillStyle = col;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(ang) * sz * 0.7, my + Math.sin(ang) * sz * 0.7);
    ctx.lineTo(mx - Math.cos(ang - 0.55) * sz, my - Math.sin(ang - 0.55) * sz);
    ctx.lineTo(mx - Math.cos(ang + 0.55) * sz, my - Math.sin(ang + 0.55) * sz);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function _findDrillLinkForSpot(px, py, links) {
    if (!links || !links.length) return null;
    let best = null;
    let bestArea = Infinity;
    for (const lk of links) {
      const [lx, ly, lw, lh, targetIdx, label] = lk;
      if (px >= lx && px <= lx + lw && py >= ly && py <= ly + lh) {
        const area = lw * lh;
        if (area < bestArea) {
          bestArea = area;
          best = { targetIdx, label };
        }
      }
    }
    return best;
  }

  function _spotDisplayName(spot) {
    if (spot.title) return spot.title;
    const primary = spot.mids && spot.mids.length ? navNodes.get(spot.mids[0]) : null;
    return primary ? primary.mn : "地图点位";
  }

  function _getSingleEndpointPosOnWm(mapId, wmIdx) {
    if (mapId == null || !wmIndexData) return null;
    const key = String(mapId);
    if (wmIdx === 0) {
      const m = (wmIndexData.master || {})[key];
      return m ? [m[0], m[1]] : null;
    }
    const d = (wmIndexData.detail || {})[key];
    if (d && d[0] === wmIdx) return [d[1], d[2]];
    // Also check if mapId sits inside one of this WorldMap's clickable spots
    const rawSpots = (wmIndexData.spots && wmIndexData.spots[wmIdx]) || [];
    for (const sp of rawSpots) {
      if (sp[3] && sp[3].includes(mapId)) return [sp[0], sp[1]];
    }
    return null;
  }

  function _getWmImgUrl(wmKey) {
    const rp = _rawPaths();
    return withVer(
      (rp && rp.worldmaps)
        ? `${rp.worldmaps}/${wmKey}.png`
        : `data/worldmaps/${wmKey}.webp`
    );
  }

  function _drawFastWmPill(ctx, cx, cy, text, bgFill, strokeCol, textCol, fontPx, cssW, cssH) {
    if (!text) return;
    ctx.save();
    ctx.font = `800 ${fontPx}px -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`;
    const padX = fontPx <= 10.5 ? 6 : 8;
    const h = fontPx + 8;
    const tw = ctx.measureText(text).width;
    const w = Math.ceil(tw + padX * 2);
    const x = Math.max(4, Math.min(cssW - w - 4, Math.round(cx - w / 2)));
    const y = Math.max(4, Math.min(cssH - h - 4, Math.round(cy - h / 2)));
    const r = Math.min(7, h / 2);

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fillStyle = bgFill;
    ctx.fill();
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = textCol;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  const wmPrefetchedKeys = new Set();
  function prefetchNeighborWorldMaps(wmIdx) {
    if (!wmIndexData || !wmIndexData.maps) return;
    const meta = wmIndexData.maps[wmIdx];
    if (!meta) return;
    const neighborIdxs = [];
    if (meta[4] != null && meta[4] >= 0) neighborIdxs.push(meta[4]);
    const links = (wmIndexData.links && wmIndexData.links[wmIdx]) || [];
    for (const lk of links) {
      if (lk[4] != null && !neighborIdxs.includes(lk[4])) neighborIdxs.push(lk[4]);
    }
    const run = () => {
      for (const nIdx of neighborIdxs) {
        const nm = wmIndexData.maps[nIdx];
        if (!nm || wmPrefetchedKeys.has(nm[0])) continue;
        wmPrefetchedKeys.add(nm[0]);
        loadImageCached(_getWmImgUrl(nm[0]));
      }
    };
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(run, { timeout: 1200 });
    } else {
      setTimeout(run, 180);
    }
  }

  function updateWmBgImage(wmKey, forceRetry = false) {
    const bgImg = $("#wmBgImg");
    const statusEl = $("#wmImgStatus");
    if (!bgImg) return;
    const baseUrl = _getWmImgUrl(wmKey);
    const reqUrl = forceRetry ? `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}t=${Date.now()}` : baseUrl;

    if (!forceRetry && wmCurrentImgUrl === baseUrl && bgImg.complete && bgImg.naturalWidth > 0) {
      bgImg.classList.remove("is-loading");
      if (statusEl) statusEl.hidden = true;
      return;
    }

    wmCurrentImgUrl = baseUrl;
    bgImg.dataset.wmKey = wmKey;
    bgImg.classList.add("is-loading");
    if (statusEl) {
      statusEl.hidden = false;
      statusEl.textContent = "⏳ 正在加载游戏大地图背景...";
    }

    bgImg.onload = () => {
      if (bgImg.dataset.wmKey !== wmKey) return;
      bgImg.classList.remove("is-loading");
      if (statusEl) statusEl.hidden = true;
      prefetchNeighborWorldMaps(activeWmIdx);
    };
    bgImg.onerror = () => {
      if (bgImg.dataset.wmKey !== wmKey) return;
      bgImg.classList.remove("is-loading");
      if (statusEl) {
        statusEl.hidden = false;
        statusEl.innerHTML = `<span>⚠️ 大地图背景暂未加载成功</span><button type="button" class="wm-img-retry-btn" data-wm-img-retry="${esc(wmKey)}">点击重试</button>`;
      }
    };
    bgImg.src = reqUrl;
    if (bgImg.complete && bgImg.naturalWidth > 0) {
      bgImg.classList.remove("is-loading");
      if (statusEl) statusEl.hidden = true;
      prefetchNeighborWorldMaps(activeWmIdx);
    }
  }

  function syncWmCanvasLayoutAndProject() {
    const canvas = $("#wmOverviewCanvas");
    const stage = $("#wmCanvasStage");
    if (!canvas || !stage || !wmIndexData || !wmIndexData.maps) return false;
    const meta = wmIndexData.maps[activeWmIdx];
    if (!meta) return false;

    const [_wmKey, _wmTitle, wmW, wmH] = meta;
    const cssW = Math.max(300, stage.clientWidth || 640);
    const cssH = Math.max(220, stage.clientHeight || Math.round((cssW * wmH) / wmW));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const needW = Math.round(cssW * dpr);
    const needH = Math.round(cssH * dpr);

    // Resize GPU backing store ONLY when actual CSS size changes (zero reallocation on hover!)
    if (canvas.width !== needW || canvas.height !== needH) {
      canvas.width = needW;
      canvas.height = needH;
    }
    wmStageW = cssW;
    wmStageH = cssH;

    const sx = cssW / wmW;
    const sy = cssH / wmH;

    const rawLinks = (wmIndexData.links && wmIndexData.links[activeWmIdx]) || [];
    wmRenderedLinks = rawLinks.map(([lx, ly, lw, lh, targetIdx, label]) => ({
      x: lx * sx, y: ly * sy, w: lw * sx, h: lh * sy,
      area: lw * lh,
      targetIdx, label,
    }));

    const routePtsRaw = wmRoutePointsByIdx.get(activeWmIdx) || [];
    wmProjectedRoute = routePtsRaw.map((p) => ({ ...p, x: p.px * sx, y: p.py * sy }));
    const routePosMap = new Map();
    for (let i = 0; i < wmProjectedRoute.length; i++) {
      const rpPt = wmProjectedRoute[i];
      routePosMap.set(`${rpPt.px},${rpPt.py}`, rpPt);
    }

    const rawSpots = (wmIndexData.spots && wmIndexData.spots[activeWmIdx]) || [];
    wmRenderedSpots = rawSpots.map((sp) => {
      const px = sp[0], py = sp[1], spType = sp[2], mids = sp[3] || [], title = sp[4] || "";
      const drillLink = _findDrillLinkForSpot(px, py, rawLinks);
      const routeStop = routePosMap.get(`${px},${py}`) || null;
      let hasMobs = false;
      let hasBossRoom = false;
      for (let j = 0; j < mids.length; j++) {
        const nd = navNodes.get(mids[j]);
        if (!nd) continue;
        if (nd.hasMobs) hasMobs = true;
        if (nd.isBossRoom) hasBossRoom = true;
      }
      return {
        px, py,
        x: px * sx,
        y: py * sy,
        type: spType,
        mids,
        title,
        drillLink,
        routeStop,
        hasMobs,
        hasBossRoom,
      };
    });
    return true;
  }

  function drawWmOverlayNow() {
    const canvas = $("#wmOverviewCanvas");
    if (!canvas || !wmIndexData || !wmIndexData.maps) return;
    const meta = wmIndexData.maps[activeWmIdx];
    if (!meta) return;

    const wmKey = meta[0];
    const wmW = meta[2];
    const wmH = meta[3];
    const isMaster = wmKey === "WorldMap";
    const cssW = wmStageW;
    const cssH = wmStageH;
    const dpr = canvas.width / Math.max(1, cssW);

    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Transparent vector overlay over hardware-accelerated #wmBgImg (no drawImage, <0.25ms per frame!)
    ctx.clearRect(0, 0, cssW, cssH);

    // 1. Highlight hovered MapLink drill-down region
    if (wmHoveredLink && !wmHoveredSpot) {
      const lk = wmHoveredLink;
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(lk.x, lk.y, lk.w, lk.h);
      ctx.strokeRect(lk.x, lk.y, lk.w, lk.h);
      ctx.setLineDash([]);
      ctx.restore();
      _drawFastWmPill(
        ctx,
        lk.x + lk.w / 2,
        Math.max(18, lk.y + 16),
        `🔍 点击进入「${lk.label}」大地图`,
        "rgba(2, 132, 199, 0.94)",
        "#bae6fd",
        "#ffffff",
        11.5,
        cssW,
        cssH
      );
    }

    // 2. Draw ALL clickable spots (towns / safe zones / hidden areas / hunting fields / BOSS rooms)
    const routePts = wmProjectedRoute;
    const hasRouteOnThisWm = routePts.length >= 2;
    for (let i = 0; i < wmRenderedSpots.length; i++) {
      const sp = wmRenderedSpots[i];
      const isTown = sp.type === 0 || sp.type === 3;
      const isHovered = wmHoveredSpot && wmHoveredSpot.px === sp.px && wmHoveredSpot.py === sp.py;
      const r = isHovered ? (isTown ? 7.2 : 6.0) : (isTown ? 5.6 : 4.2);

      ctx.globalAlpha = isHovered ? 1 : (hasRouteOnThisWm ? 0.65 : 0.92);

      if (isHovered) {
        ctx.fillStyle = "rgba(253, 224, 71, 0.38)";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r + 5.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (isTown) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, r + 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = sp.hasBossRoom ? "#a855f7" : (isTown ? "#0284c7" : (sp.hasMobs ? "#f59e0b" : "#e2e8f0"));
      ctx.strokeStyle = isHovered ? "#fde047" : (isTown ? "#ffffff" : "#0f172a");
      ctx.lineWidth = isHovered ? 2.4 : (isTown ? 2.0 : 1.7);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isTown) {
        ctx.fillStyle = "#e0f2fe";
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 3. Active Route polyline segments + arrowheads + intermediate waypoints
    if (hasRouteOnThisWm) {
      for (let i = 0; i < routePts.length - 1; i++) {
        const a = routePts[i], b = routePts[i + 1];
        const isJump = isMaster || b.isTransit;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(15, 23, 42, 0.88)";
        ctx.lineWidth = isJump ? 7.2 : 6.6;
        if (isJump) ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = isJump ? "#38bdf8" : "#fb923c";
        ctx.lineWidth = isJump ? 3.8 : 3.6;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        _drawArrowAt(ctx, a.x, a.y, b.x, b.y, isJump ? "#bae6fd" : "#fef08a");
      }

      for (let i = 1; i < routePts.length - 1; i++) {
        const p = routePts[i];
        ctx.fillStyle = "#facc15";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 4. Start (Green) & End (Rose-Red) Beacons
    let startPin = null;
    let endPin = null;
    if (routePts.length === 1) {
      const only = routePts[0];
      if (only.isStart && only.isDest) {
        startPin = { x: only.x, y: only.y, tag: `起/终 · ${only.name}` };
      } else if (only.isDest && !only.isStart) {
        endPin = { x: only.x, y: only.y, tag: `终 · ${only.destName || only.name}` };
      } else {
        startPin = { x: only.x, y: only.y, tag: only.isStart ? `起 · ${only.name}` : `入 · ${only.name}` };
      }
    } else if (routePts.length > 1) {
      const first = routePts[0];
      const last = routePts[routePts.length - 1];
      startPin = { x: first.x, y: first.y, tag: first.isStart ? `起 · ${first.name}` : `入 · ${first.name}` };
      endPin = { x: last.x, y: last.y, tag: last.isDest ? `终 · ${last.destName || last.name}` : `出 · ${last.name}` };
    } else {
      const sx = cssW / wmW;
      const sy = cssH / wmH;
      const sPos = _getSingleEndpointPosOnWm(state.routeFromId, activeWmIdx);
      const ePos = _getSingleEndpointPosOnWm(state.routeToId, activeWmIdx);
      if (sPos) {
        const sn = navNodes.get(state.routeFromId);
        startPin = { x: sPos[0] * sx, y: sPos[1] * sy, tag: `起 · ${sn ? sn.mn : ""}` };
      }
      if (ePos) {
        const en = navNodes.get(state.routeToId);
        endPin = { x: ePos[0] * sx, y: ePos[1] * sy, tag: `终 · ${en ? en.mn : ""}` };
      }
    }

    const closeEnds = Boolean(startPin && endPin && Math.hypot(startPin.x - endPin.x, startPin.y - endPin.y) < 110);
    if (startPin) {
      ctx.fillStyle = "rgba(16, 185, 129, 0.35)";
      ctx.beginPath(); ctx.arc(startPin.x, startPin.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#10b981";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(startPin.x, startPin.y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      _drawFastWmPill(ctx, startPin.x, closeEnds ? startPin.y + 21 : startPin.y - 21, startPin.tag, "rgba(6, 78, 59, 0.94)", "#34d399", "#ecfdf5", 11.5, cssW, cssH);
    }

    if (endPin) {
      ctx.fillStyle = "rgba(244, 63, 94, 0.38)";
      ctx.beginPath(); ctx.arc(endPin.x, endPin.y, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(endPin.x, endPin.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      _drawFastWmPill(ctx, endPin.x, endPin.y - 22, endPin.tag, "rgba(159, 18, 57, 0.95)", "#fda4af", "#fff1f2", 11.5, cssW, cssH);
    }

    // 5. Hovered Spot Crisp Tooltip on very top
    if (wmHoveredSpot) {
      const sp = wmHoveredSpot;
      const nm = _spotDisplayName(sp);
      const isAlreadyEndOrStart =
        (startPin && Math.hypot(sp.x - startPin.x, sp.y - startPin.y) < 10) ||
        (endPin && Math.hypot(sp.x - endPin.x, sp.y - endPin.y) < 10);
      const multiSuffix = sp.mids.length > 1 ? ` (含${sp.mids.length}图)` : "";
      const modeAction = (sp.mids.length > 1 || sp.drillLink || sp.routeStop)
        ? "点此选择"
        : (state.routePickTarget === "from" ? "点击设起点" : "点击设终点");
      const pillY = (isAlreadyEndOrStart || sp.y < 36) ? sp.y + 24 : sp.y - 24;
      _drawFastWmPill(
        ctx,
        sp.x,
        pillY,
        `📍 ${nm}${multiSuffix} · ${modeAction}`,
        "rgba(15, 23, 42, 0.95)",
        "#fde047",
        "#fef9c3",
        11.5,
        cssW,
        cssH
      );
    }

    ctx.restore();
  }

  function scheduleWmRedraw() {
    if (wmRafId) return;
    wmRafId = window.requestAnimationFrame(() => {
      wmRafId = 0;
      drawWmOverlayNow();
    });
  }

  function drawActiveWorldMapCanvas() {
    if (!wmIndexData || !wmIndexData.maps) return;
    const meta = wmIndexData.maps[activeWmIdx];
    if (!meta) return;
    updateWmBgImage(meta[0], false);
    if (syncWmCanvasLayoutAndProject()) {
      applyWmZoomTransform();
      drawWmOverlayNow();
      renderWmSidePanel();
    }
  }

  function _hitTestWmSpot(mx, my, radius = 16) {
    let best = null;
    let bestD = radius;
    for (let i = 0; i < wmRenderedSpots.length; i++) {
      const sp = wmRenderedSpots[i];
      const d = Math.hypot(sp.x - mx, sp.y - my);
      if (d < bestD) {
        bestD = d;
        best = sp;
      }
    }
    return best;
  }

  function _hitTestWmLink(mx, my) {
    let best = null;
    let bestArea = Infinity;
    for (let i = 0; i < wmRenderedLinks.length; i++) {
      const lk = wmRenderedLinks[i];
      if (mx >= lk.x && mx <= lk.x + lk.w && my >= lk.y && my <= lk.y + lk.h) {
        if (lk.area < bestArea) {
          bestArea = lk.area;
          best = lk;
        }
      }
    }
    return best;
  }

  function _applyWorldMapPointPick(which, mapId, { keepWmView = true } = {}) {
    const mid = Number(mapId);
    if (!navNodes.has(mid)) return;
    const nd = navNodes.get(mid);
    wmHoveredSpot = null;
    closeWmSpotPopover();

    if (which === "from") {
      state.routeFromId = mid;
      if (state.routeToId == null) {
        state.routePickTarget = "to";
      }
    } else {
      state.routeToId = mid;
    }

    closeRouteDropdowns();
    syncRouteInputsFromState();
    renderRouteResult({ preserveWmView: keepWmView });
    const roleTxt = which === "from" ? "起点" : "终点";
    const nextHint = (which === "from" && state.routeToId == null) ? "，现在可继续点击终点圆点" : "";
    updateWmIdleHoverTip(`✅ 已在大地图将「${nd.mn}」设为${roleTxt}${nextHint}`);
  }

  function openWmSpotPopover(spot, extraNearbySpots = null) {
    const pop = $("#wmSpotPopover");
    const mask = $("#wmSheetMask");
    const stage = $("#wmCanvasStage");
    if (!pop || !stage) return;

    const isMobileSheet = window.innerWidth < 720;
    const spotList = (extraNearbySpots && extraNearbySpots.length > 1) ? extraNearbySpots : [spot];
    const isNearbyDisambig = spotList.length > 1;
    const title = isNearbyDisambig
      ? `附近 ${spotList.length} 处可选点位`
      : _spotDisplayName(spot);

    const actions = [];
    const seenDrill = new Set();
    for (const sp of spotList) {
      if (sp.drillLink && !seenDrill.has(sp.drillLink.targetIdx)) {
        seenDrill.add(sp.drillLink.targetIdx);
        actions.push(`<button type="button" class="wm-pop-drill-btn" data-wm-goto="${sp.drillLink.targetIdx}">🔍 进入「${esc(sp.drillLink.label)}」细化大地图选点 →</button>`);
      }
    }
    if (!isNearbyDisambig && spot.routeStop) {
      actions.push(`<button type="button" class="wm-pop-jump-btn" data-wm-scroll-step="${spot.routeStop.stopIdx}">📍 跳到下方第 ${spot.routeStop.stopIdx + 1} 步传送门图</button>`);
    }

    const mergedMids = [];
    const seenM = new Set();
    for (const sp of spotList) {
      for (const m of sp.mids || []) {
        if (!seenM.has(m)) { seenM.add(m); mergedMids.push(m); }
      }
    }

    const rowsHtml = mergedMids.map((mid) => {
      const nd = navNodes.get(mid);
      if (!nd) return "";
      const isFrom = state.routeFromId === mid;
      const isTo = state.routeToId === mid;
      const ico = nd.isBossRoom ? "👑" : nd.isHidden ? "🔒" : nd.isTown ? "🏙️" : (nd.hasMobs ? "⚔️" : "🛡️");
      const typeTag = nd.isBossRoom ? " · BOSS房" : nd.isHidden ? " · 隐藏/安全区" : (!nd.hasMobs && !nd.isTown ? " · 安全区/过道" : "");
      const statusTag = isFrom ? " · 当前起点" : isTo ? " · 当前终点" : "";
      return `
        <div class="wm-pop-row${isFrom ? " is-from" : isTo ? " is-to" : ""}">
          <div class="wm-pop-map-info">
            <div class="wm-pop-map-nm">${ico} ${esc(nd.mn)}</div>
            <div class="wm-pop-map-sn">${esc((nd.sn && nd.sn !== nd.mn ? nd.sn : nd.regCn) + typeTag + statusTag)}</div>
          </div>
          <div class="wm-pop-btns">
            <button type="button" class="wm-pop-set-btn start" data-wm-pick="from" data-wm-map="${mid}">设起点</button>
            <button type="button" class="wm-pop-set-btn end" data-wm-pick="to" data-wm-map="${mid}">设终点</button>
          </div>
        </div>
      `;
    }).join("");

    pop.innerHTML = `
      <div class="wm-pop-head">
        <div class="wm-pop-title">📍 ${esc(title)}${!isNearbyDisambig && mergedMids.length > 1 ? ` · 共 ${mergedMids.length} 图` : ""}</div>
        <button type="button" class="wm-pop-close" data-wm-pop-close aria-label="关闭选点弹窗">×</button>
      </div>
      ${actions.length ? `<div class="wm-pop-actions">${actions.join("")}</div>` : ""}
      <div class="wm-pop-list">${rowsHtml}</div>
    `;
    pop.hidden = false;
    if (mask) mask.hidden = !isMobileSheet;
    if (isMobileSheet) document.body.style.overflow = "hidden";

    if (!isMobileSheet) {
      // Desktop floating popover anchored cleanly next to the zoomed screen coordinate of the spot
      const stW = stage.clientWidth || 640;
      const stH = stage.clientHeight || 470;
      const pW = pop.offsetWidth || 280;
      const pH = pop.offsetHeight || 180;
      const screenX = spot.x * wmZoom + wmPanX;
      const screenY = spot.y * wmZoom + wmPanY;
      let left = screenX + 16;
      if (left + pW > stW - 8) left = screenX - pW - 16;
      left = Math.max(8, Math.min(stW - pW - 8, left));
      let top = screenY - pH / 2;
      top = Math.max(8, Math.min(stH - pH - 8, top));
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }
  }

  function switchWorldMapTo(newIdx) {
    if (!wmIndexData || !wmIndexData.maps) return;
    const idx = Number(newIdx);
    if (idx < 0 || idx >= wmIndexData.maps.length) return;
    activeWmIdx = idx;
    wmHoveredSpot = null;
    wmHoveredLink = null;
    resetWmZoom();
    const filterIn = $("#wmSpotFilterInput");
    if (filterIn) filterIn.value = "";
    closeWmSpotPopover();
    renderWmBrowserControls();
    drawActiveWorldMapCanvas();
    updateWmIdleHoverTip();
  }

  function _clientToWmLogical(clientX, clientY) {
    const stage = $("#wmCanvasStage");
    if (!stage) return [0, 0];
    const r = stage.getBoundingClientRect();
    return [
      (clientX - r.left - wmPanX) / wmZoom,
      (clientY - r.top - wmPanY) / wmZoom,
    ];
  }

  function ensureWmCanvasEventsBound() {
    if (wmCanvasBound) return;
    const canvas = $("#wmOverviewCanvas");
    const stage = $("#wmCanvasStage");
    const sel = $("#wmRegionSelect");
    const filterIn = $("#wmSpotFilterInput");
    const sideList = $("#wmSideSpotList");
    const mask = $("#wmSheetMask");
    if (!canvas || !stage) return;
    wmCanvasBound = true;

    if (sel) {
      sel.addEventListener("change", (e) => {
        switchWorldMapTo(Number(e.target.value));
      });
    }

    if (filterIn) {
      filterIn.addEventListener("input", () => renderWmSidePanel());
    }

    if (mask) {
      mask.addEventListener("click", () => closeWmSpotPopover());
    }

    // Desktop side-panel bidirectional hover highlight on left WorldMap!
    if (sideList) {
      sideList.addEventListener("pointerover", (e) => {
        const row = e.target.closest("[data-wm-side-spot]");
        if (!row) return;
        const sp = wmRenderedSpots[Number(row.dataset.wmSideSpot)];
        if (sp && sp !== wmHoveredSpot) {
          wmHoveredSpot = sp;
          wmHoveredLink = null;
          scheduleWmRedraw();
        }
      });
      sideList.addEventListener("pointerleave", () => {
        if (wmHoveredSpot) {
          wmHoveredSpot = null;
          scheduleWmRedraw();
        }
      });
    }

    // Desktop pointer hover + drag-to-pan (when zoomed > 1x) + Mobile pinch-to-zoom!
    const activePtrs = new Map();
    let dragStart = null;
    let pinchStart = null;
    let lastPointerType = "mouse";

    canvas.addEventListener("pointerdown", (e) => {
      lastPointerType = e.pointerType || "mouse";
      if (e.button !== 0 && lastPointerType === "mouse") return;
      activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      wmDragMoved = false;

      if (activePtrs.size === 2) {
        const pts = Array.from(activePtrs.values());
        const r = stage.getBoundingClientRect();
        pinchStart = {
          dist: Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)),
          zoom: wmZoom,
          cx: (pts[0].x + pts[1].x) / 2 - r.left,
          cy: (pts[0].y + pts[1].y) / 2 - r.top,
          panX: wmPanX,
          panY: wmPanY,
        };
        dragStart = null;
        for (const pid of activePtrs.keys()) {
          try { canvas.setPointerCapture(pid); } catch {}
        }
      } else if (wmZoom > 1) {
        dragStart = { x: e.clientX, y: e.clientY, panX: wmPanX, panY: wmPanY };
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      }
    });

    canvas.addEventListener("touchmove", (e) => {
      if (e.touches.length === 2) e.preventDefault();
    }, { passive: false });

    canvas.addEventListener("pointermove", (e) => {
      lastPointerType = e.pointerType || lastPointerType;
      if (activePtrs.has(e.pointerId)) {
        activePtrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePtrs.size === 2 && pinchStart) {
        e.preventDefault();
        closeWmSpotPopover();
        const pts = Array.from(activePtrs.values());
        const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
        const newZ = Math.max(1, Math.min(3.2, pinchStart.zoom * (dist / pinchStart.dist)));
        wmPanX = pinchStart.cx - (pinchStart.cx - pinchStart.panX) * (newZ / pinchStart.zoom);
        wmPanY = pinchStart.cy - (pinchStart.cy - pinchStart.panY) * (newZ / pinchStart.zoom);
        wmZoom = newZ;
        wmDragMoved = true;
        applyWmZoomTransform();
        return;
      }

      if (dragStart && wmZoom > 1) {
        const dx = e.clientX - dragStart.x;
        const dy = e.clientY - dragStart.y;
        if (Math.hypot(dx, dy) > 4) {
          wmDragMoved = true;
          closeWmSpotPopover();
        }
        wmPanX = dragStart.panX + dx;
        wmPanY = dragStart.panY + dy;
        applyWmZoomTransform();
        return;
      }

      // Mouse-only hover tooltip (skip redundant hover redraws on touch devices)
      if (e.pointerType === "touch") return;
      const mx = e.offsetX;
      const my = e.offsetY;
      const hitRadius = 16 / Math.sqrt(wmZoom);
      const hitSpot = _hitTestWmSpot(mx, my, hitRadius);
      const hitLink = hitSpot ? null : _hitTestWmLink(mx, my);

      const spotChanged = (hitSpot && wmHoveredSpot)
        ? (hitSpot.px !== wmHoveredSpot.px || hitSpot.py !== wmHoveredSpot.py)
        : (hitSpot !== wmHoveredSpot);
      const linkChanged = (hitLink && wmHoveredLink)
        ? (hitLink.targetIdx !== wmHoveredLink.targetIdx)
        : (hitLink !== wmHoveredLink);

      if (spotChanged || linkChanged) {
        wmHoveredSpot = hitSpot;
        wmHoveredLink = hitLink;
        canvas.style.cursor = (hitSpot || hitLink) ? "pointer" : (wmZoom > 1 ? "grab" : "default");
        scheduleWmRedraw();
        if (hitSpot) {
          const nm = _spotDisplayName(hitSpot);
          const role = state.routePickTarget === "from" ? "起点" : "终点";
          updateWmIdleHoverTip(
            hitSpot.mids.length > 1 || hitSpot.drillLink
              ? `📍 ${nm}（含 ${hitSpot.mids.length} 张地图 · 点击选择起点/终点${hitSpot.drillLink ? "或进入细化大地图" : ""}）`
              : `📍 ${nm}（点击设为【${role}】）`
          );
        } else if (hitLink) {
          updateWmIdleHoverTip(`🔍 点击进入「${hitLink.label}」细化大地图进行选点`);
        } else {
          updateWmIdleHoverTip();
        }
      }
    });

    const endPtr = (e) => {
      activePtrs.delete(e.pointerId);
      if (activePtrs.size < 2) pinchStart = null;
      if (activePtrs.size === 0) dragStart = null;
    };
    const clearAllPtrs = () => {
      activePtrs.clear();
      pinchStart = null;
      dragStart = null;
    };
    window.addEventListener("pointerup", endPtr);
    window.addEventListener("pointercancel", endPtr);
    window.addEventListener("blur", clearAllPtrs);

    canvas.addEventListener("mouseleave", () => {
      if (wmHoveredSpot || wmHoveredLink) {
        wmHoveredSpot = null;
        wmHoveredLink = null;
        scheduleWmRedraw();
        updateWmIdleHoverTip();
      }
    });

    // Ctrl+Wheel (or wheel when already zoomed) zooms smoothly around cursor
    stage.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && wmZoom <= 1) return;
      e.preventDefault();
      closeWmSpotPopover();
      const r = stage.getBoundingClientRect();
      zoomWmAt(e.deltaY < 0 ? 1.22 : 1 / 1.22, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    canvas.addEventListener("click", (e) => {
      if (wmDragMoved) {
        wmDragMoved = false;
        return;
      }
      const isTouch = lastPointerType === "touch" || window.innerWidth < 720;
      const [mx, my] = _clientToWmLogical(e.clientX, e.clientY);
      const hitRadius = (isTouch ? 26 : 19) / Math.sqrt(wmZoom);

      // On touch/small screens, collect all nearby dots under the finger to prevent fat-finger mis-taps!
      if (isTouch) {
        const nearby = [];
        for (let i = 0; i < wmRenderedSpots.length; i++) {
          const sp = wmRenderedSpots[i];
          const d = Math.hypot(sp.x - mx, sp.y - my);
          if (d < hitRadius) nearby.push({ sp, d });
        }
        if (nearby.length > 0) {
          nearby.sort((a, b) => a.d - b.d);
          const closest = nearby[0].sp;
          const tightCluster = nearby.filter((it) => it.d <= Math.min(hitRadius, nearby[0].d + 14)).map((it) => it.sp);
          if (tightCluster.length > 1 || closest.mids.length > 1 || closest.drillLink || closest.routeStop) {
            openWmSpotPopover(closest, tightCluster);
          } else {
            _applyWorldMapPointPick(state.routePickTarget, closest.mids[0], { keepWmView: true });
          }
          return;
        }
      } else {
        const hitSpot = _hitTestWmSpot(mx, my, hitRadius);
        if (hitSpot) {
          if (hitSpot.mids.length === 1 && !hitSpot.drillLink && !hitSpot.routeStop) {
            _applyWorldMapPointPick(state.routePickTarget, hitSpot.mids[0], { keepWmView: true });
          } else {
            openWmSpotPopover(hitSpot);
          }
          return;
        }
      }

      closeWmSpotPopover();
      const hitLink = _hitTestWmLink(mx, my);
      if (hitLink) {
        switchWorldMapTo(hitLink.targetIdx);
      }
    });

    // Right-click zooms back out to parent WorldMap just like in-game MapleStory 'W'!
    canvas.addEventListener("contextmenu", (e) => {
      const meta = wmIndexData && wmIndexData.maps && wmIndexData.maps[activeWmIdx];
      const parentIdx = meta && meta[4] != null ? meta[4] : -1;
      if (parentIdx >= 0) {
        e.preventDefault();
        switchWorldMapTo(parentIdx);
      }
    });
  }

  function updateInteractiveWorldMap(stops, { preserveWmView = false } = {}) {
    if (!wmIndexData || !wmIndexData.maps) return;
    computeWmRouteOverlay(stops);

    if (!preserveWmView) {
      if (wmRouteOrder.length > 0) {
        if (wmRouteOrder[0] === 0) {
          activeWmIdx = 0;
        } else {
          let bestIdx = wmRouteOrder[0];
          let bestPts = (wmRoutePointsByIdx.get(bestIdx) || []).length;
          for (const idx of wmRouteOrder) {
            const cnt = (wmRoutePointsByIdx.get(idx) || []).length;
            if (cnt >= bestPts) {
              bestPts = cnt;
              bestIdx = idx;
            }
          }
          activeWmIdx = bestIdx;
        }
      } else {
        // Focus on destination or start's regional WorldMap if available, else Master WorldMap (0)
        const detMap = wmIndexData.detail || {};
        const det = (state.routeToId != null && detMap[String(state.routeToId)])
          || (state.routeFromId != null && detMap[String(state.routeFromId)])
          || null;
        activeWmIdx = det && det[0] != null ? det[0] : 0;
      }
    }

    closeWmSpotPopover();
    renderWmBrowserControls();
    ensureWmCanvasEventsBound();
    drawActiveWorldMapCanvas();
    updateWmIdleHoverTip();
  }

  // ==================== INLINE STEP PORTAL MINI-MAP LAZY HYDRATION ====================
  async function hydrateMiniCanvas(canvas) {
    if (!canvas || canvas.dataset.hydrated === "1" || canvas.dataset.hydrating === "1") return;
    const stepIdx = Number(canvas.dataset.miniStep);
    const stop = activeRouteStops[stepIdx];
    if (!stop) return;
    const nd = navNodes.get(stop.mapId);
    if (!nd) return;
    canvas.dataset.hydrating = "1";

    const prevNode = stop.fromMapId != null ? navNodes.get(stop.fromMapId) : null;
    const nextNode = stop.toMapId != null ? navNodes.get(stop.toMapId) : null;
    const outScrollLabel = (!stop.isDest && !stop.hasOutPortal && !stop.hasOutNpc && stop.edge)
      ? stop.edge.label
      : "";
    const routeContext = {
      prevMapId: stop.hasInPortal ? stop.fromMapId : null,
      prevMapName: stop.hasInPortal && prevNode ? prevNode.mn : "",
      nextMapId: stop.hasOutPortal ? stop.toMapId : null,
      nextMapName: (stop.hasOutPortal || stop.hasOutNpc || outScrollLabel) && nextNode ? nextNode.mn : "",
      inCoord: stop.inCoord,
      outCoord: stop.outCoord,
      outIsNpc: Boolean(stop.hasOutNpc),
      outNpcLabel: stop.outNpcLabel || "",
      outScrollLabel,
      isStart: stop.isStart,
      isDest: stop.isDest,
    };

    const mmUrl = getMinimapUrlById(nd.id, nd.mmIdx);
    const mmPromise = mmUrl ? loadImageCached(mmUrl) : Promise.resolve(null);
    let detail = null;
    try {
      detail = await loadMapDetailByChunk(nd.id, nd.ck);
    } catch {
      delete canvas.dataset.hydrating;
      return;
    }
    delete canvas.dataset.hydrating;
    if (!detail || !canvas.isConnected) return;
    canvas.dataset.hydrated = "1";

    // Immediate first draw with footholds + ladders + Green Entry + Glowing Orange Exit!
    renderMiniPortalScene(canvas, detail, null, nd.id, routeContext);

    // Seamless minimap backdrop paint once WebP/PNG resolves (with detail.mm.a fallback in atlas mode)
    let mmImg = await mmPromise;
    const isRawMm = Boolean(_rawPaths() && _rawPaths().minimaps);
    if (!mmImg && !isRawMm && detail.mm && detail.mm.a != null) {
      const fbUrl = getAtlasUrlByIdx(detail.mm.a);
      if (fbUrl) mmImg = await loadImageCached(fbUrl);
    }
    if (mmImg && canvas.isConnected) {
      renderMiniPortalScene(canvas, detail, mmImg, nd.id, routeContext);
    }
  }

  function mountMiniPortalObservers() {
    if (miniCanvasObserver) {
      miniCanvasObserver.disconnect();
      miniCanvasObserver = null;
    }
    if (!state.routeShowStepMaps) return;
    const canvases = $$("#routeResultBox .r-mini-canvas");
    if (!canvases.length) return;

    if ("IntersectionObserver" in window) {
      miniCanvasObserver = new IntersectionObserver((entries) => {
        for (const ent of entries) {
          if (ent.isIntersecting) {
            hydrateMiniCanvas(ent.target);
            miniCanvasObserver.unobserve(ent.target);
          }
        }
      }, { rootMargin: "260px 0px" });
      for (const c of canvases) {
        // Don't observe hidden canvases inside closed <details> until expanded
        const closedDet = c.closest("details:not([open])");
        if (!closedDet) miniCanvasObserver.observe(c);
      }
    } else {
      for (const c of canvases) {
        if (!c.closest("details:not([open])")) hydrateMiniCanvas(c);
      }
    }

    // Hydrate inner tower step mini-maps as soon as user expands a collapsed tower group
    $$("#routeResultBox details.r-tower-group").forEach((det) => {
      det.addEventListener("toggle", () => {
        if (det.open) {
          det.querySelectorAll(".r-mini-canvas").forEach((c) => {
            if (miniCanvasObserver) miniCanvasObserver.observe(c);
            else hydrateMiniCanvas(c);
          });
        }
      });
    });
  }

  function _towerKey(mapName) {
    if (!mapName) return "";
    if (mapName.startsWith("通天塔<")) return "通天塔";
    if (mapName.startsWith("玩具塔") && mapName.includes("层")) return "玩具塔";
    return "";
  }

  function _buildRouteStopHtml(stopIdx, stop) {
    const nd = navNodes.get(stop.mapId);
    const prevNode = stop.fromMapId != null ? navNodes.get(stop.fromMapId) : null;
    const nextNode = stop.toMapId != null ? navNodes.get(stop.toMapId) : null;
    const ed = stop.edge;

    let rowCls = "";
    if (stop.isDest) rowCls = "is-dest";
    else if (ed) {
      if (ed.kind === 5) rowCls = "is-shortcut";
      else if (ed.kind === 3) rowCls = "is-transit";
      else if (ed.kind === 4) rowCls = "is-fast";
    }

    const badgeIdx = stop.isDest ? "终" : String(stopIdx + 1);
    const prevRideTag = formatNonPortalArrival(stop.prevEdge);
    const inTagHtml = stop.isStart
      ? `<span class="r-io-tag is-start">🚩 起点出发</span>`
      : stop.hasInPortal
        ? `<span class="r-io-tag is-in">🟢 进图：${esc(stop.inLabel || "入口")}（从 ${esc(prevNode ? prevNode.mn : "上一图")}）</span>`
        : `<span class="r-io-tag is-start">${esc(prevRideTag)}（自 ${esc(prevNode ? prevNode.mn : "上一图")}）</span>`;

    let outTagHtml = "";
    if (stop.isDest) {
      outTagHtml = `<span class="r-io-tag is-arrive">🏁 抵达终点：${esc(nd ? nd.mn : "")}</span>`;
    } else if (ed) {
      const outTxt = ed.kind <= 2
        ? `${ed.label || "传送门"} → ${nextNode ? nextNode.mn : ""}`
        : ed.label;
      outTagHtml = stop.hasOutPortal
        ? `<span class="r-io-tag is-out">🟠 出口：${esc(outTxt)}</span>`
        : `<span class="r-io-tag is-out">${esc(outTxt)}</span>`;
    }

    const hasDetail = nd && nd.ck >= 0;
    const isScrollOrItemOut = Boolean(!stop.isDest && ed && !stop.hasOutPortal && !stop.hasOutNpc);
    const hasAnyMarker = stop.hasInPortal || stop.hasOutPortal || stop.hasOutNpc;
    const showMiniCanvas = state.routeShowStepMaps && hasDetail && hasAnyMarker;
    const miniChips = [];
    if (stop.hasInPortal) miniChips.push(`<span>🟢 进</span>`);
    if (stop.hasOutNpc) miniChips.push(`<span>🟣 乘车/传送点</span>`);
    else if (stop.hasOutPortal) miniChips.push(`<span>🟠 出</span>`);
    else if (isScrollOrItemOut) miniChips.push(`<span>📜 本图使用回城卷/道具</span>`);
    miniChips.push(`<span style="opacity:0.65">其余门已淡化</span>`);

    const miniMapHtml = showMiniCanvas ? `
      <div class="r-mini-map-wrap" data-route-step="${stopIdx}" title="点击放大交互查看点位">
        <canvas class="r-mini-canvas" data-mini-step="${stopIdx}"></canvas>
        <div class="r-mini-legend-chip">${miniChips.join("")}</div>
        <div class="r-mini-overlay-badge">🔍 点击放大点位图</div>
      </div>
    ` : "";

    const zoomBtn = hasDetail
      ? `<button type="button" class="mini-map-link" data-route-step="${stopIdx}">${stop.hasOutNpc ? "📍 看乘车/传送点" : stop.hasOutPortal ? "🚪 看传送门图" : isScrollOrItemOut ? "📜 看本图位置" : "🗺️ 看地图"}</button>`
      : "";

    return `
      <div class="r-step ${rowCls}" id="rstep-${stopIdx}">
        <span class="r-step-idx">${badgeIdx}</span>
        <div class="r-step-body">
          <div class="r-step-top">
            <span class="r-map-name">${stop.isDest ? "🏁 " : ""}${esc(nd ? nd.mn : String(stop.mapId))}</span>
            ${nd && nd.sn && nd.sn !== nd.mn ? `<span class="badge b-reg">${esc(nd.sn)}</span>` : ""}
            ${zoomBtn}
          </div>
          <div class="r-io-row">
            ${inTagHtml}
            ${outTagHtml}
          </div>
          ${ed && ed.note ? `<div class="r-step-note">💡 ${esc(ed.note)}</div>` : ""}
          ${miniMapHtml}
        </div>
      </div>
    `;
  }

  // ==================== REDESIGNED GAME-GEOGRAPHY CROSS-REGION TRANSIT STAR-MAP ====================
  // Coordinates aligned faithfully with the real MapleStory 'W' World Map layout (1000 x 540)
  const GEO_ZONES = [
    { id: "rainbow",  name: "彩虹岛",       sub: "新手起点",       hubId: 10000,     x: 205, y: 66,  w: 112, h: 46, core: false },
    { id: "victoria", name: "金银岛",       sub: "射手/密林/废都/明珠", hubId: 100000000, x: 116, y: 192, w: 146, h: 56, core: true },
    { id: "aqua",     name: "水下世界",     sub: "海豚中转",       hubId: 230000000, x: 292, y: 206, w: 118, h: 48, core: false },
    { id: "orbis",    name: "天空之城",     sub: "全服空运中枢",   hubId: 200000000, x: 478, y: 108, w: 142, h: 56, core: true },
    { id: "elnath",   name: "冰峰雪域",     sub: "通天塔/废矿/狮城", hubId: 211000000, x: 682, y: 162, w: 132, h: 50, core: false },
    { id: "ludi",     name: "玩具城",       sub: "玩具塔/艾琳森林", hubId: 220000000, x: 466, y: 274, w: 132, h: 52, core: true },
    { id: "omega",    name: "地球防御本部", sub: "司令室/霍夫卡",  hubId: 221000000, x: 356, y: 368, w: 132, h: 48, core: false },
    { id: "kft",      name: "童话村",       sub: "赫丽奥斯/井口",  hubId: 222000000, x: 566, y: 364, w: 118, h: 48, core: false },
    { id: "tot",      name: "时间神殿",     sub: "神木村飞往",     hubId: 270000100, x: 102, y: 422, w: 118, h: 46, core: false },
    { id: "leafre",   name: "神木村",       sub: "米纳尔森林",     hubId: 240000000, x: 248, y: 470, w: 124, h: 50, core: true },
    { id: "ariant",   name: "阿里安特",     sub: "尼哈沙漠",       hubId: 260000000, x: 502, y: 478, w: 122, h: 48, core: false },
    { id: "magatia",  name: "玛加提亚",     sub: "炼金术士小镇",   hubId: 261000000, x: 700, y: 454, w: 122, h: 48, core: false },
    { id: "mulung",   name: "武陵",         sub: "寺院乘鹤",       hubId: 250000000, x: 882, y: 228, w: 114, h: 48, core: false },
    { id: "herb",     name: "百草堂",       sub: "呼啸的大海",     hubId: 251000000, x: 882, y: 368, w: 114, h: 48, core: false },
  ];
  const GEO_ZONE_BY_ID = new Map(GEO_ZONES.map((z) => [z.id, z]));

  const GEO_LINKS = [
    { u: "rainbow",  v: "victoria", type: "walk",  label: "出岛(单向)",     oneWay: true,  bend: -12 },
    { u: "victoria", v: "orbis",    type: "ship",  label: "🚢 坐船 20m",    oneWay: false, bend: -58 },
    { u: "victoria", v: "leafre",   type: "short", label: "🌱 魔法种子 3w", oneWay: false, bend: 44 },
    { u: "victoria", v: "omega",    type: "short", label: "🚪 霍夫卡 22h",  oneWay: false, bend: 30 },
    { u: "ariant",   v: "victoria", type: "fast",  label: "🧞 飞毯(单向)",  oneWay: true,  bend: -96 },
    { u: "orbis",    v: "ludi",     type: "ship",  label: "🚢 坐船 10m",    oneWay: false, bend: -10 },
    { u: "orbis",    v: "leafre",   type: "ship",  label: "🚢 坐船 10m",    oneWay: false, bend: -62 },
    { u: "orbis",    v: "ariant",   type: "ship",  label: "🚢 坐船 10m",    oneWay: false, bend: 88 },
    { u: "orbis",    v: "mulung",   type: "fast",  label: "🕊️ 乘鹤 1m20s", oneWay: false, bend: -56 },
    { u: "orbis",    v: "elnath",   type: "walk",  label: "🗼 通天塔/卷",   oneWay: false, bend: -14 },
    { u: "elnath",   v: "aqua",     type: "walk",  label: "通天塔 B2",      oneWay: false, bend: 30 },
    { u: "ludi",     v: "omega",    type: "walk",  label: "🗼 玩具塔/小盒", oneWay: false, bend: -10 },
    { u: "ludi",     v: "kft",      type: "fast",  label: "🛗 电梯1m",      oneWay: false, bend: 12 },
    { u: "kft",      v: "omega",    type: "short", label: "📦 小盒(单向)",  oneWay: true,  bend: 18 },
    { u: "kft",      v: "aqua",     type: "fast",  label: "🐬 海豚/下井",   oneWay: false, bend: 24 },
    { u: "mulung",   v: "herb",     type: "fast",  label: "🕊️ 乘鹤秒到",   oneWay: false, bend: 0 },
    { u: "herb",     v: "aqua",     type: "fast",  label: "🐬 海豚秒到",    oneWay: false, bend: 68 },
    { u: "ariant",   v: "magatia",  type: "fast",  label: "🐪 骆驼秒到",    oneWay: false, bend: 14 },
    { u: "leafre",   v: "tot",      type: "fast",  label: "🐉 变身火龙",    oneWay: false, bend: 10 },
  ];

  function getGeoZoneId(mapId) {
    const id = Number(mapId);
    if (id < 100000 || (id >= 1000000 && id < 2000000)) return "rainbow";
    if (id === 108000700 || (id >= 110000000 && id < 111000000) || (id >= 130000000 && id < 150000000)) {
      return null; // 黄金海岸 (110M) / 圣地 (130M) / 里恩 (140M + 108000700) — 独立岛屿（120M 诺特勒斯归属金银岛！）
    }
    if ((id >= 10006000 && id < 10007000) || (id >= 100000000 && id < 200000000)) return "victoria";
    if (id >= 200081500 && id <= 200082399) return "elnath"; // 通天塔 7层~地下2层 (雪域势力范围)
    if (id >= 200000000 && id < 210000000) return "orbis";
    if ((id >= 211000000 && id < 220000000) || (id >= 280000000 && id < 281000000)) return "elnath";
    if ((id >= 220000000 && id < 221000000) || (id >= 221022300 && id <= 221024500)) return "ludi"; // 玩具城 + 玩具塔 56~101层
    if (id >= 221000000 && id < 222000000) return "omega";
    if (id >= 222020200 && id <= 222020499) return "ludi"; // 赫丽奥斯塔 99~100层 & 时间控制室 (属玩具城侧)
    if ((id >= 222000000 && id < 223000000) || id === 922200000) return "kft";
    if (id >= 230000000 && id < 240000000) return "aqua";
    if (id >= 240000000 && id < 250000000) return "leafre";
    if (id >= 250000000 && id < 251000000) return "mulung";
    if (id >= 251000000 && id < 252000000) return "herb";
    if (id >= 260020500 && id <= 260020799) return "magatia"; // 莎翁小镇/沙哈地带1~3 (returnMap=261000000 玛加提亚)
    if (id >= 260000000 && id < 261000000) return "ariant";
    if (id >= 261000000 && id < 262000000) return "magatia";
    if (id >= 270000000 && id < 280000000) return "tot";
    return null; // 艾琳森林 (300M) / 赫里希安 (400-401M) / 黄金寺院 (252M) / 海外与次元世界
  }

  function getGeoRegionLabel(mapId) {
    const zId = getGeoZoneId(mapId);
    if (zId) {
      const z = GEO_ZONE_BY_ID.get(zId);
      return z ? z.name : zId;
    }
    const id = Number(mapId);
    if (id >= 110000000 && id < 111000000) return "黄金海岸";
    if (id >= 130000000 && id < 131000000) return "圣地";
    if (id === 108000700 || (id >= 140000000 && id < 141000000)) return "里恩";
    if (id >= 252000000 && id < 253000000) return "黄金寺院";
    if (id >= 300000000 && id < 310000000) return "艾琳森林";
    if (id >= 400000000 && id < 402000000) return "赫里希安/万神殿";
    if (id >= 540000000 && id < 552000000) return "新加坡/马来西亚";
    if (id >= 600000000 && id < 620000000) return "新叶城/绯红";
    if (id >= 680000000 && id < 681000000) return "婚礼村";
    if (id >= 682000000 && id < 683000000) return "万圣节鬼屋";
    if (id >= 701000000 && id < 703000000) return "上海/少林寺";
    if (id >= 800000000 && id < 810000000) return "日本/昭和/未来东京";
    if (id >= 910000000 && id < 911000000) return "自由市场";
    const nd = navNodes.get(id);
    return nd ? (nd.regCn || nd.sn || nd.mn) : "海外/次元区";
  }

  function _geoCurve(a, b, bend) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const cx = (a.x + b.x) / 2 + nx * bend;
    const cy = (a.y + b.y) / 2 + ny * bend;
    // Point on quadratic Bezier at t=0.5 for label placement
    const mx = 0.25 * a.x + 0.5 * cx + 0.25 * b.x;
    const my = 0.25 * a.y + 0.5 * cy + 0.25 * b.y;
    return {
      d: `M ${a.x} ${a.y} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x} ${b.y}`,
      mx, my,
    };
  }

  function renderGeoTransitMap(activeRes) {
    const wrap = $("#geoTransitSvgWrap");
    const strip = $("#geoActiveStrip");
    const sub = $("#geoTransitSub");
    if (!wrap) return;

    // Derive full directed breadcrumb sequence (including non-SVG regions like 艾琳森林/圣地/赫里希安) & SVG zone state
    const hasRoute = Boolean(activeRes && activeRes.steps && activeRes.steps.length > 0);
    const zoneSeq = [];
    const zoneOrderMap = new Map();
    const activeDirectedPairs = new Set();
    const breadcrumbNodes = [];
    const breadcrumbEdges = [];

    if (hasRoute) {
      const firstId = activeRes.steps[0].from;
      const pushZone = (zId) => {
        if (!zId) return;
        if (zoneSeq[zoneSeq.length - 1] !== zId) {
          zoneSeq.push(zId);
          if (!zoneOrderMap.has(zId)) zoneOrderMap.set(zId, zoneSeq.length);
        }
      };

      const firstZ = getGeoZoneId(firstId);
      const firstLbl = getGeoRegionLabel(firstId);
      let lastSvgZone = firstZ;
      pushZone(firstZ);
      breadcrumbNodes.push({ zId: firstZ, label: firstLbl });

      for (const st of activeRes.steps) {
        const zu = getGeoZoneId(st.from);
        const zv = getGeoZoneId(st.to);
        const lv = getGeoRegionLabel(st.to);
        const shortLbl = st.edge.label ? st.edge.label.split("→")[0].trim() : "通行";
        const effFromZone = zu || lastSvgZone;
        if (effFromZone && zv && effFromZone !== zv) {
          activeDirectedPairs.add(`${effFromZone}|${zv}`);
        }
        if (zv) lastSvgZone = zv;
        pushZone(zv);
        if (lv !== breadcrumbNodes[breadcrumbNodes.length - 1].label) {
          breadcrumbEdges.push(shortLbl || "通行");
          breadcrumbNodes.push({ zId: zv, label: lv });
        }
      }
    }
    const viaEreveBridge = Boolean(
      hasRoute && activeRes.steps.some((st) => st.from === 130000210 || st.to === 130000210)
    );

    const activeZoneSet = new Set(zoneSeq);
    const hasSvgHighlight = hasRoute && activeZoneSet.size > 0;
    const startZone = hasSvgHighlight && breadcrumbNodes[0] && breadcrumbNodes[0].zId ? breadcrumbNodes[0].zId : null;
    const lastCrumb = breadcrumbNodes[breadcrumbNodes.length - 1];
    const endZone = hasSvgHighlight && lastCrumb && lastCrumb.zId ? lastCrumb.zId : null;

    // Update top live cross-region breadcrumb strip
    if (strip) {
      if (hasRoute && breadcrumbNodes.length >= 1) {
        const parts = [];
        for (let i = 0; i < breadcrumbNodes.length; i++) {
          const item = breadcrumbNodes[i];
          const isFirst = i === 0;
          const isLast = i === breadcrumbNodes.length - 1;
          const cls = isFirst ? "is-start" : isLast ? "is-end" : "";
          const prefix = isFirst ? "🟢 " : (isLast ? "🔴 " : "🔵 ");
          parts.push(`<span class="geo-strip-zone ${cls}">${prefix}${esc(item.label)}</span>`);
          if (i < breadcrumbNodes.length - 1) {
            parts.push(`<span class="geo-strip-edge">── ${esc(breadcrumbEdges[i] || "通行")} ──▶</span>`);
          }
        }
        if (breadcrumbNodes.length === 1) {
          parts.push(`<span class="geo-strip-edge">· 同大区内通行，无需跨大区坐船</span>`);
        }
        strip.innerHTML = `<span style="color:#94a3b8;font-size:12px">本次经过大区：</span>${parts.join("")}`;
        strip.hidden = false;
        if (sub) {
          sub.textContent = hasSvgHighlight
            ? "已根据当前规划路线自动高亮经过的大区与航线（未经过大区已淡化）；点击任意主城可重新规划"
            : "当前路线位于海外/次元大区（见上方经过大区条）；下方为主大陆跨海航线总览，点击任意主城可重新规划";
        }
      } else {
        strip.hidden = true;
        if (sub) sub.textContent = "按游戏内 W 键世界地图真实地理方位排布；规划路线后将自动高亮本次经过的大区与换乘航线";
      }
    }

    const colorByType = {
      ship:  "#38bdf8",
      fast:  "#34d399",
      short: "#fbbf24",
      walk:  "#94a3b8",
    };

    // Build SVG edges (dim non-active edges only when mainland SVG zones are highlighted!)
    const dimEdgesSvg = [];
    const litEdgesSvg = [];

    for (const lk of GEO_LINKS) {
      const a = GEO_ZONE_BY_ID.get(lk.u);
      const b = GEO_ZONE_BY_ID.get(lk.v);
      if (!a || !b) continue;
      const fwdLit = activeDirectedPairs.has(`${lk.u}|${lk.v}`);
      const revLit = !lk.oneWay && activeDirectedPairs.has(`${lk.v}|${lk.u}`);
      const isLit = hasSvgHighlight && (fwdLit || revLit);
      const isDim = hasSvgHighlight && !isLit;
      const { d, mx, my } = _geoCurve(a, b, lk.bend || 0);
      const baseCol = colorByType[lk.type] || "#94a3b8";
      const dash = lk.type === "short" ? `stroke-dasharray="7 4"` : "";

      if (isLit) {
        const isOrbisVicViaEreve = viaEreveBridge && ((lk.u === "victoria" && lk.v === "orbis") || (lk.u === "orbis" && lk.v === "victoria"));
        const pillTxt = isOrbisVicViaEreve ? "🚢 经圣地 4m" : lk.label;
        const pw = Math.max(66, pillTxt.length * 10.5 + 16);
        litEdgesSvg.push(`
          <g class="geo-edge-g is-active">
            <path d="${d}" fill="none" stroke="rgba(251, 146, 60, 0.34)" stroke-width="11" stroke-linecap="round" />
            <path d="${d}" fill="none" stroke="#f97316" stroke-width="4" stroke-linecap="round" />
            <path d="${d}" fill="none" stroke="#fef08a" stroke-width="2.2" stroke-dasharray="9 7" class="geo-edge-active-flow" stroke-linecap="round" />
            <rect x="${(mx - pw / 2).toFixed(1)}" y="${(my - 11).toFixed(1)}" width="${pw}" height="22" rx="11" class="geo-pill-bg lit" />
            <text x="${mx.toFixed(1)}" y="${(my + 4).toFixed(1)}" text-anchor="middle" class="geo-pill-txt lit">${esc(pillTxt)}</text>
          </g>
        `);
      } else {
        const pillTxt = lk.label;
        const pw = Math.max(58, pillTxt.length * 9.5 + 12);
        dimEdgesSvg.push(`
          <g class="geo-edge-g${isDim ? " is-dim" : ""}">
            <path d="${d}" fill="none" stroke="${baseCol}" stroke-width="${lk.type === "ship" ? 2.2 : 1.8}" ${dash} opacity="0.72" />
            ${!isDim ? `
              <rect x="${(mx - pw / 2).toFixed(1)}" y="${(my - 9.5).toFixed(1)}" width="${pw}" height="19" rx="9.5" class="geo-pill-bg ${lk.type}" />
              <text x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" text-anchor="middle" class="geo-pill-txt ${lk.type}">${esc(pillTxt)}</text>
            ` : ""}
          </g>
        `);
      }
    }

    // Build SVG Hub Nodes (true MapleStory geography + dynamic spotlight badges!)
    const nodesSvg = GEO_ZONES.map((z) => {
      const isStart = hasSvgHighlight && startZone && z.id === startZone;
      const isEnd = hasSvgHighlight && endZone && z.id === endZone;
      const isVisited = hasSvgHighlight && activeZoneSet.has(z.id);
      const isDim = hasSvgHighlight && !isVisited;

      const cls = [
        "geo-hub",
        z.core ? "is-core" : "",
        isDim ? "is-dim" : "",
        isStart ? "is-start" : isEnd ? "is-end" : isVisited ? "is-active" : "",
      ].filter(Boolean).join(" ");

      const rx = z.x - z.w / 2;
      const ry = z.y - z.h / 2;
      let haloSvg = "";
      let badgeSvg = "";
      if (isVisited) {
        const haloCol = isStart ? "rgba(52, 211, 153, 0.28)" : isEnd ? "rgba(251, 113, 133, 0.3)" : "rgba(56, 189, 248, 0.28)";
        haloSvg = `<rect x="${rx - 6}" y="${ry - 6}" width="${z.w + 12}" height="${z.h + 12}" rx="17" fill="${haloCol}" />`;
        const bTxt = (isStart && isEnd) ? "起/终" : isStart ? "起点" : isEnd ? "终点" : `途经${zoneOrderMap.get(z.id)}`;
        const bFill = isStart ? "#10b981" : isEnd ? "#f43f5e" : "#0ea5e9";
        const bw = bTxt.length >= 3 ? 38 : 32;
        badgeSvg = `
          <rect x="${rx + z.w - bw + 6}" y="${ry - 10}" width="${bw}" height="18" rx="9" fill="${bFill}" stroke="#ffffff" stroke-width="1.4" />
          <text x="${rx + z.w - bw / 2 + 6}" y="${ry + 2.5}" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800">${bTxt}</text>
        `;
      }

      return `
        <g class="${cls}" data-hub-id="${z.hubId}">
          ${haloSvg}
          <rect x="${rx}" y="${ry}" width="${z.w}" height="${z.h}" rx="13" class="geo-hub-card" />
          <text x="${z.x}" y="${z.y - 3}" text-anchor="middle" class="geo-hub-name">${esc(z.name)}</text>
          <text x="${z.x}" y="${z.y + 13}" text-anchor="middle" class="geo-hub-sub">${esc(z.sub)}</text>
          ${badgeSvg}
        </g>
      `;
    }).join("");

    // Subtle nautical grid + compass rose watermark for game-world atmosphere
    const gridLines = [];
    for (let gx = 100; gx < 1000; gx += 100) {
      gridLines.push(`<line x1="${gx}" y1="0" x2="${gx}" y2="540" stroke="rgba(148,163,184,0.07)" stroke-width="1" />`);
    }
    for (let gy = 90; gy < 540; gy += 90) {
      gridLines.push(`<line x1="0" y1="${gy}" x2="1000" y2="${gy}" stroke="rgba(148,163,184,0.07)" stroke-width="1" />`);
    }

    wrap.innerHTML = `
      <svg class="transit-svg" id="transitSvg" viewBox="0 0 1000 540" role="img" aria-label="跨大区交通星图">
        <g pointer-events="none">
          ${gridLines.join("")}
          <text x="20" y="24" fill="rgba(148,163,184,0.45)" font-size="11" font-weight="700">NW 西北 · 金银岛 / 彩虹岛</text>
          <text x="480" y="24" text-anchor="middle" fill="rgba(148,163,184,0.45)" font-size="11" font-weight="700">N 中北 · 神秘岛 / 时间湖</text>
          <text x="980" y="24" text-anchor="end" fill="rgba(148,163,184,0.45)" font-size="11" font-weight="700">E 正东 · 武陵 / 百草堂</text>
          <text x="20" y="526" fill="rgba(148,163,184,0.45)" font-size="11" font-weight="700">SW 西南 · 时间神殿 / 神木村</text>
          <text x="580" y="526" text-anchor="middle" fill="rgba(148,163,184,0.45)" font-size="11" font-weight="700">S 正南 · 尼哈沙漠 (阿里安特 / 玛加提亚)</text>
        </g>
        ${dimEdgesSvg.join("")}
        ${litEdgesSvg.join("")}
        ${nodesSvg}
      </svg>
    `;
  }

  function renderRouteResult({ preserveWmView = false } = {}) {
    if (miniCanvasObserver) {
      miniCanvasObserver.disconnect();
      miniCanvasObserver = null;
    }
    const box = $("#routeResultBox");
    if (!box || !navGraphData) return;
    lastRenderedRouteKey = `${state.routeFromId ?? ""}|${state.routeToId ?? ""}`;

    if (state.routeFromId == null || state.routeToId == null) {
      activeRouteStops = [];
      box.innerHTML = `
        <div class="route-result-card" style="text-align:center;color:#64748b;padding:18px 14px">
          <div style="font-size:14px;font-weight:700;color:#1e3a5f;margin-bottom:5px">直接点击上方 W 键大地图上的任意圆点，或使用输入框选择起点与终点</div>
          <div style="font-size:12.5px">支持切换「🟢 起点 / 🔴 终点」模式，点进各区域大地图（如<b>金银岛 / 狮子王之城 / 神木村</b>）直接点选任意野外图规划路线</div>
        </div>
      `;
      updateInteractiveWorldMap([], { preserveWmView });
      renderGeoTransitMap(null);
      return;
    }

    const fromNode = navNodes.get(state.routeFromId);
    const toNode = navNodes.get(state.routeToId);
    if (!fromNode || !toNode) {
      activeRouteStops = [];
      const missingMp = !toNode ? mapById.get(state.routeToId) : mapById.get(state.routeFromId);
      const missingName = missingMp ? `「${missingMp.mn}」` : "所选地图";
      box.innerHTML = `
        <div class="route-result-card">
          <div style="color:#b45309;font-weight:800;margin-bottom:4px">⚠️ ${esc(missingName)} 为副本/活动或特殊空间，暂不支持直接路径导航</div>
          <div style="font-size:12.5px;color:#64748b">请重新在上方 W 键大地图点选或输入常规城镇、野外地图、隐藏区或 BOSS 入口地图进行规划。</div>
        </div>
      `;
      updateInteractiveWorldMap([], { preserveWmView });
      renderGeoTransitMap(null);
      return;
    }

    if (state.routeFromId === state.routeToId) {
      activeRouteStops = [];
      box.innerHTML = `<div class="route-result-card"><div class="rr-title">🏁 起点和终点相同：<b>${esc(fromNode.mn)}</b>，已在目的地！</div></div>`;
      updateInteractiveWorldMap([], { preserveWmView });
      renderGeoTransitMap(null);
      return;
    }

    const fastRes = computeRoute(state.routeFromId, state.routeToId, true);
    const regRes = computeRoute(state.routeFromId, state.routeToId, false);
    const activeRes = state.routeMode === "fast" ? (fastRes || regRes) : (regRes || fastRes);

    if (!activeRes) {
      activeRouteStops = [];
      const fmNote = state.routeFromId === 910000000
        ? "自由市场为单向安全中转区，出口会自动返回你进市场前的原主城；如需规划出城路线，请直接将起点设为所在主城（如射手村/天空之城/玩具城）。"
        : "可能是特殊活动地图、单向出岛（如返回彩虹岛）或仅限任务/副本 NPC 传送的独立空间。";
      box.innerHTML = `
        <div class="route-result-card">
          <div style="color:#b91c1c;font-weight:700;margin-bottom:4px">暂未找到从「${esc(fromNode.mn)}」到「${esc(toNode.mn)}」的连通路线</div>
          <div style="font-size:12.5px;color:#64748b">${fmNote}</div>
        </div>
      `;
      updateInteractiveWorldMap([], { preserveWmView });
      renderGeoTransitMap(null);
      return;
    }

    // Helper: distinguish physical doorway entry/exit vs non-portal NPC/ride/mirror or one-way spawn landings!
    const isPortalEntry = (prevEd) => {
      if (!prevEd) return false;
      if (prevEd.npcTag) return false; // arrived by taxi / mirror / ship / crane / dolphin / guide / stone -> no abrupt entry door!
      if (prevEd.inLabel && prevEd.inLabel.endsWith("落脚点")) return false; // spawn-only landing (e.g. 101000400->101000000, 240060200)
      if (prevEd.kind <= 2) return true;
      return Boolean(prevEd.sx != null && prevEd.inLabel);
    };
    const isPortalExit = (ed) => {
      if (!ed || ed.npcTag) return false;
      if (ed.kind <= 2) return true;
      return ed.sx != null;
    };
    const isNpcDeparture = (ed) => Boolean(ed && ed.npcTag && ed.sx != null && ed.sy != null);

    // Build enriched stop array (0 .. N, including destination arrival map!)
    const steps = activeRes.steps;
    const stops = [];
    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      const prevSt = i > 0 ? steps[i - 1] : null;
      const prevEd = prevSt ? prevSt.edge : null;
      const hasInPortal = isPortalEntry(prevEd);
      const hasOutNpc = isNpcDeparture(st.edge);
      const hasOutPortal = isPortalExit(st.edge);
      const inCoord = hasInPortal && prevEd.tx != null && prevEd.ty != null
        ? [prevEd.tx, prevEd.ty]
        : null;
      const outCoord = (hasOutPortal || hasOutNpc) && st.edge.sx != null && st.edge.sy != null
        ? [st.edge.sx, st.edge.sy]
        : null;
      stops.push({
        mapId: st.from,
        fromMapId: prevSt ? prevSt.from : null,
        toMapId: st.to,
        edge: st.edge,
        prevEdge: prevEd,
        hasInPortal,
        hasOutPortal,
        hasOutNpc,
        outNpcLabel: hasOutNpc ? st.edge.npcTag : "",
        inLabel: hasInPortal ? prevEd.inLabel : "",
        inCoord,
        outCoord,
        isStart: i === 0,
        isDest: false,
      });
    }
    const lastStep = steps[steps.length - 1];
    const destHasInPortal = isPortalEntry(lastStep.edge);
    stops.push({
      mapId: toNode.id,
      fromMapId: lastStep.from,
      toMapId: null,
      edge: null,
      prevEdge: lastStep.edge,
      hasInPortal: destHasInPortal,
      hasOutPortal: false,
      hasOutNpc: false,
      outNpcLabel: "",
      inLabel: destHasInPortal ? (lastStep.edge.inLabel || "") : "",
      inCoord: destHasInPortal && lastStep.edge.tx != null && lastStep.edge.ty != null ? [lastStep.edge.tx, lastStep.edge.ty] : null,
      outCoord: null,
      isStart: false,
      isDest: true,
    });
    activeRouteStops = stops;

    const sameRoute = Boolean(
      fastRes && regRes &&
      fastRes.steps.length === regRes.steps.length &&
      fastRes.cost === regRes.cost
    );

    const compareHtml = (!sameRoute && fastRes && regRes) ? `
      <div class="rr-compare-bar">
        <button type="button" class="rr-cmp-btn${state.routeMode === "fast" ? " active" : ""}" data-rmode="fast">
          ⚡ 最快捷径：${fastRes.steps.length} 步 · ${formatDurationCn(fastRes.cost)}（含回城卷/魔法种子/移动小盒/塔卷等）
        </button>
        <button type="button" class="rr-cmp-btn${state.routeMode === "regular" ? " active" : ""}" data-rmode="regular">
          🚢 常规路线：${regRes.steps.length} 步 · ${formatDurationCn(regRes.cost)}（免消耗道具 · 含常规坐车/坐船）
        </button>
      </div>
    ` : "";

    const transitCount = steps.filter((s) => s.edge.kind >= 3).length;

    // Build step list with automatic collapsible folding for consecutive long tower climbs (>= 4 floors)
    const stepsHtml = [];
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
            inner.push(_buildRouteStopHtml(k, stops[k]));
          }
          stepsHtml.push(`
            <details class="r-tower-group">
              <summary>🗼 连续沿「${tk}」通行 ${j - i} 层（${esc(firstFrom.mn)} → ${esc(lastTo.mn)}）· 点击展开逐层传送门图</summary>
              <div class="r-step-note" style="margin-top:5px">💡 ${tip}</div>
              <div class="r-tower-inner">${inner.join("")}</div>
            </details>
          `);
          i = j;
          continue;
        }
      }
      stepsHtml.push(_buildRouteStopHtml(i, stops[i]));
      i++;
    }
    // Append destination arrival card (also shows exact entry position + mini portal map!)
    stepsHtml.push(_buildRouteStopHtml(stops.length - 1, stops[stops.length - 1]));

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
            ${transitCount > 0 ? `<span class="badge b-boss">🚢 含 ${transitCount} 次跨区/快捷换乘</span>` : `<span class="badge b-reg">🚶 纯步行直达</span>`}
            <button type="button" class="rr-step-toggle-btn${state.routeShowStepMaps ? " on" : ""}" data-toggle-step-maps>
              🗺️ 每步传送门图：${state.routeShowStepMaps ? "开" : "关"}
            </button>
          </div>
        </div>
        ${compareHtml}
        <div class="route-steps">${stepsHtml.join("")}</div>
      </div>
    `;

    // Render unified W-Key WorldMap (clickable spots + route polyline) + mount inline step mini-maps + spotlight geo transit map!
    updateInteractiveWorldMap(stops, { preserveWmView });
    mountMiniPortalObservers();
    renderGeoTransitMap(activeRes);
  }

  let routeRenderSeq = 0;

  async function renderRouteView() {
    const seq = ++routeRenderSeq;
    const box = $("#routeResultBox");
    if (!navGraphData || !wmIndexData) {
      if (box && !navGraphData && !box.querySelector(".loading-box")) {
        box.innerHTML = `<div class="loading-box"><div class="spinner"></div><div>正在加载全服地图传送门网与 W 键世界大地图...</div></div>`;
      }
      try {
        await Promise.all([ensureNavGraph(), ensureWorldMapIndex()]);
      } catch (err) {
        if (seq !== routeRenderSeq) return;
        if (box) box.innerHTML = `<div class="empty">导航数据加载失败：${esc(err.message)}</div>`;
        return;
      }
      if (seq !== routeRenderSeq || state.tab !== "route") return;
    }
    syncRouteInputsFromState();
    const active = document.activeElement;
    if (active && (active.id === "routeFromInput" || active.id === "routeToInput")) {
      const which = active.id === "routeFromInput" ? "from" : "to";
      const isCommitted = active.value === (active.dataset.committed || "");
      renderRouteDropdown(which, isCommitted ? "" : active.value);
    }
    const curKey = `${state.routeFromId ?? ""}|${state.routeToId ?? ""}`;
    const keepView = Boolean(lastRenderedRouteKey && curKey === lastRenderedRouteKey);
    lastRenderedRouteKey = curKey;
    renderRouteResult({ preserveWmView: keepView });
  }

  async function planRouteToMap(destMapId) {
    closeAllModals(true);
    state.routeToId = Number(destMapId);
    if (state.routeFromId == null) state.routeFromId = 100000000;
    switchTab("route");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  let searchTimer = null;

  function closeAllModals(clearHash = true) {
    mapModalOpenSeq++;
    questModalOpenSeq++;
    closeWmSpotPopover();
    $("#mapModal").classList.remove("open");
    $("#mobModal").classList.remove("open");
    $("#questModal").classList.remove("open");
    document.body.style.overflow = "";
    if (activeMapViewer) {
      activeMapViewer.destroy();
      activeMapViewer = null;
    }
    if (clearHash && location.hash) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  }

  // ==================== NAVIGATION & VIEW SWITCH ====================
  function switchTab(tab, { carryQuery = null } = {}) {
    clearTimeout(searchTimer);
    if (state.tab !== tab) questModalOpenSeq++;
    closeWmSpotPopover();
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

      // Open Route Portal Navigation Modal (inline step map, step button, or modal Prev/Next)
      const rStepBtn = e.target.closest("[data-route-step]");
      if (rStepBtn && !rStepBtn.disabled) {
        e.stopPropagation();
        const idx = Number(rStepBtn.dataset.routeStep);
        if (idx >= 0 && idx < activeRouteStops.length) {
          openRouteMapModal(idx);
        }
        return;
      }

      // WorldMap zoom controls (+, -, reset)
      const wmZoomBtn = e.target.closest("[data-wm-zoom]");
      if (wmZoomBtn) {
        closeWmSpotPopover();
        const act = wmZoomBtn.dataset.wmZoom;
        if (act === "in") zoomWmAt(1.45);
        else if (act === "out") zoomWmAt(1 / 1.45);
        else resetWmZoom();
        return;
      }

      // Desktop side-panel row click (outside [起]/[终] buttons) sets active target
      const sideRow = e.target.closest("[data-wm-side-map]");
      if (sideRow && !e.target.closest("[data-wm-pick]")) {
        _applyWorldMapPointPick(state.routePickTarget, Number(sideRow.dataset.wmSideMap), { keepWmView: true });
        return;
      }

      // Retry loading WorldMap background image if network hiccupped
      const wmRetryBtn = e.target.closest("[data-wm-img-retry]");
      if (wmRetryBtn) {
        updateWmBgImage(wmRetryBtn.dataset.wmImgRetry, true);
        return;
      }

      // Switch W-Key WorldMap region (tabs, Back button, or popover drill-down)
      const wmGotoBtn = e.target.closest("[data-wm-goto]");
      if (wmGotoBtn) {
        switchWorldMapTo(Number(wmGotoBtn.dataset.wmGoto));
        return;
      }

      // WorldMap spot popover: pick Start or End directly
      const wmPickBtn = e.target.closest("[data-wm-pick]");
      if (wmPickBtn) {
        _applyWorldMapPointPick(wmPickBtn.dataset.wmPick, Number(wmPickBtn.dataset.wmMap), { keepWmView: true });
        return;
      }

      // WorldMap spot popover: scroll to step below
      const wmScrollBtn = e.target.closest("[data-wm-scroll-step]");
      if (wmScrollBtn) {
        const stopIdx = Number(wmScrollBtn.dataset.wmScrollStep);
        closeWmSpotPopover();
        const stepEl = document.getElementById(`rstep-${stopIdx}`);
        if (stepEl) {
          const detParent = stepEl.closest("details");
          if (detParent && !detParent.open) detParent.open = true;
          stepEl.scrollIntoView({ behavior: "smooth", block: "center" });
          stepEl.classList.add("is-flash");
          setTimeout(() => stepEl.classList.remove("is-flash"), 1400);
        }
        return;
      }

      // Close WorldMap spot popover
      if (e.target.closest("[data-wm-pop-close]")) {
        closeWmSpotPopover();
        return;
      }
      if (!e.target.closest("#wmSpotPopover") && !e.target.closest("#wmOverviewCanvas")) {
        closeWmSpotPopover();
      }

      // Toggle inline step portal maps ON/OFF
      const toggleStepMapsBtn = e.target.closest("[data-toggle-step-maps]");
      if (toggleStepMapsBtn) {
        state.routeShowStepMaps = !state.routeShowStepMaps;
        renderRouteResult({ preserveWmView: true });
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
          if (el) { el.value = ""; el.dataset.committed = ""; el.focus(); }
        } else {
          state.routeToId = null;
          const el = $("#routeToInput");
          if (el) { el.value = ""; el.dataset.committed = ""; el.focus(); }
        }
        renderRouteDropdown(w, "");
        renderQuickHubChips();
        renderRouteResult();
        return;
      }

      // Close route dropdowns when clicking outside combo (and restore uncommitted text)
      if (!e.target.closest(".route-combo")) {
        closeRouteDropdowns();
        revertUncommittedRouteInputs();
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
      if (!state.mapWeak && state.mapAvoidResist) {
        state.mapAvoidResist = false;
        const av = $("#mapAvoidResist");
        if (av) av.checked = false;
      }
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
    const wireRouteInput = (inp, which, dropSel) => {
      if (!inp) return;
      inp.addEventListener("focus", () => {
        closeRouteDropdowns();
        state.routePickTarget = which;
        syncRouteTargetButtons();
        const isCommitted = inp.value === (inp.dataset.committed || "");
        renderRouteDropdown(which, isCommitted ? "" : inp.value);
      });
      inp.addEventListener("input", () => renderRouteDropdown(which, inp.value));
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const drop = $(dropSel);
          const firstOpt = drop && !drop.hidden ? drop.querySelector(".route-opt") : null;
          if (firstOpt) {
            e.preventDefault();
            firstOpt.click();
          }
        }
      });
      const dropEl = $(dropSel);
      if (dropEl) {
        // Keep focus on input during desktop scrollbar drag / padding click / Safari button tap
        dropEl.addEventListener("mousedown", (e) => e.preventDefault());
      }
      const combo = inp.closest(".route-combo");
      if (combo) {
        combo.addEventListener("focusout", (e) => {
          // Only auto-close on focusout when focus moves to another real element outside combo (e.g. keyboard Tab);
          // outside clicks are handled by document click listener, avoiding Safari/scrollbar relatedTarget===null bugs!
          if (e.relatedTarget && !combo.contains(e.relatedTarget)) {
            const drop = $(dropSel);
            if (drop) drop.hidden = true;
            if (inp.value !== (inp.dataset.committed || "")) {
              inp.value = inp.dataset.committed || "";
            }
          }
        });
      }
    };
    wireRouteInput(rFromIn, "from", "#routeFromDrop");
    wireRouteInput(rToIn, "to", "#routeToDrop");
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
      if (state.questScope === "event" && state.questArea) {
        state.questArea = "";
        $$("#questAreaChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.qarea === ""));
      }
      state.questLimit = 48;
      renderQuestsView();
    });

    $("#questAreaChips").addEventListener("click", (e) => {
      const btn = e.target.closest(".chip");
      if (!btn) return;
      $$("#questAreaChips .chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      state.questArea = btn.dataset.qarea;
      if (state.questArea && state.questScope === "event") {
        state.questScope = "regular";
        $$("#questScopeChips .chip").forEach((c) => c.classList.toggle("active", c.dataset.qscope === "regular"));
      }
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

    // Mobile quick-hubs expand/collapse toggle & Back-to-Top button
    const hubsExpBtn = $("#routeHubsExpandBtn");
    if (hubsExpBtn) {
      hubsExpBtn.addEventListener("click", () => {
        const wrap = $("#routeQuickHubs");
        const row = hubsExpBtn.closest(".route-hubs-row");
        if (!wrap) return;
        const expanded = wrap.classList.toggle("is-expanded");
        if (row) row.classList.toggle("is-expanded", expanded);
        hubsExpBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
        hubsExpBtn.textContent = expanded ? "收起主城 ▴" : "全部主城 ▾";
      });
    }

    const backTopBtn = $("#backToTopBtn");
    if (backTopBtn) {
      backTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
      let scrollTicking = false;
      window.addEventListener("scroll", () => {
        if (scrollTicking) return;
        scrollTicking = true;
        window.requestAnimationFrame(() => {
          scrollTicking = false;
          backTopBtn.hidden = window.scrollY < 420;
        });
      }, { passive: true });
    }

    // ESC key & resize (ignore mobile URL-bar vertical-only resize so open bottom sheets stay open)
    let lastViewportW = window.innerWidth;
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeRouteDropdowns();
        revertUncommittedRouteInputs();
        closeWmSpotPopover();
        closeAllModals(true);
      }
    });
    window.addEventListener("hashchange", () => {
      if (DATA) handleInitialHash(true);
    });
    window.addEventListener("resize", () => {
      const curW = window.innerWidth;
      const widthChanged = Math.abs(curW - lastViewportW) > 1;
      lastViewportW = curW;
      if (activeMapViewer) {
        activeMapViewer._resize();
        activeMapViewer.draw();
      }
      if (state.tab === "route" && wmIndexData && widthChanged) {
        closeWmSpotPopover();
        drawActiveWorldMapCanvas();
        updateWmIdleHoverTip();
        $$("#routeResultBox .r-mini-canvas").forEach((c) => { delete c.dataset.hydrated; });
        mountMiniPortalObservers();
      }
    });
  }

  function handleInitialHash(fromHashChange = false) {
    const h = location.hash || "";
    const mMap = h.match(/^#map=(\d+)/);
    if (mMap) {
      const id = Number(mMap[1]);
      if (mapById.has(id)) openMapModal(id);
      else if (fromHashChange) closeAllModals(false);
      return;
    }
    const mMob = h.match(/^#mob=(\d+)/);
    if (mMob) {
      const id = Number(mMob[1]);
      if (mobById.has(id)) openMobModal(id);
      else if (fromHashChange) closeAllModals(false);
      return;
    }
    const mQuest = h.match(/^#quest=(\d+)/);
    if (mQuest) {
      switchTab("quests");
      openQuestModal(Number(mQuest[1]));
      return;
    }
    if (fromHashChange) {
      closeAllModals(false);
    }
  }

  // ==================== BOOT ====================
  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    // Register SW on HTTPS/public hosts for instant repeat loads; skip localhost dev preview
    const isLocal = location.hostname === "127.0.0.1" || location.hostname === "localhost";
    if (isLocal || location.protocol === "file:") return;
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then((reg) => {
      reg.update().catch(() => {});
    }).catch(() => {});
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
        : await fetch(withVer("./data/index.json")).then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status} 加载 data/index.json 失败`);
            return res.json();
          });
      prepareData(raw);
      $("#loadingBox").hidden = true;
      switchTab("maps");
      handleInitialHash();
      warmSecondaryDataInIdle();
    } catch (err) {
      const hintLine = location.protocol === "file:"
        ? `如在本地查看，请运行 <code>启动本地预览.bat</code> 打开（浏览器安全策略禁止 file:// 直接读取 JSON）。`
        : `请检查网络连接后刷新页面重试。`;
      $("#loadingBox").innerHTML = `
        <div style="color:#dc2626;font-weight:700;margin-bottom:6px">数据加载失败</div>
        <div style="font-size:12.5px;color:#64748b">${esc(err.message)}</div>
        <div style="font-size:12px;color:#64748b;margin-top:8px">${hintLine}</div>
      `;
    }
  }

  boot();
})();
