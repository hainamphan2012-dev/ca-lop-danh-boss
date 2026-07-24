/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/join/route.ts
 * Description: POST endpoint registering a warrior into a raid room.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom, updatePlayerActivity, getOnlineWarriors } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;
    const rawRoomCode = body?.roomCode;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên chiến binh!" },
        { status: 400 }
      );
    }

    const name = rawName.trim();
    const room = getOrCreateRoom(rawRoomCode);

    updatePlayerActivity(room, name);

    return NextResponse.json({
      success: true,
      name,
      roomCode: room.roomCode,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      onlinePlayers: getOnlineWarriors(room),
      logs: room.logs.slice(0, 8),
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi gia nhập phòng chiến đấu!" },
      { status: 500 }
    );
  }
}
