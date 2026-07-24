"use client";

/**
 * ============================================================================
 * [FRONTEND REACT CLIENT COMPONENT V4]
 * File: src/app/page.tsx
 * Description: Warrior Raid Game UI V4.
 * Features:
 * 1. Miss click penalty -> Boss heals 5-10 HP.
 * 2. Footer date: Created by Nam (24/07/2026).
 * 3. Purple circle: 1s lifespan, 5-10s spawn frequency, no text inside (clean dot design).
 * 4. Interactive In-Game README / Game Guide Modal popup.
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

interface RoomStateResponse {
  roomCode: string;
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  onlinePlayers: string[];
  logs: LogEntry[];
  victories: Record<string, number>;
  lastHitPlayer?: string;
}

interface TargetCircle {
  id: string;
  x: number;
  y: number;
  spawnTime: number;
  isPurple: boolean;
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
  type: "red" | "purple" | "heal";
}

export default function WarriorRaidGame() {
  // --------------------------------------------------------------------------
  // [FRONTEND STATE]
  // --------------------------------------------------------------------------
  const [playerName, setPlayerName] = useState<string>("");
  const [roomCode, setRoomCode] = useState<string>("BANGHOI1");
  const [hasJoined, setHasJoined] = useState<boolean>(false);
  const [isCreatingRoom, setIsCreatingRoom] = useState<boolean>(false);

  const [bossHp, setBossHp] = useState<number>(500);
  const [bossMaxHp, setBossMaxHp] = useState<number>(500);
  const [allPlayers, setAllPlayers] = useState<string[]>([]);
  const [onlinePlayers, setOnlinePlayers] = useState<string[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [victories, setVictories] = useState<Record<string, number>>({});
  const [lastHitPlayer, setLastHitPlayer] = useState<string | undefined>(undefined);

  const [targets, setTargets] = useState<TargetCircle[]>([]);
  const [isAttacking, setIsAttacking] = useState<boolean>(false);
  const [isBossHit, setIsBossHit] = useState<boolean>(false);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [joinError, setJoinError] = useState<string>("");
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"leaderboard" | "online">("leaderboard");
  
  // REQUIREMENT 4: READ-ME GUIDE MODAL POPUP
  const [showReadmeModal, setShowReadmeModal] = useState<boolean>(false);

  const bossArenaRef = useRef<HTMLDivElement>(null);

  // --------------------------------------------------------------------------
  // [AUDIO SYNTHESIZER] Combat Sounds
  // --------------------------------------------------------------------------
  const playHitSound = useCallback((isPurple = false) => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      if (isPurple) {
        osc.type = "square";
        osc.frequency.setValueAtTime(480, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.25);
        gain.gain.setValueAtTime(0.5, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.25);
      } else {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.35, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      }
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isPurple ? 0.25 : 0.15));
    } catch {
      // Ignore audio error
    }
  }, [soundEnabled]);

  const playMissSound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch {
      // Ignore audio error
    }
  }, [soundEnabled]);

  const playVictorySound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        const startTime = ctx.currentTime + idx * 0.1;
        gain.gain.setValueAtTime(0.3, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.5);
      });
    } catch {
      // Ignore audio error
    }
  }, [soundEnabled]);

  // --------------------------------------------------------------------------
  // [BACKEND POLLING] GET /api/state?roomCode=XYZ&player=Name
  // --------------------------------------------------------------------------
  const fetchGameState = useCallback(async () => {
    if (!roomCode) return;
    try {
      const pParam = playerName ? `&player=${encodeURIComponent(playerName)}` : "";
      const res = await fetch(
        `/api/state?roomCode=${encodeURIComponent(roomCode.trim().toUpperCase())}${pParam}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data: RoomStateResponse = await res.json();
        setBossHp(data.bossHp);
        setBossMaxHp(data.bossMaxHp || 500);
        setAllPlayers(data.players || []);
        setOnlinePlayers(data.onlinePlayers || []);
        setLogs(data.logs || []);
        setVictories(data.victories || {});
        setLastHitPlayer(data.lastHitPlayer);
      }
    } catch (err) {
      console.error("Lỗi polling state:", err);
    }
  }, [roomCode, playerName]);

  useEffect(() => {
    const savedName = localStorage.getItem("ca_lop_danh_boss_player_name");
    const savedRoom = localStorage.getItem("ca_lop_danh_boss_room_code");
    if (savedName) setPlayerName(savedName);
    if (savedRoom) setRoomCode(savedRoom);
    if (savedName && savedRoom) setHasJoined(true);
  }, []);

  useEffect(() => {
    if (hasJoined) {
      fetchGameState();
      const interval = setInterval(fetchGameState, 2000);
      return () => clearInterval(interval);
    }
  }, [hasJoined, fetchGameState]);

  useEffect(() => {
    if (bossHp === 0 && hasJoined) {
      playVictorySound();
    }
  }, [bossHp, hasJoined, playVictorySound]);

  // --------------------------------------------------------------------------
  // [REQUIREMENT 3]: TARGET CIRCLE SPAWNING SYSTEM
  // 1. Red Circles: 2s lifespan, spawns every 1.1s
  // 2. Purple Circles: 1s lifespan, spawns every 5 to 10 seconds!
  // --------------------------------------------------------------------------
  useEffect(() => {
    if (!hasJoined || bossHp <= 0) {
      setTargets([]);
      return;
    }

    // 1. Red Circle Spawner (2s lifespan)
    const redInterval = setInterval(() => {
      setTargets((prev) => {
        const now = Date.now();
        const active = prev.filter((t) => {
          const lifespan = t.isPurple ? 1000 : 2000; // 1s for Purple, 2s for Red
          return now - t.spawnTime < lifespan;
        });

        if (active.length >= 4) return active;

        const newRed: TargetCircle = {
          id: `red-${now}-${Math.random()}`,
          x: Math.floor(Math.random() * 68) + 15,
          y: Math.floor(Math.random() * 62) + 15,
          spawnTime: now,
          isPurple: false,
        };

        return [...active, newRed];
      });
    }, 1100);

    // 2. REQUIREMENT 3: PURPLE TARGET SPAWNER (Every 5 to 10 seconds, 1s lifespan!)
    const scheduleNextPurple = () => {
      const delayMs = Math.floor(Math.random() * 5000) + 5000; // 5..10 seconds
      return setTimeout(() => {
        setTargets((prev) => {
          const now = Date.now();
          const active = prev.filter((t) => {
            const lifespan = t.isPurple ? 1000 : 2000;
            return now - t.spawnTime < lifespan;
          });

          const newPurple: TargetCircle = {
            id: `purple-${now}`,
            x: Math.floor(Math.random() * 60) + 20,
            y: Math.floor(Math.random() * 55) + 20,
            spawnTime: now,
            isPurple: true, // Purple Target (1s Lifespan)
          };

          return [...active, newPurple];
        });

        purpleTimerRef.current = scheduleNextPurple();
      }, delayMs);
    };

    const purpleTimerRef = { current: scheduleNextPurple() };

    return () => {
      clearInterval(redInterval);
      clearTimeout(purpleTimerRef.current);
    };
  }, [hasJoined, bossHp]);

  const handleGenerateRoomCode = () => {
    const randomCode = "BANG" + Math.floor(10 + Math.random() * 90);
    setRoomCode(randomCode);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError("");
    if (!playerName.trim()) {
      setJoinError("Vui lòng nhập tên chiến binh!");
      return;
    }
    if (!roomCode.trim()) {
      setJoinError("Vui lòng nhập mã bang hội!");
      return;
    }

    const cleanRoom = roomCode.trim().toUpperCase();

    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName.trim(), roomCode: cleanRoom }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setHasJoined(true);
        setRoomCode(cleanRoom);
        localStorage.setItem("ca_lop_danh_boss_player_name", playerName.trim());
        localStorage.setItem("ca_lop_danh_boss_room_code", cleanRoom);
        setBossHp(data.bossHp);
        setAllPlayers(data.players || []);
        setOnlinePlayers(data.onlinePlayers || []);
        setLogs(data.logs || []);
        setVictories(data.victories || {});
        setLastHitPlayer(data.lastHitPlayer);
      } else {
        setJoinError(data.error || "Không thể gia nhập bang hội!");
      }
    } catch {
      setJoinError("Không thể kết nối máy chủ!");
    }
  };

  // --------------------------------------------------------------------------
  // [TARGET HIT CLICK HANDLER]
  // --------------------------------------------------------------------------
  const handleTargetClick = async (target: TargetCircle, e: React.MouseEvent) => {
    e.stopPropagation(); // Stop click from propagating to arena background miss handler
    if (!playerName || isAttacking || bossHp <= 0) return;

    setIsAttacking(true);
    setIsBossHit(true);
    playHitSound(target.isPurple);

    setTargets((prev) => prev.filter((t) => t.id !== target.id));
    setTimeout(() => setIsBossHit(false), 350);

    try {
      const res = await fetch("/api/attack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playerName,
          roomCode,
          isPurpleTarget: target.isPurple,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBossHp(data.bossHp);
        setAllPlayers(data.players || []);
        setOnlinePlayers(data.onlinePlayers || []);
        setLogs(data.logs || []);
        setVictories(data.victories || {});
        if (data.lastHitPlayer) setLastHitPlayer(data.lastHitPlayer);

        const randomX = Math.floor(Math.random() * 100) - 50;
        const randomY = Math.floor(Math.random() * 40) - 20;
        const newDmg: FloatingText = {
          id: Date.now() + Math.random(),
          text: target.isPurple ? `💥 CHÍ MẠNG -${data.damage}` : `-${data.damage}`,
          x: randomX,
          y: randomY,
          type: target.isPurple ? "purple" : "red",
        };
        setFloatingTexts((prev) => [...prev, newDmg]);

        setTimeout(() => {
          setFloatingTexts((prev) => prev.filter((item) => item.id !== newDmg.id));
        }, 1000);
      }
    } catch (err) {
      console.error("Lỗi đòn đánh:", err);
    } finally {
      setTimeout(() => setIsAttacking(false), 120);
    }
  };

  // --------------------------------------------------------------------------
  // [REQUIREMENT 1]: MISS CLICK HANDLER -> BOSS HEALS 5-10 HP!
  // --------------------------------------------------------------------------
  const handleArenaMissClick = async () => {
    if (!playerName || isAttacking || bossHp <= 0) return;

    playMissSound();

    try {
      const res = await fetch("/api/attack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playerName,
          roomCode,
          isMiss: true, // Miss attack!
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.heal) {
        setBossHp(data.bossHp);
        setLogs(data.logs || []);

        const randomX = Math.floor(Math.random() * 100) - 50;
        const randomY = Math.floor(Math.random() * 40) - 20;
        const healText: FloatingText = {
          id: Date.now() + Math.random(),
          text: `+${data.heal} HP (Boss Hồi Máu!)`,
          x: randomX,
          y: randomY,
          type: "heal",
        };
        setFloatingTexts((prev) => [...prev, healText]);

        setTimeout(() => {
          setFloatingTexts((prev) => prev.filter((item) => item.id !== healText.id));
        }, 1000);
      }
    } catch (err) {
      console.error("Lỗi đòn đánh trượt:", err);
    }
  };

  const handleReset = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomCode }),
      });
      if (res.ok) {
        await fetchGameState();
      }
    } catch (err) {
      console.error("Lỗi hồi sinh boss:", err);
    } finally {
      setIsResetting(false);
    }
  };

  const sortedLeaderboard = Object.entries(victories)
    .sort(([, winsA], [, winsB]) => winsB - winsA);

  const hpPercent = Math.max(0, Math.min(100, Math.round((bossHp / bossMaxHp) * 100)));
  const getHpColor = () => {
    if (hpPercent > 50) return "linear-gradient(90deg, #10b981, #059669)";
    if (hpPercent > 20) return "linear-gradient(90deg, #f59e0b, #d97706)";
    return "linear-gradient(90deg, #ef4444, #dc2626)";
  };

  // --------------------------------------------------------------------------
  // [VIEW 1]: JOIN SCREEN
  // --------------------------------------------------------------------------
  if (!hasJoined) {
    return (
      <div style={styles.joinContainer}>
        <div className="glass-panel" style={styles.joinBox}>
          <div style={styles.badgeGroup}>
            <span style={styles.gameBadge}>🔥 ĐOÀN QUÂN RAID TRÙM TÀ THẦN 500 HP</span>
          </div>

          <h1 className="text-glow-red" style={styles.gameTitle}>
            ⚔️ ĐOÀN QUÂN ĐÁNH BOSS ⚔️
          </h1>

          <p style={styles.joinSubtitle}>
            Tạo bang hội hoặc nhập mã bang để triệu tập các chiến binh cùng tiêu diệt Hỏa Long Tà Thần!
          </p>

          <form onSubmit={handleJoin} style={styles.formGroup}>
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>🛡️</span>
              <input
                type="text"
                placeholder="Nhập tên chiến binh (VD: Arthur, Kael, Nam...)"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={25}
                style={styles.inputField}
                autoFocus
              />
            </div>

            <div style={styles.roomSelectSection}>
              <div style={styles.roomModeRow}>
                <button
                  type="button"
                  onClick={() => setIsCreatingRoom(false)}
                  style={{
                    ...styles.btnRoomTab,
                    borderColor: !isCreatingRoom ? "var(--secondary-accent)" : "transparent",
                    background: !isCreatingRoom ? "rgba(0, 240, 255, 0.15)" : "rgba(255, 255, 255, 0.05)",
                  }}
                >
                  🔑 Nhập Mã Bang
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingRoom(true);
                    handleGenerateRoomCode();
                  }}
                  style={{
                    ...styles.btnRoomTab,
                    borderColor: isCreatingRoom ? "var(--gold-accent)" : "transparent",
                    background: isCreatingRoom ? "rgba(255, 183, 0, 0.15)" : "rgba(255, 255, 255, 0.05)",
                  }}
                >
                  ➕ Tạo Bang Mới
                </button>
              </div>

              <div style={styles.inputWrapper}>
                <span style={styles.inputIcon}>🏷️</span>
                <input
                  type="text"
                  placeholder="Mã Bang Hội (VD: BANGHOI1, RAID01)"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={15}
                  style={{ ...styles.inputField, textTransform: "uppercase", letterSpacing: "1px" }}
                />
                {isCreatingRoom && (
                  <button
                    type="button"
                    onClick={handleGenerateRoomCode}
                    style={styles.btnGenCode}
                  >
                    🎲 Đổi mã
                  </button>
                )}
              </div>
            </div>

            {joinError && <p style={styles.errorMessage}>{joinError}</p>}

            <button type="submit" style={styles.btnJoin} className="pulse-glow">
              ⚔️ XUẤT QUÂN RAID (BANG: {roomCode || "BANGHOI1"})
            </button>
          </form>

          {/* REQUIREMENT 2: CREATED BY NAM (24/07/2026) */}
          <footer style={styles.footerBranding}>
            <span>Created by <b>Nam</b> (24/07/2026)</span> |{" "}
            <a
              href="https://github.com/hainamphan2012-dev/ca-lop-danh-boss"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.footerGithubLink}
            >
              💻 GitHub Repo
            </a>
          </footer>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // [VIEW 2]: RAID BATTLEFIELD SCREEN
  // --------------------------------------------------------------------------
  return (
    <div style={styles.battleContainer}>
      {/* HEADER TOP BAR */}
      <header style={styles.headerBar} className="glass-panel">
        <div style={styles.headerLeft}>
          <h2 className="text-glow-gold" style={styles.headerLogo}>
            ⚔️ ĐOÀN QUÂN RAID BOSS
          </h2>
          <span style={styles.roomBadge}>
            🔑 Bang: <b>{roomCode}</b>
          </span>
          <span style={styles.playerCountBadge}>
            🟢 {onlinePlayers.length} Online
          </span>
        </div>

        <div style={styles.headerRight}>
          {/* REQUIREMENT 4: IN-GAME README / GAME GUIDE MODAL BUTTON */}
          <button
            onClick={() => setShowReadmeModal(true)}
            style={styles.btnGuideModal}
          >
            📖 Hướng Dẫn (README)
          </button>
          
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            style={styles.btnToggleSound}
          >
            {soundEnabled ? "🔊 Âm thanh" : "🔇 Tắt âm"}
          </button>
          <button
            onClick={() => {
              setHasJoined(false);
              localStorage.removeItem("ca_lop_danh_boss_room_code");
            }}
            style={styles.btnLeave}
          >
            Đổi bang
          </button>
        </div>
      </header>

      {/* MAIN BATTLE GRID */}
      <main style={styles.mainGrid}>
        
        {/* LEFT PANEL: PERMANENT LEADERBOARD & ONLINE WARRIORS */}
        <section className="glass-panel" style={styles.sidePanel}>
          <div style={styles.tabHeaderRow}>
            <button
              onClick={() => setActiveTab("leaderboard")}
              style={{
                ...styles.tabBtn,
                color: activeTab === "leaderboard" ? "var(--gold-accent)" : "var(--text-muted)",
                borderBottom: activeTab === "leaderboard" ? "2px solid var(--gold-accent)" : "none",
              }}
            >
              🏆 XẾP HẠNG (ALL-TIME)
            </button>
            <button
              onClick={() => setActiveTab("online")}
              style={{
                ...styles.tabBtn,
                color: activeTab === "online" ? "var(--secondary-accent)" : "var(--text-muted)",
                borderBottom: activeTab === "online" ? "2px solid var(--secondary-accent)" : "none",
              }}
            >
              🟢 ONLINE ({onlinePlayers.length})
            </button>
          </div>

          {activeTab === "leaderboard" && (
            <div style={styles.playerScrollArea}>
              {sortedLeaderboard.length === 0 ? (
                <p style={styles.emptyText}>Chưa có lượt thắng nào. Hãy hạ gục Tà Thần đầu tiên!</p>
              ) : (
                sortedLeaderboard.map(([pName, winCount], index) => (
                  <div
                    key={pName}
                    style={{
                      ...styles.leaderboardCard,
                      borderColor: index === 0 ? "var(--gold-accent)" : "rgba(255, 255, 255, 0.1)",
                      background: pName === playerName ? "rgba(0, 240, 255, 0.12)" : "rgba(255, 255, 255, 0.04)",
                    }}
                  >
                    <span style={styles.rankBadge}>
                      {index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`}
                    </span>
                    <span style={styles.playerNameText}>
                      {pName} {pName === playerName && <span style={styles.youTag}>(Bạn)</span>}
                    </span>
                    <span style={styles.winCountBadge}>
                      🏆 {winCount} Thắng
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "online" && (
            <div style={styles.playerScrollArea}>
              {onlinePlayers.length === 0 ? (
                <p style={styles.emptyText}>Chưa có chiến binh nào online...</p>
              ) : (
                onlinePlayers.map((p, idx) => (
                  <div
                    key={idx}
                    style={{
                      ...styles.playerBadgeItem,
                      borderColor: p === playerName ? "var(--secondary-accent)" : "rgba(255, 255, 255, 0.1)",
                    }}
                  >
                    <span style={styles.playerAvatar}>⚔️</span>
                    <span style={styles.playerNameText}>{p}</span>
                    {p === playerName && <span style={styles.youTag}>(Bạn)</span>}
                  </div>
                ))
              )}
            </div>
          )}
        </section>

        {/* CENTER STAGE: BOSS ARENA WITH MISS CLICK HANDLER */}
        <section className="glass-panel" style={styles.centerStage}>
          <div style={styles.bossHeader}>
            <span style={styles.bossTypeTag}>🔥 TRÙM BÁ VƯƠNG [500 HP] - BANG {roomCode}</span>
            <h1 className="text-glow-red" style={styles.bossTitle}>
              HỎA LONG TÀ THẦN - IGNIS
            </h1>
            <p style={{ fontSize: "0.85rem", color: "var(--gold-accent)", marginTop: "4px" }}>
              ⚡ Click chuẩn xác các <b>vòng tròn năng lượng</b>! (⚠️ Đánh trượt làm Boss hồi 5-10 HP!)
            </p>
          </div>

          {/* BOSS ARENA CONTAINER WITH MISS CLICK LISTENER */}
          <div
            ref={bossArenaRef}
            onClick={handleArenaMissClick} // REQUIREMENT 1: MISS ATTACK LISTENER
            style={styles.bossArenaContainer}
            className={isBossHit ? "boss-hit-animation" : "boss-idle-animation"}
            title="Sàn đấu Boss (Bấm trượt sẽ làm Boss hồi máu!)"
          >
            {/* Floating Damage & Heal Numbers */}
            {floatingTexts.map((item) => (
              <div
                key={item.id}
                className={
                  item.type === "purple"
                    ? "floating-damage-purple"
                    : item.type === "heal"
                    ? "floating-heal-green"
                    : "floating-damage"
                }
                style={{ left: `calc(50% + ${item.x}px)`, top: `calc(40% + ${item.y}px)` }}
              >
                {item.text}
              </div>
            ))}

            {/* REQUIREMENT 3: TARGET CIRCLES (RED 2s vs PURPLE 1s, NO TEXT INSIDE) */}
            {bossHp > 0 &&
              targets.map((target) => (
                <button
                  key={target.id}
                  onClick={(e) => handleTargetClick(target, e)}
                  className={target.isPurple ? "target-purple-btn" : "target-circle-btn"}
                  style={{
                    left: `${target.x}%`,
                    top: `${target.y}%`,
                  }}
                  title={target.isPurple ? "Điểm Tím Chí Mạng (25-40 DMG - Tồn tại 1s)!" : "Điểm Đỏ (5-20 DMG - Tồn tại 2s)"}
                >
                  {/* Clean Dot Design for both Red and Purple Circles! */}
                  <div className={target.isPurple ? "target-purple-inner-dot" : "target-inner-dot"} />
                </button>
              ))}

            {/* Boss Avatar */}
            <div style={styles.bossGraphicBox}>
              {bossHp <= 0 ? (
                <div style={{ fontSize: "6.5rem", filter: "grayscale(1) opacity(0.6)" }}>
                  💀
                </div>
              ) : (
                <svg
                  width="200"
                  height="200"
                  viewBox="0 0 100 100"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  style={{ filter: "drop-shadow(0 0 28px rgba(176, 38, 255, 0.75))" }}
                >
                  <path d="M15 15L35 38L22 46L5 25Z" fill="#b026ff" />
                  <path d="M85 15L65 38L78 46L95 25Z" fill="#b026ff" />
                  <circle cx="50" cy="55" r="35" fill="#2d083b" stroke="#b026ff" strokeWidth="3" />
                  <ellipse cx="38" cy="48" rx="7" ry="9" fill="#00f0ff" />
                  <ellipse cx="62" cy="48" rx="7" ry="9" fill="#00f0ff" />
                  <circle cx="38" cy="48" r="3" fill="#000" />
                  <circle cx="62" cy="48" r="3" fill="#000" />
                  <path d="M28 36L45 43" stroke="#ff0055" strokeWidth="4" strokeLinecap="round" />
                  <path d="M72 36L55 43" stroke="#ff0055" strokeWidth="4" strokeLinecap="round" />
                  <path d="M35 68 Q 50 80 65 68" stroke="#ff0055" strokeWidth="4" fill="none" />
                  <polygon points="40,68 44,76 48,68" fill="#fff" />
                  <polygon points="52,68 56,76 60,68" fill="#fff" />
                </svg>
              )}
            </div>
          </div>

          {/* BOSS HP BAR (500 HP) */}
          <div style={styles.hpSection}>
            <div style={styles.hpLabelRow}>
              <span style={styles.hpTitleText}>❤️ HP HỎA LONG TÀ THẦN:</span>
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

          <div style={styles.battleInstructionBanner}>
            <span>🔴 Đỏ (2s): <b>5-20 DMG</b> | 🟣 Tím (1s - Mỗi 5-10s): <b>25-40 DMG Chí Mạng!</b> | ⚠️ Đánh trượt: <b>Boss +5..10 HP</b></span>
          </div>
        </section>

        {/* RIGHT PANEL: LOG 8 HÀNH ĐỘNG GẦN NHẤT */}
        <section className="glass-panel" style={styles.sidePanel}>
          <h3 style={styles.panelTitle}>
            📜 Nhật Ký Đòn Đánh (8 Hành Động)
          </h3>
          <div style={styles.logScrollArea}>
            {logs.length === 0 ? (
              <p style={styles.emptyText}>Bấm chuẩn xác các hình tròn đỏ và tím trên thân boss để tấn công!</p>
            ) : (
              logs.slice(0, 8).map((log, index) => (
                <div
                  key={log.id || index}
                  className="log-item-animated"
                  style={{
                    ...styles.logCard,
                    borderLeftColor: log.message.includes("KẾT LIỄU")
                      ? "#ffd700"
                      : log.message.includes("CHÍ MẠNG")
                      ? "#b026ff"
                      : log.message.includes("trượt")
                      ? "#10b981"
                      : "var(--primary-accent)",
                    background: log.message.includes("KẾT LIỄU")
                      ? "rgba(255, 215, 0, 0.15)"
                      : log.message.includes("CHÍ MẠNG")
                      ? "rgba(176, 38, 255, 0.18)"
                      : log.message.includes("trượt")
                      ? "rgba(16, 185, 129, 0.15)"
                      : "rgba(0, 0, 0, 0.3)",
                  }}
                >
                  <div style={styles.logHeaderRow}>
                    <span style={styles.logPlayerName}>💥 {log.player}</span>
                    <span style={styles.logTime}>{log.timestamp}</span>
                  </div>
                  <div style={styles.logBodyRow}>
                    <span style={styles.logMessageText}>{log.message}</span>
                    <span style={styles.logDamageTag}>
                      {log.damage > 0 ? `-${log.damage} HP` : `+${Math.abs(log.damage)} HP`}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </main>

      {/* VICTORY OVERLAY */}
      {bossHp === 0 && (
        <div style={styles.victoryOverlay}>
          <div className="glass-panel" style={styles.victoryCard}>
            <div style={{ fontSize: "5rem", marginBottom: "0.2rem" }}>🏆👑</div>
            <h1 className="text-glow-gold" style={styles.victoryTitle}>
              ĐOÀN QUÂN CHIẾN THẮNG!
            </h1>
            <p style={{ color: "var(--text-main)", fontSize: "1.05rem" }}>
              Hỏa Long Tà Thần Ignis đã hoàn toàn bị tiêu diệt!
            </p>

            {lastHitPlayer && (
              <div style={styles.lastHitBox}>
                <span style={{ fontSize: "0.9rem", color: "var(--gold-accent)", fontWeight: "bold" }}>
                  🎯 ĐÒN KẾT LIỄU CHÍ MẠNG (LAST HIT):
                </span>
                <h2 style={{ fontSize: "1.85rem", color: "#ffffff", margin: "4px 0" }}>
                  👑 {lastHitPlayer}
                </h2>
                <span style={{ fontSize: "0.85rem", color: "#10b981" }}>
                  +1 Lượt chiến thắng vĩnh viễn vào Bảng Xếp Hạng!
                </span>
              </div>
            )}

            <div style={styles.victoryStatsBox}>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Mã bang hội:</span>
                <span style={styles.statVal}>{roomCode}</span>
              </div>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Tổng chiến binh online:</span>
                <span style={styles.statVal}>{onlinePlayers.length} dũng sĩ</span>
              </div>
            </div>

            <button
              onClick={handleReset}
              disabled={isResetting}
              style={styles.btnResetGame}
              className="pulse-glow"
            >
              🔄 {isResetting ? "Đang hồi sinh boss 500 HP..." : "HỒI SINH TÀ THẦN (500 HP) & CHƠI TIẾP"}
            </button>
          </div>
        </div>
      )}

      {/* REQUIREMENT 4: IN-GAME README / GAME GUIDE MODAL */}
      {showReadmeModal && (
        <div style={styles.victoryOverlay}>
          <div className="glass-panel" style={styles.readmeModalCard}>
            <div style={styles.modalHeader}>
              <h2 className="text-glow-gold" style={{ fontSize: "1.5rem" }}>
                📖 HƯỚNG DẪN CHƠI GAME (README)
              </h2>
              <button
                onClick={() => setShowReadmeModal(false)}
                style={styles.btnCloseModal}
              >
                ✖ Đóng
              </button>
            </div>

            <div style={styles.readmeModalBody}>
              <h3 style={{ color: "#ff8c00" }}>⚔️ Cốt Truyện & Nhiệm Vụ</h3>
              <p>
                Cùng các chiến binh tập hợp vào Bang Hội để đánh bại <b>HỎA LONG TÀ THẦN IGNIS</b> (500 HP). 
                Tất cả thành viên trong bang sẽ cùng nhau tấn công quái vật theo thời gian thực (real-time).
              </p>

              <h3 style={{ color: "#00f0ff", marginTop: "12px" }}>🎯 Quy Tắc Chiến Đấu (Các Loại Điểm Năng Lượng)</h3>
              <ul style={{ paddingLeft: "20px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <li>
                  🔴 <b>Điểm Đỏ Năng Lượng</b>: Xuất hiện liên tục, tồn tại trong <b>2 giây</b> ➔ Gây từ <b>5 đến 20 Sát Thương</b>.
                </li>
                <li>
                  🟣 <b>Điểm Tím Chí Mạng</b>: Xuất hiện ngẫu nhiên mỗi <b>5 - 10 giây</b>, chỉ tồn tại trong <b>1 giây (1000ms)</b> ➔ Gây từ <b>25 đến 40 Sát Thương Chí Mạng</b>!
                </li>
                <li>
                  ⚠️ <b>Đánh Trượt Mục Tiêu</b>: Nếu click vào khoảng trống trên sàn đấu quái vật, đòn đánh bị trượt làm <b>Boss hồi 5 đến 10 HP</b>!
                </li>
              </ul>

              <h3 style={{ color: "#ffd700", marginTop: "12px" }}>🏆 Đòn Kết Liễu & Bảng Xếp Hạng</h3>
              <p>
                - Chiến binh ra đòn kết liễu khiến Boss về 0 HP sẽ vinh dự nhận <b>+1 Lượt chiến thắng</b>.<br />
                - <b>Bảng Xếp Hạng</b> lưu giữ vĩnh viễn thứ hạng thắng kể cả khi out ra vào lại.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* REQUIREMENT 2: FOOTER CREATED BY NAM (24/07/2026) */}
      <footer style={styles.pageFooter}>
        <span>Created by <b>Nam</b> (24/07/2026)</span>
        <span style={{ opacity: 0.4 }}>|</span>
        <a
          href="https://github.com/hainamphan2012-dev/ca-lop-danh-boss"
          target="_blank"
          rel="noopener noreferrer"
          style={styles.footerLink}
        >
          💻 GitHub Repository
        </a>
      </footer>
    </div>
  );
}

// ----------------------------------------------------------------------------
// [STYLES OBJECT]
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
    maxWidth: "540px",
    width: "100%",
    padding: "36px 30px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    gap: "18px",
  },
  badgeGroup: {
    display: "flex",
    justifyContent: "center",
  },
  gameBadge: {
    background: "rgba(176, 38, 255, 0.2)",
    border: "1px solid rgba(176, 38, 255, 0.6)",
    color: "#c084fc",
    padding: "4px 14px",
    borderRadius: "20px",
    fontSize: "0.8rem",
    fontWeight: "bold",
  },
  gameTitle: {
    fontSize: "2.3rem",
    fontWeight: "900",
    color: "#ffffff",
  },
  joinSubtitle: {
    color: "var(--text-muted)",
    fontSize: "0.95rem",
  },
  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  roomSelectSection: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
    background: "rgba(0, 0, 0, 0.25)",
    padding: "14px",
    borderRadius: "12px",
    border: "1px solid rgba(255, 255, 255, 0.08)",
  },
  roomModeRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "8px",
  },
  btnRoomTab: {
    padding: "10px",
    borderRadius: "8px",
    border: "1px solid transparent",
    color: "#fff",
    fontSize: "0.85rem",
    fontWeight: "bold",
    cursor: "pointer",
  },
  btnGenCode: {
    position: "absolute",
    right: "8px",
    background: "rgba(255, 183, 0, 0.2)",
    border: "1px solid var(--gold-accent)",
    color: "var(--gold-accent)",
    padding: "6px 12px",
    borderRadius: "8px",
    fontSize: "0.8rem",
    cursor: "pointer",
    fontWeight: "bold",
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
    padding: "14px 14px 14px 48px",
    fontSize: "1.05rem",
    borderRadius: "12px",
    border: "2px solid #35355a",
    background: "rgba(10, 10, 20, 0.8)",
    color: "#fff",
    outline: "none",
  },
  errorMessage: {
    color: "#ef4444",
    fontSize: "0.9rem",
  },
  btnJoin: {
    padding: "16px 24px",
    fontSize: "1.2rem",
    fontWeight: "bold",
    color: "#ffffff",
    background: "linear-gradient(135deg, #b026ff 0%, #7e22ce 100%)",
    border: "none",
    borderRadius: "12px",
    cursor: "pointer",
  },
  footerBranding: {
    marginTop: "12px",
    fontSize: "0.88rem",
    color: "var(--text-muted)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
  },
  footerGithubLink: {
    color: "var(--secondary-accent)",
    fontWeight: "bold",
    textDecoration: "underline",
  },

  // Battle Layout
  battleContainer: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    padding: "16px",
    gap: "16px",
    maxWidth: "1440px",
    margin: "0 auto",
  },
  headerBar: {
    padding: "12px 20px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: "12px",
  },
  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
  },
  headerLogo: {
    fontSize: "1.3rem",
    fontWeight: "bold",
  },
  roomBadge: {
    background: "rgba(255, 183, 0, 0.18)",
    border: "1px solid var(--gold-accent)",
    color: "var(--gold-accent)",
    padding: "4px 10px",
    borderRadius: "16px",
    fontSize: "0.85rem",
  },
  playerCountBadge: {
    background: "rgba(16, 185, 129, 0.2)",
    border: "1px solid rgba(16, 185, 129, 0.4)",
    color: "#10b981",
    padding: "4px 10px",
    borderRadius: "16px",
    fontSize: "0.85rem",
    fontWeight: "600",
  },
  headerRight: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  btnGuideModal: {
    background: "rgba(255, 183, 0, 0.2)",
    border: "1px solid var(--gold-accent)",
    color: "var(--gold-accent)",
    padding: "6px 12px",
    borderRadius: "8px",
    cursor: "pointer",
    fontSize: "0.85rem",
    fontWeight: "bold",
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

  mainGrid: {
    display: "grid",
    gridTemplateColumns: "310px 1fr 340px",
    gap: "16px",
    flex: 1,
  },
  sidePanel: {
    padding: "18px",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    maxHeight: "calc(100vh - 150px)",
  },
  tabHeaderRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "6px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
    paddingBottom: "8px",
  },
  tabBtn: {
    background: "transparent",
    border: "none",
    padding: "6px",
    fontSize: "0.8rem",
    fontWeight: "bold",
    cursor: "pointer",
  },
  panelTitle: {
    fontSize: "1rem",
    fontWeight: "bold",
    color: "var(--gold-accent)",
    borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
    paddingBottom: "8px",
  },
  playerScrollArea: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    overflowY: "auto",
    flex: 1,
  },
  leaderboardCard: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid transparent",
  },
  rankBadge: {
    fontSize: "1.2rem",
    fontWeight: "bold",
  },
  winCountBadge: {
    fontSize: "0.8rem",
    color: "var(--gold-accent)",
    fontWeight: "bold",
    background: "rgba(255, 183, 0, 0.15)",
    padding: "3px 8px",
    borderRadius: "12px",
  },
  playerBadgeItem: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid transparent",
    background: "rgba(255, 255, 255, 0.04)",
  },
  playerAvatar: {
    fontSize: "1.1rem",
  },
  playerNameText: {
    fontWeight: "600",
    fontSize: "0.9rem",
    color: "#fff",
    flex: 1,
  },
  youTag: {
    fontSize: "0.75rem",
    color: "var(--secondary-accent)",
    fontWeight: "bold",
  },
  emptyText: {
    color: "var(--text-muted)",
    fontSize: "0.85rem",
    fontStyle: "italic",
    textAlign: "center",
    marginTop: "16px",
  },

  centerStage: {
    padding: "20px",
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
    color: "var(--purple-accent)",
    fontSize: "0.85rem",
    fontWeight: "bold",
    letterSpacing: "1px",
  },
  bossTitle: {
    fontSize: "1.9rem",
    fontWeight: "900",
    color: "#fff",
  },

  bossArenaContainer: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    maxWidth: "500px",
    height: "280px",
    background: "rgba(0, 0, 0, 0.25)",
    borderRadius: "16px",
    border: "1px dashed rgba(176, 38, 255, 0.25)",
    overflow: "hidden",
    cursor: "crosshair",
  },
  bossGraphicBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },

  hpSection: {
    width: "100%",
    maxWidth: "500px",
    display: "flex",
    flexDirection: "column",
    gap: "6px",
  },
  hpLabelRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    fontSize: "0.9rem",
    fontWeight: "bold",
  },
  hpTitleText: {
    color: "var(--text-main)",
  },
  hpNumberText: {
    color: "var(--secondary-accent)",
    fontFamily: "var(--font-game)",
    fontSize: "1.2rem",
  },
  hpTrack: {
    width: "100%",
    height: "22px",
    background: "rgba(0, 0, 0, 0.6)",
    borderRadius: "12px",
    border: "2px solid #35355a",
    overflow: "hidden",
    padding: "2px",
  },
  hpFill: {
    height: "100%",
    borderRadius: "8px",
    transition: "width 0.3s ease-out, background 0.3s ease",
  },

  battleInstructionBanner: {
    textAlign: "center",
    fontSize: "0.85rem",
    color: "var(--text-muted)",
    background: "rgba(0, 0, 0, 0.3)",
    padding: "8px 16px",
    borderRadius: "20px",
    border: "1px solid rgba(255, 255, 255, 0.08)",
  },

  logScrollArea: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    overflowY: "auto",
    flex: 1,
  },
  logCard: {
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
    fontSize: "0.85rem",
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
    fontSize: "0.82rem",
    color: "var(--text-main)",
  },
  logDamageTag: {
    fontWeight: "bold",
    color: "#ff3366",
    fontSize: "0.9rem",
    fontFamily: "var(--font-game)",
  },

  victoryOverlay: {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100vw",
    height: "100vh",
    background: "rgba(5, 5, 12, 0.92)",
    backdropFilter: "blur(12px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 999,
    padding: "20px",
  },
  victoryCard: {
    maxWidth: "520px",
    width: "100%",
    padding: "36px 28px",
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
  lastHitBox: {
    background: "rgba(255, 183, 0, 0.15)",
    border: "1px solid var(--gold-accent)",
    padding: "14px 20px",
    borderRadius: "14px",
    width: "100%",
    textAlign: "center",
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
    fontSize: "0.9rem",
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
  },

  readmeModalCard: {
    maxWidth: "600px",
    width: "100%",
    padding: "24px 28px",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    border: "2px solid var(--gold-accent)",
    boxShadow: "0 0 40px rgba(255, 183, 0, 0.35)",
    maxHeight: "85vh",
    overflowY: "auto",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottom: "1px solid rgba(255, 255, 255, 0.15)",
    paddingBottom: "12px",
  },
  btnCloseModal: {
    background: "rgba(255, 255, 255, 0.1)",
    border: "1px solid rgba(255, 255, 255, 0.2)",
    color: "#fff",
    padding: "6px 14px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  readmeModalBody: {
    fontSize: "0.92rem",
    lineHeight: "1.6",
    color: "var(--text-main)",
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },

  pageFooter: {
    textAlign: "center",
    padding: "12px 0 6px 0",
    fontSize: "0.9rem",
    color: "var(--text-muted)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
  },
  footerLink: {
    color: "var(--secondary-accent)",
    fontWeight: "bold",
    textDecoration: "underline",
  },
};
