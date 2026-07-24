/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/attack/route.ts
 * Description: POST endpoint for attacking boss, handling 500 HP, last hits, & victory counter.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom, LogEntry } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;
    const rawRoomCode = body?.roomCode;

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên người chơi trước khi tấn công!" },
        { status: 400 }
      );
    }

    const playerName = rawName.trim();
    const room = getOrCreateRoom(rawRoomCode);

    // Tự động thêm vào danh sách phòng nếu chưa có
    if (!room.players.includes(playerName)) {
      room.players.push(playerName);
    }
    if (room.victories[playerName] === undefined) {
      room.victories[playerName] = 0;
    }

    // Nếu boss đã bị hạ gục
    if (room.bossHp <= 0) {
      return NextResponse.json({
        success: false,
        message: "Boss đã bị hạ gục rồi!",
        bossHp: 0,
        bossMaxHp: room.bossMaxHp,
        players: room.players,
        logs: room.logs.slice(0, 8),
        victories: room.victories,
        lastHitPlayer: room.lastHitPlayer,
      });
    }

    // Random sát thương từ 5 đến 20
    const damage = Math.floor(Math.random() * 16) + 5; // 5..20

    // Trừ máu boss (min 0)
    const nextHp = Math.max(0, room.bossHp - damage);
    const isFinalStrike = room.bossHp > 0 && nextHp === 0;

    room.bossHp = nextHp;

    // Xử lý Đòn Kết Liễu (Last Hit)
    if (isFinalStrike) {
      room.lastHitPlayer = playerName;
      room.victories[playerName] = (room.victories[playerName] || 0) + 1;

      // Ghi log vinh danh đặc biệt
      const victoryLog: LogEntry = {
        id: `win-${Date.now()}`,
        player: playerName,
        damage,
        message: `👑 ${playerName} GIÁNG ĐÒN KẾT LIỄU BOSS! (+1 Chiến thắng)`,
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      };
      room.logs.unshift(victoryLog);
    }

    // Ghi log hành động thường
    const attackLog: LogEntry = {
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

    room.logs.unshift(attackLog);

    if (room.logs.length > 20) {
      room.logs = room.logs.slice(0, 20);
    }

    return NextResponse.json({
      success: true,
      damage,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      logs: room.logs.slice(0, 8),
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
      isFinalStrike,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi xử lý lượt tấn công!" },
      { status: 500 }
    );
  }
}
