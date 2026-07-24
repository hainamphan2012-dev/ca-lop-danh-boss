/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/reset/route.ts
 * Description: POST endpoint to reset boss HP and restart the battle for a room.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { resetRoom } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const rawRoomId = body?.roomId;

    const room = resetRoom(rawRoomId);

    return NextResponse.json({
      success: true,
      message: "Trận đấu đã được làm mới!",
      roomId: room.roomId,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs,
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi làm mới trận đấu!" },
      { status: 500 }
    );
  }
}
