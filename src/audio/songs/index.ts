import type { Song } from './types';
import { ugriBugri } from './ugri-bugri';
import { csillagfeny } from './csillagfeny';
import { allatkertBuli } from './allatkert-buli';

export const SONGS: readonly Song[] = [ugriBugri, csillagfeny, allatkertBuli];
export const SONG_IDS: string[] = SONGS.map((s) => s.id);

export function getSong(id: string): Song {
  return SONGS.find((s) => s.id === id) ?? (SONGS[0] as Song);
}
