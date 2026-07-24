/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/attack/route.ts
 * Description: POST endpoint for hitting targets (5-20 / 25-40 dmg) or missing (boss heals 5-10 HP).
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { getOrCreateRoom, updatePlayerActivity, getOnlineWarriors, LogEntry } from "../store";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawName = body?.name;
    const rawRoomCode = body?.roomCode;
    const isPurpleTarget = Boolean(body?.isPurpleTarget);
    const isMiss = Boolean(body?.isMiss);

    if (!rawName || typeof rawName !== "string" || !rawName.trim()) {
      return NextResponse.json(
        { error: "Vui lòng nhập tên chiến binh!" },
        { status: 400 }
      );
    }

    const playerName = rawName.trim();
    const room = getOrCreateRoom(rawRoomCode);

    updatePlayerActivity(room, playerName);

    if (room.bossHp <= 0) {
      return NextResponse.json({
        success: false,
        message: "Hỏa Long Tà Thần đã bị hạ gục rồi!",
        bossHp: 0,
        bossMaxHp: room.bossMaxHp,
        players: room.players,
        onlinePlayers: getOnlineWarriors(room),
        logs: room.logs.slice(0, 8),
        victories: room.victories,
        lastHitPlayer: room.lastHitPlayer,
      });
    }

    // REQUIREMENT 1: MISS ATTACK -> BOSS HEALS 5-10 HP
    if (isMiss) {
      const heal = Math.floor(Math.random() * 6) + 5; // 5..10 HP heal
      room.bossHp = Math.min(room.bossMaxHp, room.bossHp + heal);

      const missLog: LogEntry = {
        id: `miss-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        player: playerName,
        damage: -heal,
        message: `⚠️ ${playerName} đánh trượt! Boss hồi ${heal} máu!`,
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      };

      room.logs.unshift(missLog);
      if (room.logs.length > 20) room.logs = room.logs.slice(0, 20);

      return NextResponse.json({
        success: true,
        isMiss: true,
        heal,
        bossHp: room.bossHp,
        bossMaxHp: room.bossMaxHp,
        players: room.players,
        onlinePlayers: getOnlineWarriors(room),
        logs: room.logs.slice(0, 8),
        victories: room.victories,
        lastHitPlayer: room.lastHitPlayer,
      });
    }

    // REGULAR & PURPLE HIT ATTACKS
    let damage: number;
    if (isPurpleTarget) {
      damage = Math.floor(Math.random() * 16) + 25; // 25..40
    } else {
      damage = Math.floor(Math.random() * 16) + 5; // 5..20
    }

    const nextHp = Math.max(0, room.bossHp - damage);
    const isFinalStrike = room.bossHp > 0 && nextHp === 0;

    room.bossHp = nextHp;

    if (isFinalStrike) {
      room.lastHitPlayer = playerName;
      room.victories[playerName] = (room.victories[playerName] || 0) + 1;

      const victoryLog: LogEntry = {
        id: `win-${Date.now()}`,
        player: playerName,
        damage,
        message: `👑 ${playerName} GIÁNG ĐÒN KẾT LIỄU TÀ THẦN! (+1 Chiến thắng)`,
        timestamp: new Date().toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      };
      room.logs.unshift(victoryLog);
    }

    const attackLog: LogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      player: playerName,
      damage,
      message: isPurpleTarget
        ? `⚡ ${playerName} BẤM TRÚNG ĐIỂM TÍM CHÍ MẠNG ${damage} MÁU!`
        : `${playerName} chém trúng ${damage} máu!`,
      timestamp: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
    };

    room.logs.unshift(attackLog);
    if (room.logs.length > 20) room.logs = room.logs.slice(0, 20);

    return NextResponse.json({
      success: true,
      damage,
      isPurpleTarget,
      bossHp: room.bossHp,
      bossMaxHp: room.bossMaxHp,
      players: room.players,
      onlinePlayers: getOnlineWarriors(room),
      logs: room.logs.slice(0, 8),
      victories: room.victories,
      lastHitPlayer: room.lastHitPlayer,
      isFinalStrike,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Lỗi xử lý đòn tấn công!" },
      { status: 500 }
    );
  }
}
