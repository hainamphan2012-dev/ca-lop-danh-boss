/**
 * ============================================================================
 * [BACKEND] Shared Multi-Room Game State Store V3
 * File: src/app/api/store.ts
 * Description: Stores warrior rooms, 500 HP Boss, online tracking, last hit & leaderboards.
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
  playerLastActive: Record<string, number>; // { [playerName]: timestamp }
  logs: LogEntry[];
  victories: Record<string, number>; // { [playerName]: winCount } (All time)
  lastHitPlayer?: string;
  createdAt: number;
}

export const INITIAL_BOSS_HP = 500;
export const DEFAULT_ROOM_CODE = "BANGHOI1";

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
      playerLastActive: {},
      logs: [],
      victories: {},
      lastHitPlayer: undefined,
      createdAt: Date.now(),
    };
  }

  return roomsState[cleanCode];
}

/**
 * Updates player activity heartbeat to track online status
 */
export function updatePlayerActivity(room: RoomState, playerName: string) {
  if (!room.players.includes(playerName)) {
    room.players.push(playerName);
  }
  if (!room.playerLastActive) {
    room.playerLastActive = {};
  }
  room.playerLastActive[playerName] = Date.now();

  if (room.victories[playerName] === undefined) {
    room.victories[playerName] = 0;
  }
}

/**
 * Gets list of online warriors (active within last 12 seconds)
 */
export function getOnlineWarriors(room: RoomState): string[] {
  const now = Date.now();
  const cutoff = 12000; // 12s cutoff
  if (!room.playerLastActive) return room.players;
  return room.players.filter(
    (p) => room.playerLastActive[p] && now - room.playerLastActive[p] < cutoff
  );
}

/**
 * Resets a room's boss HP while retaining permanent leaderboard stats
 */
export function resetRoomBoss(roomCode?: string): RoomState {
  const room = getOrCreateRoom(roomCode);
  room.bossHp = INITIAL_BOSS_HP;
  room.bossMaxHp = INITIAL_BOSS_HP;
  room.logs = [];
  room.lastHitPlayer = undefined;
  return room;
}
