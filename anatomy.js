(() => {
  'use strict';

  const {labels, profiles} = window.FormMuscles;
  const {presetFor} = window.FitnessData;
  const titles = {strength:'主要发力', stretch:'拉伸目标', mobility:'主要涉及'};
  const sides = ['front', 'back'];

  // 同一侧轮廓在中线镜像。深层肌肉以相应部位的体表投影表示。
  const outline = [
    'M90 43 L81 40 Q82 51 78 54 L65 59 Q52 60 47 66 C43 70 42 75 41 84',
    'C39 94 34 98 32 111 Q26 120 24 132 L15 160 L9 169 Q5 177 6 180 Q7 182 11 175',
    'L10 190 Q10 194 13 191 L16 182 L14 194 Q14 197 17 194 L21 183 L19 193 Q20 196 23 191',
    'L26 180 Q26 188 28 187 L29 174 L26 161 C32 146 44 136 46 120 Q54 108 59 96',
    'Q62 108 66 120 Q67 134 62 148 C54 161 54 187 57 211 Q60 230 61 243',
    'C60 254 55 264 58 282 L64 318 Q60 327 54 335 Q48 342 55 344 L72 344',
    'Q78 344 77 338 L75 320 L79 296 Q84 277 81 259 Q86 246 84 237',
    'Q88 220 88 201 L90 184 Z'
  ].join(' ');

  const limbs = {
    sideDelts:'M60 60 Q44 60 42 83 L46 87 Q47 72 60 60Z',
    forearms:[
      'M32 114 C25 121 25 137 17 158 L21 159 C30 141 38 128 37 118Z',
      'M39 117 Q39 128 23 159 L25 159 Q44 132 45 119Z'
    ],
    calves:[
      'M67 256 Q60 261 59 275 Q58 289 65 299 Q71 297 70 278Z',
      'M73 255 C71 264 70 277 72 292 Q72 304 77 294 Q84 274 78 259Z',
      'M63 298 L67 316 L74 316 L76 297 L70 306Z'
    ]
  };
  const front = {
    traps:'M79 52 L65 59 L84 62Z',
    sideDelts:limbs.sideDelts,
    frontDelts:'M61 61 Q49 68 47 87 L56 84 L64 72 L68 64Z',
    pecs:'M88.8 66 C83 65 74 62 68 66 L61 78 L55 83 L62 86 C68 94 83 95 88.8 89Z',
    biceps:'M55 84 Q49 84 46 88 Q39 100 37 114 Q48 110 54 96 L57 86Z',
    brachialis:'M56 94 Q52 107 40 114 L45 118 Q54 108 58 94Z',
    triceps:'M44 87 Q37 98 34 110 L36 111 L43 96Z',
    forearms:limbs.forearms,
    serratus:[
      'M60 87 L71 94 L66 98 L62 95Z',
      'M62 97 L75 96 L68 104Z',
      'M64 103 L75 101 L69 110Z',
      'M66 110 L75 107 L69 116Z'
    ],
    abs:[
      'M88.8 95 Q80 94 76 98 L76 108 L88.8 107Z',
      'M88.8 109 L76 110 L76 122 L88.8 121Z',
      'M88.8 123 L76 124 L77 136 L88.8 136Z',
      'M88.8 138 L77 138 Q77 153 88.8 167Z'
    ],
    obliques:'M74 110 L66 120 Q68 134 64 142 L80 153 Q74 139 74 110Z',
    hipFlexors:'M64 145 L78 154 L86 169 L82 183 L71 166 L61 155Z',
    adductors:'M80 179 L86 177 Q89 190 85 216 L82 222 Q81 200 75 184Z',
    quads:[
      'M62 159 Q52 179 61 222 L65 232 L67 223 Q61 190 67 174Z',
      'M68 165 Q75 175 76 192 L71 230 C61 215 62 187 68 165Z',
      'M77 192 Q85 214 81 231 Q77 239 73 231Z'
    ],
    calves:'M79 255 Q84 268 78 292 L75 302 L73 277Z',
    tibialis:[
      'M64 255 C56 278 63 297 66 315 L69 316 L66 274Z',
      'M67 257 L71 259 L75 267 L71 316 L68 275Z'
    ]
  };
  const back = {
    traps:[
      'M89 47 L82 47 Q80 56 61 61 L77 75 L89 79Z',
      'M89 80 L79 78 L83 97 L89 113Z'
    ],
    midBack:'M72 72 L78 78 L82 99 L73 90 L69 78Z',
    rearDelts:'M59 62 Q49 71 47 84 L57 88 L64 78 L71 73Z',
    sideDelts:limbs.sideDelts,
    triceps:[
      'M47 86 Q40 93 34 109 L38 113 Q49 101 51 88Z',
      'M53 88 Q49 105 40 113 L45 117 Q57 103 57 90Z'
    ],
    forearms:limbs.forearms,
    lats:[
      'M60 88 Q66 86 68 80 L72 91 L82 103 L80 134 L72 129 C70 115 59 108 60 88Z',
      'M66 114 L73 130 L80 136 L80 145 L67 135Z'
    ],
    obliques:'M67 136 L80 147 L75 150 L64 144Z',
    erectors:'M83 105 L89 118 L89 158 L82 149 L81 131Z',
    gluteMed:'M63 146 Q70 145 81 153 Q65 153 58 166 L60 154Z',
    glutes:'M89 162 C78 146 59 158 58 175 L62 184 Q81 191 89 179Z',
    hamstrings:[
      'M58 185 L68 189 Q73 203 66 236 C59 222 56 199 58 185Z',
      'M70 189 Q78 189 82 185 Q76 196 78 237 Q69 225 70 189Z',
      'M81 195 L86 204 C85 215 84 228 81 235 L78 211Z'
    ],
    adductors:'M86 183 Q79 187 80 194 L86 203Z',
    calves:limbs.calves
  };

  const head = 'M90 5 Q73 5 74 24 Q70 22 73 31 L76 33 Q78 41 85 46 Q90 49 95 46 Q102 41 104 33 L107 31 Q110 22 106 24 Q107 5 90 5Z';
  function figure(side, profile, frame = '0 0 180 350') {
    const facing = side === 'front';
    const map = facing ? front : back;
    let half = '<path class="body-outline" d="' + outline + '"/>';
    for (const [key, paths] of Object.entries(map)) {
      const role = profile.primary.includes(key) ? 'primary' : profile.secondary.includes(key) ? 'secondary' : '';
      for (const d of [paths].flat()) {
        half += '<path data-muscle="' + key + '"' + (role ? ' data-role="' + role + '"' : '') + ' d="' + d + '"/>';
      }
    }
    half += '<path class="joint" d="' + (facing
      ? 'M65 238 Q71 233 79 239 L76 250 Q70 254 66 249Z M82 47 L88 61'
      : 'M66 239 Q73 248 80 240 M66 251 Q72 247 77 252 M69 307 L70 319') + '"/>';
    return '<svg class="anatomy-figure" data-viewpoint="' + side + '" viewBox="' + frame + '" aria-hidden="true">' +
      half + '<g transform="translate(180 0) scale(-1 1)">' + half + '</g>' +
      '<path class="body-outline" d="' + head + '"/>' +
      (facing ? '<path class="joint" d="M80 27 L85 28 M100 27 L95 28 M90 28 L88 34 L91 34 M86 39 Q90 40 94 39"/>'
        : '<path class="joint" d="M77 35 Q90 42 103 35 M90 53V108"/>') + '</svg>';
  }

  const empty = {mode:'strength', primary:[], secondary:[]};
  function resolve(exercise) {
    if (exercise.muscles) return exercise.muscles;
    const base = presetFor(exercise);
    return base ? profiles[base.id] : empty;
  }

  function preview(profile) {
    return sides.map(side => figure(side, profile)).join('');
  }

  function names(keys) {
    return keys.map(key => labels[key]).join('、');
  }

  function group(role, title, keys) {
    if (!keys.length) return '';
    return '<div class="muscle-group" data-group="' + role + '"><h3>' + title + '</h3><div>' +
      keys.map(key => '<button class="muscle-key" type="button" aria-pressed="false" data-key="' +
        key + '">' + labels[key] + '</button>').join('') + '</div></div>';
  }

  function show(panel, profile) {
    const primary = titles[profile.mode];
    panel.innerHTML = '<div class="muscle-figures">' + sides.map((side, index) =>
      '<figure>' + figure(side, profile) + '<figcaption>' + (index ? '背面' : '正面') + '</figcaption></figure>'
    ).join('') + '</div>' +
      group('primary', primary, profile.primary) + group('secondary', '辅助与稳定', profile.secondary) +
      (profile.note ? '<p class="muscle-note">' + profile.note + '</p>' : '') +
      (profile.primary.length || profile.secondary.length
        ? '<p class="model-help">模型标示肌群位置和通常分工，实际发力随动作变化。</p>'
        : '<p class="model-help">在「设置肌群」中选择这个动作涉及的肌肉。</p>');
  }

  function focus(panel, key) {
    const selected = panel.querySelector('.muscle-key[aria-pressed=true]')?.dataset.key;
    const active = selected === key ? null : key;
    for (const button of panel.querySelectorAll('.muscle-key')) {
      button.setAttribute('aria-pressed', String(button.dataset.key === active));
    }
    for (const path of panel.querySelectorAll('[data-muscle][data-role]')) {
      path.classList.toggle('spotlight', path.dataset.muscle === active);
      path.classList.toggle('subdued', Boolean(active) && path.dataset.muscle !== active);
    }
  }

  function splitPreview(name) {
    const [push, pull] = window.FitnessData.SPLITS;
    if (name === push) return figure('front', {primary:['pecs','frontDelts','triceps'], secondary:[]}, '29 36 122 100');
    if (name === pull) return figure('back', {primary:['lats','midBack','traps','rearDelts'], secondary:[]}, '29 36 122 100');
    return figure('front', {primary:['quads','adductors'], secondary:[]}, '46 133 88 112');
  }
  window.Anatomy = {resolve, preview, splitPreview, show, focus, names, titles};
})();
