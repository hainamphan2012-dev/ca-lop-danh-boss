/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/state/route.ts
 * Description: GET endpoint returning room game state (bossHp, players, logs, lastHitPlayer).
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom } from "../store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const roomId = searchParams.get("roomId") || "LOBBY";

  const room = getOrCreateRoom(roomId);

  return NextResponse.json(
    {
      roomId: room.roomId,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      lastHitPlayer: room.lastHitPlayer,
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0, must-revalidate",
      },
    }
  );
}
