/** A sound clip: a stretch of a YouTube video, played for its sound. */
export interface Meme {
  id: string;
  title: string;
  /** Who made it, shown under the title. */
  by?: string;
  videoId: string;
  /** Where the clip starts and ends in the video, in seconds (fractions allowed). */
  start: number;
  end: number;
}

export const MEMES: Meme[] = [
  {
    id: 'wake-me-up-before-you-combo',
    title: 'Wake Me Up Before You Combo',
    by: 'MTGRemy',
    // https://youtu.be/5nwtHai3fMc: the chorus, from "Wake me up before you combo"
    // to "wake me up when I die".
    videoId: '5nwtHai3fMc',
    start: 36.6,
    end: 70.6,
  },
  {
    id: 'genie-in-a-bottle',
    title: 'Genie in a Bottle',
    videoId: 'FCvxbuOiO_c',
    start: 40,
    end: 73.35,
  },
];
