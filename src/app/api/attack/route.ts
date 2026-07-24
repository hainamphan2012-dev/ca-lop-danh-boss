/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/attack/route.ts
 * Description: POST endpoint to process an attack on the boss and track Last Hit.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom, LogEntry } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;
    const rawRoomId = body?.roomId;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên người chơi trước khi tấn công!" },
        { status: 400 }
      );
    }

    const playerName = rawName.trim();
    const room = getOrCreateRoom(rawRoomId);

    // Tự động thêm người chơi vào phòng nếu chưa có
    if (!room.players.includes(playerName)) {
      room.players.push(playerName);
    }

    // Nếu boss đã bị tiêu diệt
    if (room.bossHp <= 0) {
      return NextResponse.json({
        success: false,
        message: "Boss đã bị hạ gục rồi!",
        bossHp: 0,
        bossMaxHp: room.bossMaxHp,
        players: room.players,
        logs: room.logs.slice(0, 8),
        lastHitPlayer: room.lastHitPlayer,
      });
    }

    // Random sát thương từ 5 đến 20
    const damage = Math.floor(Math.random() * 16) + 5; // 5..20

    // Trừ máu boss (min 0)
    room.bossHp = Math.max(0, room.bossHp - damage);

    // Nếu đòn đánh này khiến boss về 0 máu -> Ghi nhận người kết liễu!
    if (room.bossHp === 0 && !room.lastHitPlayer) {
      room.lastHitPlayer = playerName;
    }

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
    room.logs.unshift(newLog);

    if (room.logs.length > 20) {
      room.logs = room.logs.slice(0, 20);
    }

    return NextResponse.json({
      success: true,
      damage,
      roomId: room.roomId,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      lastHitPlayer: room.lastHitPlayer,
    });
  } catch {
    return NextResponse.json(
      { error: "Lỗi xử lý lượt tấn công!" },
      { status: 500 }
    );
  }
}
