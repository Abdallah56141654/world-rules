// World Rules — level definitions
// Coordinates: room spans (0,0,0)..(w,h,d). Door centered on north wall (z=0).
// Boxes: bottom-center [x,y,z]. Pads: center [x,y,z] (+ optional zone size).
// Statics: solid AABBs {min,max}. Platforms: centers a<->b, size, speed (m/s).

export const LEVELS = [
  {
    name: 'المرحلة 1 — الخطوة الأولى',
    hint: 'ادفع الصندوق على الزر الأرضي عشان يفتح الباب',
    laws: [], room: [12, 5, 14], spawn: [6, 11], par: 40, parUses: 0,
    boxes: [[4, 0, 8]],
    pads: [{ p: [8, 0.15, 4] }],
    statics: [], platforms: []
  },
  {
    name: 'المرحلة 2 — السقف',
    hint: 'ادفع الصندوق تحت الزر الأول، وبعدين بدّل الجاذبية لفوق (G)',
    laws: ['gravity'], room: [12, 7, 14], spawn: [6, 11], par: 60, parUses: 2,
    boxes: [[6, 0, 8]],
    pads: [{ p: [6, 6.6, 5] }],
    statics: [], platforms: []
  },
  {
    name: 'المرحلة 3 — علّقها في الهوا',
    hint: 'ارفع الصندوق بالجاذبية ↑ وبعدين اختار ∅ بدون جاذبية لما يوصل قدام الزر',
    laws: ['gravity'], room: [12, 7, 16], spawn: [9, 13], par: 90, parUses: 4,
    boxes: [[9, 0, 6]],
    pads: [{ p: [9, 3.6, 6], floating: true }],
    statics: [
      { min: [10.2, 0, 5.8], max: [10.6, 3.4, 6.2] } // pole beside floating pad
    ],
    platforms: []
  },
  {
    name: 'مرحلة 4 — المنصة السريعة',
    hint: 'المنصة أسرع منك… جمّد الزمن (T) في اللحظة الصح واقفز عليها',
    laws: ['time'], room: [12, 7, 16], spawn: [6, 13], par: 90, parUses: 3,
    boxes: [],
    pads: [{ p: [6, 3.2, 2.2], floating: true }],
    statics: [
      { min: [4, 0, 1], max: [8, 2.9, 3] } // high ledge holding the pad, jumpable from platform
    ],
    platforms: [
      { a: [6, 2.6, 11], b: [6, 2.6, 4.2], size: [2.4, 0.5, 2.4], speed: 5 }
    ]
  },
  {
    name: 'المرحلة 5 — سلالم متوقفة',
    hint: 'جمّد كل منصة في مستوى مختلف واعمل منها سلم',
    laws: ['time'], room: [12, 8, 16], spawn: [6, 13], par: 120, parUses: 5,
    boxes: [],
    pads: [{ p: [6, 5.3, 1.8], floating: true }],
    statics: [
      { min: [4, 0, 0.5], max: [8, 5.0, 2.5] }
    ],
    platforms: [
      { a: [4, 1.2, 10], b: [4, 3.2, 10], size: [2.2, 0.5, 2.2], speed: 2.2 },
      { a: [6.5, 1.5, 8.5], b: [6.5, 4.0, 8.5], size: [2.2, 0.5, 2.2], speed: 2.8 },
      { a: [5.5, 2.0, 5.5], b: [5.5, 4.6, 5.5], size: [2.2, 0.5, 2.2], speed: 3.4 }
    ]
  },
  {
    name: 'المرحلة 6 — ارميها فوق السور',
    hint: 'بدون جاذبية (∅) اقفز وادفع الصندوق وهوا في الهوا — هيتقذف فوق السور',
    laws: ['gravity'], room: [12, 7, 18], spawn: [6, 15], par: 120, parUses: 4,
    boxes: [[6, 0, 12]],
    pads: [{ p: [6, 0.15, 3] }],
    statics: [
      { min: [0, 0, 8], max: [12, 3.5, 8.6] } // barrier wall, open above
    ],
    platforms: []
  },
  {
    name: 'المرحلة 7 — طاقة محدودة',
    hint: 'زرّين وصندوقين… وطاقتك محدودة. فكّر قبل ما تبدّل',
    laws: ['gravity'], room: [14, 8, 18], spawn: [7, 15], par: 180, parUses: 5, energy: 100,
    boxes: [[4, 0, 12], [10, 0, 12]],
    pads: [
      { p: [4, 0.15, 3] },
      { p: [10, 4.2, 3], floating: true }
    ],
    statics: [
      { min: [0, 0, 8], max: [7, 3.2, 8.5] },   // low barrier over pad 1 (left half)
      { min: [10.9, 0, 2.8], max: [11.3, 4.0, 3.2] } // pole for floating pad 2
    ],
    platforms: []
  },
  {
    name: 'المرحلة 8 — الجسر المجمد',
    hint: 'جمّد المنصة تحت الزر، اطلع عليها، وقف على الزر',
    laws: ['time'], room: [14, 8, 18], spawn: [7, 15], par: 120, parUses: 3,
    boxes: [],
    pads: [{ p: [7, 4.4, 3], floating: true }],
    statics: [
      { min: [5, 0, 2], max: [9, 1.2, 2.6] } // small step near pad column
    ],
    platforms: [
      { a: [7, 3.4, 10], b: [7, 3.4, 4], size: [2.6, 0.5, 2.6], speed: 3.2 }
    ]
  },
  {
    name: 'المرحلة 9 — الرمية الطويلة',
    hint: 'السور عالي والزر بعيد… خد وضعية كويسة قبل ما ترمي في ∅',
    laws: ['gravity'], room: [14, 8, 20], spawn: [7, 17], par: 180, parUses: 5,
    boxes: [[7, 0, 13]],
    pads: [{ p: [7, 0.15, 2.5] }],
    statics: [
      { min: [0, 0, 9], max: [14, 4.2, 9.6] } // taller barrier
    ],
    platforms: []
  },
  {
    name: 'المرحلة 10 — انهيار القوانين',
    hint: 'كل اللي اتعلمته: جمّد، ارفع، ارمِ. الباب الأخير بين قوسين',
    laws: ['gravity', 'time'], room: [16, 9, 22], spawn: [8, 19], par: 300, parUses: 8,
    boxes: [[3, 3.05, 10], [12, 0, 14]],
    pads: [
      { p: [8, 0.15, 2.5] },
      { p: [13, 5.2, 4], floating: true }
    ],
    statics: [
      { min: [2, 0, 9], max: [5, 3.0, 12] },    // shelf holding box 1
      { min: [0, 0, 6.5], max: [16, 3.8, 7.1] }, // big barrier before the door area
      { min: [13.8, 0, 3.8], max: [14.2, 5.0, 4.2] } // pole for floating pad
    ],
    platforms: [
      { a: [8, 3.0, 14], b: [8, 3.0, 9], size: [2.6, 0.5, 2.6], speed: 2.6 }
    ]
  }
];
