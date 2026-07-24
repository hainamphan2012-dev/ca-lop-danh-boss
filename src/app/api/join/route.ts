/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/join/route.ts
 * Description: POST endpoint to register a new player into the battle room.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { gameState } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Tên người chơi không hợp lệ!" },
        { status: 400 }
      );
    }

    const name = rawName.trim();

    // Thêm người chơi vào danh sách nếu chưa có
    if (!gameState.players.includes(name)) {
      gameState.players.push(name);
    }

    return NextResponse.json({
      success: true,
      name,
      bossHp: gameState.bossHp,
      bossMaxHp: gameState.bossMaxHp,
      players: gameState.players,
      logs: gameState.logs.slice(0, 8),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi xử lý tham gia trận đấu!" },
      { status: 500 }
    );
  }
}
