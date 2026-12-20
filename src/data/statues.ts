/** Freeze-dance statues: the poses the big cartoon girl freezes in when the music stops. */
export const STATUE_IDS = ['starUp', 'flamingo', 'handsHead', 'airplane', 'hero', 'ball', 'scarecrow', 'robot', 'surprised', 'ballerina'] as const;
export type StatueId = (typeof STATUE_IDS)[number];
