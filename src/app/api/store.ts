/**
 * ============================================================================
 * [BACKEND] Shared Game State Store (Multi-Room Support)
 * File: src/app/api/store.ts
 * Description: Stores temporary game state per room (boss HP, players, logs, last hit player) in memory.
 * ============================================================================
 */

export interface LogEntry {
  id: string;
  player: string;
  damage: number;
  message: string;
  timestamp: string;
}

export interface RoomState {
  roomId: string;
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  logs: LogEntry[];
  lastHitPlayer: string | null;
}

export const INITIAL_BOSS_HP = 500;

interface GlobalGameStore {
  rooms: Record<string, RoomState>;
}

const globalForGame = globalThis as unknown as {
  gameStore: GlobalGameStore | undefined;
};

export const gameStore: GlobalGameStore = globalForGame.gameStore ?? {
  rooms: {},
};

if (!globalForGame.gameStore) {
  globalForGame.gameStore = gameStore;
}

/**
 * Clean & normalize room code (default to 'LOBBY' if blank)
 */
export function normalizeRoomId(rawId?: string): string {
  if (!rawId || typeof rawId !== "string" || !rawId.trim()) {
    return "LOBBY";
  }
  return rawId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

/**
 * Get existing room state or initialize a new room with 500 HP
 */
export function getOrCreateRoom(rawRoomId?: string): RoomState {
  const roomId = normalizeRoomId(rawRoomId);

  if (!gameStore.rooms[roomId]) {
    gameStore.rooms[roomId] = {
      roomId,
      bossHp: INITIAL_BOSS_HP,
      bossMaxHp: INITIAL_BOSS_HP,
      players: [],
      logs: [],
      lastHitPlayer: null,
    };
  }

  return gameStore.rooms[roomId];
}

/**
 * Resets a room's Boss HP back to 500 and clears logs / last hit winner
 */
export function resetRoom(rawRoomId?: string): RoomState {
  const room = getOrCreateRoom(rawRoomId);
  room.bossHp = INITIAL_BOSS_HP;
  room.bossMaxHp = INITIAL_BOSS_HP;
  room.logs = [];
  room.lastHitPlayer = null;
  return room;
}
