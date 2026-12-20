/** "Állat-jóga" (animal yoga story) mode: poses, stories, breath settings. */

/** The 11 yoga poses the girl demonstrates. */
export const YOGA_POSE_IDS = [
  'mountain',
  'tree',
  'cat',
  'dog',
  'snake',
  'butterfly',
  'frog',
  'turtle',
  'lion',
  'elephant',
  'star',
] as const;
export type YogaPoseId = (typeof YOGA_POSE_IDS)[number];

/** What the figure can show: a pose, the relaxed standing intro, or the star lying on her back. */
export type FigurePoseId = YogaPoseId | 'stand' | 'starLying';
export const FIGURE_POSE_IDS: readonly FigurePoseId[] = [...YOGA_POSE_IDS, 'stand', 'starLying'];

/** Little animal / thing shown in the round frame next to the girl. */
export const YOGA_ICON_IDS = ['mountain', 'tree', 'cat', 'dog', 'snake', 'butterfly', 'frog', 'turtle', 'lion', 'elephant', 'star'] as const;
export type YogaIconId = (typeof YOGA_ICON_IDS)[number];

export type StoryId = 'farm' | 'jungle';
export const STORY_IDS: readonly StoryId[] = ['farm', 'jungle'];

export type BreathCount = 3 | 5 | 8;
/** Short, medium (default), long. */
export const BREATH_ORDER: readonly BreathCount[] = [3, 5, 8];

export interface YogaStep {
  figure: FigurePoseId;
  /** Icon of the pose's animal (null for the intro). */
  icon: YogaIconId | null;
  /** Spoken when the pose starts. */
  line: string;
  /** Fixed breath count (the intro has 1); null = the parent's Lélegzetek setting. */
  breaths: number | null;
}

export interface YogaStory {
  id: StoryId;
  /** Parent-facing name. */
  name: string;
  /** Emoji icon for the start screen. */
  icon: string;
  steps: readonly YogaStep[];
}

const step = (figure: FigurePoseId, icon: YogaIconId | null, line: string, breaths: number | null = null): YogaStep => ({ figure, icon, line, breaths });

export const YOGA_STORIES: readonly YogaStory[] = [
  {
    id: 'farm',
    name: 'Reggel a tanyán',
    icon: '🌅',
    steps: [
      step('stand', null, 'Jó reggelt! Ébred a tanya. Gyere, jógázzunk együtt!', 1),
      step('mountain', 'mountain', 'Felkel a nap. Nyújtózz magasra, mint egy nagy hegy!'),
      step('cat', 'cat', 'Ébred a cica. Domborítsd a hátad! Miaú!'),
      step('dog', 'dog', 'Nyújtózik a kutyus. Popsit fel! Vau-vau!'),
      step('butterfly', 'butterfly', 'Repül a pillangó. Csapkodj a lábaddal!'),
      step('tree', 'tree', 'Fúj a szél, hajlik a fa. Légy te is egy fa!'),
      step('frog', 'frog', 'Brekeg a béka. Guggolj le, és ugorj egy kicsit!'),
      step('snake', 'snake', 'Napozik a kígyó. Hasra, és emeld fel a fejed! Sssss!'),
      step('turtle', 'turtle', 'Elfáradt a teknős. Bújj be a páncélodba!'),
      step('starLying', 'star', 'Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!'),
    ],
  },
  {
    id: 'jungle',
    name: 'Kaland a dzsungelben',
    icon: '🌴',
    steps: [
      step('stand', null, 'Indulunk a dzsungelbe! Gyere velem!', 1),
      step('tree', 'tree', 'Magas fák nőnek a dzsungelben. Légy te is egy nagy fa!'),
      step('elephant', 'elephant', 'Jön az elefánt. Hajolj le, és lógasd az ormányod!'),
      step('lion', 'lion', 'Itt az oroszlán! Nyújtsd ki a nyelved, és ordíts nagyot!'),
      step('snake', 'snake', 'Tekereg a kígyó. Hasra, fejet fel! Sssss!'),
      step('frog', 'frog', 'Ugrál a béka a tó partján. Brekeke!'),
      step('butterfly', 'butterfly', 'Színes pillangó repül. Csapkodj a lábaddal!'),
      step('cat', 'cat', 'Egy kis vadmacska nyújtózik. Domborítsd a hátad!'),
      step('turtle', 'turtle', 'A teknős lassan hazaér. Bújj be a páncélodba!'),
      step('starLying', 'star', 'Feljöttek a csillagok. Feküdj le, mint egy csillag. Pihenj… Ügyes voltál!'),
    ],
  },
];

export function getStory(id: StoryId): YogaStory {
  return YOGA_STORIES.find((s) => s.id === id) ?? (YOGA_STORIES[0] as YogaStory);
}

/** The breathing cues, spoken only during the first breath of every pose. */
export const BREATH_CUES = { in: 'Szívd be…', out: 'Fújd ki…' } as const;

/** The final (lying star) lines get the softest, sleepiest voice. */
export function isStarLine(line: string): boolean {
  return YOGA_STORIES.some((s) => s.steps[s.steps.length - 1]?.line === line);
}
