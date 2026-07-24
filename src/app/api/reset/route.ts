/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/reset/route.ts
 * Description: POST endpoint to reset boss HP and restart the raid battle.
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { resetGameState, gameState } from "../store";

export async function POST() {
  resetGameState();

  return NextResponse.json({
    success: true,
    message: "Trận đấu đã được làm mới!",
    bossHp: gameState.bossHp,
    bossMaxHp: gameState.bossMaxHp,
    players: gameState.players,
    logs: gameState.logs,
  });
}
