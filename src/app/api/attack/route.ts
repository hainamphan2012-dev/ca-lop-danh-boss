/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/attack/route.ts
 * Description: POST endpoint to process an attack on the boss.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { gameState, LogEntry } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên người chơi trước khi tấn công!" },
        { status: 400 }
      );
    }

    const playerName = rawName.trim();

    // Tự động thêm người chơi vào danh sách nếu chưa có
    if (!gameState.players.includes(playerName)) {
      gameState.players.push(playerName);
    }

    // Nếu boss đã hết máu, không cho đánh thêm
    if (gameState.bossHp <= 0) {
      return NextResponse.json({
        success: false,
        message: "Boss đã bị hạ gục rồi!",
        bossHp: 0,
        bossMaxHp: gameState.bossMaxHp,
        players: gameState.players,
        logs: gameState.logs.slice(0, 8),
      });
    }

    // Random sát thương từ 5 đến 20
    const damage = Math.floor(Math.random() * 16) + 5; // 5..20

    // Trừ máu boss (không xuống dưới 0)
    gameState.bossHp = Math.max(0, gameState.bossHp - damage);

    // Tạo bản ghi log hành động
    const newLog: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      player: playerName,
      damage,
      message: `${playerName} đánh ${damage} máu!`,
      timestamp: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };

    // Thêm log mới lên đầu danh sách
    gameState.logs.unshift(newLog);

    // Giữ lại tối đa 20 log gần nhất trong bộ nhớ server
    if (gameState.logs.length > 20) {
      gameState.logs = gameState.logs.slice(0, 20);
    }

    return NextResponse.json({
      success: true,
      damage,
      bossHp: gameState.bossHp,
      bossMaxHp: gameState.bossMaxHp,
      players: gameState.players,
      logs: gameState.logs.slice(0, 8), // Trả về 8 hành động gần nhất cho frontend
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi xử lý lượt tấn công!" },
      { status: 500 }
    );
  }
}
