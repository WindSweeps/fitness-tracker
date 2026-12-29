(() => {
  "use strict";

  const labels = Object.freeze({
    pecs: "胸大肌",
    frontDelts: "三角肌前束",
    sideDelts: "三角肌中束",
    rearDelts: "三角肌后束",
    biceps: "肱二头肌",
    triceps: "肱三头肌",
    brachialis: "肱肌",
    forearms: "前臂肌群",
    traps: "斜方肌",
    lats: "背阔肌",
    midBack: "菱形肌",
    erectors: "竖脊肌",
    serratus: "前锯肌",
    abs: "腹直肌",
    obliques: "腹内外斜肌",
    hipFlexors: "髋屈肌群",
    glutes: "臀大肌",
    gluteMed: "臀中肌",
    adductors: "大腿内收肌群",
    quads: "股四头肌",
    hamstrings: "腘绳肌群",
    calves: "小腿三头肌",
    tibialis: "胫骨前肌"
  });

  // 按常见动作形式标注肌群分工，拉伸和活动练习单独标明目标。
  function profile(primary, secondary, note, mode = "strength") {
    return Object.freeze({
      primary: Object.freeze(primary),
      secondary: Object.freeze(secondary),
      note,
      mode
    });
  }

  const profiles = Object.freeze({
    "pendlay-row": profile(
      ["lats", "midBack", "traps"], ["rearDelts", "biceps", "erectors", "forearms"],
      "躯干接近水平，背部肌群带动双肘向后，将杠铃拉向上腹部。每次让杠铃在地面停稳后重新起拉。"
    ),
    "conventional-deadlift": profile(
      ["glutes", "hamstrings", "quads"], ["erectors", "lats", "abs", "forearms"],
      "双手在双腿外侧握杠。杠铃从地面起拉，股四头肌伸膝，臀大肌和腘绳肌群伸髋，直至站直。"
    ),
    "clean-deadlift": profile(
      ["quads", "glutes"], ["hamstrings", "erectors", "lats", "abs", "forearms"],
      "采用翻铃握距和起始姿势。蹬地时肩膀和髋部一起上升，杠铃过膝后贴近大腿，伸髋站直。"
    ),
    "power-clean": profile(
      ["quads", "glutes"], ["hamstrings", "calves", "traps", "erectors", "abs", "frontDelts"],
      "从地面起拉，蹬地伸髋使杠铃加速，迅速转肘向前，在浅蹲位用肩前侧接稳杠铃，再站直。"
    ),
    "power-snatch": profile(
      ["quads", "glutes"], ["hamstrings", "calves", "traps", "serratus", "triceps", "abs"],
      "宽握起拉，蹬地伸髋后迅速下潜，双臂伸直，在浅蹲位将杠铃接稳在头顶，再站直。"
    ),
    "snatch-balance": profile(
      ["quads", "glutes", "triceps"], ["traps", "serratus", "sideDelts", "abs", "erectors"],
      "宽握杠铃置于颈后上背。短促屈膝蹬伸后迅速下蹲，同时伸肘，在蹲底将杠铃撑稳在头顶，再起身。"
    ),
    "overhead-squat": profile(
      ["quads", "glutes"], ["adductors", "traps", "serratus", "triceps", "abs", "erectors"],
      "开始前先在头顶撑稳杠铃。双肘保持伸直，肩带稳定杠铃，髋膝屈伸完成下蹲和起身。"
    ),
    "incline-machine-press": profile(
      ["pecs"], ["frontDelts", "triceps"],
      "沿器械轨迹向前上方推。胸大肌靠近锁骨的部分和三角肌前束带动上臂，肱三头肌协助伸肘。"
    ),
    "decline-machine-press": profile(
      ["pecs"], ["frontDelts", "triceps"],
      "相对躯干向前下方推，侧重胸大肌下部。上臂向胸前合拢，肱三头肌协助伸肘。"
    ),
    "machine-chest-press": profile(
      ["pecs"], ["frontDelts", "triceps"],
      "把手从胸部高度向前推出。胸大肌让上臂向胸前合拢，肱三头肌伸肘，回程时控制把手靠近胸部。"
    ),
    "machine-row": profile(
      ["lats", "midBack", "traps"], ["rearDelts", "biceps", "brachialis"],
      "沿器械轨迹向后拉动把手。背阔肌带动上臂后移，菱形肌和斜方肌中束使肩胛骨向脊柱靠拢。"
    ),
    "iso-lateral-pulldown": profile(
      ["lats"], ["biceps", "brachialis", "traps", "midBack"],
      "左右力臂各自沿弧线移动。背阔肌将上臂从头顶拉向身体两侧，肱二头肌和肱肌协助屈肘。"
    ),
    "pec-fly": profile(
      ["pecs"], ["frontDelts"],
      "双肘维持轻微弯曲，胸大肌带动双臂沿弧线在胸前合拢，再控制双臂向两侧展开。"
    ),
    "lu-raise": profile(
      ["sideDelts", "frontDelts"], ["traps", "serratus"],
      "两手各握一片杠铃片，肘部微屈。从体侧向外画弧，越过肩高继续举到头顶，掌心逐渐转向前方，再沿原路放下。"
    ),
    "single-arm-triceps-pushdown": profile(
      ["triceps"], ["forearms"],
      "单手握住高位滑轮把手，上臂靠近躯干并保持稳定。肱三头肌伸肘向下压，再控制屈肘还原。"
    ),
    "pallof-press": profile(
      ["obliques"], ["abs", "erectors", "gluteMed"],
      "侧对绳索或弹力带的固定点，双手从胸前向前推出再收回。腹斜肌抵抗侧向拉力造成的转动，让胸口和骨盆持续朝前。"
    ),
    "hip-airplane": profile(
      ["gluteMed"], ["glutes", "hamstrings", "obliques"],
      "单腿支撑，屈髋前倾，另一条腿向后伸。以支撑侧髋关节为轴，让骨盆缓慢转开再转回，臀中肌帮助控制骨盆。", "mobility"
    ),
    "bench-press": profile(
      ["pecs"], ["frontDelts", "triceps"],
      "推起杠铃时，胸大肌带动上臂向胸前合拢，肱三头肌伸直手肘。"
    ),
    "incline-dumbbell-press": profile(
      ["pecs", "frontDelts"], ["triceps"],
      "上斜推举侧重胸大肌靠近锁骨的部分，三角肌前束协同抬起上臂。"
    ),
    "push-up": profile(
      ["pecs"], ["triceps", "frontDelts", "serratus", "abs"],
      "推离地面时，胸大肌和肱三头肌推动身体，前锯肌帮助肩胛骨贴紧胸廓。"
    ),
    "pull-up": profile(
      ["lats"], ["biceps", "brachialis", "traps", "forearms"],
      "背阔肌把上臂拉向身体两侧，肘部弯曲带动身体上升，前臂肌群维持握力。"
    ),
    "lat-pulldown": profile(
      ["lats"], ["biceps", "brachialis", "traps"],
      "背阔肌带动上臂从头顶向下靠拢，肱二头肌和肱肌协助屈肘。"
    ),
    "seated-row": profile(
      ["lats", "midBack"], ["traps", "rearDelts", "biceps"],
      "背阔肌和三角肌后束将上臂向后拉，菱形肌和斜方肌中束让肩胛骨向脊柱靠拢。"
    ),
    "overhead-press": profile(
      ["frontDelts", "sideDelts"], ["triceps", "traps", "serratus", "abs"],
      "三角肌将上臂举过头顶，斜方肌和前锯肌带动肩胛骨向上旋转，肱三头肌伸肘。"
    ),
    "lateral-raise": profile(
      ["sideDelts"], ["frontDelts", "traps", "serratus"],
      "三角肌中束把上臂向两侧抬起，斜方肌和前锯肌配合肩胛骨向上旋转。"
    ),
    "reverse-fly": profile(
      ["rearDelts"], ["midBack", "traps"],
      "俯身向两侧展开双臂时，三角肌后束带动上臂向后，菱形肌和斜方肌协助收拢肩胛骨。"
    ),
    "back-squat": profile(
      ["quads", "glutes"], ["adductors", "erectors", "abs"],
      "蹲起时股四头肌伸膝，臀大肌和大收肌伸髋，腹部和背部肌群保持躯干稳定。"
    ),
    "romanian-deadlift": profile(
      ["hamstrings", "glutes"], ["erectors", "adductors", "forearms"],
      "髋部后移时腘绳肌群在负重下拉长，站直时与臀大肌共同伸髋。"
    ),
    "split-squat": profile(
      ["quads", "glutes"], ["gluteMed", "adductors"],
      "前腿承担主要负荷，股四头肌和臀大肌带动身体起立，臀中肌帮助骨盆保持平稳。"
    ),
    "biceps-curl": profile(
      ["biceps"], ["brachialis", "forearms"],
      "掌心向上弯举时，肱二头肌屈肘并维持前臂旋后，肱肌协助抬起哑铃。"
    ),
    "triceps-pushdown": profile(
      ["triceps"], ["forearms"],
      "肱三头肌伸直手肘，把绳索向下推，前臂肌群负责握紧绳索并稳定手腕。"
    ),
    "hammer-curl": profile(
      ["brachialis", "biceps"], ["forearms"],
      "掌心相对弯举时，肱肌和肱二头肌共同屈肘，前臂靠近拇指一侧的肱桡肌也参与发力。"
    ),
    "plank": profile(
      ["abs"], ["obliques", "glutes", "serratus"],
      "腹直肌和腹斜肌持续收紧，抵抗腰部下沉，臀大肌协助稳定骨盆。"
    ),
    "dead-bug": profile(
      ["abs", "obliques"], ["hipFlexors"],
      "交替伸展对侧手脚时，腹肌控制腰背和骨盆，髋屈肌群帮助收回大腿。"
    ),
    "hanging-knee-raise": profile(
      ["hipFlexors", "abs"], ["obliques", "forearms"],
      "髋屈肌群抬起大腿，腹直肌带动骨盆向肋骨方向卷起，前臂肌群维持悬垂。"
    ),
    "kettlebell-swing": profile(
      ["glutes", "hamstrings"], ["erectors", "abs", "forearms"],
      "臀大肌和腘绳肌群快速伸髋，带动壶铃向前摆起，腹部和背部肌群稳定躯干。"
    ),
    "burpee": profile(
      ["quads", "glutes", "pecs"], ["triceps", "frontDelts", "abs", "calves"],
      "在包含俯卧撑和跳跃的版本中，胸肌和手臂负责推起身体，臀部和腿部负责蹬地起跳。"
    ),
    "farmer-carry": profile(
      ["forearms", "traps"], ["obliques", "erectors", "glutes", "gluteMed"],
      "双手负重行走时，前臂肌群握紧器械，斜方肌支撑肩带，腹斜肌和臀中肌帮助减少侧倾。"
    ),
    "hip-flexor-stretch": profile(
      ["hipFlexors"], ["glutes"],
      "半跪时后腿一侧的臀大肌协助伸髋，牵伸集中在这一侧髋部前方的髂腰肌等肌群。",
      "stretch"
    ),
    "thoracic-rotation": profile(
      ["obliques"], ["erectors"],
      "腹内外斜肌配合转动胸廓，竖脊肌帮助保持躯干稳定，重点是胸椎的旋转活动。",
      "mobility"
    ),
    "ankle-mobility": profile(
      ["calves"], ["tibialis"],
      "脚跟着地、膝盖向前移动时，小腿后侧受到牵伸，主动勾脚时胫骨前肌参与踝背屈。",
      "mobility"
    )
  });

  const api = Object.freeze({labels, profiles});
  if (typeof window !== "undefined") window.FormMuscles = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
