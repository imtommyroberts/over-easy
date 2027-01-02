import { checkName } from '../../leaderboard/names.ts';
import { COURSE } from './level/layout.ts';

/** Where the leaderboard service lives. If this is empty, the game does not mention a leaderboard. */
export const BOARD_URL = 'https://over-easy.lovefromtommy.workers.dev';

/** What one of the three climbs took. */
export interface Part {
  seconds: number;
  jumps: number;
}
export interface Climb {
  seconds: number;
  falls: number;
  /** The woods, the town and the sky, or null if some of it was climbed before these were counted. */
  parts: readonly Part[] | null;
}
/** Every jump of a climb, or null if they were not all counted. */
export const jumpsOf = ({ parts }: Climb): number | null => parts && parts.reduce((n, p) => n + p.jumps, 0);
export interface Entry {
  rank: number;
  name: string;
  ms: number;
  /** Missing from entries made before jumps were counted. */
  jumps?: number | null;
  you: boolean;
}
export interface Standings {
  top: Entry[];
  /** The climb this player added last, wherever it comes. */
  you: Entry | null;
}
export type Refusal = 'empty' | 'rude' | 'unlikely' | 'busy' | 'away';

/** What the last scene needs from a leaderboard. The tests pass in a pretend one. */
export interface Board {
  /** The name used last time. */
  readonly name: string;
  look(): Promise<Standings | Refusal>;
  add(name: string, climb: Climb): Promise<Standings | Refusal>;
}

interface Card {
  id: string;
  name: string;
}
interface Memory {
  read(): string | null;
  write(value: string): void;
}

const REFUSALS: readonly string[] = ['empty', 'rude', 'unlikely', 'busy'] satisfies Refusal[];

/** 128 random bits, written the usual way. `crypto.randomUUID` is missing on plain http. */
function newId(): string {
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export class OnlineBoard implements Board {
  private url: string;
  private memory: Memory;
  private card: Card;
  /** The climb that `card.id` stands for. */
  private climb: Climb | null = null;

  constructor(url: string, memory: Memory) {
    this.url = url;
    this.memory = memory;
    let kept: Partial<Card> = {};
    try {
      kept = Object(JSON.parse(memory.read() ?? '{}')) as Partial<Card>;
    } catch {
      // Unreadable is the same as new.
    }
    this.card = { id: typeof kept.id === 'string' ? kept.id : newId(), name: typeof kept.name === 'string' ? kept.name : '' };
  }

  get name(): string {
    return this.card.name;
  }

  look(): Promise<Standings | Refusal> {
    return this.ask(`/scores?course=${COURSE}&player=${this.card.id}`);
  }

  async add(raw: string, climb: Climb): Promise<Standings | Refusal> {
    const checked = checkName(raw);
    if ('problem' in checked) return checked.problem;
    // Every climb is an entry of its own. Sending the same one again, after a lost reply, is not a new entry.
    if (climb !== this.climb) this.card.id = newId();
    this.climb = climb;
    this.card.name = checked.name;
    this.memory.write(JSON.stringify(this.card));
    const { seconds, falls } = climb;
    const ms = (s: number): number => Math.round(s * 1000);
    // The service keeps the parts to itself. They are not for showing in the game.
    const parts = climb.parts?.map((p) => ({ ms: ms(p.seconds), jumps: p.jumps }));
    // It still asks how often the stork had to help, from when he did.
    return this.ask('/scores', { course: COURSE, player: this.card.id, name: checked.name, ms: ms(seconds), falls, rides: 0, jumps: jumpsOf(climb), parts });
  }

  private async ask(path: string, body?: object): Promise<Standings | Refusal> {
    try {
      const signal = AbortSignal.timeout(8000);
      const res = await fetch(this.url + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal } : { signal });
      const said = (await res.json()) as Standings & { error?: string };
      if (res.ok) return said;
      return REFUSALS.includes(said.error ?? '') ? (said.error as Refusal) : 'away';
    } catch {
      return 'away';
    }
  }
}
