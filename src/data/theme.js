/**
 * 主题模块 —— 10 套配色，逐字节取自 ev/class-schedule/src/data/store.js 的 THEMES。
 *
 * 为什么不重新调色：那 10 套是课程表长期真机调过的。改色只会让「同一套主题
 * 在两个应用里颜色不一样」，反而更难维护。母版与产品共用同一份色值。
 *
 * 字段是两套体系的并集（countdown 用 keyBg，课程表用 progressOngoing/Done），
 * 谁也不缺，复制到任何产品都不用二次补字段。
 *
 * 持久化：storage key = "tm_theme"，存主题 key 字符串。读到脏值一律回落 blue。
 */
var storage = require("@system.storage")

var THEME_KEY = "tm_theme"
var DEFAULT_KEY = "blue"

var THEMES = {
  blue: {
    name: "深空蓝",
    bg: "#1a1a2e",
    card: "#16213e",
    cardLight: "#0f3460",
    accent: "#7ec8e3",
    text: "#ffffff",
    textSecondary: "#888899",
    textMuted: "#555566",
    border: "#0f3460",
    borderLight: "#2a2a5a",
    keyBg: "#1a1a3e",
    keyBorder: "#2a2a5a",
    btnSecondary: "#333355",
    btnSecondaryText: "#a0a0b0",
    deleteBg: "#2a1a3e",
    deleteText: "#e08080",
    progressOngoing: "rgba(126,200,227,0.2)",
    progressDone: "rgba(74,138,154,0.25)"
  },
  green: {
    name: "翡翠绿",
    bg: "#1a2e1a",
    card: "#1a3a1a",
    cardLight: "#0f4a20",
    accent: "#7ec8a0",
    text: "#ffffff",
    textSecondary: "#889988",
    textMuted: "#556655",
    border: "#0f4a20",
    borderLight: "#2a4a2a",
    keyBg: "#1a2e1a",
    keyBorder: "#2a4a2a",
    btnSecondary: "#334433",
    btnSecondaryText: "#a0b0a0",
    deleteBg: "#2a2e1a",
    deleteText: "#e0c880",
    progressOngoing: "rgba(126,200,160,0.2)",
    progressDone: "rgba(74,138,106,0.25)"
  },
  red: {
    name: "珊瑚红",
    bg: "#2e1a1a",
    card: "#3a1a1a",
    cardLight: "#4a2020",
    accent: "#e37e7e",
    text: "#ffffff",
    textSecondary: "#998888",
    textMuted: "#665555",
    border: "#4a2020",
    borderLight: "#5a2a2a",
    keyBg: "#3a1a1a",
    keyBorder: "#4a2a2a",
    btnSecondary: "#553333",
    btnSecondaryText: "#b0a0a0",
    deleteBg: "#3a1a2a",
    deleteText: "#e38080",
    progressOngoing: "rgba(227,126,126,0.2)",
    progressDone: "rgba(154,74,74,0.25)"
  },
  dark: {
    name: "暗夜黑",
    bg: "#000000",
    card: "#0a0a0a",
    cardLight: "#111111",
    accent: "#666666",
    text: "#cccccc",
    textSecondary: "#666666",
    textMuted: "#444444",
    border: "#1a1a1a",
    borderLight: "#222222",
    keyBg: "#0a0a0a",
    keyBorder: "#1a1a1a",
    btnSecondary: "#222222",
    btnSecondaryText: "#888888",
    deleteBg: "#1a0a0a",
    deleteText: "#aa6666",
    progressOngoing: "rgba(102,102,102,0.2)",
    progressDone: "rgba(68,68,68,0.25)"
  },
  gray: {
    name: "深空灰",
    bg: "#1a1a1a",
    card: "#242424",
    cardLight: "#1a1a1a",
    accent: "#888899",
    text: "#e0e0e0",
    textSecondary: "#888899",
    textMuted: "#555566",
    border: "#2a2a2a",
    borderLight: "#333333",
    keyBg: "#1a1a1a",
    keyBorder: "#2a2a2a",
    btnSecondary: "#333333",
    btnSecondaryText: "#999999",
    deleteBg: "#2a1a1a",
    deleteText: "#cc8888",
    progressOngoing: "rgba(136,136,153,0.2)",
    progressDone: "rgba(85,85,102,0.25)"
  },
  purple: {
    name: "紫魅影",
    bg: "#1a0a2e",
    card: "#2a1a3a",
    cardLight: "#3a204a",
    accent: "#b07ec8",
    text: "#e0d0e8",
    textSecondary: "#9988aa",
    textMuted: "#665577",
    border: "#3a204a",
    borderLight: "#4a2a5a",
    keyBg: "#2a1a3a",
    keyBorder: "#3a2a4a",
    btnSecondary: "#443355",
    btnSecondaryText: "#b0a0c0",
    deleteBg: "#3a1a2a",
    deleteText: "#e080c0",
    progressOngoing: "rgba(176,126,200,0.2)",
    progressDone: "rgba(106,74,122,0.25)"
  },
  light: {
    name: "晨光白",
    bg: "#f0f0f0",
    card: "#ffffff",
    cardLight: "#e8e8e8",
    accent: "#4a90d9",
    text: "#222222",
    textSecondary: "#888888",
    textMuted: "#aaaaaa",
    border: "#d0d0d0",
    borderLight: "#e0e0e0",
    keyBg: "#ffffff",
    keyBorder: "#d0d0d0",
    btnSecondary: "#e0e0e0",
    btnSecondaryText: "#666666",
    deleteBg: "#f0e0e0",
    deleteText: "#cc6666",
    progressOngoing: "rgba(74,144,217,0.2)",
    progressDone: "rgba(42,90,138,0.25)"
  },
  warm: {
    name: "暖阳米",
    bg: "#f5f0e8",
    card: "#ffffff",
    cardLight: "#f0ece4",
    accent: "#c4a882",
    text: "#332211",
    textSecondary: "#887766",
    textMuted: "#998877",
    border: "#e0d8cc",
    borderLight: "#e8e0d4",
    keyBg: "#ffffff",
    keyBorder: "#d0c8bc",
    btnSecondary: "#e8e0d4",
    btnSecondaryText: "#887766",
    deleteBg: "#f0e0d8",
    deleteText: "#cc8866",
    progressOngoing: "rgba(196,168,130,0.2)",
    progressDone: "rgba(138,106,74,0.25)"
  },
  forest: {
    name: "护眼绿",
    bg: "#1a2a1a",
    card: "#0a1a0a",
    cardLight: "#0a2a0a",
    accent: "#6a9a6a",
    text: "#c0d0c0",
    textSecondary: "#7a8a7a",
    textMuted: "#5a6a5a",
    border: "#0a2a0a",
    borderLight: "#1a3a1a",
    keyBg: "#0a1a0a",
    keyBorder: "#1a2a1a",
    btnSecondary: "#2a3a2a",
    btnSecondaryText: "#8a9a8a",
    deleteBg: "#1a2a1a",
    deleteText: "#aa8866",
    progressOngoing: "rgba(106,154,106,0.2)",
    progressDone: "rgba(58,90,58,0.25)"
  },
  amber: {
    name: "琥珀金",
    bg: "#2a1a0a",
    card: "#3a2a1a",
    cardLight: "#4a3a2a",
    accent: "#d4a060",
    text: "#f0e0c0",
    textSecondary: "#a09070",
    textMuted: "#807060",
    border: "#4a3a2a",
    borderLight: "#5a4a3a",
    keyBg: "#3a2a1a",
    keyBorder: "#4a3a2a",
    btnSecondary: "#554433",
    btnSecondaryText: "#b0a090",
    deleteBg: "#3a2a1a",
    deleteText: "#e0a060",
    progressOngoing: "rgba(212,160,96,0.2)",
    progressDone: "rgba(138,106,58,0.25)"
  }
}

// 展示顺序：冷 → 绿 → 红 → 暖 → 紫 → 中性 → 浅色（默认 blue 排第一）
var ORDER = ["blue", "green", "forest", "red", "amber", "purple", "dark", "gray", "light", "warm"]

// 浅色名单：决定 isLightTheme 分支，只认这两套
var LIGHT_KEYS = ["light", "warm"]

var currentKey = DEFAULT_KEY

function fallback(key) {
  return THEMES[key] ? key : DEFAULT_KEY
}

// 异步回调形态，与课程表 store.getTheme 同签名：getTheme(function (theme, key) {})
function getTheme(cb) {
  storage.get({
    key: THEME_KEY,
    success: function (v) {
      currentKey = fallback(v ? String(v) : "")
      if (typeof cb === "function") cb(THEMES[currentKey], currentKey)
    },
    fail: function () {
      currentKey = DEFAULT_KEY
      if (typeof cb === "function") cb(THEMES[currentKey], currentKey)
    }
  })
}

function themeOf(key) {
  return THEMES[fallback(key || currentKey)]
}

function setTheme(key, cb) {
  var k = fallback(key)
  currentKey = k
  storage.set({
    key: THEME_KEY,
    value: k,
    success: function () {
      if (typeof cb === "function") cb(THEMES[k], k)
    },
    fail: function () {
      if (typeof cb === "function") cb(THEMES[k], k)
    }
  })
}

// 模板里不能对对象做 for-in（Vela 不支持），所以渲染用数组
function listThemes() {
  var out = []
  for (var i = 0; i < ORDER.length; i++) {
    var k = ORDER[i]
    var t = THEMES[k]
    out.push({
      key: k,
      name: t.name,
      bg: t.bg,
      card: t.card,
      accent: t.accent,
      text: t.text,
      swatch: "background-color: " + t.bg,
      dot: "background-color: " + t.accent
    })
  }
  return out
}

function isLightTheme() {
  return LIGHT_KEYS.indexOf(currentKey) >= 0
}

module.exports = {
  THEMES: THEMES,
  ORDER: ORDER,
  DEFAULT_KEY: DEFAULT_KEY,
  getTheme: getTheme,
  setTheme: setTheme,
  themeOf: themeOf,
  listThemes: listThemes,
  isLightTheme: isLightTheme
}
