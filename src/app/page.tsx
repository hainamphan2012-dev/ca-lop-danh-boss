"use client";

/**
 * ============================================================================
 * [FRONTEND REACT CLIENT COMPONENT]
 * File: src/app/page.tsx
 * Description: Interactive frontend game UI for "Cả lớp đánh boss".
 * Handles joining, live polling /api/state every 2s, attacking, and victory modal.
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
  bossHp: number;
  bossMaxHp: number;
  players: string[];
  logs: LogEntry[];
}

interface FloatingText {
  id: number;
  text: string;
  x: number;
  y: number;
}

export default function BossRaidGame() {
  // --------------------------------------------------------------------------
  // [FRONTEND STATE]
  // --------------------------------------------------------------------------
  const [playerName, setPlayerName] = useState<string>("");
  const [hasJoined, setHasJoined] = useState<boolean>(false);
  const [bossHp, setBossHp] = useState<number>(1000);
  const [bossMaxHp, setBossMaxHp] = useState<number>(1000);
  const [players, setPlayers] = useState<string[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  
  const [isAttacking, setIsAttacking] = useState<boolean>(false);
  const [isBossHit, setIsBossHit] = useState<boolean>(false);
  const [floatingDamages, setFloatingDamages] = useState<FloatingText[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [joinError, setJoinError] = useState<string>("");
  const [isResetting, setIsResetting] = useState<boolean>(false);

  const bossContainerRef = useRef<HTMLDivElement>(null);

  // --------------------------------------------------------------------------
  // [SOUND SYNTHESIZER] Web Audio API retro game sound effects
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
      osc.frequency.setValueAtTime(180, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);
      
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore audio autoplay policies restrictions
    }
  }, [soundEnabled]);

  const playVictorySound = useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [261.63, 329.63, 392.0, 523.25]; // C, E, G, High C
      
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
  // [FRONTEND BACKEND COMMUNICATION] API Calls & Polling
  // --------------------------------------------------------------------------
  
  // 1. Polling GET /api/state every 2 seconds
  const fetchGameState = useCallback(async () => {
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (res.ok) {
        const data: GameStateResponse = await res.json();
        setBossHp(data.bossHp);
        setBossMaxHp(data.bossMaxHp || 1000);
        setPlayers(data.players || []);
        setLogs(data.logs || []);
      }
    } catch (err) {
      console.error("Lỗi khi tải trạng thái game từ server:", err);
    }
  }, []);

  // Restore saved player session from localStorage if available
  useEffect(() => {
    const savedName = localStorage.getItem("ca_lop_danh_boss_player_name");
    if (savedName) {
      setPlayerName(savedName);
      setHasJoined(true);
    }
  }, []);

  // Set up 2-second polling interval
  useEffect(() => {
    fetchGameState(); // Initial load
    const intervalId = setInterval(fetchGameState, 2000);
    return () => clearInterval(intervalId);
  }, [fetchGameState]);

  // Play victory sound when boss reaches 0 HP
  useEffect(() => {
    if (bossHp === 0) {
      playVictorySound();
    }
  }, [bossHp, playVictorySound]);

  // 2. POST /api/join - Tham gia trận đấu
  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError("");
    if (!playerName.trim()) {
      setJoinError("Vui lòng nhập tên của bạn!");
      return;
    }

    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName.trim() }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setHasJoined(true);
        localStorage.setItem("ca_lop_danh_boss_player_name", playerName.trim());
        if (data.bossHp !== undefined) setBossHp(data.bossHp);
        if (data.players) setPlayers(data.players);
        if (data.logs) setLogs(data.logs);
      } else {
        setJoinError(data.error || "Không thể tham gia trận đấu!");
      }
    } catch {
      setJoinError("Không thể kết nối đến máy chủ server!");
    }
  };

  // 3. POST /api/attack - Tấn công Boss
  const handleAttack = async () => {
    if (!playerName || isAttacking || bossHp <= 0) return;

    setIsAttacking(true);
    setIsBossHit(true);
    playHitSound();

    // Trigger visual hit shake reset
    setTimeout(() => setIsBossHit(false), 400);

    try {
      const res = await fetch("/api/attack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: playerName }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setBossHp(data.bossHp);
        if (data.players) setPlayers(data.players);
        if (data.logs) setLogs(data.logs);

        // Add floating damage animation number over boss
        const randomX = Math.floor(Math.random() * 120) - 60;
        const randomY = Math.floor(Math.random() * 40) - 20;
        const newDmgItem: FloatingText = {
          id: Date.now() + Math.random(),
          text: `-${data.damage}`,
          x: randomX,
          y: randomY,
        };
        setFloatingDamages((prev) => [...prev, newDmgItem]);

        // Cleanup floating text after animation finishes
        setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((item) => item.id !== newDmgItem.id));
        }, 1000);
      }
    } catch (err) {
      console.error("Lỗi khi tấn công boss:", err);
    } finally {
      setTimeout(() => setIsAttacking(false), 300); // 300ms cooldown to prevent spam click lag
    }
  };

  // 4. POST /api/reset - Chơi lại trận đấu khi boss bị hạ gục
  const handleReset = async () => {
    setIsResetting(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      if (res.ok) {
        await fetchGameState();
      }
    } catch (err) {
      console.error("Lỗi khi reset game:", err);
    } finally {
      setIsResetting(false);
    }
  };

  // Calculate Health percentage and style color
  const hpPercent = Math.max(0, Math.min(100, Math.round((bossHp / bossMaxHp) * 100)));
  const getHpColor = () => {
    if (hpPercent > 50) return "linear-gradient(90deg, #10b981, #059669)";
    if (hpPercent > 20) return "linear-gradient(90deg, #f59e0b, #d97706)";
    return "linear-gradient(90deg, #ef4444, #dc2626)";
  };

  // --------------------------------------------------------------------------
  // [FRONTEND VIEW 1]: MÀN HÌNH NHẬP TÊN (JOIN SCREEN)
  // --------------------------------------------------------------------------
  if (!hasJoined) {
    return (
      <div style={styles.joinContainer}>
        <div className="glass-panel" style={styles.joinBox}>
          <div style={styles.badgeGroup}>
            <span style={styles.gameBadge}>GAME MINI TRƯỜNG HỌC</span>
          </div>

          <h1 className="text-glow-red" style={styles.gameTitle}>
            ⚔️ CẢ LỚP ĐÁNH BOSS ⚔️
          </h1>

          <p style={styles.joinSubtitle}>
            Nhập tên của bạn để hợp sức cùng các bạn trong lớp tiêu diệt Trùm Cuối!
          </p>

          <form onSubmit={handleJoin} style={styles.formGroup}>
            <div style={styles.inputWrapper}>
              <span style={styles.inputIcon}>👤</span>
              <input
                type="text"
                placeholder="Nhập tên người chơi (VD: An, Bình, Minh...)"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                maxLength={25}
                style={styles.inputField}
                autoFocus
              />
            </div>

            {joinError && <p style={styles.errorMessage}>{joinError}</p>}

            <button type="submit" style={styles.btnJoin} className="pulse-glow">
              ⚔️ VÀO TRẬN ĐẤU
            </button>
          </form>

          <div style={styles.footerTip}>
            <span>💡 <i>Mẹo: Mọi người trong lớp có thể vào cùng lúc để thấy máu Boss giảm real-time!</i></span>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // [FRONTEND VIEW 2]: MÀN HÌNH CHIẾN ĐẤU (BATTLE SCREEN)
  // --------------------------------------------------------------------------
  return (
    <div style={styles.battleContainer}>
      {/* HEADER TOP BAR */}
      <header style={styles.headerBar} className="glass-panel">
        <div style={styles.headerLeft}>
          <h2 className="text-glow-gold" style={styles.headerLogo}>
            ⚔️ CẢ LỚP ĐÁNH BOSS
          </h2>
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
            {soundEnabled ? "🔊 Âm thanh: Bật" : "🔇 Âm thanh: Tắt"}
          </button>
          <button
            onClick={() => {
              setHasJoined(false);
              localStorage.removeItem("ca_lop_danh_boss_player_name");
            }}
            style={styles.btnLeave}
          >
            Đổi tên
          </button>
        </div>
      </header>

      {/* MAIN BATTLE GRID */}
      <main style={styles.mainGrid}>
        
        {/* LEFT COLUMN: DANH SÁCH NGƯỜI CHƠI (PLAYERS LIST) */}
        <section className="glass-panel" style={styles.sidePanel}>
          <h3 style={styles.panelTitle}>
            🛡️ DẠI DIỆN LỚP ({players.length})
          </h3>
          <div style={styles.playerScrollArea}>
            {players.length === 0 ? (
              <p style={styles.emptyText}>Chưa có người chơi nào tham gia...</p>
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
                  {p === playerName && <span style={styles.youTag}>(Bạn)</span>}
                </div>
              ))
            )}
          </div>
        </section>

        {/* CENTER COLUMN: BOSS AVATAR, HP BAR & ATTACK BUTTON */}
        <section className="glass-panel" style={styles.centerStage}>
          {/* BOSS STATUS TITLE */}
          <div style={styles.bossHeader}>
            <span style={styles.bossTypeTag}>🔥 TRÙM CUỐI TOÁN HỌC / LỚP HỌC</span>
            <h1 className="text-glow-red" style={styles.bossTitle}>
              CHÚA TỄ ĐỀ THI VÀ BÀI TẬP
            </h1>
          </div>

          {/* BOSS VISUAL CONTAINER */}
          <div
            ref={bossContainerRef}
            style={styles.bossAvatarWrapper}
            className={isBossHit ? "boss-hit-animation" : "boss-idle-animation"}
          >
            {/* Floating Damage Numbers */}
            {floatingDamages.map((item) => (
              <div
                key={item.id}
                className="floating-damage"
                style={{ left: `calc(50% + ${item.x}px)`, top: `calc(40% + ${item.y}px)` }}
              >
                {item.text}
              </div>
            ))}

            {/* Boss Graphic SVG Icon */}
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
                  {/* Demon Boss Graphic */}
                  <path d="M20 20L35 38L25 45L10 30Z" fill="#ff2a00" />
                  <path d="M80 20L65 38L75 45L90 30Z" fill="#ff2a00" />
                  <circle cx="50" cy="55" r="35" fill="#3a0909" stroke="#ff3b00" strokeWidth="3" />
                  {/* Eyes */}
                  <ellipse cx="38" cy="48" rx="7" ry="9" fill="#ffea00" />
                  <ellipse cx="62" cy="48" rx="7" ry="9" fill="#ffea00" />
                  <circle cx="38" cy="48" r="3" fill="#000" />
                  <circle cx="62" cy="48" r="3" fill="#000" />
                  {/* Angry Eyebrows */}
                  <path d="M28 36L45 43" stroke="#ff0000" strokeWidth="4" strokeLinecap="round" />
                  <path d="M72 36L55 43" stroke="#ff0000" strokeWidth="4" strokeLinecap="round" />
                  {/* Fangs Mouth */}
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
              <span style={styles.hpTitleText}>❤️ SỨC MẠNH BOSS:</span>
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

          {/* MAIN ATTACK BUTTON */}
          <div style={styles.actionControls}>
            <button
              onClick={handleAttack}
              disabled={isAttacking || bossHp <= 0}
              style={{
                ...styles.btnAttack,
                opacity: bossHp <= 0 || isAttacking ? 0.6 : 1,
                cursor: bossHp <= 0 || isAttacking ? "not-allowed" : "pointer",
              }}
              className={bossHp > 0 && !isAttacking ? "pulse-glow" : ""}
            >
              <span style={{ fontSize: "1.8rem" }}>⚔️</span>
              <span>{isAttacking ? "ĐANG ĐÁNH..." : "TẤN CÔNG (ATTACK)"}</span>
            </button>
            <p style={styles.attackSubtext}>
              Gây từ <b>5 đến 20 sát thương</b> ngẫu nhiên mỗi lần bấm!
            </p>
          </div>
        </section>

        {/* RIGHT COLUMN: LOG 8 HÀNH ĐỘNG GẦN NHẤT (COMBAT LOGS) */}
        <section className="glass-panel" style={styles.sidePanel}>
          <h3 style={styles.panelTitle}>
            📜 Nhật Ký Đánh Boss (8 Hành Động Gần Nhất)
          </h3>
          <div style={styles.logScrollArea}>
            {logs.length === 0 ? (
              <p style={styles.emptyText}>Chưa có hành động nào. Hãy là người đầu tiên tấn công!</p>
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

      {/* VICTORY MODAL OVERLAY WHEN BOSS HP === 0 */}
      {bossHp === 0 && (
        <div style={styles.victoryOverlay}>
          <div className="glass-panel" style={styles.victoryCard}>
            <div style={{ fontSize: "5rem", marginBottom: "0.5rem" }}>🏆🎉</div>
            <h1 className="text-glow-gold" style={styles.victoryTitle}>
              CẢ LỚP CHIẾN THẮNG!
            </h1>
            <p style={styles.victorySubtitle}>
              Trùm Cuối đã hoàn toàn bị tiêu diệt nhờ vào sức mạnh đoàn kết của tập thể lớp!
            </p>

            <div style={styles.victoryStatsBox}>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Tổng người chơi:</span>
                <span style={styles.statVal}>{players.length} bạn</span>
              </div>
              <div style={styles.statItem}>
                <span style={styles.statLabel}>Trạng thái:</span>
                <span style={{ ...styles.statVal, color: "#10b981" }}>HOÀN THÀNH RAID</span>
              </div>
            </div>

            <button
              onClick={handleReset}
              disabled={isResetting}
              style={styles.btnResetGame}
              className="pulse-glow"
            >
              🔄 {isResetting ? "Đang tạo lại boss..." : "HỒI SINH BOSS & CHƠI LAỊ"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------
// [STYLES OBJECT] CSS-in-JS style object for structured UI elements
// ----------------------------------------------------------------------------
const styles: { [key: string]: React.CSSProperties } = {
  // Join View Styles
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
  },
  headerLogo: {
    fontSize: "1.4rem",
    fontWeight: "bold",
    color: "#fff",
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
    gap: "10px",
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
    gap: "20px",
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
  bossAvatarWrapper: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "240px",
    height: "220px",
  },
  bossGraphicBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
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

  // Action Button
  actionControls: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    maxWidth: "420px",
  },
  btnAttack: {
    width: "100%",
    padding: "18px 24px",
    fontSize: "1.4rem",
    fontWeight: "900",
    color: "#fff",
    background: "linear-gradient(135deg, #ff3b00 0%, #b30000 100%)",
    border: "2px solid #ff6633",
    borderRadius: "16px",
    boxShadow: "0 8px 25px rgba(255, 59, 0, 0.4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    transition: "transform 0.1s ease, filter 0.2s ease",
  },
  attackSubtext: {
    fontSize: "0.85rem",
    color: "var(--text-muted)",
    textAlign: "center",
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
    maxWidth: "500px",
    width: "100%",
    padding: "40px 30px",
    textAlign: "center",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "18px",
    border: "2px solid var(--gold-accent)",
    boxShadow: "0 0 50px rgba(255, 183, 0, 0.4)",
  },
  victoryTitle: {
    fontSize: "2.5rem",
    fontWeight: "900",
    color: "#ffd700",
  },
  victorySubtitle: {
    color: "var(--text-main)",
    fontSize: "1.05rem",
    lineHeight: "1.5",
  },
  victoryStatsBox: {
    background: "rgba(0, 0, 0, 0.4)",
    borderRadius: "12px",
    padding: "14px 20px",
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
    marginTop: "10px",
  },
};
