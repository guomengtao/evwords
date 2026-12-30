/**
 * 背诵状态机 —— 本产品唯一的「算法资产」。
 *
 * 三条设计判断（来自数据体检与产品讨论）：
 *   1. 「背过了」不能当布尔值。判定掌握用 streak >= 2（跨两次会话连续答对），
 *      运气只能骗到一次，第二次必然被拉回来。
 *   2. 交叉错词要单独提权。pass>0 && fail>0 且当前仍错的词最容易被误判为已掌握，
 *      这类词给额外权重，排在「从没对过」的顽固词之后、新词之前。
 *   3. 已掌握的词不是不再出现，而是按 3 天间隔回访（抽检），否则一学期后全忘。
 *
 * 状态存储（storage key = wd_s）：{ v:1, d:{ wordId: [pass, fail, streak, lastTs] } }
 * 只存有记录词，未背过的词不占空间。612 词全背完约 30KB。
 *
 * 2026-12-10 扩展：上一轮成绩落 wd_r（结果页跨进程可读），会话内记 t0 与 label；
 * 错题库、单元单独测试全部从 d 派生，不新增存储结构。
 */
var storage = require("@system.storage")

var K_STATE = "wd_s"
var K_CFG = "wd_c"

var MASTER_STREAK = 2
var REVIEW_GAP = 3 * 24 * 3600 * 1000

var S = { v: 1, d: {} }
var CFG = { range: "g7a", mode: "cn2en", onlyNew: false, size: 20 }
var dirty = 0

// 上一轮成绩（结果页跨进程重进也能读到，故同时落 storage）
var K_LAST = "wd_r"
var LAST = null

// 每题理想作答 7 秒；超过 25 秒/题速度分归零（手环上慢到这个程度基本是没想起来）
var IDEAL_SEC = 7
var SLOW_SEC = 25

function load(cb) {
  // 先就绪运行时词库（手机同步器导入的课本）再读背诵状态。
  // 页面里 bookList/pool 都是同步调用，词库没就绪就取词会漏掉导入册 ——
  // 表现就是「同步器说导入成功，手环首页看不到」。
  DICT.init(function () {
    loadState(cb)
  })
}

function loadState(cb) {
  storage.get({
    key: K_STATE,
    success: function (v) {
      if (v) {
        try {
          var o = JSON.parse(String(v))
          if (o && o.d) S = o
        } catch (e) {}
      }
      storage.get({
        key: K_CFG,
        success: function (c) {
          if (c) {
            try {
              var o2 = JSON.parse(String(c))
              if (o2) for (var k in o2) CFG[k] = o2[k]
            } catch (e) {}
          }
          readLast(cb)
        },
        fail: function () {
          readLast(cb)
        }
      })
    },
    fail: function () {
      readLast(cb)
    }
  })
}

function readLast(cb) {
  storage.get({
    key: K_LAST,
    success: function (v) {
      if (v) {
        try {
          var o = JSON.parse(String(v))
          if (o && o.total >= 0) LAST = o
        } catch (e) {}
      }
      if (typeof cb === "function") cb()
    },
    fail: function () {
      if (typeof cb === "function") cb()
    }
  })
}

// 会话落 storage：Vela 上模块级 SES 跨页面不保证共享（router.push 后可能重新求值），
// 单元测试 / 错词重练的队列必须持久化，否则背诵页会静默退化成「整册前 20 词」。
var K_SES = "wd_q"

function saveSes() {
  if (!SES) return
  var o = {
    q: SES.q.slice(0, 60), i: SES.i, r: SES.right, w: SES.wrong,
    lb: SES.label || "", t0: SES.t0, p: SES.pass || 1, ag: SES.again || []
  }
  storage.set({ key: K_SES, value: JSON.stringify(o) })
}

function restore(cb) {
  if (SES && SES.q && SES.q.length) {
    if (typeof cb === "function") cb()
    return
  }
  storage.get({
    key: K_SES,
    success: function (v) {
      if (v) {
        try {
          var o = JSON.parse(String(v))
          if (o && o.q && o.q.length) {
            SES = {
              q: o.q, i: o.i || 0, right: o.r || 0, wrong: o.w || 0,
              revealed: false, again: o.ag || [], pass: o.p || 1,
              t0: o.t0 || Date.now(), label: o.lb || "", ids: o.q.slice()
            }
          }
        } catch (e) {}
      }
      if (typeof cb === "function") cb()
    },
    fail: function () {
      if (typeof cb === "function") cb()
    }
  })
}

function flush(cb) {
  dirty = 0
  var f = cb || function () {}
  storage.set({ key: K_STATE, value: JSON.stringify(S), success: f, fail: f })
}

function saveCfg() {
  storage.set({ key: K_CFG, value: JSON.stringify(CFG), success: function () {}, fail: function () {} })
}

// 词库来源统一走运行时层：内置课本 + 手机同步器导入的课本在 dictstore 里合并。
// 这样单元测试、错词重练、首页分组对「导入的课本」一视同仁，不需要任何分支判断。
var DICT = require("./dictstore.js")

function word(id) {
  return DICT.word(id)
}

function bookList() {
  return DICT.bookList()
}

// range: "all" | "g7a" | "g7b" | "g7a|U1"
function pool(range) {
  return DICT.pool(range)
}

function st(id) {
  return S.d[id] || null
}

function score(id) {
  var a = st(id)
  if (!a) return 2
  var pass = a[0]
  var fail = a[1]
  var streak = a[2]
  var last = a[3]
  if (streak >= MASTER_STREAK) {
    return Date.now() - last > REVIEW_GAP ? 1 : -1000
  }
  var s = fail * 3 - streak * 2
  if (pass > 0 && fail > 0) s += 3
  if (streak === 0 && fail > 0) s += 2
  return s
}

function buildQueue(range, opts) {
  var ids = pool(range)
  var onlyNew = opts && opts.onlyNew
  var size = (opts && opts.size) || CFG.size
  var scored = []
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i]
    if (onlyNew && st(id)) continue
    var sc = score(id)
    if (sc <= -1000) continue
    scored.push({ id: id, sc: sc + Math.random() * 0.5 })
  }
  scored.sort(function (p, q) {
    return q.sc - p.sc
  })
  var out = []
  for (var j = 0; j < scored.length && j < size; j++) out.push(scored[j].id)
  return out
}

var SES = null

function start(range, opts) {
  var o = opts || {}
  var q = buildQueue(range || CFG.range, {
    onlyNew: o.onlyNew === undefined ? CFG.onlyNew : o.onlyNew,
    size: o.size || CFG.size
  })
  return begin(q, o.label || "")
}

// 直接给词表开一轮：单元单独测试、错词重练都走这里
function startCustom(ids, label) {
  return begin((ids || []).slice(0, 60), label || "")
}

function begin(q, label) {
  SES = {
    q: q,
    i: 0,
    right: 0,
    wrong: 0,
    revealed: false,
    again: [],
    // 本轮每个错词错了几次：结果页「最常错」列表就靠它，与 again（重练队列）分开，
    // 因为 again 在第二遍开始时会被清空，而成绩页要的是整轮统计。
    err: {},
    pass: 1,
    t0: Date.now(),
    label: label,
    ids: q.slice()
  }
  saveSes()
  return SES.q.length
}

function current() {
  if (!SES || SES.i >= SES.q.length) return null
  return { w: word(SES.q[SES.i]), no: SES.i + 1, total: SES.q.length }
}

function reveal() {
  if (SES) SES.revealed = true
}

/**
 * 递减式轮次：首遍走完若还有本轮错词，则把它们再来一遍，最多 3 遍。
 * 上限 3 遍是刻意的 —— 卡在 5 个词上来回循环，体验比背不过更差。
 */
function answer(ok) {
  if (!SES || SES.i >= SES.q.length) return { done: true, right: SES ? SES.right : 0, wrong: SES ? SES.wrong : 0 }
  var id = SES.q[SES.i]
  var a = S.d[id]
  if (!a) a = S.d[id] = [0, 0, 0, 0]
  if (ok) {
    a[0] += 1
    a[2] += 1
    SES.right++
  } else {
    a[1] += 1
    a[2] = 0
    SES.wrong++
    SES.again.push(id)
    if (SES.err) SES.err[id] = (SES.err[id] || 0) + 1
  }
  a[3] = Date.now()
  dirty++
  if (dirty >= 5) flush()
  SES.i++
  SES.revealed = false
  if (SES.i >= SES.q.length && SES.again.length && SES.pass < 3) {
    SES.pass += 1
    SES.q = SES.again
    SES.again = []
    SES.i = 0
  }
  saveSes()
  return { done: SES.i >= SES.q.length, right: SES.right, wrong: SES.wrong }
}

function sessionInfo() {
  if (!SES) return { done: true, no: 0, total: 0, right: 0, wrong: 0 }
  return { done: SES.i >= SES.q.length, no: SES.i + 1, total: SES.q.length, right: SES.right, wrong: SES.wrong }
}

function stats(range) {
  var ids = pool(range || "all")
  var seen = 0
  var mastered = 0
  var stubborn = 0
  for (var i = 0; i < ids.length; i++) {
    var a = st(ids[i])
    if (!a) continue
    seen++
    if (a[2] >= MASTER_STREAK) mastered++
    else if (a[1] >= 3) stubborn++
  }
  return {
    total: ids.length,
    seen: seen,
    mastered: mastered,
    stubborn: stubborn,
    rate: ids.length ? Math.round((mastered / ids.length) * 100) : 0
  }
}

/**
 * 本轮成绩 —— 时长按墙钟算（含回想时间，这才是真实成本），
 * 正确率按「答对次数 / 总作答次数」，评分 85% 权重给正确率、15% 给速度。
 * 顺序固定：先算分再落盘，结果页与首页读到的是同一份。
 */
function summary() {
  if (!SES) return LAST
  var answered = SES.right + SES.wrong
  var sec = Math.max(1, Math.round((Date.now() - SES.t0) / 1000))
  var acc = answered ? Math.round((SES.right / answered) * 100) : 0
  var per = answered ? sec / answered : sec
  var speed = per <= IDEAL_SEC ? 1 : Math.max(0, 1 - (per - IDEAL_SEC) / (SLOW_SEC - IDEAL_SEC))
  var score = Math.round(acc * 0.85 + speed * 15)
  // 本轮最常错：按本轮错次降序（不是历史 fail 次数，成绩页说的是「这一组」）
  var errArr = []
  if (SES.err) {
    for (var ek in SES.err) {
      var ew = word(ek)
      if (ew) errArr.push({ i: ek, e: ew.e, cn: ew.cn, p: ew.p || '', n: SES.err[ek] })
    }
  }
  errArr.sort(function (a, b) {
    return b.n - a.n
  })
  var out = {
    label: SES.label || "",
    total: answered,
    right: SES.right,
    wrong: SES.wrong,
    sec: sec,
    acc: acc,
    score: score,
    rating: score >= 90 ? "优秀" : score >= 75 ? "良好" : score >= 60 ? "及格" : "再练练",
    errs: errArr.slice(0, 4),
    ts: Date.now()
  }
  LAST = out
  storage.set({ key: K_LAST, value: JSON.stringify(out), success: function () {}, fail: function () {} })
  return out
}

function lastResult() {
  return LAST
}

// 结果页「再来一组」：同一批词原样重跑，不重新抽题
function restart() {
  if (!SES) return 0
  return begin(SES.ids.slice(), SES.label)
}

/**
 * 错题库 —— 只要历史上错过一次就在库里，按错误次数降序。
 * 「经常错的题」= fail >= 2，单独标出来给用户一眼看到（首页与错题库页顶部都用它）。
 */
function wrongWords() {
  var out = []
  for (var id in S.d) {
    var a = S.d[id]
    if (!a || a[1] <= 0) continue
    var w = word(id)
    if (!w) continue
    out.push({
      id: id,
      en: w.e,
      cn: w.cn,
      pos: w.p || "",
      ip: w.ip || "",
      fail: a[1],
      pass: a[0],
      mastered: a[2] >= MASTER_STREAK
    })
  }
  out.sort(function (p, q) {
    if (q.fail !== p.fail) return q.fail - p.fail
    return q.pass - p.pass
  })
  return out
}

function wrongCount() {
  var n = 0
  for (var id in S.d) if (S.d[id] && S.d[id][1] > 0) n++
  return n
}

function hotWrongCount() {
  var n = 0
  for (var id in S.d) if (S.d[id] && S.d[id][1] >= 2) n++
  return n
}

// 某单元的词表（首页点单元直接开测）
function unitIds(bk, unit) {
  return pool(bk + "|" + unit)
}

module.exports = {
  load: load,
  flush: flush,
  cfg: function () {
    return CFG
  },
  setCfg: function (patch) {
    for (var k in patch) CFG[k] = patch[k]
    saveCfg()
  },
  bookList: bookList,
  pool: pool,
  unitIds: unitIds,
  restore: restore,
  saveSes: saveSes,
  word: word,
  start: start,
  startCustom: startCustom,
  current: current,
  reveal: reveal,
  answer: answer,
  sessionInfo: sessionInfo,
  stats: stats,
  summary: summary,
  lastResult: lastResult,
  restart: restart,
  wrongWords: wrongWords,
  wrongCount: wrongCount,
  hotWrongCount: hotWrongCount,
  // 词库同步：设置页展示与同步器握手都要读摘要，统一从这里出
  dict: DICT,
  dictSummary: function () {
    return DICT.summary()
  },
  MASTER_STREAK: MASTER_STREAK
}
