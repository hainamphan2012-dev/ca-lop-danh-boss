/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/reset/route.ts
 * Description: POST endpoint to reset boss HP to 500 while retaining room leaderboard.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { resetRoomBoss } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const roomCode = body?.roomCode;

    const room = resetRoomBoss(roomCode);

    return NextResponse.json({
      success: true,
      message: "Trận đấu đã được làm mới!",
      roomCode: room.roomCode,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs,
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi làm mới trận đấu!" },
      { status: 500 }
    );
  }
}
