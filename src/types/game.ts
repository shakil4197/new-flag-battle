export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'CHAMPION_ANNOUNCED';

export type GameSpeed = 1 | 2 | 4;

export type FlagPattern =
  | 'h3'
  | 'v3'
  | 'h2'
  | 'v2'
  | 'h4'
  | 'h5'
  | 'h6'
  | 'nordic'
  | 'swiss'
  | 'cross'
  | 'saltire'
  | 'diagonal'
  | 'triangle-h2'
  | 'triangle-h3'
  | 'triangle-stripes'
  | 'canton-stripes'
  | 'canton-solid'
  | 'circle'
  | 'star'
  | 'crescent'
  | 'uk'
  | 'uk-ensign'
  | 'usa'
  | 'brazil'
  | 'india'
  | 'canada'
  | 'south-korea'
  | 'south-africa'
  | 'china'
  | 'greece'
  | 'israel'
  | 'spain'
  | 'portugal'
  | 'pakistan'
  | 'uae'
  | 'madagascar'
  | 'serrated'
  | 'panama'
  | 'dominican'
  | 'seychelles'
  | 'jamaica'
  | 'bosnia'
  | 'nepal'
  | 'sri-lanka'
  | 'car'
  | 'greenland'
  | 'macedonia'
  | 'thailand'
  | 'botswana'
  | 'kenya'
  | 'saudi'
  | 'dprk';

export type FlagEmblem =
  | 'none'
  | 'star'
  | 'stars3'
  | 'stars5'
  | 'circle'
  | 'sun'
  | 'crescent'
  | 'crest'
  | 'wheel'
  | 'maple'
  | 'eagle'
  | 'diamond';

export interface FlagCountry {
  code: string;
  name: string;
  region: 'Europe' | 'Asia' | 'Africa' | 'Americas' | 'Oceania' | 'Territories';
  pattern: FlagPattern;
  colors: string[];
  emblem?: FlagEmblem;
  emblemColor?: string;
}

export interface EliminationEvent {
  id: number;
  flag: FlagCountry;
  rank: number; // e.g., 250 down to 2
  timestamp: number;
}

export interface MatchRecord {
  matchNumber: number;
  winnerCode: string;
  winnerName: string;
  runnerUpCode: string;
  runnerUpName: string;
  durationSeconds: number;
  completedAt: number;
}

export interface LeaderboardEntry {
  code: string;
  name: string;
  wins: number;
  runnerUps: number;
  lastWonMatch: number;
}

export interface ArenaSnapshot {
  remainingFlags: FlagCountry[];
  remainingCount: number;
  eliminatedCount: number;
  recentEliminations: EliminationEvent[];
  stageBanner: string | null;
  elapsedSeconds: number;
}
