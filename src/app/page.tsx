"use client";

/**
 * ============================================================================
 * [FRONTEND REACT CLIENT COMPONENT]
 * File: src/app/page.tsx
 * Description: Interactive frontend game UI for "Cả lớp đánh boss" (Version 2).
 * Features: 500 Boss HP, Interactive 2s Target Circle Clicker, Multi-Room Codes, Last-Hit tracking.
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useCallback } from "react";

interface LogEntry {
  id: string;
  player: string;
  damage: number;
  message: string;
  timestamp: string;
}

interface GameStateResponse {
  roomId: string;
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  logs: LogEntry[];
  lastHitPlayer: string | null;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
}

interface TargetCircle {
  id: string;
  x: number; // percentage offset 15% to 85%
  y: number; // percentage offset 15% to 85%
  createdAt: number;
}

export default function BossRaidGame() {
  // --------------------------------------------------------------------------
  // [FRONTEND STATE]
  // --------------------------------------------------------------------------
  const [playerName, setPlayerName] = useState<string>("");
  const [roomId, setRoomId] = useState<string>("LOBBY");
  const [hasJoined, setHasJoined] = useState<boolean>(false);
  
  const [bossHp, setBossHp] = useState<number>(500);
  const [bossMaxHp, setBossMaxHp] = useState<number>(500);
  const [players, setPlayers] = useState<string[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [lastHitPlayer, setLastHitPlayer] = useState<string | null>(null);

  const [isAttacking, setIsAttacking] = useState<boolean>(false);
  const [isBossHit, setIsBossHit] = useState<boolean>(false);
  const [floatingDamages, setFloatingDamages] = useState<FloatingText[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [joinError, setJoinError] = useState<string>("");
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [copiedRoomCode, setCopiedRoomCode] = useState<boolean>(false);

  // Active Target Circles on screen
  const [targetCircles, setTargetCircles] = useState<TargetCircle[]>([]);

  const arenaRef = useRef<HTMLDivElement>(null);

  // --------------------------------------------------------------------------
  // [AUDIO SYNTHESIZER] Retro Web Audio API
  // --------------------------------------------------------------------------
  const playHitSound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore audio policy error
    }
  }, [soundEnabled]);

  const playVictorySound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [261.63, 329.63, 392.0, 523.25];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;

        const startTime = ctx.currentTime + idx * 0.12;
        gain.gain.setValueAtTime(0.2, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.4);
      });
    } catch {
      // Ignore audio policy error
    }
  }, [soundEnabled]);

  // --------------------------------------------------------------------------
  // [TARGET CIRCLES SPAWNER ENGINE]
  // Target circles appear for exactly 2.0s before despawning automatically.
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!hasJoined || bossHp <= 0) {
      setTargetCircles([]);
      return;
    }

    // Spawn a target circle every 1.2s to 1.8s if target count < 3
    const spawnInterval = setInterval(() => {
      setTargetCircles((prev) => {
        const now = Date.now();
        // Remove expired targets older than 2000ms (2 seconds)
        const valid = prev.filter((t) => now - t.createdAt < 2000);

        if (valid.length >= 3) return valid;

        const newTarget: TargetCircle = {
          id: `target-${now}-${Math.random().toString(36).substring(2, 6)}`,
          x: Math.floor(Math.random() * 70) + 15, // 15% to 85% width
          y: Math.floor(Math.random() * 65) + 15, // 15% to 80% height
          createdAt: now,
        };

        return [...valid, newTarget];
      });
    }, 1300);

    // Housekeeping interval to clear expired targets every 200ms
    const cleanupInterval = setInterval(() => {
      const now = Date.now();
      setTargetCircles((prev) => prev.filter((t) => now - t.createdAt < 2000));
    }, 200);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(cleanupInterval);
    };
  }, [hasJoined, bossHp]);

  // --------------------------------------------------------------------------
  // [REAL-TIME POLLING & API HANDLERS]
  // --------------------------------------------------------------------------
  const fetchGameState = useCallback(async () => {
    try {
      const cleanRoom = roomId.trim().toUpperCase() || "LOBBY";
      const res = await fetch(`/api/state?roomId=${encodeURIComponent(cleanRoom)}`, { cache: "no-store" });
      if (res.ok) {
        const data: GameStateResponse = await res.json();
        setBossHp(data.bossHp);
        setBossMaxHp(data.bossMaxHp || 500);
        setPlayers(data.players || []);
        setLogs(data.logs || []);
        setLastHitPlayer(data.lastHitPlayer || null);
      }
    } catch (err) {
      console.error("Lỗi khi tải trạng thái game:", err);
    }
  }, [roomId]);

  // Restore saved session
  useEffect(() => {
    const savedName = localStorage.getItem("ca_lop_danh_boss_player_name");
    const savedRoom = localStorage.getItem("ca_lop_danh_boss_room_id");
    if (savedName) setPlayerName(savedName);
    if (savedRoom) setRoomId(savedRoom);
    if (savedName && savedRoom) setHasJoined(true);
  }, []);

  // Poll /api/state every 2 seconds
  useEffect(() => {
    fetchGameState();
    const intervalId = setInterval(fetchGameState, 2000);
    return () => clearInterval(intervalId);
  }, [fetchGameState]);

  useEffect(() => {
    if (bossHp === 0) {
      playVictorySound();
    }
  }, [bossHp, playVictorySound]);

  // Generate random room code
  const handleGenerateRandomRoom = () => {
    const randomCode = Math.floor(1000 + Math.random() * 9000).toString();
    setRoomId(randomCode);
  };

  // Join Room Handler
  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError("");
    if (!playerName.trim()) {
      setJoinError("Vui lòng nhập tên người chơi!");
      return;
    }

    const cleanRoom = roomId.trim().toUpperCase() || "LOBBY";

    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName.trim(), roomId: cleanRoom }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setHasJoined(true);
        setRoomId(data.roomId || cleanRoom);
        localStorage.setItem("ca_lop_danh_boss_player_name", playerName.trim());
        localStorage.setItem("ca_lop_danh_boss_room_id", data.roomId || cleanRoom);
        if (data.bossHp !== undefined) setBossHp(data.bossHp);
        if (data.players) setPlayers(data.players);
        if (data.logs) setLogs(data.logs);
        if (data.lastHitPlayer) setLastHitPlayer(data.lastHitPlayer);
      } else {
        setJoinError(data.error || "Không thể tham gia phòng đấu!");
      }
    } catch {
      setJoinError("Không thể kết nối máy chủ server!");
    }
  };

  // Attack Handler when Target Circle is Clicked
  const handleTargetClick = async (targetId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!playerName || isAttacking || bossHp <= 0) return;

    // Despawn clicked target immediately from screen
    setTargetCircles((prev) => prev.filter((t) => t.id !== targetId));

    setIsAttacking(true);
    setIsBossHit(true);
    playHitSound();

    setTimeout(() => setIsBossHit(false), 400);

    const cleanRoom = roomId.trim().toUpperCase() || "LOBBY";

    try {
      const res = await fetch("/api/attack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName, roomId: cleanRoom }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBossHp(data.bossHp);
        if (data.players) setPlayers(data.players);
        if (data.logs) setLogs(data.logs);
        if (data.lastHitPlayer) setLastHitPlayer(data.lastHitPlayer);

        // Add floating damage text number
        const randomX = Math.floor(Math.random() * 100) - 50;
        const randomY = Math.floor(Math.random() * 40) - 20;
        const newDmgItem: FloatingText = {
          id: Date.now() + Math.random(),
          text: `-${data.damage}`,
          x: randomX,
          y: randomY,
        };
        setFloatingDamages((prev) => [...prev, newDmgItem]);

        setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((item) => item.id !== newDmgItem.id));
        }, 1000);
      }
    } catch (err) {
      console.error("Lỗi khi tấn công:", err);
    } finally {
      setTimeout(() => setIsAttacking(false), 200);
    }
  };

  // Reset Battle Room
  const handleReset = async () => {
    setIsResetting(true);
    try {
      const cleanRoom = roomId.trim().toUpperCase() || "LOBBY";
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: cleanRoom }),
      });
      if (res.ok) {
        setLastHitPlayer(null);
        await fetchGameState();
      }
    } catch (err) {
      console.error("Lỗi khi làm mới phòng:", err);
    } finally {
      setIsResetting(false);
    }
  };

  // Copy Room Code to clipboard
  const handleCopyRoomCode = () => {
    if (typeof navigator !== "undefined") {
      navigator.clipboard.writeText(roomId);
      setCopiedRoomCode(true);
      setTimeout(() => setCopiedRoomCode(false), 2000);
    }
  };

  // Calculate Health percentage
  const hpPercent = Math.max(0, Math.min(100, Math.round((bossHp / bossMaxHp) * 100)));
  const getHpColor = () => {
    if (hpPercent > 50) return "linear-gradient(90deg, #10b981, #059669)";
    if (hpPercent > 20) return "linear-gradient(90deg, #f59e0b, #d97706)";
    return "linear-gradient(90deg, #ef4444, #dc2626)";
  };

  // --------------------------------------------------------------------------
  // [FRONTEND VIEW 1]: MÀN HÌNH NHẬP TÊN & MÃ PHÒNG (JOIN & CREATE ROOM SCREEN)
  // --------------------------------------------------------------------------
  if (!hasJoined) {
    return (
      <div style={styles.joinContainer}>
        <div className="glass-panel" style={styles.joinBox}>
          <div style={styles.badgeGroup}>
            <span style={styles.gameBadge}>🔥 PHIÊN BẢN MỤC TIÊU HÌNH TRÒN 2.0</span>
          </div>

          <h1 className="text-glow-red" style={styles.gameTitle}>
            ⚔️ CẢ LỚP ĐÁNH BOSS ⚔️
          </h1>

          <p style={styles.joinSubtitle}>
            Nhập tên & mã phòng để hợp sức cùng các bạn tiêu diệt Trùm Cuối!
          </p>

          <form onSubmit={handleJoin} style={styles.formGroup}>
            {/* Input Tên */}
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>👤</span>
              <input
                type="text"
                placeholder="Nhập tên của bạn (VD: Tuấn, Linh...)"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={25}
                style={styles.inputField}
                autoFocus
              />
            </div>

            {/* Input Mã Phòng */}
            <div style={styles.roomInputRow}>
              <div style={{ ...styles.inputWrapper, flex: 1 }}>
                <span style={styles.inputIcon}>🔑</span>
                <input
                  type="text"
                  placeholder="Mã phòng (Mặc định: LOBBY)"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  maxLength={15}
                  style={styles.inputField}
                />
              </div>
              <button
                type="button"
                onClick={handleGenerateRandomRoom}
                style={styles.btnRandomRoom}
                title="Tạo mã phòng ngẫu nhiên"
              >
                🎲 Tạo Mã
              </button>
            </div>

            {joinError && <p style={styles.errorMessage}>{joinError}</p>}

            <button type="submit" style={styles.btnJoin} className="pulse-glow">
              ⚔️ VÀO PHÒNG ĐẤU ({roomId || "LOBBY"})
            </button>
          </form>

          <div style={styles.footerTip}>
            <span>🎯 <i>Luật chơi mới: Click nhanh vào <b>hình tròn mục tiêu (Target Circle)</b> xuất hiện ngẫu nhiên trong <b>2 giây</b> để gây sát thương!</i></span>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // [FRONTEND VIEW 2]: MÀN HÌNH CHIẾN ĐẤU REAL-TIME (BATTLE ARENA)
  // --------------------------------------------------------------------------
  return (
    <div style={styles.battleContainer}>
      {/* HEADER TOP BAR */}
      <header style={styles.headerBar} className="glass-panel">
        <div style={styles.headerLeft}>
          <h2 className="text-glow-gold" style={styles.headerLogo}>
            ⚔️ CẢ LỚP ĐÁNH BOSS
          </h2>
          <div style={styles.roomBadgeBox}>
            <span style={styles.roomCodeText}>📌 Phòng: <b>{roomId}</b></span>
            <button onClick={handleCopyRoomCode} style={styles.btnCopyCode}>
              {copiedRoomCode ? "✓ Đã chép" : "📋 Chép Mã"}
            </button>
          </div>
          <span style={styles.playerCountBadge}>
            🟢 {players.length} Học sinh online
          </span>
        </div>

        <div style={styles.headerRight}>
          <div style={styles.userInfo}>
            <span style={{ color: "var(--text-muted)", fontSize: "0.85rem" }}>Người chơi:</span>
            <strong style={{ color: "var(--secondary-accent)", fontSize: "1.05rem" }}>
              {playerName}
            </strong>
          </div>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            style={styles.btnToggleSound}
            title={soundEnabled ? "Tắt âm thanh" : "Bật âm thanh"}
          >
            {soundEnabled ? "🔊 Âm thanh" : "🔇 Âm thanh"}
          </button>
          <button
            onClick={() => {
              setHasJoined(false);
              localStorage.removeItem("ca_lop_danh_boss_player_name");
              localStorage.removeItem("ca_lop_danh_boss_room_id");
            }}
            style={styles.btnLeave}
          >
            Đổi Phòng / Tên
          </button>
        </div>
      </header>

      {/* MAIN BATTLE GRID */}
      <main style={styles.mainGrid}>
        
        {/* LEFT COLUMN: DANH SÁCH HỌC SINH IN ROOM */}
        <section className="glass-panel" style={styles.sidePanel}>
          <h3 style={styles.panelTitle}>
            🛡️ THÀNH VIÊN PHÒNG ({players.length})
          </h3>
          <div style={styles.playerScrollArea}>
            {players.length === 0 ? (
              <p style={styles.emptyText}>Chưa có ai trong phòng...</p>
            ) : (
              players.map((p, idx) => (
                <div
                  key={idx}
                  style={{
                    ...styles.playerBadgeItem,
                    borderColor: p === playerName ? "var(--secondary-accent)" : "rgba(255, 255, 255, 0.1)",
                    background: p === playerName ? "rgba(0, 240, 255, 0.15)" : "rgba(255, 255, 255, 0.04)",
                  }}
                >
                  <span style={styles.playerAvatar}>⚔️</span>
                  <span style={styles.playerNameText}>{p}</span>
                  {p === lastHitPlayer && <span style={styles.lastHitBadge} title="Người kết liễu Boss">👑 KẾT LIỄU</span>}
                  {p === playerName && <span style={styles.youTag}>(Bạn)</span>}
                </div>
              ))
            )}
          </div>
        </section>

        {/* CENTER COLUMN: BOSS GRAPHIC & INTERACTIVE TARGET CIRCLE ARENA */}
        <section className="glass-panel" style={styles.centerStage}>
          {/* BOSS STATUS TITLE */}
          <div style={styles.bossHeader}>
            <span style={styles.bossTypeTag}>🔥 PHÒNG: {roomId} | CHÚA TỄ 500 HP</span>
            <h1 className="text-glow-red" style={styles.bossTitle}>
              CHÚA TỄ ĐỀ THI VÀ BÀI TẬP
            </h1>
            {lastHitPlayer && (
              <div style={styles.headerLastHitWinner}>
                👑 Người kết liễu Boss: <b>{lastHitPlayer}</b>
              </div>
            )}
          </div>

          {/* BOSS ARENA & DYNAMIC TARGET CIRCLE SPAWNER CONTAINER */}
          <div
            ref={arenaRef}
            style={styles.bossAvatarWrapper}
            className={isBossHit ? "boss-hit-animation" : "boss-idle-animation"}
          >
            {/* Floating Damage Numbers */}
            {floatingDamages.map((item) => (
              <div
                key={item.id}
                className="floating-damage"
                style={{ left: `calc(50% + ${item.x}px)`, top: `calc(35% + ${item.y}px)` }}
              >
                {item.text}
              </div>
            ))}

            {/* DYNAMIC TARGET CIRCLES (HÌNH TRÒN MỤC TIÊU 2 GIÂY) */}
            {bossHp > 0 &&
              targetCircles.map((target) => (
                <button
                  key={target.id}
                  onClick={(e) => handleTargetClick(target.id, e)}
                  style={{
                    left: `${target.x}%`,
                    top: `${target.y}%`,
                  }}
                  className="target-circle-btn"
                  title="Bấm nhanh vào điểm yếu để gây 5-20 damage!"
                >
                  <svg className="target-timer-svg">
                    <circle cx="42" cy="42" r="30" className="target-timer-circle" />
                  </svg>
                  <span className="target-inner-crosshair">🎯</span>
                </button>
              ))}

            {/* Boss SVG Graphic */}
            <div style={styles.bossGraphicBox}>
              {bossHp <= 0 ? (
                <div style={{ fontSize: "6.5rem", filter: "grayscale(1) opacity(0.6)" }}>
                  💀
                </div>
              ) : (
                <svg
                  width="180"
                  height="180"
                  viewBox="0 0 100 100"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  style={{ filter: "drop-shadow(0 0 20px rgba(255, 59, 0, 0.6))" }}
                >
                  <path d="M20 20L35 38L25 45L10 30Z" fill="#ff2a00" />
                  <path d="M80 20L65 38L75 45L90 30Z" fill="#ff2a00" />
                  <circle cx="50" cy="55" r="35" fill="#3a0909" stroke="#ff3b00" strokeWidth="3" />
                  <ellipse cx="38" cy="48" rx="7" ry="9" fill="#ffea00" />
                  <ellipse cx="62" cy="48" rx="7" ry="9" fill="#ffea00" />
                  <circle cx="38" cy="48" r="3" fill="#000" />
                  <circle cx="62" cy="48" r="3" fill="#000" />
                  <path d="M28 36L45 43" stroke="#ff0000" strokeWidth="4" strokeLinecap="round" />
                  <path d="M72 36L55 43" stroke="#ff0000" strokeWidth="4" strokeLinecap="round" />
                  <path d="M35 68 Q 50 80 65 68" stroke="#ff2a00" strokeWidth="4" fill="none" />
                  <polygon points="40,68 44,76 48,68" fill="#fff" />
                  <polygon points="52,68 56,76 60,68" fill="#fff" />
                </svg>
              )}
            </div>
          </div>

          {/* BOSS HEALTH BAR */}
          <div style={styles.hpSection}>
            <div style={styles.hpLabelRow}>
              <span style={styles.hpTitleText}>❤️ MÁU BOSS:</span>
              <span style={styles.hpNumberText}>
                {bossHp} / {bossMaxHp} HP ({hpPercent}%)
              </span>
            </div>
            
            <div style={styles.hpTrack}>
              <div
                style={{
                  ...styles.hpFill,
                  width: `${hpPercent}%`,
                  background: getHpColor(),
                }}
              />
            </div>
          </div>

          {/* GAMEPLAY INSTRUCTION BAR */}
          <div style={styles.gameplayTipBox}>
            <span style={{ fontSize: "1.3rem" }}>🎯</span>
            <span>
              {bossHp > 0
                ? "BẤM NHANH VÀO CÁC HÌNH TRÒN MỤC TIÊU ĐANG XUẤT HIỆN TRÊN SÂN ĐẤU (TỒN TẠI 2 GIÂY) ĐỂ ĐÁNH BOSS!"
                : "BOSS ĐÃ BỊ TIÊU DIỆT!"}
            </span>
          </div>
        </section>

        {/* RIGHT COLUMN: LOG 8 HÀNH ĐỘNG GẦN NHẤT */}
        <section className="glass-panel" style={styles.sidePanel}>
          <h3 style={styles.panelTitle}>
            📜 Nhật Ký Đánh Boss (8 Hành Động Gần Nhất)
          </h3>
          <div style={styles.logScrollArea}>
            {logs.length === 0 ? (
              <p style={styles.emptyText}>Chưa có ai tấn công. Nhanh tay click hình tròn mục tiêu!</p>
            ) : (
              logs.slice(0, 8).map((log, index) => (
                <div
                  key={log.id || index}
                  className="log-item-animated"
                  style={styles.logCard}
                >
                  <div style={styles.logHeaderRow}>
                    <span style={styles.logPlayerName}>💥 {log.player}</span>
                    <span style={styles.logTime}>{log.timestamp}</span>
                  </div>
                  <div style={styles.logBodyRow}>
                    <span style={styles.logMessageText}>Gây sát thương:</span>
                    <span style={styles.logDamageTag}>-{log.damage} HP</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      {/* VICTORY MODAL OVERLAY WITH LAST-HIT CELEBRATION */}
      {bossHp === 0 && (
        <div style={styles.victoryOverlay}>
          <div className="glass-panel" style={styles.victoryCard}>
            <div style={{ fontSize: "5.5rem", marginBottom: "0.2rem" }}>🏆👑🎉</div>
            <h1 className="text-glow-gold" style={styles.victoryTitle}>
              CẢ LỚP CHIẾN THẮNG!
            </h1>
            <p style={styles.victorySubtitle}>
              Trùm Cuối 500 HP tại phòng <b>{roomId}</b> đã hoàn toàn bị tiêu diệt!
            </p>

            {/* LAST HIT WINNER CARD */}
            {lastHitPlayer && (
              <div style={styles.lastHitWinnerCard}>
                <span style={styles.lastHitCrownIcon}>👑 NGƯỜI KẾT LIỄU BOSS 👑</span>
                <h2 style={styles.lastHitName}>{lastHitPlayer}</h2>
                <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Đã giáng đòn dứt điểm tiêu diệt Trùm Cuối!
                </span>
              </div>
            )}

            <div style={styles.victoryStatsBox}>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Mã phòng:</span>
                <span style={{ ...styles.statVal, color: "var(--secondary-accent)" }}>{roomId}</span>
              </div>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Tổng người chơi tham gia:</span>
                <span style={styles.statVal}>{players.length} bạn</span>
              </div>
            </div>

            <button
              onClick={handleReset}
              disabled={isResetting}
              style={styles.btnResetGame}
              className="pulse-glow"
            >
              🔄 {isResetting ? "Đang tạo lại boss..." : "HỒI SINH BOSS (500 HP) & CHƠI LẠI"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// [STYLES OBJECT] CSS-in-JS style object
// ----------------------------------------------------------------------------
const styles: { [key: string]: React.CSSProperties } = {
  joinContainer: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
  },
  joinBox: {
    maxWidth: "520px",
    width: "100%",
    padding: "40px 30px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    gap: "20px",
  },
  badgeGroup: {
    display: "flex",
    justifyContent: "center",
  },
  gameBadge: {
    background: "rgba(255, 59, 0, 0.2)",
    border: "1px solid rgba(255, 59, 0, 0.6)",
    color: "#ff8c00",
    padding: "4px 14px",
    borderRadius: "20px",
    fontSize: "0.8rem",
    fontWeight: "bold",
    letterSpacing: "1px",
  },
  gameTitle: {
    fontSize: "2.4rem",
    fontWeight: "900",
    color: "#ffffff",
    lineHeight: "1.2",
  },
  joinSubtitle: {
    color: "var(--text-muted)",
    fontSize: "0.98rem",
    lineHeight: "1.5",
  },
  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    marginTop: "10px",
  },
  inputWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
  },
  inputIcon: {
    position: "absolute",
    left: "16px",
    fontSize: "1.2rem",
  },
  inputField: {
    width: "100%",
    padding: "16px 16px 16px 48px",
    fontSize: "1.05rem",
    borderRadius: "12px",
    border: "2px solid #3b3b64",
    background: "rgba(10, 10, 20, 0.8)",
    color: "#fff",
    outline: "none",
    transition: "all 0.2s ease",
  },
  roomInputRow: {
    display: "flex",
    gap: "10px",
  },
  btnRandomRoom: {
    padding: "0 16px",
    borderRadius: "12px",
    border: "1px solid rgba(0, 240, 255, 0.4)",
    background: "rgba(0, 240, 255, 0.1)",
    color: "var(--secondary-accent)",
    fontWeight: "bold",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },
  errorMessage: {
    color: "#ef4444",
    fontSize: "0.9rem",
    textAlign: "left",
  },
  btnJoin: {
    padding: "16px 24px",
    fontSize: "1.2rem",
    fontWeight: "bold",
    color: "#ffffff",
    background: "linear-gradient(135deg, #ff3b00 0%, #d92900 100%)",
    border: "none",
    borderRadius: "12px",
    cursor: "pointer",
    transition: "transform 0.15s ease",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
  },
  footerTip: {
    marginTop: "10px",
    fontSize: "0.85rem",
    color: "var(--text-muted)",
  },

  // Battle View Styles
  battleContainer: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    padding: "16px",
    gap: "16px",
    maxWidth: "1400px",
    margin: "0 auto",
  },
  headerBar: {
    padding: "14px 24px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap",
  },
  headerLogo: {
    fontSize: "1.4rem",
    fontWeight: "bold",
    color: "#fff",
  },
  roomBadgeBox: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "rgba(255, 183, 0, 0.15)",
    border: "1px solid rgba(255, 183, 0, 0.4)",
    padding: "4px 10px",
    borderRadius: "8px",
  },
  roomCodeText: {
    fontSize: "0.88rem",
    color: "var(--gold-accent)",
  },
  btnCopyCode: {
    background: "rgba(255, 255, 255, 0.1)",
    border: "none",
    color: "#fff",
    fontSize: "0.75rem",
    padding: "2px 6px",
    borderRadius: "4px",
    cursor: "pointer",
  },
  playerCountBadge: {
    background: "rgba(16, 185, 129, 0.2)",
    border: "1px solid rgba(16, 185, 129, 0.4)",
    color: "#10b981",
    padding: "4px 10px",
    borderRadius: "20px",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  userInfo: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  btnToggleSound: {
    background: "rgba(255, 255, 255, 0.08)",
    border: "1px solid rgba(255, 255, 255, 0.15)",
    color: "#fff",
    padding: "6px 12px",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "0.85rem",
  },
  btnLeave: {
    background: "transparent",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    color: "var(--text-muted)",
    padding: "6px 12px",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "0.85rem",
  },

  // Main Grid Layout
  mainGrid: {
    display: "grid",
    gridTemplateColumns: "280px 1fr 340px",
    gap: "16px",
    flex: 1,
  },
  sidePanel: {
    padding: "20px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    maxHeight: "calc(100vh - 120px)",
  },
  panelTitle: {
    fontSize: "1.05rem",
    fontWeight: "bold",
    color: "var(--gold-accent)",
    borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
    paddingBottom: "10px",
  },
  playerScrollArea: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    overflowY: "auto",
    flex: 1,
    paddingRight: "4px",
  },
  playerBadgeItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid transparent",
  },
  playerAvatar: {
    fontSize: "1.1rem",
  },
  playerNameText: {
    fontWeight: "600",
    fontSize: "0.95rem",
    color: "#fff",
    flex: 1,
  },
  lastHitBadge: {
    fontSize: "0.7rem",
    background: "rgba(255, 183, 0, 0.25)",
    color: "var(--gold-accent)",
    border: "1px solid var(--gold-accent)",
    padding: "2px 6px",
    borderRadius: "6px",
    fontWeight: "bold",
  },
  youTag: {
    fontSize: "0.75rem",
    color: "var(--secondary-accent)",
    fontWeight: "bold",
  },
  emptyText: {
    color: "var(--text-muted)",
    fontSize: "0.9rem",
    fontStyle: "italic",
    textAlign: "center",
    marginTop: "20px",
  },

  // Center Stage
  centerStage: {
    padding: "24px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    position: "relative",
  },
  bossHeader: {
    textAlign: "center",
  },
  bossTypeTag: {
    color: "var(--primary-accent)",
    fontSize: "0.85rem",
    fontWeight: "bold",
    letterSpacing: "1px",
  },
  bossTitle: {
    fontSize: "2rem",
    fontWeight: "900",
    color: "#fff",
    marginTop: "4px",
  },
  headerLastHitWinner: {
    fontSize: "0.9rem",
    color: "var(--gold-accent)",
    marginTop: "4px",
  },
  bossAvatarWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    height: "260px",
    background: "radial-gradient(circle, rgba(255, 59, 0, 0.08) 0%, transparent 70%)",
    borderRadius: "16px",
    overflow: "hidden",
  },
  bossGraphicBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },

  // Health Bar
  hpSection: {
    width: "100%",
    maxWidth: "540px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  hpLabelRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "0.95rem",
    fontWeight: "bold",
  },
  hpTitleText: {
    color: "var(--text-main)",
  },
  hpNumberText: {
    color: "var(--secondary-accent)",
    fontFamily: "var(--font-game)",
    fontSize: "1.3rem",
  },
  hpTrack: {
    width: "100%",
    height: "24px",
    background: "rgba(0, 0, 0, 0.6)",
    borderRadius: "12px",
    border: "2px solid #3b3b64",
    overflow: "hidden",
    padding: "2px",
    boxShadow: "inset 0 2px 4px rgba(0,0,0,0.8)",
  },
  hpFill: {
    height: "100%",
    borderRadius: "8px",
    transition: "width 0.3s ease-out, background 0.3s ease",
  },

  // Tip box
  gameplayTipBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    background: "rgba(0, 240, 255, 0.08)",
    border: "1px solid rgba(0, 240, 255, 0.2)",
    padding: "10px 16px",
    borderRadius: "10px",
    fontSize: "0.85rem",
    fontWeight: "600",
    color: "var(--secondary-accent)",
    textAlign: "center",
    maxWidth: "560px",
  },

  // Log Panel Right
  logScrollArea: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    overflowY: "auto",
    flex: 1,
  },
  logCard: {
    background: "rgba(0, 0, 0, 0.3)",
    borderLeft: "4px solid var(--primary-accent)",
    padding: "10px 12px",
    borderRadius: "8px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  logHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logPlayerName: {
    fontWeight: "bold",
    fontSize: "0.9rem",
    color: "#fff",
  },
  logTime: {
    fontSize: "0.75rem",
    color: "var(--text-muted)",
  },
  logBodyRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logMessageText: {
    fontSize: "0.85rem",
    color: "var(--text-muted)",
  },
  logDamageTag: {
    fontWeight: "bold",
    color: "#ff3366",
    fontSize: "0.95rem",
    fontFamily: "var(--font-game)",
  },

  // Victory Overlay
  victoryOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    background: "rgba(5, 5, 12, 0.88)",
    backdropFilter: "blur(10px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    padding: "20px",
  },
  victoryCard: {
    maxWidth: "520px",
    width: "100%",
    padding: "36px 30px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "16px",
    border: "2px solid var(--gold-accent)",
    boxShadow: "0 0 50px rgba(255, 183, 0, 0.4)",
  },
  victoryTitle: {
    fontSize: "2.4rem",
    fontWeight: "900",
    color: "#ffd700",
  },
  victorySubtitle: {
    color: "var(--text-main)",
    fontSize: "1rem",
    lineHeight: "1.5",
  },
  lastHitWinnerCard: {
    background: "linear-gradient(135deg, rgba(255, 183, 0, 0.2) 0%, rgba(255, 59, 0, 0.2) 100%)",
    border: "2px dashed var(--gold-accent)",
    borderRadius: "14px",
    padding: "16px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "6px",
  },
  lastHitCrownIcon: {
    fontSize: "0.85rem",
    fontWeight: "bold",
    color: "var(--gold-accent)",
    letterSpacing: "1px",
  },
  lastHitName: {
    fontSize: "1.8rem",
    fontWeight: "900",
    color: "#ffffff",
    textShadow: "0 0 10px rgba(255, 183, 0, 0.8)",
  },
  victoryStatsBox: {
    background: "rgba(0, 0, 0, 0.4)",
    borderRadius: "12px",
    padding: "12px 18px",
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    border: "1px solid rgba(255, 255, 255, 0.1)",
  },
  statItem: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "0.95rem",
  },
  statLabel: {
    color: "var(--text-muted)",
  },
  statVal: {
    fontWeight: "bold",
    color: "#fff",
  },
  btnResetGame: {
    width: "100%",
    padding: "16px",
    fontSize: "1.1rem",
    fontWeight: "bold",
    color: "#fff",
    background: "linear-gradient(135deg, #10b981 0%, #059669 100%)",
    border: "none",
    borderRadius: "12px",
    cursor: "pointer",
    marginTop: "6px",
  },
};
