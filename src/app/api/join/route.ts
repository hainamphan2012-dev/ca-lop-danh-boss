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
    const rawRoomCode = body?.roomCode;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên người chơi!" },
        { status: 400 }
      );
    }

    const name = rawName.trim();
    const room = getOrCreateRoom(rawRoomCode);

    // Thêm người chơi vào danh sách phòng nếu chưa có
    if (!room.players.includes(name)) {
      room.players.push(name);
    }

    // Đảm bảo có tên người chơi trong bảng xếp hạng lượt thắng
    if (room.victories[name] === undefined) {
      room.victories[name] = 0;
    }

    return NextResponse.json({
      success: true,
      name,
      roomCode: room.roomCode,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi xử lý tham gia phòng!" },
      { status: 500 }
    );
  }
}
