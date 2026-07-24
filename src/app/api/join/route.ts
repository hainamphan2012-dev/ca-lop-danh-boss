/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/join/route.ts
 * Description: POST endpoint to register a player into a specific room.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;
    const rawRoomId = body?.roomId;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Tên người chơi không hợp lệ!" },
        { status: 400 }
      );
    }

    const playerName = rawName.trim();
    const room = getOrCreateRoom(rawRoomId);

    // Thêm người chơi vào phòng nếu chưa có
    if (!room.players.includes(playerName)) {
      room.players.push(playerName);
    }

    return NextResponse.json({
      success: true,
      name: playerName,
      roomId: room.roomId,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi xử lý tham gia phòng đấu!" },
      { status: 500 }
    );
  }
}
