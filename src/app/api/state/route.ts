/**
 * ============================================================================
 * [BACKEND API ROUTE]
 * File: src/app/api/state/route.ts
 * Description: GET endpoint returning current global game state (bossHp, bossMaxHp, players, logs).
 * ============================================================================
 */

import { NextResponse } from "next/server";
import { gameState } from "../store";

// Dynamic route setup to prevent Next.js static caching of GET responses
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  return NextResponse.json(
    {
      bossHp: gameState.bossHp,
      bossMaxHp: gameState.bossMaxHp,
      players: gameState.players,
      logs: gameState.logs.slice(0, 8), // Trả về 8 hành động mới nhất
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0, must-revalidate",
      },
    }
  );
}
