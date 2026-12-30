/**
 * 运行时词库层 —— 把「编译进包的内置课本」与「手机同步器导入的课本」合并成一个视图。
 *
 * 为什么不让手机端直接覆盖 words.js / books.js：
 *   快应用的 require 是编译期静态打包，运行期改不了模块内容；唯一可写的介质是 storage。
 *   所以内置词库保持不动，导入的课本按册落 storage，查询时做合并 —— 内置册永不被破坏，
 *   移除导入册也只是删一个 storage 键，不会出现「删错了把教材删没了」。
 *
 * 存储结构（按册分键，避免单键超大）：
 *   wd_di          索引 { v:1, ts, books:[{ k, n, u:[{k,c}] }] }
 *   wd_db_<key>    单册 { v:1, units:[{ k, ids:[...] }], words:{ id:{i,e,ip,cn,p,t} } }
 * 索引里 u.c 是词数缓存，用于列表展示，不必为显示数量去读整册。
 *
 * 词条字段与 words.js 保持一致（i/e/ip/cn/p/t），合并后上层无需区分来源。
 */
var storage = require("@system.storage")
var BUILT_BOOKS = require("./books.js")
var BUILT_WORDS = require("./words.js")

var K_INDEX = "wd_di"
var PREFIX = "wd_db_"

var IDX = { v: 1, ts: 0, books: [] }
var CACHE = {} // key -> { units:[{k,ids}], words:{id:w} }
var ready = false
var boot = null

function built() {
  if (!boot) {
    var byId = {}
    for (var i = 0; i < BUILT_WORDS.length; i++) byId[BUILT_WORDS[i].i] = BUILT_WORDS[i]
    boot = { books: BUILT_BOOKS.books, order: BUILT_BOOKS.order, byId: byId }
  }
  return boot
}

function parse(str, def) {
  try {
    var o = JSON.parse(String(str))
    return o || def
  } catch (e) {
    return def
  }
}

function parseIndex(v) {
  var o = parse(v, null)
  if (o && o.books && o.books.length !== undefined) IDX = o
}

// 逐册读入内存：册数很少（用户导入几本），一次读完换来同步查询，避免页面里到处写异步回调。
function loadEach(i, done) {
  if (i >= IDX.books.length) {
    ready = true
    if (typeof done === "function") done()
    return
  }
  var k = IDX.books[i].k
  storage.get({
    key: PREFIX + k,
    success: function (v) {
      var o = parse(v, null)
      if (o && o.units) CACHE[k] = { units: o.units, words: o.words || {} }
      loadEach(i + 1, done)
    },
    fail: function () {
      loadEach(i + 1, done)
    }
  })
}

/** 页面 onInit 里调用；已就绪则同步回调，不重复读盘。 */
function init(cb) {
  if (ready) {
    if (typeof cb === "function") cb()
    return
  }
  storage.get({
    key: K_INDEX,
    success: function (v) {
      parseIndex(v)
      loadEach(0, cb)
    },
    fail: function () {
      loadEach(0, cb)
    }
  })
}

function importedKeys() {
  var out = []
  for (var i = 0; i < IDX.books.length; i++) out.push(IDX.books[i].k)
  return out
}

/** 单册合并视图：内置优先于同名导入册（同名时导入册覆盖，保持「导的算数」） */
function viewBook(k) {
  if (CACHE[k]) return { n: null, units: CACHE[k].units, own: true }
  var b = built().books[k]
  if (b) return { n: b.n, units: b.u, own: false }
  return null
}

function bookName(k) {
  var b = built().books[k]
  if (b) return b.n
  for (var i = 0; i < IDX.books.length; i++) {
    if (IDX.books[i].k === k) return IDX.books[i].n
  }
  return k
}

/** 首页/设置页用的册列表：内置在前，导入册追加（同名册以导入内容替换，位置不变） */
function bookList() {
  var out = []
  var seen = {}
  var order = built().order
  for (var i = 0; i < order.length; i++) {
    var k = order[i]
    var b = built().books[k]
    var units = CACHE[k] ? CACHE[k].units : b.u
    var list = []
    for (var j = 0; j < units.length; j++) list.push({ k: units[j].k, n: units[j].ids.length })
    out.push({ key: k, name: b.n, units: list, imported: !!CACHE[k] })
    seen[k] = true
  }
  for (var m = 0; m < IDX.books.length; m++) {
    var it = IDX.books[m]
    if (seen[it.k]) continue
    var uu = []
    var cu = it.u || []
    for (var n = 0; n < cu.length; n++) uu.push({ k: cu[n].k, n: cu[n].c || 0 })
    out.push({ key: it.k, name: it.n, units: uu, imported: true })
  }
  return out
}

function word(id) {
  var b = built().byId[id]
  if (b) return b
  for (var k in CACHE) {
    var w = CACHE[k].words[id]
    if (w) return w
  }
  return null
}

// range: "all" | "g7a" | "g7a|U1"
function pool(range) {
  var out = []
  var parts = String(range || "all").split("|")
  var bk = parts[0]
  var unit = parts[1] || null
  if (bk === "all") {
    var list = bookList()
    for (var i = 0; i < list.length; i++) {
      out = out.concat(pool(list[i].key))
    }
    return out
  }
  var v = viewBook(bk)
  if (!v) return out
  for (var j = 0; j < v.units.length; j++) {
    if (!unit || v.units[j].k === unit) out = out.concat(v.units[j].ids)
  }
  return out
}

function unitIds(bk, unit) {
  return pool(String(bk) + "|" + String(unit))
}

/** 规范化手机发来的册：补 id、压缩字段、统计每单元词数 */
function normalize(book) {
  var k = String(book.key || book.k || "").replace(/[^a-zA-Z0-9_-]/g, "")
  if (!k) throw new Error("缺册标识 key")
  var name = String(book.name || book.n || k)
  var unitsIn = book.units || book.u || []
  var words = {}
  var units = []
  for (var i = 0; i < unitsIn.length; i++) {
    var u = unitsIn[i]
    var uk = String(u.k || u.unit || "")
    var ws = u.words || u.w || []
    var ids = []
    for (var j = 0; j < ws.length; j++) {
      var w = ws[j] || {}
      var id = String(w.id || w.i || uk + "-" + (j + 1))
      var en = String(w.en || w.e || "")
      if (!en) continue
      words[id] = {
        i: id,
        e: en,
        ip: String(w.ipa || w.ip || ""),
        cn: String(w.cn || ""),
        p: String(w.pos || w.p || ""),
        t: w.type === "phrase" || w.t === 1 ? 1 : 0
      }
      ids.push(id)
    }
    if (ids.length) units.push({ k: uk, ids: ids })
  }
  var count = 0
  for (var m = 0; m < units.length; m++) count += units[m].ids.length
  if (!count) throw new Error("没有可用词条")
  return { k: k, n: name, units: units, words: words, count: count }
}

function syncIndex(entry, cb) {
  var found = -1
  for (var i = 0; i < IDX.books.length; i++) {
    if (IDX.books[i].k === entry.k) found = i
  }
  var unitsMeta = []
  for (var j = 0; j < entry.units.length; j++) {
    unitsMeta.push({ k: entry.units[j].k, c: entry.units[j].ids.length })
  }
  var meta = { k: entry.k, n: entry.n, u: unitsMeta }
  if (found >= 0) IDX.books[found] = meta
  else IDX.books.push(meta)
  IDX.ts = Date.now()
  storage.set({
    key: K_INDEX,
    value: JSON.stringify(IDX),
    success: function () {
      if (typeof cb === "function") cb()
    },
    fail: function () {
      if (typeof cb === "function") cb()
    }
  })
}

/** 导入/更新一册：整册覆盖写（同 key 即更新），先写册数据再写索引，避免索引指向半截数据 */
function upsertBook(book, cb) {
  var e
  try {
    e = normalize(book)
  } catch (err) {
    if (typeof cb === "function") cb({ ok: false, reason: String(err.message || err) })
    return
  }
  storage.set({
    key: PREFIX + e.k,
    value: JSON.stringify({ v: 1, units: e.units, words: e.words }),
    success: function () {
      CACHE[e.k] = { units: e.units, words: e.words }
      syncIndex(e, function () {
        if (typeof cb === "function") cb({ ok: true, key: e.k, name: e.n, words: e.count, units: e.units.length })
      })
    },
    fail: function () {
      if (typeof cb === "function") cb({ ok: false, reason: "storage write failed" })
    }
  })
}

/** 移除导入册。内置册不可移除（不在索引里，这里也拒绝显式传入内置 key） */
function removeBook(k, cb) {
  var key = String(k || "")
  if (!key) {
    if (typeof cb === "function") cb({ ok: false, reason: "缺 key" })
    return
  }
  if (built().books[key]) {
    if (typeof cb === "function") cb({ ok: false, reason: "内置课本不可移除" })
    return
  }
  var next = []
  for (var i = 0; i < IDX.books.length; i++) {
    if (IDX.books[i].k !== key) next.push(IDX.books[i])
  }
  IDX.books = next
  IDX.ts = Date.now()
  delete CACHE[key]
  try {
    storage.delete({ key: PREFIX + key, fail: function () {} })
  } catch (e) {}
  storage.set({
    key: K_INDEX,
    value: JSON.stringify(IDX),
    success: function () {
      if (typeof cb === "function") cb({ ok: true, key: key })
    },
    fail: function () {
      if (typeof cb === "function") cb({ ok: true, key: key })
    }
  })
}

/** 同步器拉列表用的摘要：只报导入册（内置册是固件的一部分，手机端不需要管） */
function summary() {
  var books = []
  var total = 0
  for (var i = 0; i < IDX.books.length; i++) {
    var it = IDX.books[i]
    var words = 0
    var units = []
    for (var j = 0; j < (it.u || []).length; j++) {
      words += it.u[j].c || 0
      units.push({ k: it.u[j].k, c: it.u[j].c || 0 })
    }
    total += words
    books.push({ key: it.k, name: it.n, words: words, units: units })
  }
  return { v: 1, ts: IDX.ts || 0, total: total, books: books, builtin: built().order.slice() }
}

function reset() {
  IDX = { v: 1, ts: 0, books: [] }
  CACHE = {}
  ready = false
}

module.exports = {
  init: init,
  bookList: bookList,
  bookName: bookName,
  pool: pool,
  unitIds: unitIds,
  word: word,
  importedKeys: importedKeys,
  upsertBook: upsertBook,
  removeBook: removeBook,
  summary: summary,
  reset: reset
}
