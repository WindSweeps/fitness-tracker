/*
 * FitnessData — dependency-free local data model (window.FitnessData / CommonJS).
 *
 * createDatabase()                 Fresh version 1 database, including catalog.
 * emptyRecord(date)                All optional measurements null; no fake data.
 * normalizeRecord(record)          Typed, normalized record; throws on bad input.
 * normalizeExercise(exercise)      Typed catalog entry; throws on bad input.
 * validateDatabase(value)          Validated deep copy; throws on bad input.
 * load(storage?)                  { ok, db, error }; db is null on read failure.
 * save(db, storage?)               { ok, error }; validates before writing.
 * exportJSON(db) / importJSON(str)  Versioned JSON backup; import throws on error.
 * mergeDatabases(a,b,options?)     { db, conflicts, applied }; conflicts are
 *                                 { records: [date], exercises: [id] }. Unless
 *                                 replaceConflicts:true, conflicts abort merge.
 * intakeTotal(record)              依次采用全天总量、已填餐食合计、营养素折算。
 * trainingEnergy(record, weight)   活动能量和来源，缺失时按体重和时长估算。
 * hasRecordData(record)            Meaningful data check; zero counts as data.
 * isValidDate(str) / safeMediaURL(str) / localDate(date?)
 *
 * Measurements must be numbers or null. Convert blank form inputs to null.
 * Text is plain text, not HTML: render user strings with textContent (or escape
 * them for HTML). Media URLs are validated separately. This module never fetches
 * media, sends health data, or clears a failed/corrupt localStorage entry.
 */
(function (root, factory) {
  "use strict";
  const api = factory(root ? root.FormMuscles : require("./muscles.js"));
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FitnessData = api;
})(typeof window !== "undefined" ? window : null, function (muscles) {
  "use strict";

  const STORAGE_KEY = "fitness-tracker:v1";
  const TRAINING_TYPES = Object.freeze([
    "足球", "力量训练", "跑步", "骑行", "游泳", "间歇训练", "步行", "灵活性训练", "其他", "休息"
  ]);
  const CATEGORIES = Object.freeze(["胸部", "背部", "肩部", "腿部", "手臂", "核心", "全身", "灵活性"]);
  const SPLITS = Object.freeze(["上肢推", "上肢拉", "下肢"]);
  const RECORD_KEYS = [
    "date", "weight", "gripLeft", "gripRight", "trainingTypes", "duration",
    "activeEnergy", "totalEnergy", "avgHeartRate", "exertion", "fatigue",
    "intake", "meals", "notes", "updatedAt", "protein", "carbs", "fat", "splits", "workout", "energySource"
  ];
  const EXERCISE_KEYS = ["id", "name", "category", "equipment", "description", "gif", "video", "muscles"];
  const muscleKeys = Object.keys(muscles.labels);
  const NUMBER_RULES = Object.freeze({
    weight: [20, 400], gripLeft: [0, 200], gripRight: [0, 200], duration: [0, 1440],
    activeEnergy: [0, 30000], totalEnergy: [0, 30000], avgHeartRate: [20, 250],
    exertion: [1, 10, true], fatigue: [1, 10, true], intake: [0, 30000],
    protein: [0, 7500], carbs: [0, 7500], fat: [0, 3333]
  });
  const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
  const MAX_RECORDS = 30000;
  const MAX_EXERCISES = 3000;
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  class DataValidationError extends Error {
    constructor(message) {
      super(message);
      this.name = "DataValidationError";
    }
  }

  function fail(path, message) {
    throw new DataValidationError(path + "：" + message);
  }

  function plainObject(value, path) {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      fail(path, "必须是对象");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) fail(path, "必须是普通对象");
    return value;
  }

  function keysOnly(value, keys, path) {
    for (const key of Object.keys(value)) {
      if (!keys.includes(key)) fail(path, "包含未知字段 " + key);
    }
  }

  function stringValue(value, path, max, allowEmpty) {
    if (typeof value !== "string") fail(path, "必须是文字");
    // Keep multiline notes, but remove ambiguity from hidden control characters.
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
      fail(path, "不能包含控制字符");
    }
    const normalized = value.normalize("NFC").trim();
    if (!allowEmpty && !normalized) fail(path, "不能为空");
    if (normalized.length > max) fail(path, "超过 " + max + " 字符");
    return normalized;
  }

  function isValidDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(5, 7));
    const day = Number(value.slice(8, 10));
    if (year < 1 || month < 1 || month > 12 || day < 1) return false;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return day <= days[month - 1];
  }

  function localDate(value) {
    const date = value === undefined ? new Date() : value;
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) fail("日期", "无效日期对象");
    const result = String(date.getFullYear()).padStart(4, "0") + "-" +
      String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    if (!isValidDate(result)) fail("日期", "必须在 0001–9999 年之间");
    return result;
  }

  function timestamp(value, path) {
    if (typeof value !== "string") fail(path, "必须是有效的 ISO 时间戳");
    const match = value.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?(Z|([+-])(\d{2}):(\d{2}))$/);
    if (!match || !isValidDate(match[1]) || Number(match[2]) > 23 ||
        Number(match[3]) > 59 || Number(match[4]) > 59 ||
        (match[6] !== "Z" && (Number(match[8]) > 14 || Number(match[9]) > 59 ||
          (Number(match[8]) === 14 && Number(match[9]) !== 0)))) {
      fail(path, "必须是有效的 ISO 时间戳");
    }
    const milliseconds = Date.parse(value);
    if (!Number.isFinite(milliseconds)) fail(path, "必须是有效的 ISO 时间戳");
    return new Date(milliseconds).toISOString();
  }

  function numeric(value, path, min, max, integer) {
    if (value === undefined || value === null) return null;
    if (typeof value !== "number" || !Number.isFinite(value)) fail(path, "必须是数字或 null");
    if (value < min || value > max) fail(path, "必须在 " + min + "–" + max + " 之间");
    if (integer && !Number.isInteger(value)) fail(path, "必须是整数");
    return Object.is(value, -0) ? 0 : value;
  }

  function uniqueStrings(value, path, allowed) {
    if (!Array.isArray(value)) fail(path, "必须是数组");
    const result = [];
    for (const item of value) {
      if (typeof item !== "string" || (allowed && !allowed.includes(item))) fail(path, "包含无效选项");
      if (result.includes(item)) fail(path, "不能包含重复项");
      result.push(item);
    }
    return result;
  }

  function emptyRecord(date) {
    return normalizeRecord({date: date});
  }

  function normalizeWorkout(entries = []) {
    if (!Array.isArray(entries) || entries.length > 100) fail("训练动作", "每天最多记录 100 个动作");
    const ids = new Set();
    return entries.map((entry, index) => {
      const path = "第 " + (index + 1) + " 个训练动作";
      plainObject(entry, path);
      keysOnly(entry, ["id", "name", "sets"], path);
      const id = exerciseId(entry.id, path);
      if (ids.has(id)) fail(path, "同一个动作请合并组次");
      ids.add(id);
      const name = stringValue(entry.name, path, 120, false);
      if (!Array.isArray(entry.sets) || entry.sets.length > 100) fail(name, "每个动作最多记录 100 组");
      const sets = entry.sets.map((item, i) => {
        const row = name + "第 " + (i + 1) + " 组";
        plainObject(item, row);
        keysOnly(item, ["kg", "reps", "seconds"], row);
        const kg = numeric(item.kg, row + "重量", 0, 2000);
        const reps = numeric(item.reps, row + "次数", 1, 9999, true);
        const seconds = numeric(item.seconds, row + "秒数", 1, 86400, true);
        if ((reps === null) === (seconds === null)) fail(row, "请填写次数或秒数，二选一");
        return {kg, reps, seconds};
      });
      // 保留训练当时的名称，即使日后从动作库删除仍可查看。
      return {id, name, sets};
    });
  }

  function describeSets(sets) {
    const runs = [];
    for (const {kg, reps, seconds} of sets) {
      const weight = kg == null ? "" : kg === 0 ? "自重 × " : kg + " kg × ";
      const label = weight + (seconds != null ? seconds + " 秒" : reps + " 次");
      const last = runs.at(-1);
      if (last?.label === label) last.count++;
      else runs.push({label, count: 1});
    }
    return runs.map(({label,count}) => label + (count > 1 ? " × " + count + " 组" : "")).join(" / ") || "未记组次";
  }

  function normalizeRecord(value, options) {
    const path = "记录";
    plainObject(value, path);
    keysOnly(value, RECORD_KEYS, path);
    if (!isValidDate(value.date)) fail("记录.date", "必须是有效的 YYYY-MM-DD 日期");
    const result = {date: value.date};
    for (const [key, rule] of Object.entries(NUMBER_RULES)) {
      result[key] = numeric(value[key], "记录." + key, rule[0], rule[1], rule[2]);
    }
    result.trainingTypes = uniqueStrings(value.trainingTypes === undefined ? [] : value.trainingTypes,
      "记录.trainingTypes", TRAINING_TYPES);
    result.splits = uniqueStrings(value.splits === undefined ? [] : value.splits, "训练分化", SPLITS);
    result.workout = normalizeWorkout(value.workout);
    if (value.energySource != null && !["健康","手表"].includes(value.energySource)) fail("能量来源", "无法识别");
    result.energySource = result.activeEnergy == null ? null : value.energySource ?? "手表";
    if (result.trainingTypes.includes("休息") && (result.trainingTypes.length > 1 || result.splits.length || result.workout.length)) {
      fail("训练类型", "休息日不能同时记录训练动作或分化");
    }
    if (macroEnergy(result) > 30000) fail("营养素", "折算能量超过 30000 kcal");
    const meals = value.meals === undefined ? [] : value.meals;
    if (!Array.isArray(meals) || meals.length > 100) fail("记录.meals", "必须是最多 100 项的数组");
    result.meals = meals.map(function (meal, index) {
      const mealPath = "记录.meals[" + index + "]";
      plainObject(meal, mealPath);
      keysOnly(meal, ["name", "kcal"], mealPath);
      const name = stringValue(meal.name, mealPath + ".name", 120, false);
      if (!own(meal, "kcal")) fail(mealPath + ".kcal", "缺少热量");
      const kcal = numeric(meal.kcal, mealPath + ".kcal", 0, 30000);
      if (kcal === null) fail(mealPath + ".kcal", "必须是数字");
      return {name: name, kcal: kcal};
    });
    if (result.meals.reduce((sum, meal) => sum + meal.kcal, 0) > 30000) {
      fail("记录.meals", "全天餐食热量总和不能超过 30000 kcal");
    }
    result.notes = stringValue(value.notes === undefined ? "" : value.notes, "记录.notes", 3000, true);
    if (value.updatedAt === undefined && !(options && options.requireTimestamp)) {
      result.updatedAt = new Date().toISOString();
    } else {
      result.updatedAt = timestamp(value.updatedAt, "记录.updatedAt");
    }
    return result;
  }

  function exerciseId(value, path) {
    if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value)) {
      fail(path, "必须是 1–64 位字母、数字、短横线或下划线，并以字母或数字开头");
    }
    return value;
  }

  function safeMediaURL(value) {
    const url = stringValue(value, "媒体链接", 2048, true);
    if (!url) return "";
    // Backslashes, controls and protocol-relative links have browser-dependent
    // interpretations. Reject them before URL parsing.
    if (/[\\\s<>"'`]/.test(url) || url.startsWith("//")) fail("媒体链接", "包含不安全的字符或路径");
    if (/^https?:\/\//i.test(url)) {
      let parsed;
      try { parsed = new URL(url); } catch (_) { fail("媒体链接", "无效网址"); }
      if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
        fail("媒体链接", "只接受不含登录信息的 HTTP / HTTPS 网址");
      }
      return parsed.href;
    }
    // Relative file paths work under a GitHub Pages repository subdirectory.
    // Root-relative paths are allowed; traversals, schemes and encoded path
    // separators are rejected, including encodings nested more than once.
    let decoded = url;
    for (let depth = 0; depth < 5; depth += 1) {
      if (/%(?:2f|5c)/i.test(decoded)) fail("媒体链接", "路径分隔符不能使用编码");
      let next;
      try { next = decodeURIComponent(decoded); } catch (_) { fail("媒体链接", "包含无效编码"); }
      if (next === decoded) break;
      decoded = next;
      if (depth === 4 && /%[0-9a-f]{2}/i.test(decoded)) fail("媒体链接", "包含嵌套编码");
    }
    if (/[\\\s<>"'`:\u0000-\u001f\u007f]/.test(decoded) || decoded.startsWith("//")) {
      fail("媒体链接", "只接受 HTTP / HTTPS 或安全的相对文件路径");
    }
    const path = decoded.split(/[?#]/)[0];
    if (!path || path.split("/").includes("..") || !/\.[a-z0-9]{2,8}$/i.test(path)) {
      fail("媒体链接", "请输入媒体文件路径，例如 assets/media/squat.gif");
    }
    if (!/\.(?:gif|png|jpe?g|webp|avif|apng|mp4|webm|mov|m4v|ogg)$/i.test(path)) {
      fail("媒体链接", "相对路径必须指向图片或视频文件");
    }
    return url;
  }

  function normalizeMuscles(value) {
    plainObject(value, "动作肌群");
    keysOnly(value, ["mode", "primary", "secondary"], "动作肌群");
    if (!["strength", "stretch", "mobility"].includes(value.mode)) fail("肌群", "请选择动作类型");
    const primary = uniqueStrings(value.primary, "目标肌群", muscleKeys);
    const secondary = uniqueStrings(value.secondary, "辅助肌群", muscleKeys);
    if (primary.some(key => secondary.includes(key))) fail("肌群", "同一肌群只能选择一种作用");
    if (!primary.length && secondary.length) fail("肌群", "请先选择目标肌群");
    return {mode:value.mode, primary, secondary};
  }

  function normalizeExercise(value) {
    plainObject(value, "动作");
    keysOnly(value, EXERCISE_KEYS, "动作");
    if (!CATEGORIES.includes(value.category)) fail("动作.category", "无效动作分类");
    return {
      id: exerciseId(value.id, "动作.id"),
      name: stringValue(value.name, "动作.name", 120, false),
      category: value.category,
      equipment: stringValue(value.equipment === undefined ? "" : value.equipment, "动作.equipment", 120, true),
      description: stringValue(value.description === undefined ? "" : value.description, "动作.description", 2000, true),
      gif: safeMediaURL(value.gif === undefined ? "" : value.gif),
      video: safeMediaURL(value.video === undefined ? "" : value.video),
      ...(own(value, "muscles") ? {muscles: normalizeMuscles(value.muscles)} : {})
    };
  }

  const originalCatalog = [
    ["bench-press", "杠铃卧推", "胸部", "杠铃 · 卧推凳"],
    ["incline-dumbbell-press", "上斜哑铃卧推", "胸部", "哑铃 · 可调训练凳"],
    ["push-up", "俯卧撑", "胸部", "自重"],
    ["pull-up", "引体向上", "背部", "单杠"],
    ["lat-pulldown", "高位下拉", "背部", "绳索器械"],
    ["seated-row", "坐姿划船", "背部", "绳索器械"],
    ["overhead-press", "站姿推举", "肩部", "杠铃"],
    ["lateral-raise", "哑铃侧平举", "肩部", "哑铃"],
    ["reverse-fly", "反向飞鸟", "肩部", "哑铃"],
    ["back-squat", "杠铃深蹲", "腿部", "杠铃 · 深蹲架"],
    ["romanian-deadlift", "罗马尼亚硬拉", "腿部", "杠铃"],
    ["split-squat", "保加利亚分腿蹲", "腿部", "哑铃 · 训练凳"],
    ["biceps-curl", "哑铃弯举", "手臂", "哑铃"],
    ["triceps-pushdown", "绳索下压", "手臂", "绳索器械"],
    ["hammer-curl", "锤式弯举", "手臂", "哑铃"],
    ["plank", "平板支撑", "核心", "自重 · 瑜伽垫"],
    ["dead-bug", "死虫式", "核心", "瑜伽垫"],
    ["hanging-knee-raise", "悬垂举膝", "核心", "单杠"],
    ["kettlebell-swing", "壶铃摆动", "全身", "壶铃"],
    ["burpee", "波比跳", "全身", "自重"],
    ["farmer-carry", "农夫行走", "全身", "哑铃 / 壶铃"],
    ["hip-flexor-stretch", "髋屈肌拉伸", "灵活性", "瑜伽垫"],
    ["thoracic-rotation", "胸椎旋转", "灵活性", "瑜伽垫"],
    ["ankle-mobility", "踝关节活动", "灵活性", "自重"]
  ];

  // 别名用于搜索和识别同名自建动作，不写入个人笔记或演示字段。
  const additions = [
    ["pendlay-row", "潘德雷划船", "背部", "杠铃", "Pendlay Row", "潘德莱划船", "潘德利划船", "俯身触地划船"],
    ["conventional-deadlift", "传统硬拉", "腿部", "杠铃", "Conventional Deadlift", "传统杠铃硬拉"],
    ["clean-deadlift", "举重硬拉", "全身", "杠铃", "Clean Deadlift", "翻铃硬拉", "挺举硬拉"],
    ["power-clean", "高翻", "全身", "杠铃", "Power Clean", "力量翻", "举重高翻"],
    ["power-snatch", "高抓", "全身", "杠铃", "Power Snatch", "力量抓举", "举重高抓"],
    ["snatch-balance", "抓举支撑", "全身", "杠铃 · 深蹲架", "Snatch Balance", "颈后宽挺蹲"],
    ["overhead-squat", "过头蹲", "全身", "杠铃", "Overhead Squat", "OHS", "过顶深蹲", "过头深蹲"],
    ["incline-machine-press", "器械上斜卧推", "胸部", "上斜推胸机", "Incline Machine Press", "Machine Incline Chest Press", "上斜器械卧推", "上斜推胸"],
    ["decline-machine-press", "器械下斜卧推", "胸部", "下斜推胸机", "Decline Machine Press", "Machine Decline Chest Press", "下斜器械卧推", "下斜推胸"],
    ["machine-chest-press", "器械卧推", "胸部", "水平推胸机", "Machine Chest Press", "Machine Bench Press", "器械推胸", "器械平板卧推", "坐姿推胸"],
    ["machine-row", "器械划船", "背部", "固定轨迹划船机", "Machine Row", "器械坐姿划船", "坐姿器械划船"],
    ["iso-lateral-pulldown", "大剪刀下拉", "背部", "分动式高位下拉机", "Iso-Lateral Pulldown", "大剪刀高位下拉", "分动式下拉"],
    ["pec-fly", "Pec Fly（蝴蝶机夹胸）", "胸部", "蝴蝶机", "Pec Fly", "Pec Deck", "Pec Deck Fly", "蝴蝶机夹胸", "器械飞鸟", "蝴蝶机飞鸟", "器械夹胸"],
    ["lu-raise", "吕小军飞鸟", "肩部", "杠铃片或哑铃", "Lu Raise", "Overhead Lateral Raise", "过头侧平举", "吕小军侧平举"],
    ["single-arm-triceps-pushdown", "孤立单臂三头下压", "手臂", "高位滑轮 · 单手柄", "Single-Arm Triceps Pushdown", "单臂绳索下压", "单臂肱三头肌下压", "单臂三头下压"],
    ["pallof-press", "帕洛夫推", "核心", "绳索器械或弹力带", "Pallof Press", "帕罗夫推", "抗旋转推", "抗旋转推举"],
    ["hip-airplane", "髋飞机", "灵活性", "自重", "Hip Airplane", "髋关节飞机", "单腿髋飞机"]
  ];
  const aliases = new Map(additions.map(([id, , , , ...names]) => [id, Object.freeze(names)]));
  const catalog = Object.freeze([...originalCatalog, ...additions].map(function (entry) {
    return Object.freeze({id: entry[0], name: entry[1], category: entry[2], equipment: entry[3], description: "", gif: "", video: ""});
  }));
  const catalogById = new Map(catalog.map(item => [item.id, item]));
  const newByName = new Map();
  for (const [id, names] of aliases) {
    const item = catalogById.get(id);
    for (const name of [item.name, ...names]) newByName.set(searchKey(name), item);
  }

  function searchKey(text) {
    return text.normalize("NFKC").toLowerCase().replace(/[\s-]+/g, "");
  }

  function presetFor(exercise) {
    const base = catalogById.get(exercise.id);
    if (base && base.name === exercise.name) return base.category === exercise.category ? base : null;
    return newByName.get(searchKey(exercise.name)) || null;
  }

  function searchNames(exercise) {
    const base = presetFor(exercise);
    return base ? [base.name, ...(aliases.get(base.id) || [])] : [];
  }

  // 旧设备只补本批新动作。更新标记随下一次保存写入，后续删除不会被撤销。
  function updateCatalog(db) {
    if (db.catalogRevision === 2) return db;
    const seen = new Set(db.exercises.map(item => item.id));
    for (const item of db.exercises) {
      const match = newByName.get(searchKey(item.name));
      if (match) seen.add(match.id);
    }
    const exercises = [...db.exercises];
    for (const id of aliases.keys()) {
      if (!seen.has(id) && exercises.length < MAX_EXERCISES) exercises.push({...catalogById.get(id)});
    }
    return {...db, exercises, catalogRevision: 2};
  }

  function createDatabase() {
    return {version: 1, catalogRevision: 2, records: {}, exercises: catalog.map(entry => ({...entry})), favorites: []};
  }

  function validateDatabase(value) {
    plainObject(value, "备份");
    keysOnly(value, ["version", "catalogRevision", "records", "exercises", "favorites"], "备份");
    if (value.version !== 1) fail("备份.version", "不支持此数据版本");
    if (own(value, "catalogRevision") && value.catalogRevision !== 2) fail("备份.catalogRevision", "不支持此动作库版本");
    for (const key of ["records", "exercises", "favorites"]) {
      if (!own(value, key)) fail("备份", "缺少 " + key + " 字段");
    }
    plainObject(value.records, "备份.records");
    const dates = Object.keys(value.records);
    if (dates.length > MAX_RECORDS) fail("备份.records", "记录数量超过限制");
    const records = {};
    for (const date of dates) {
      if (!isValidDate(date)) fail("备份.records", "包含无效日期 " + date);
      const record = normalizeRecord(value.records[date], {requireTimestamp: true});
      if (record.date !== date) fail("备份.records." + date, "记录日期与索引不一致");
      records[date] = record;
    }
    if (!Array.isArray(value.exercises) || value.exercises.length > MAX_EXERCISES) {
      fail("备份.exercises", "必须是最多 " + MAX_EXERCISES + " 项的数组");
    }
    const ids = new Set();
    const exercises = value.exercises.map(function (entry) {
      const normalized = normalizeExercise(entry);
      if (ids.has(normalized.id)) fail("备份.exercises", "动作 ID 重复：" + normalized.id);
      ids.add(normalized.id);
      return normalized;
    });
    const favorites = uniqueStrings(value.favorites, "备份.favorites");
    for (const id of favorites) {
      exerciseId(id, "备份.favorites");
      if (!ids.has(id)) fail("备份.favorites", "收藏的动作不存在：" + id);
    }
    return {version: 1, ...(value.catalogRevision ? {catalogRevision: value.catalogRevision} : {}), records, exercises, favorites};
  }

  function storageObject(provided) {
    const storage = provided === undefined ? globalThis.localStorage : provided;
    if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function") {
      throw new Error("浏览器本地存储不可用，请检查隐私设置");
    }
    return storage;
  }

  function load(storage) {
    try {
      const raw = storageObject(storage).getItem(STORAGE_KEY);
      return {ok: true, db: raw === null ? createDatabase() : updateCatalog(importJSON(raw)), error: null};
    } catch (error) {
      return {ok: false, db: null, error: "读取本地数据失败；原数据未更改。" + error.message};
    }
  }

  function save(value, storage) {
    try {
      const serialized = exportJSON(value);
      storageObject(storage).setItem(STORAGE_KEY, serialized);
      return {ok: true, error: null};
    } catch (error) {
      return {ok: false, error: "保存失败，当前改动尚未写入本机。" + error.message};
    }
  }

  function exportJSON(value) {
    return JSON.stringify(validateDatabase(value), null, 2);
  }

  function importJSON(text) {
    if (typeof text !== "string") fail("备份", "必须是 JSON 文字");
    if (text.length > MAX_BACKUP_BYTES) fail("备份", "文件过大（最多约 10 MB）");
    let value;
    try { value = JSON.parse(text); } catch (_) { fail("备份", "JSON 格式无效"); }
    return validateDatabase(value);
  }

  function equal(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  function mergeDatabases(current, incoming, options) {
    const a = validateDatabase(current);
    const b = validateDatabase(incoming);
    if (options !== undefined) {
      plainObject(options, "合并选项");
      keysOnly(options, ["replaceConflicts"], "合并选项");
      if (own(options, "replaceConflicts") && typeof options.replaceConflicts !== "boolean") {
        fail("合并选项.replaceConflicts", "必须是布尔值");
      }
    }
    const conflicts = {records: [], exercises: []};
    for (const date of Object.keys(b.records)) {
      if (own(a.records, date) && !equal(a.records[date], b.records[date])) conflicts.records.push(date);
    }
    const currentExercises = new Map(a.exercises.map(entry => [entry.id, entry]));
    for (const exercise of b.exercises) {
      if (currentExercises.has(exercise.id) && !equal(currentExercises.get(exercise.id), exercise)) {
        conflicts.exercises.push(exercise.id);
      }
    }
    conflicts.records.sort();
    if ((conflicts.records.length || conflicts.exercises.length) && !(options && options.replaceConflicts)) {
      return {db: a, conflicts: conflicts, applied: false};
    }
    const originalIds = new Set(currentExercises.keys());
    const incomingIds = new Set(b.exercises.map(item => item.id));
    for (const exercise of b.exercises) currentExercises.set(exercise.id, exercise);
    const favorites = new Set([...a.favorites, ...b.favorites]);
    // 仅合并由两份备份相遇产生的重复项，保留个人动作及其收藏。
    for (const exercise of currentExercises.values()) {
      const base = newByName.get(searchKey(exercise.name));
      if (!base || exercise.id === base.id || !equal(currentExercises.get(base.id), base)) continue;
      if (originalIds.has(exercise.id) && originalIds.has(base.id)) continue;
      if (incomingIds.has(exercise.id) && incomingIds.has(base.id)) continue;
      currentExercises.delete(base.id);
      if (favorites.delete(base.id)) favorites.add(exercise.id);
    }
    const merged = {
      version: 1,
      ...(a.catalogRevision || b.catalogRevision ? {catalogRevision: 2} : {}),
      records: Object.assign({}, a.records, b.records),
      exercises: Array.from(currentExercises.values()),
      favorites: Array.from(favorites)
    };
    return {db: validateDatabase(merged), conflicts: conflicts, applied: true};
  }

  function macroEnergy({protein, carbs, fat}) {
    if ([protein, carbs, fat].some(v => v == null)) return null;
    return Math.round((4 * (protein + carbs) + 9 * fat) * 10) / 10;
  }

  // 2024 Adult Compendium。减去静息部分，仅估算训练带来的活动能量。
  const mets = {足球:7, 跑步:7.5, 骑行:7, 游泳:6, 间歇训练:7, 步行:3.8, 灵活性训练:2.3};
  const heavy = new Set(["back-squat","overhead-squat","conventional-deadlift","clean-deadlift","romanian-deadlift"]);
  function trainingEnergy(r, weight = r.weight) {
    if (r.activeEnergy != null) return {kcal:r.activeEnergy, source:r.energySource ?? "手表"};
    const missing = {kcal:null, source:""};
    if (!weight || r.trainingTypes.includes("休息")) return missing;
    const completed = r.workout.filter(item => item.sets.some(set => set.reps > 0 || set.seconds > 0));
    const actions = completed.length ? completed : r.workout;
    const strength = actions.length && actions.every(item => heavy.has(item.id)) ? 5 : 3.5;
    let minutes = r.duration;
    let types = r.trainingTypes;
    const fromSets = minutes == null;
    if (fromSets) {
      const sets = completed.flatMap(item => item.sets).filter(set => set.reps > 0 || set.seconds > 0);
      if (!sets.length) return missing;
      minutes = (sets.reduce((s, set) => s + (set.seconds ?? set.reps * 3), 0) + (sets.length - 1) * 90) / 60;
      types = ["力量训练"];
    } else if (!types.length && (actions.length || r.splits.length)) types = ["力量训练"];
    if (!types.length || minutes <= 0 || minutes > 1440) return missing;
    const values = types.map(type => type === "力量训练" ? strength : mets[type]);
    if (!values.every(Number.isFinite)) return missing;
    const met = values.reduce((a,b) => a+b, 0) / values.length;
    const kcal = Math.round((met - 1) * weight * minutes / 60);
    return {kcal, source:"估算", minutes, weight, fromSets, mixed:types.length > 1};
  }

  function intakeTotal(record) {
    const normalized = normalizeRecord(record);
    if (normalized.intake !== null) return normalized.intake;
    return normalized.meals.length ? normalized.meals.reduce((sum, meal) => sum + meal.kcal, 0) : macroEnergy(normalized);
  }

  function hasRecordData(record) {
    const normalized = normalizeRecord(record);
    return Object.keys(NUMBER_RULES).some(key => normalized[key] !== null) ||
      normalized.trainingTypes.length > 0 || normalized.meals.length > 0 || normalized.notes.length > 0 ||
      normalized.splits.length > 0 || normalized.workout.length > 0;
  }

  return Object.freeze({
    STORAGE_KEY, TRAINING_TYPES, CATEGORIES, SPLITS, catalog, DataValidationError, describeSets, macroEnergy,
    updateCatalog, presetFor, searchKey, searchNames,
    createDatabase, emptyRecord, normalizeRecord, normalizeExercise, validateDatabase,
    load, save, exportJSON, importJSON, mergeDatabases, intakeTotal, hasRecordData, trainingEnergy,
    isValidDate, localDate, safeMediaURL
  });
});
