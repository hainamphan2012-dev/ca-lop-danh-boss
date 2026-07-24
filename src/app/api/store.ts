/**
 * ============================================================================
 * [BACKEND] Shared Multi-Room Game State Store
 * File: src/app/api/store.ts
 * Description: In-memory store supporting rooms, 500 HP boss, last hit tracking & leaderboards.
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
  roomCode: string;
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  logs: LogEntry[];
  victories: Record<string, number>; // { [playerName]: winCount }
  lastHitPlayer?: string;
  createdAt: number;
}

export const INITIAL_BOSS_HP = 500;
export const DEFAULT_ROOM_CODE = "LOPHOC1";

// Global dictionary map for multi-room persistence across Next.js API re-evaluations
const globalForGame = globalThis as unknown as {
  roomsState: Record<string, RoomState> | undefined;
};

if (!globalForGame.roomsState) {
  globalForGame.roomsState = {};
}

export const roomsState: Record<string, RoomState> = globalForGame.roomsState;

/**
 * Gets or initializes a room state by room code
 */
export function getOrCreateRoom(roomCode?: string): RoomState {
  const cleanCode = (roomCode || DEFAULT_ROOM_CODE).trim().toUpperCase();

  if (!roomsState[cleanCode]) {
    roomsState[cleanCode] = {
      roomCode: cleanCode,
      bossHp: INITIAL_BOSS_HP,
      bossMaxHp: INITIAL_BOSS_HP,
      players: [],
      logs: [],
      victories: {},
      lastHitPlayer: undefined,
      createdAt: Date.now(),
    };
  }

  return roomsState[cleanCode];
}

/**
 * Resets a room's boss HP while retaining player victory stats
 */
export function resetRoomBoss(roomCode?: string): RoomState {
  const room = getOrCreateRoom(roomCode);
  room.bossHp = INITIAL_BOSS_HP;
  room.bossMaxHp = INITIAL_BOSS_HP;
  room.logs = [];
  room.lastHitPlayer = undefined;
  return room;
}
