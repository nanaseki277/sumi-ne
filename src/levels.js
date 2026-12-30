// 墨音 · SUMI-NE — Handcrafted Journey Chapters & Zen Kinetic Sound Sculptures
// Zero external dependencies; pure ES module.

export const LEVELS = [
  {
    id: 1,
    chapter: '壹',
    title: '初露 First Dew',
    subtitle: 'One brushstroke of wet pine-soot guides morning dew to light.',
    hint: 'Draw a curved sumi bamboo stroke beneath the spout to cradle dewdrops toward the lantern.',
    scale: 'yo',
    inkBudget: 560,
    starThresholds: [560, 420, 310],
    allowedTools: ['bamboo'],
    emitters: [
      {
        id: 'c1_em1',
        x: 310,
        y: 155,
        angle: Math.PI * 0.5,
        speed: 145,
        interval: 0.95,
        color: 'gold',
      },
    ],
    lanterns: [
      {
        id: 'c1_ln1',
        x: 655,
        y: 455,
        radius: 42,
        requiredHits: 4,
        decayRate: 0,
        harmonicIndex: 0,
      },
    ],
    stones: [
      { x: 310, y: 565, radius: 34 },
    ],
    vortices: [],
    portals: [],
    demoSolution: [
      {
        type: 'bamboo',
        points: [
          { x: 255, y: 315 },
          { x: 355, y: 385 },
          { x: 475, y: 425 },
        ],
      },
    ],
  },

  {
    id: 2,
    chapter: '貳',
    title: '金縷 Golden Thread',
    subtitle: 'Taut 24k kintsugi filament vaults pearls high above dry stone.',
    hint: 'Stretch a taut golden Koto string at a gentle angle to vault pearls over the stone pillar.',
    scale: 'lydian',
    inkBudget: 640,
    starThresholds: [640, 490, 360],
    allowedTools: ['bamboo', 'koto'],
    emitters: [
      {
        id: 'c2_em1',
        x: 245,
        y: 145,
        angle: Math.PI * 0.5,
        speed: 185,
        interval: 0.95,
        color: 'gold',
      },
    ],
    lanterns: [
      {
        id: 'c2_ln1',
        x: 560,
        y: 235,
        radius: 40,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 1,
      },
      {
        id: 'c2_ln2',
        x: 765,
        y: 445,
        radius: 42,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 3,
      },
    ],
    stones: [
      { x: 535, y: 335, w: 50, h: 275, r: 20 },
    ],
    vortices: [],
    portals: [],
    demoSolution: [
      {
        type: 'koto',
        points: [
          { x: 175, y: 435 },
          { x: 335, y: 488 },
        ],
      },
    ],
  },

  {
    id: 3,
    chapter: '參',
    title: '青嵐 Mountain Breeze',
    subtitle: 'Verdigris wind lifts jade pearls effortlessly over a craggy ridge.',
    hint: 'Sweep an upward Wind ribbon from the western valley over the central stone peak.',
    scale: 'ryukyu',
    inkBudget: 860,
    starThresholds: [860, 680, 540],
    allowedTools: ['bamboo', 'koto', 'wind'],
    emitters: [
      {
        id: 'c3_em1',
        x: 215,
        y: 435,
        angle: 0.12,
        speed: 170,
        interval: 0.95,
        color: 'jade',
      },
    ],
    lanterns: [
      {
        id: 'c3_ln1',
        x: 685,
        y: 141,
        radius: 44,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 2,
      },
      {
        id: 'c3_ln2',
        x: 945,
        y: 210,
        radius: 46,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 4,
      },
    ],
    stones: [
      { x: 525, y: 355, w: 64, h: 275, r: 24 },
      { x: 557, y: 342, radius: 36 },
    ],
    vortices: [],
    portals: [],
    demoSolution: [
      {
        type: 'wind',
        points: [
          { x: 270, y: 465 },
          { x: 405, y: 365 },
          { x: 485, y: 205 },
          { x: 645, y: 175 },
        ],
      },
    ],
  },

  {
    id: 4,
    chapter: '肆',
    title: '朱印 Vermilion Pulse',
    subtitle: 'A single carved hanko seal splits twin drops into stereo harmony.',
    hint: 'Stamp a Vermilion Bell seal centered beneath the twin spouts to rebound pearls left and right.',
    scale: 'yo',
    inkBudget: 480,
    starThresholds: [480, 340, 220],
    allowedTools: ['bamboo', 'koto', 'wind', 'bell'],
    emitters: [
      {
        id: 'c4_em1',
        x: 572,
        y: 150,
        angle: Math.PI * 0.5,
        speed: 175,
        interval: 0.92,
        color: 'gold',
      },
      {
        id: 'c4_em2',
        x: 628,
        y: 150,
        angle: Math.PI * 0.5,
        speed: 175,
        interval: 0.92,
        color: 'cinnabar',
      },
    ],
    lanterns: [
      {
        id: 'c4_ln1',
        x: 455,
        y: 332,
        radius: 48,
        requiredHits: 4,
        decayRate: 0,
        harmonicIndex: 0,
      },
      {
        id: 'c4_ln2',
        x: 745,
        y: 332,
        radius: 48,
        requiredHits: 4,
        decayRate: 0,
        harmonicIndex: 3,
      },
    ],
    stones: [
      { x: 500, y: 545, w: 200, h: 46, r: 20 },
    ],
    vortices: [],
    portals: [],
    demoSolution: [
      {
        type: 'bell',
        points: [{ x: 600, y: 390 }],
        radius: 46,
      },
    ],
  },

  {
    id: 5,
    chapter: '伍',
    title: '鏡月 Moon in Water',
    subtitle: 'Twin moon-reflection pools carry resonance beyond an unbroken ink wall.',
    hint: 'Guide pearls through the left lantern into the moon-pool, then trampoline them from the eastern pool.',
    scale: 'miyakobushi',
    inkBudget: 680,
    starThresholds: [680, 520, 390],
    allowedTools: ['bamboo', 'koto', 'wind', 'bell', 'biwa'],
    emitters: [
      {
        id: 'c5_em1',
        x: 225,
        y: 155,
        angle: Math.PI * 0.5,
        speed: 165,
        interval: 0.92,
        color: 'gold',
      },
    ],
    lanterns: [
      {
        id: 'c5_ln1',
        x: 365,
        y: 275,
        radius: 40,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 0,
      },
      {
        id: 'c5_ln2',
        x: 955,
        y: 285,
        radius: 42,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 3,
      },
    ],
    stones: [
      { x: 576, y: 115, w: 48, h: 520, r: 20 },
      { x: 225, y: 520, radius: 34 },
    ],
    vortices: [],
    portals: [
      {
        id: 'c5_pt1',
        ax: 495,
        ay: 355,
        bx: 705,
        by: 205,
        radius: 34,
      },
    ],
    demoSolution: [
      {
        type: 'bamboo',
        points: [
          { x: 185, y: 290 },
          { x: 285, y: 345 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 745, y: 340 },
          { x: 885, y: 378 },
        ],
      },
    ],
  },

  {
    id: 6,
    chapter: '陸',
    title: '渦潮 Tidal Inkwell',
    subtitle: 'Vault into the maelstrom’s upper rim and ride its orbital slingshot.',
    hint: 'Stretch an angled Koto string to launch pearls over the reef stone into the vortex slingshot.',
    scale: 'wholetone',
    inkBudget: 640,
    starThresholds: [640, 490, 360],
    allowedTools: ['bamboo', 'koto', 'wind', 'bell', 'taiko', 'biwa'],
    emitters: [
      {
        id: 'c6_em1',
        x: 215,
        y: 185,
        angle: Math.PI * 0.5,
        speed: 170,
        interval: 0.9,
        color: 'jade',
      },
    ],
    lanterns: [
      {
        id: 'c6_ln1',
        x: 605,
        y: 318,
        radius: 40,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 1,
      },
      {
        id: 'c6_ln2',
        x: 820,
        y: 472,
        radius: 42,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 4,
      },
    ],
    stones: [
      { x: 215, y: 560, radius: 34 },
      { x: 420, y: 375, radius: 34 },
      { x: 585, y: 585, radius: 34 },
    ],
    vortices: [
      {
        id: 'c6_vx1',
        x: 585,
        y: 395,
        radius: 155,
        strength: 620,
        clockwise: true,
      },
    ],
    portals: [],
    demoSolution: [
      {
        type: 'koto',
        points: [
          { x: 165, y: 445 },
          { x: 305, y: 485 },
        ],
      },
    ],
  },

  {
    id: 7,
    chapter: '柒',
    title: '三才 Triad Harmony',
    subtitle: 'Heaven, Earth, and Humanity fade unless all three sing together.',
    hint: 'All three spirit lanterns slowly dim — weave twin pathways so every lantern stays lit simultaneously.',
    scale: 'ryukyu',
    inkBudget: 860,
    starThresholds: [860, 680, 540],
    allowedTools: ['bamboo', 'koto', 'wind', 'bell', 'taiko', 'biwa', 'chime'],
    emitters: [
      {
        id: 'c7_em1',
        x: 245,
        y: 150,
        angle: Math.PI * 0.5,
        speed: 175,
        interval: 0.82,
        color: 'gold',
      },
      {
        id: 'c7_em2',
        x: 955,
        y: 150,
        angle: Math.PI * 0.5,
        speed: 175,
        interval: 0.82,
        color: 'cinnabar',
      },
    ],
    lanterns: [
      {
        id: 'c7_ln1',
        x: 380,
        y: 415,
        radius: 40,
        requiredHits: 3,
        decayRate: 0.22,
        harmonicIndex: 0,
      },
      {
        id: 'c7_ln2',
        x: 600,
        y: 250,
        radius: 42,
        requiredHits: 3,
        decayRate: 0.22,
        harmonicIndex: 2,
      },
      {
        id: 'c7_ln3',
        x: 820,
        y: 415,
        radius: 40,
        requiredHits: 3,
        decayRate: 0.22,
        harmonicIndex: 4,
      },
    ],
    stones: [
      { x: 600, y: 560, radius: 36 },
    ],
    vortices: [],
    portals: [],
    demoSolution: [
      {
        type: 'bamboo',
        points: [
          { x: 195, y: 420 },
          { x: 305, y: 485 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 1005, y: 420 },
          { x: 895, y: 485 },
        ],
      },
      {
        type: 'wind',
        points: [
          { x: 455, y: 445 },
          { x: 540, y: 365 },
          { x: 595, y: 265 },
        ],
      },
    ],
  },

  {
    id: 8,
    chapter: '捌',
    title: '萬象 Celestial Kintsugi',
    subtitle: 'Ink, gold, wind, moon-water, and maelstrom unite in fourfold resonance.',
    hint: 'Send the upper stream through the moon-portal and lift the lower jade stream into the eastern vortex.',
    scale: 'lydian',
    inkBudget: 920,
    starThresholds: [920, 740, 580],
    allowedTools: ['bamboo', 'koto', 'wind', 'bell', 'taiko', 'biwa', 'chime'],
    emitters: [
      {
        id: 'c8_em1',
        x: 200,
        y: 150,
        angle: Math.PI * 0.5,
        speed: 170,
        interval: 0.88,
        color: 'gold',
      },
      {
        id: 'c8_em2',
        x: 190,
        y: 485,
        angle: 0.0,
        speed: 195,
        interval: 0.92,
        color: 'jade',
      },
    ],
    lanterns: [
      {
        id: 'c8_ln1',
        x: 315,
        y: 220,
        radius: 38,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 0,
      },
      {
        id: 'c8_ln2',
        x: 375,
        y: 515,
        radius: 38,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 1,
      },
      {
        id: 'c8_ln3',
        x: 668,
        y: 272,
        radius: 40,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 2,
      },
      {
        id: 'c8_ln4',
        x: 945,
        y: 328,
        radius: 42,
        requiredHits: 3,
        decayRate: 0,
        harmonicIndex: 4,
      },
    ],
    stones: [
      { x: 485, y: 120, w: 44, h: 250, r: 18 },
      { x: 485, y: 520, w: 44, h: 120, r: 18 },
      { x: 765, y: 590, radius: 34 },
    ],
    vortices: [
      {
        id: 'c8_vx1',
        x: 760,
        y: 405,
        radius: 145,
        strength: 620,
        clockwise: true,
      },
    ],
    portals: [
      {
        id: 'c8_pt1',
        ax: 425,
        ay: 290,
        bx: 605,
        by: 195,
        radius: 32,
      },
    ],
    demoSolution: [
      {
        type: 'bamboo',
        points: [
          { x: 160, y: 245 },
          { x: 260, y: 290 },
        ],
      },
      {
        type: 'wind',
        points: [
          { x: 265, y: 515 },
          { x: 405, y: 515 },
          { x: 535, y: 455 },
          { x: 645, y: 430 },
        ],
      },
    ],
  },
];

export const SANDBOX_PRESETS = [
  {
    id: 'kintsugi_loom',
    name: '金繕琴 · Kintsugi Loom',
    subtitle: 'Polyrhythmic 24k gold strings, vermilion hanko seal & rising mountain breeze',
    scale: 'yo',
    bpm: 78,
    gravityScale: 0.95,
    emitters: [
      {
        id: 'sb1_em1',
        x: 270,
        y: 140,
        angle: Math.PI * 0.5,
        speed: 175,
        color: 'gold',
        rhythmRatio: 1.0,
      },
      {
        id: 'sb1_em2',
        x: 600,
        y: 135,
        angle: Math.PI * 0.5,
        speed: 180,
        color: 'cinnabar',
        rhythmRatio: 1.25,
      },
      {
        id: 'sb1_em3',
        x: 930,
        y: 140,
        angle: Math.PI * 0.5,
        speed: 175,
        color: 'jade',
        rhythmRatio: 0.85,
      },
    ],
    lanterns: [
      { id: 'sb1_ln1', x: 430, y: 255, radius: 36, requiredHits: 4, harmonicIndex: 0 },
      { id: 'sb1_ln2', x: 770, y: 255, radius: 36, requiredHits: 4, harmonicIndex: 2 },
      { id: 'sb1_ln3', x: 600, y: 515, radius: 38, requiredHits: 4, harmonicIndex: 4 },
    ],
    stones: [],
    vortices: [],
    portals: [],
    strokes: [
      {
        type: 'bell',
        points: [{ x: 600, y: 315 }],
        radius: 36,
      },
      {
        type: 'koto',
        points: [
          { x: 185, y: 345 },
          { x: 355, y: 415 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 1015, y: 345 },
          { x: 845, y: 415 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 435, y: 560 },
          { x: 565, y: 615 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 765, y: 560 },
          { x: 635, y: 615 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 330, y: 475 },
          { x: 435, y: 515 },
          { x: 525, y: 520 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 870, y: 475 },
          { x: 765, y: 515 },
          { x: 675, y: 520 },
        ],
      },
      {
        type: 'wind',
        points: [
          { x: 565, y: 625 },
          { x: 420, y: 590 },
          { x: 240, y: 485 },
          { x: 235, y: 265 },
        ],
      },
    ],
  },

  {
    id: 'suikinkutsu_moon',
    name: '水琴鏡月 · Suikinkutsu Moon-Garden',
    subtitle: 'Twin moon-mirror pools cycling dewdrops across underground water-chimes',
    scale: 'miyakobushi',
    bpm: 74,
    gravityScale: 0.9,
    emitters: [
      {
        id: 'sb2_em1',
        x: 280,
        y: 145,
        angle: Math.PI * 0.5,
        speed: 175,
        color: 'gold',
        rhythmRatio: 1.0,
      },
      {
        id: 'sb2_em2',
        x: 920,
        y: 145,
        angle: Math.PI * 0.5,
        speed: 175,
        color: 'jade',
        rhythmRatio: 1.18,
      },
    ],
    lanterns: [
      { id: 'sb2_ln1', x: 435, y: 285, radius: 36, requiredHits: 3, harmonicIndex: 0 },
      { id: 'sb2_ln2', x: 765, y: 285, radius: 36, requiredHits: 3, harmonicIndex: 2 },
      { id: 'sb2_ln3', x: 600, y: 205, radius: 38, requiredHits: 4, harmonicIndex: 4 },
    ],
    stones: [],
    vortices: [],
    portals: [
      { id: 'sb2_pt1', ax: 530, ay: 535, bx: 455, by: 180, radius: 32 },
      { id: 'sb2_pt2', ax: 670, ay: 535, bx: 745, by: 180, radius: 32 },
    ],
    strokes: [
      {
        type: 'koto',
        points: [
          { x: 205, y: 335 },
          { x: 355, y: 398 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 995, y: 335 },
          { x: 845, y: 398 },
        ],
      },
      {
        type: 'bell',
        points: [{ x: 600, y: 375 }],
        radius: 36,
      },
      {
        type: 'bamboo',
        points: [
          { x: 360, y: 470 },
          { x: 445, y: 515 },
          { x: 505, y: 530 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 840, y: 470 },
          { x: 755, y: 515 },
          { x: 695, y: 530 },
        ],
      },
      {
        type: 'wind',
        points: [
          { x: 485, y: 270 },
          { x: 555, y: 205 },
          { x: 645, y: 205 },
          { x: 715, y: 270 },
        ],
      },
    ],
  },

  {
    id: 'uzushio_spiral',
    name: '渦潮星廻 · Astral Maelstrom',
    subtitle: 'Counter-rotating ink vortices orbiting bronze bells & celestial strings',
    scale: 'lydian',
    bpm: 86,
    gravityScale: 0.85,
    emitters: [
      {
        id: 'sb3_em1',
        x: 240,
        y: 145,
        angle: Math.PI * 0.5,
        speed: 185,
        color: 'gold',
        rhythmRatio: 1.0,
      },
      {
        id: 'sb3_em2',
        x: 960,
        y: 145,
        angle: Math.PI * 0.5,
        speed: 185,
        color: 'cinnabar',
        rhythmRatio: 1.15,
      },
      {
        id: 'sb3_em3',
        x: 600,
        y: 135,
        angle: Math.PI * 0.5,
        speed: 165,
        color: 'jade',
        rhythmRatio: 0.9,
      },
    ],
    lanterns: [
      { id: 'sb3_ln1', x: 425, y: 245, radius: 36, requiredHits: 4, harmonicIndex: 0 },
      { id: 'sb3_ln2', x: 775, y: 245, radius: 36, requiredHits: 4, harmonicIndex: 1 },
      { id: 'sb3_ln3', x: 480, y: 505, radius: 36, requiredHits: 4, harmonicIndex: 3 },
      { id: 'sb3_ln4', x: 720, y: 505, radius: 36, requiredHits: 4, harmonicIndex: 4 },
    ],
    stones: [],
    vortices: [
      { id: 'sb3_vx1', x: 430, y: 390, radius: 135, strength: 600, clockwise: true },
      { id: 'sb3_vx2', x: 770, y: 390, radius: 135, strength: 600, clockwise: false },
    ],
    portals: [],
    strokes: [
      {
        type: 'bell',
        points: [{ x: 600, y: 305 }],
        radius: 35,
      },
      {
        type: 'bell',
        points: [{ x: 600, y: 505 }],
        radius: 32,
      },
      {
        type: 'koto',
        points: [
          { x: 175, y: 345 },
          { x: 315, y: 405 },
        ],
      },
      {
        type: 'koto',
        points: [
          { x: 1025, y: 345 },
          { x: 885, y: 405 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 360, y: 560 },
          { x: 485, y: 595 },
        ],
      },
      {
        type: 'bamboo',
        points: [
          { x: 840, y: 560 },
          { x: 715, y: 595 },
        ],
      },
      {
        type: 'wind',
        points: [
          { x: 475, y: 600 },
          { x: 600, y: 615 },
          { x: 725, y: 600 },
        ],
      },
    ],
  },
];
