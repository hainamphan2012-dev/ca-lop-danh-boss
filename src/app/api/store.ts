/**
 * ============================================================================
 * [BACKEND] Shared Game State Store
 * File: src/app/api/store.ts
 * Description: Stores temporary game state (boss HP, players, logs) in memory.
 * ============================================================================
 */

export interface LogEntry {
  id: string;
  player: string;
  damage: number;
  message: string;
  timestamp: string;
}

export interface GameState {
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  logs: LogEntry[];
}

// Global variable definition to persist state across Next.js API route re-evaluations
const globalForGame = globalThis as unknown as {
  gameState: GameState | undefined;
};

export const INITIAL_BOSS_HP = 1000;

export const gameState: GameState = globalForGame.gameState ?? {
  bossHp: INITIAL_BOSS_HP,
  bossMaxHp: INITIAL_BOSS_HP,
  players: [],
  logs: [],
};

if (!globalForGame.gameState) {
  globalForGame.gameState = gameState;
}

/**
 * Resets the boss HP and clears log history
 */
export function resetGameState(): GameState {
  gameState.bossHp = INITIAL_BOSS_HP;
  gameState.bossMaxHp = INITIAL_BOSS_HP;
  gameState.logs = [];
  return gameState;
}
