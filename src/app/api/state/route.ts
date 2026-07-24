/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/state/route.ts
 * Description: GET endpoint returning room state (bossHp 500, players, logs, victories, lastHitPlayer).
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom } from "../store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const roomCode = searchParams.get("roomCode") || undefined;

  const room = getOrCreateRoom(roomCode);

  return NextResponse.json(
    {
      roomCode: room.roomCode,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0, must-revalidate",
      },
    }
  );
}
