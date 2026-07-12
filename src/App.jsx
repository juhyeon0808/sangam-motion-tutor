import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "./supabaseClient";
import { AppProvider, useApp } from "./AppContext";
import PoseCam from "./PoseCam";
import { GoogleGenAI } from "@google/genai";
import { fmtHMS, fetchMeal, SUBJECTS, ADMIN_EMAIL } from "./utils";
import * as db from "./db";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });

// 곡률 상수 (전문적인 느낌으로 낮춤)
const R = "rounded-lg";
const R_SM = "rounded-md";

// ============================================================
//  헤더
// ============================================================
function Header({ user, profile, onSignOut, onEditProfile }) {
  const { t, theme, toggleTheme, lang, toggleLang } = useApp();
  const name = profile?.display_name || user?.user_metadata?.user_name || "학생";
  return (
    <header className="sticky top-0 z-30 border-b backdrop-blur-lg"
      style={{ background: "color-mix(in srgb, var(--surface) 85%, transparent)", borderColor: "var(--border)" }}>
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-lg">🎯</span>
          <h1 className="text-base font-bold tracking-tight" style={{ color: "var(--text)" }}>
            {t("appName")}
          </h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={toggleLang}
            className={`px-2.5 h-8 ${R_SM} text-xs font-bold border transition active:scale-95`}
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>
            {lang === "ko" ? "EN" : "한"}
          </button>
          <button onClick={toggleTheme}
            className={`w-8 h-8 ${R_SM} border grid place-items-center transition active:scale-95`}
            style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
            {theme === "dark" ? "☀️" : "🌙"}
          </button>
          {user && (
            <>
              <button onClick={onEditProfile}
                className={`flex items-center gap-2 ml-1 px-2 h-8 ${R_SM} border transition active:scale-95 hover:opacity-80`}
                style={{ background: "var(--surface-2)", borderColor: "var(--border)" }}>
                {user.user_metadata?.avatar_url && (
                  <img src={user.user_metadata.avatar_url} alt="" className="w-6 h-6 rounded-full" />
                )}
                <span className="text-xs font-medium" style={{ color: "var(--text)" }}>{name}</span>
              </button>
              <button onClick={onSignOut}
                className={`px-2.5 h-8 ${R_SM} text-xs font-medium border transition active:scale-95 hover:opacity-80`}
                style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text-dim)" }}>
                {t("logout")}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

// ============================================================
//  탭
// ============================================================
function Tabs({ active, onChange }) {
  const { t } = useApp();
  const tabs = [
    { id: "timer", label: t("tabTimer"), icon: "⏱" },
    { id: "planner", label: t("tabPlanner"), icon: "📋" },
    { id: "stats", label: t("tabStats"), icon: "📊" },
    { id: "ranking", label: t("tabRanking"), icon: "🏆" },
    { id: "group", label: t("tabGroup"), icon: "👥" },
    { id: "board", label: t("tabBoard"), icon: "💬" },
    { id: "meal", label: t("tabMeal"), icon: "🍚" },
  ];
  return (
    <nav className="max-w-7xl mx-auto px-4 pt-3">
      <div className="flex gap-1 overflow-x-auto pb-1">
        {tabs.map((tab) => (
          <button key={tab.id} onClick={() => onChange(tab.id)}
            className={`flex items-center gap-1.5 px-4 h-9 ${R_SM} text-sm font-semibold whitespace-nowrap transition active:scale-95`}
            style={active === tab.id
              ? { background: "var(--accent)", color: "#fff" }
              : { background: "var(--surface)", color: "var(--text-dim)", border: "1px solid var(--border)" }}>
            <span>{tab.icon}</span>{tab.label}
          </button>
        ))}
      </div>
    </nav>
  );
}

// ============================================================
//  타이머 (플래너 색칠 데이터 기록 추가)
// ============================================================
function TimerPanel({ subjectTimes, setSubjectTimes, activeSubject, setActiveSubject,
  running, setRunning, sessionSec, setSessionSec, poseStatus, onSlotFill }) {
  const { t } = useApp();
  const badPoseStart = useRef(null);
  const cooldownUntil = useRef(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!running) return;
    const now = Date.now();
    const bad = poseStatus === "Drowsy" || poseStatus === "Using_Phone";
    if (bad && now > cooldownUntil.current) {
      if (!badPoseStart.current) badPoseStart.current = now;
      else if (now - badPoseStart.current >= 2000 && !paused) setPaused(true);
    } else if (!bad) {
      if (paused) { cooldownUntil.current = now + 30000; setPaused(false); }
      badPoseStart.current = null;
    }
  }, [poseStatus, running, paused]);

  useEffect(() => {
    if (!running || paused) return;
    const iv = setInterval(() => {
      setSessionSec((s) => s + 1);
      if (activeSubject) {
        setSubjectTimes((prev) => ({ ...prev, [activeSubject]: (prev[activeSubject] || 0) + 1 }));
        // 플래너 슬롯 색칠: 현재 시각의 10분 슬롯에 과목 기록
        onSlotFill?.(activeSubject);
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [running, paused, activeSubject]);

  const totalToday = Object.values(subjectTimes).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-4">
      <div className={`${R} p-8 text-center border transition-all ${paused ? "alert-border" : ""}`}
        style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        {paused && (
          <div className="text-red-500 text-sm font-bold mb-2 animate-pulse">
            {poseStatus === "Drowsy" ? t("drowsy") : t("usingPhone")}
          </div>
        )}
        <div className="mono-time text-6xl sm:text-7xl font-bold tracking-tight mb-4" style={{ color: "var(--text)" }}>
          {fmtHMS(sessionSec)}
        </div>
        <div className="flex items-center justify-center gap-8 text-sm" style={{ color: "var(--text-dim)" }}>
          <div>
            <div className="text-xs mb-0.5">{t("today")}</div>
            <div className="mono-time font-semibold" style={{ color: "var(--text)" }}>{fmtHMS(totalToday)}</div>
          </div>
          <div className="w-px h-8" style={{ background: "var(--border)" }} />
          <div>
            <div className="text-xs mb-0.5">{t("focusing")}</div>
            <div className="mono-time font-semibold" style={{ color: "var(--accent)" }}>
              {activeSubject ? fmtHMS(subjectTimes[activeSubject] || 0) : "00:00:00"}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {SUBJECTS.map((s) => (
          <button key={s.id} disabled={running} onClick={() => setActiveSubject(s.id)}
            className={`${R_SM} p-3 text-center transition active:scale-95 border disabled:opacity-50`}
            style={activeSubject === s.id
              ? { background: s.color, borderColor: s.color, color: "#fff" }
              : { background: "var(--surface)", borderColor: "var(--border)", color: "var(--text)" }}>
            <div className="text-sm font-bold">{t(s.id)}</div>
            <div className="mono-time text-[10px] mt-1 opacity-80">{fmtHMS(subjectTimes[s.id] || 0)}</div>
          </button>
        ))}
      </div>

      <button
        onClick={() => {
          if (!activeSubject) return;
          if (running) { setRunning(false); setPaused(false); setSessionSec(0); }
          else setRunning(true);
        }}
        disabled={!activeSubject}
        className={`w-full h-14 ${R} text-lg font-bold transition active:scale-[0.98] disabled:opacity-40`}
        style={running ? { background: "#ef4444", color: "#fff" } : { background: "var(--accent)", color: "#fff" }}>
        {running ? `⏹ ${t("stop")}` : `▶ ${t("start")}`}
      </button>
    </div>
  );
}

// ============================================================
//  실시간 랭킹 (Supabase DB)
// ============================================================
function RankingPanel({ user, ranking }) {
  const { t } = useApp();
  const rows = ranking.length > 0 ? ranking : [];

  return (
    <div className={`${R} border overflow-hidden h-full flex flex-col`}
      style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "var(--border)" }}>
        <span className="text-sm font-bold" style={{ color: "var(--text)" }}>🏆 {t("liveRanking")}</span>
        <span className={`text-xs px-2 py-0.5 ${R_SM} font-medium`}
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          {rows.filter((r) => r.is_studying).length}{t("studyingNow")}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {rows.length === 0 && (
          <p className="text-sm text-center py-8 px-2" style={{ color: "var(--text-dim)" }}>{t("noOneStudying")}</p>
        )}
        {rows.map((u, i) => {
          const isMe = u.user_id === user.id;
          return (
            <div key={u.user_id} className={`flex items-center gap-2.5 px-2.5 py-2 ${R_SM} transition`}
              style={isMe ? { background: "var(--accent-soft)", border: "1px solid var(--accent)" } : {}}>
              <span className="w-6 text-center text-sm font-bold"
                style={{ color: i < 3 ? "var(--accent)" : "var(--text-dim)" }}>{i + 1}</span>
              <span className="flex-1 text-sm font-medium truncate" style={{ color: "var(--text)" }}>
                {u.is_studying && "🔥 "}{u.display_name || "학생"}{isMe && " (나)"}
              </span>
              <span className="mono-time text-xs font-semibold" style={{ color: "var(--text-dim)" }}>
                {fmtHMS(u.total_seconds)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
//  플래너 (자동 색칠 + To-do 수정/삭제)
// ============================================================
function PlannerPanel({ todos, setTodos, plannerSlots }) {
  const { t } = useApp();
  const [input, setInput] = useState("");
  const [menuOpen, setMenuOpen] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState("");

  const addTodo = () => {
    if (!input.trim()) return;
    setTodos([...todos, { id: Date.now(), text: input.trim(), done: false }]);
    setInput("");
  };
  const saveEdit = (id) => {
    setTodos(todos.map((x) => x.id === id ? { ...x, text: editText } : x));
    setEditId(null); setMenuOpen(null);
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {/* To-do */}
      <div className={`${R} border p-5`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h3 className="font-bold mb-3" style={{ color: "var(--text)" }}>✅ {t("todoTitle")}</h3>
        <div className="flex gap-2 mb-3">
          <input value={input} onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTodo()} placeholder={t("addTodo")}
            className={`flex-1 px-3 h-10 ${R_SM} text-sm border outline-none`}
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }} />
          <button onClick={addTodo} className={`px-4 h-10 ${R_SM} text-sm font-semibold text-white`}
            style={{ background: "var(--accent)" }}>+</button>
        </div>
        <div className="space-y-1.5">
          {todos.length === 0 && (
            <p className="text-sm text-center py-6" style={{ color: "var(--text-dim)" }}>{t("addTodo")}</p>
          )}
          {todos.map((td) => (
            <div key={td.id} className={`flex items-center gap-2.5 px-3 py-2 ${R_SM} relative`}
              style={{ background: "var(--surface-2)" }}>
              {editId === td.id ? (
                <>
                  <input value={editText} onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveEdit(td.id)} autoFocus
                    className={`flex-1 px-2 h-8 ${R_SM} text-sm border outline-none`}
                    style={{ background: "var(--surface)", borderColor: "var(--accent)", color: "var(--text)" }} />
                  <button onClick={() => saveEdit(td.id)} className="text-xs font-semibold px-2" style={{ color: "var(--accent)" }}>{t("save")}</button>
                </>
              ) : (
                <>
                  <input type="checkbox" checked={td.done}
                    onChange={() => setTodos(todos.map((x) => x.id === td.id ? { ...x, done: !x.done } : x))}
                    className="w-4 h-4 accent-orange-500" />
                  <span className="flex-1 text-sm" style={{ color: td.done ? "var(--text-dim)" : "var(--text)",
                    textDecoration: td.done ? "line-through" : "none" }}>{td.text}</span>
                  <button onClick={() => setMenuOpen(menuOpen === td.id ? null : td.id)}
                    className="w-6 h-6 grid place-items-center rounded hover:opacity-70" style={{ color: "var(--text-dim)" }}>⋮</button>
                  {menuOpen === td.id && (
                    <div className={`absolute right-2 top-9 z-10 ${R_SM} border shadow-lg overflow-hidden`}
                      style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                      <button onClick={() => { setEditId(td.id); setEditText(td.text); setMenuOpen(null); }}
                        className="block w-full px-4 py-2 text-xs text-left hover:opacity-70" style={{ color: "var(--text)" }}>
                        {t("edit")}
                      </button>
                      <button onClick={() => { setTodos(todos.filter((x) => x.id !== td.id)); setMenuOpen(null); }}
                        className="block w-full px-4 py-2 text-xs text-left hover:opacity-70 text-red-500">
                        {t("delete")}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 10분 플래너 (자동 색칠) */}
      <div className={`${R} border p-5`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h3 className="font-bold mb-3" style={{ color: "var(--text)" }}>🗓 {t("planner10")}</h3>
        <div className="space-y-1">
          {Array.from({ length: 15 }, (_, i) => i + 8).map((h) => (
            <div key={h} className="flex items-center gap-2">
              <span className="mono-time text-xs w-8 text-right" style={{ color: "var(--text-dim)" }}>{h}</span>
              <div className="flex-1 grid grid-cols-6 gap-0.5">
                {Array.from({ length: 6 }).map((_, i) => {
                  const slotKey = `${h}-${i}`;
                  const subjectId = plannerSlots[slotKey];
                  const color = subjectId ? SUBJECTS.find((s) => s.id === subjectId)?.color : null;
                  return (
                    <div key={i} className="h-4 rounded-sm transition-colors"
                      style={{ background: color || "var(--surface-2)", border: "1px solid var(--border)" }} />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        {/* 범례 */}
        <div className="flex flex-wrap gap-2 mt-3">
          {SUBJECTS.map((s) => (
            <div key={s.id} className="flex items-center gap-1">
              <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
              <span className="text-[10px]" style={{ color: "var(--text-dim)" }}>{t(s.id)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
//  통계
// ============================================================
function StatsPanel({ subjectTimes }) {
  const { t } = useApp();
  const total = Object.values(subjectTimes).reduce((a, b) => a + b, 0);
  const maxFocus = Math.max(0, ...Object.values(subjectTimes));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className={`${R} border p-5 text-center`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs mb-1" style={{ color: "var(--text-dim)" }}>{t("totalTime")}</div>
          <div className="mono-time text-2xl font-bold" style={{ color: "var(--accent)" }}>{fmtHMS(total)}</div>
        </div>
        <div className={`${R} border p-5 text-center`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-xs mb-1" style={{ color: "var(--text-dim)" }}>{t("maxFocus")}</div>
          <div className="mono-time text-2xl font-bold" style={{ color: "var(--text)" }}>{fmtHMS(maxFocus)}</div>
        </div>
      </div>
      <div className={`${R} border p-5`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <h3 className="font-bold mb-4 text-sm" style={{ color: "var(--text)" }}>{t("subjectRatio")}</h3>
        <div className="space-y-3">
          {SUBJECTS.map((s) => {
            const sec = subjectTimes[s.id] || 0;
            const pct = total ? (sec / total) * 100 : 0;
            return (
              <div key={s.id}>
                <div className="flex justify-between text-xs mb-1">
                  <span style={{ color: "var(--text)" }}>{t(s.id)}</span>
                  <span className="mono-time" style={{ color: "var(--text-dim)" }}>{fmtHMS(sec)}</span>
                </div>
                <div className="h-2.5 rounded-full overflow-hidden" style={{ background: "var(--surface-2)" }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: s.color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
//  게시판 (Supabase 영구저장 + 권한)
// ============================================================
function BoardPanel({ user, profile }) {
  const { t } = useApp();
  const [posts, setPosts] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(null);
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState("");
  const isAdmin = user?.email === ADMIN_EMAIL;
  const myName = profile?.display_name || user?.user_metadata?.user_name || "익명";

  const load = useCallback(async () => {
    setPosts(await db.fetchPosts());
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const ch = supabase.channel("posts-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, load)
      .subscribe();
    return () => supabase.removeChannel(ch);
  }, [load]);

  const submit = async () => {
    if (!input.trim()) return;
    await db.createPost(user.id, myName, input.trim());
    setInput("");
  };
  const saveEdit = async (id) => {
    await db.updatePost(id, editText);
    setEditId(null); setMenuOpen(null);
  };

  return (
    <div className={`${R} border p-5 max-w-2xl mx-auto`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <h3 className="font-bold mb-3" style={{ color: "var(--text)" }}>💬 {t("boardTitle")}</h3>
      <div className="flex gap-2 mb-4">
        <input value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()} placeholder={t("postPlaceholder")}
          className={`flex-1 px-3 h-10 ${R_SM} text-sm border outline-none`}
          style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }} />
        <button onClick={submit} className={`px-4 h-10 ${R_SM} text-sm font-semibold text-white`}
          style={{ background: "var(--accent)" }}>{t("send")}</button>
      </div>
      <div className="space-y-2">
        {loading && <p className="text-sm text-center py-8" style={{ color: "var(--text-dim)" }}>{t("loading")}</p>}
        {!loading && posts.length === 0 && (
          <p className="text-sm text-center py-8" style={{ color: "var(--text-dim)" }}>{t("noPost")}</p>
        )}
        {posts.map((p) => {
          const canEdit = p.user_id === user.id || isAdmin;
          return (
            <div key={p.id} className={`p-3 ${R_SM} relative`} style={{ background: "var(--surface-2)" }}>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold" style={{ color: "var(--accent)" }}>{p.author_name}</span>
                {p.user_id !== user.id && isAdmin && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: "var(--accent)", color: "#fff" }}>{t("admin")}</span>
                )}
                <span className="text-[10px]" style={{ color: "var(--text-dim)" }}>
                  {new Date(p.created_at).toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                </span>
                {canEdit && (
                  <button onClick={() => setMenuOpen(menuOpen === p.id ? null : p.id)}
                    className="ml-auto w-6 h-6 grid place-items-center rounded hover:opacity-70" style={{ color: "var(--text-dim)" }}>⋮</button>
                )}
                {menuOpen === p.id && (
                  <div className={`absolute right-3 top-9 z-10 ${R_SM} border shadow-lg overflow-hidden`}
                    style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                    <button onClick={() => { setEditId(p.id); setEditText(p.content); setMenuOpen(null); }}
                      className="block w-full px-4 py-2 text-xs text-left hover:opacity-70" style={{ color: "var(--text)" }}>{t("edit")}</button>
                    <button onClick={async () => { await db.deletePost(p.id); setMenuOpen(null); }}
                      className="block w-full px-4 py-2 text-xs text-left hover:opacity-70 text-red-500">{t("delete")}</button>
                  </div>
                )}
              </div>
              {editId === p.id ? (
                <div className="flex gap-2">
                  <input value={editText} onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveEdit(p.id)} autoFocus
                    className={`flex-1 px-2 h-8 ${R_SM} text-sm border outline-none`}
                    style={{ background: "var(--surface)", borderColor: "var(--accent)", color: "var(--text)" }} />
                  <button onClick={() => saveEdit(p.id)} className="text-xs font-semibold px-2" style={{ color: "var(--accent)" }}>{t("save")}</button>
                </div>
              ) : (
                <p className="text-sm" style={{ color: "var(--text)" }}>{p.content}</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================
//  급식
// ============================================================
function MealPanel() {
  const { t } = useApp();
  const [meals, setMeals] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    fetchMeal().then((m) => m.length ? setMeals(m) : setErr(true)).catch(() => setErr(true));
  }, []);
  return (
    <div className={`${R} border p-6 max-w-lg mx-auto`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <h3 className="font-bold mb-4 text-lg" style={{ color: "var(--text)" }}>🍚 {t("mealTitle")}</h3>
      {err && <p className="text-sm" style={{ color: "var(--text-dim)" }}>{t("noMeal")}</p>}
      {!meals && !err && <p className="text-sm animate-pulse" style={{ color: "var(--text-dim)" }}>{t("mealLoading")}</p>}
      {meals && meals.map((m, i) => (
        <div key={i} className="mb-4 last:mb-0">
          <div className="text-sm font-bold mb-2 flex items-center gap-2" style={{ color: "var(--accent)" }}>
            {m.type} {m.cal && <span className="text-xs font-normal" style={{ color: "var(--text-dim)" }}>{m.cal}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {m.menu.map((item, j) => (
              <span key={j} className={`text-xs px-2.5 py-1 ${R_SM}`}
                style={{ background: "var(--surface-2)", color: "var(--text)" }}>{item}</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
//  그룹 탭
// ============================================================
function GroupPanel({ user }) {
  const { t } = useApp();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(false);        // + 버튼 메뉴
  const [modal, setModal] = useState(null);        // "create" | "join" | null
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setGroups(await db.fetchMyGroups(user.id));
    setLoading(false);
  }, [user.id]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="max-w-2xl mx-auto relative">
      {/* 헤더 + 버튼 */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-lg" style={{ color: "var(--text)" }}>👥 {t("myGroups")}</h3>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)}
            className={`w-9 h-9 ${R_SM} grid place-items-center text-white text-xl font-bold transition active:scale-95`}
            style={{ background: "var(--accent)" }}>+</button>
          {menu && (
            <div className={`absolute right-0 top-11 z-20 ${R_SM} border shadow-xl overflow-hidden w-40`}
              style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
              <button onClick={() => { setModal("join"); setMenu(false); setMsg(""); }}
                className="block w-full px-4 py-2.5 text-sm text-left hover:opacity-70" style={{ color: "var(--text)" }}>
                🔑 {t("joinGroup")}
              </button>
              <button onClick={() => { setModal("create"); setMenu(false); setMsg(""); }}
                className="block w-full px-4 py-2.5 text-sm text-left hover:opacity-70 border-t"
                style={{ color: "var(--text)", borderColor: "var(--border)" }}>
                ➕ {t("createGroup")}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 내 그룹 목록 */}
      {loading && <p className="text-sm text-center py-10" style={{ color: "var(--text-dim)" }}>{t("loading")}</p>}
      {!loading && groups.length === 0 && (
        <div className={`${R} border p-10 text-center`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="text-3xl mb-2">🗂</div>
          <p className="text-sm" style={{ color: "var(--text-dim)" }}>{t("noGroup")}</p>
        </div>
      )}
      <div className="space-y-3">
        {groups.map((g) => (
          <GroupCard key={g.id} group={g} user={user} onChange={load} />
        ))}
      </div>

      {/* 모달 */}
      {modal && (
        <GroupModal type={modal} user={user} msg={msg} setMsg={setMsg}
          onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />
      )}
    </div>
  );
}

function GroupCard({ group, user, onChange }) {
  const { t } = useApp();
  const isOwner = group.owner_id === user.id;
  const catMap = { lang: t("catLang"), math: t("catMath"), science: t("catScience"), common: t("catCommon"), etc: t("catEtc") };
  return (
    <div className={`${R} border p-4`} style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            {group.category && (
              <span className="text-xs font-bold" style={{ color: "var(--accent)" }}>{catMap[group.category] || group.category}</span>
            )}
            <span className="font-bold" style={{ color: "var(--text)" }}>{group.name}</span>
          </div>
          <div className="text-xs mt-1.5 space-y-0.5" style={{ color: "var(--text-dim)" }}>
            <div>{t("goalHours")} {group.daily_goal_hours}h · {t("members")} {group.memberCount}/{group.max_members}</div>
            <div className="mono-time">{t("groupCode")}: <span className="font-bold" style={{ color: "var(--text)" }}>{group.code}</span></div>
          </div>
          {group.description && (
            <p className="text-xs mt-2 leading-relaxed" style={{ color: "var(--text-dim)" }}>{group.description}</p>
          )}
        </div>
        <div className="flex flex-col gap-1">
          {isOwner ? (
            <button onClick={async () => { if (confirm(t("deleteGroup") + "?")) { await db.deleteGroup(group.id); onChange(); } }}
              className="text-xs px-2 py-1 rounded text-red-500 hover:opacity-70">{t("deleteGroup")}</button>
          ) : (
            <button onClick={async () => { await db.leaveGroup(user.id, group.id); onChange(); }}
              className="text-xs px-2 py-1 rounded hover:opacity-70" style={{ color: "var(--text-dim)" }}>{t("leaveGroup")}</button>
          )}
        </div>
      </div>
    </div>
  );
}

function GroupModal({ type, user, msg, setMsg, onClose, onDone }) {
  const { t } = useApp();
  const [form, setForm] = useState({
    name: "", category: "", daily_goal_hours: 1, max_members: 10, password: "", description: "", code: "",
  });
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setMsg("");
    if (type === "create") {
      if (!form.name.trim()) { setBusy(false); return; }
      const res = await db.createGroup(user.id, {
        name: form.name, category: form.category || null,
        daily_goal_hours: Number(form.daily_goal_hours) || 1,
        max_members: Number(form.max_members) || 10,
        password: form.password || null, description: form.description || null,
        code: form.code.trim() || null,
      });
      if (res.error) { setMsg(t(res.error) || res.error); setBusy(false); return; }
      onDone();
    } else {
      const res = await db.joinGroupByCode(user.id, joinCode);
      if (res.error) { setMsg(t(res.error) || res.error); setBusy(false); return; }
      onDone();
    }
  };

  const cats = [
    { id: "lang", label: t("catLang") }, { id: "math", label: t("catMath") },
    { id: "science", label: t("catScience") }, { id: "common", label: t("catCommon") }, { id: "etc", label: t("catEtc") },
  ];
  const inputCls = `w-full px-3 h-10 rounded-md text-sm border outline-none`;
  const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,0.5)" }} onClick={onClose}>
      <div className={`${R} border w-full max-w-md max-h-[85vh] overflow-y-auto p-5 fade-up`}
        style={{ background: "var(--surface)", borderColor: "var(--border)" }} onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-lg mb-4" style={{ color: "var(--text)" }}>
          {type === "create" ? `➕ ${t("createGroup")}` : `🔑 ${t("joinGroup")}`}
        </h3>

        {type === "join" ? (
          <div className="space-y-3">
            <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={t("groupCodePh")} maxLength={6}
              className={`${inputCls} mono-time tracking-widest text-center text-lg`} style={inputStyle} />
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("groupName")}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("groupNamePh")} className={inputCls} style={inputStyle} />
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("category")}</label>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {cats.map((c) => (
                  <button key={c.id} onClick={() => setForm({ ...form, category: c.id })}
                    className="px-3 h-8 rounded-md text-xs font-medium border transition"
                    style={form.category === c.id
                      ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                      : { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>
                    {c.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("dailyGoal")}</label>
                <input type="number" min="1" max="24" value={form.daily_goal_hours}
                  onChange={(e) => setForm({ ...form, daily_goal_hours: e.target.value })} className={inputCls} style={inputStyle} />
              </div>
              <div>
                <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("maxMembers")}</label>
                <input type="number" min="2" max="100" value={form.max_members}
                  onChange={(e) => setForm({ ...form, max_members: e.target.value })} className={inputCls} style={inputStyle} />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("groupCode")} {t("optional")}</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="AUTO" maxLength={6} className={`${inputCls} mono-time tracking-widest`} style={inputStyle} />
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("groupPw")} {t("optional")}</label>
              <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={t("groupPwPh")} className={inputCls} style={inputStyle} />
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("groupDesc")} {t("optional")}</label>
              <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={t("groupDescPh")} rows={3}
                className="w-full px-3 py-2 rounded-md text-sm border outline-none resize-none" style={inputStyle} />
            </div>
          </div>
        )}

        {msg && <p className="text-xs text-red-500 mt-3">{msg}</p>}

        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="flex-1 h-10 rounded-md text-sm font-semibold border"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>{t("cancel")}</button>
          <button onClick={submit} disabled={busy} className="flex-1 h-10 rounded-md text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: "var(--accent)" }}>{type === "create" ? t("create") : t("join")}</button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
//  프로필 편집 모달
// ============================================================
function ProfileModal({ user, profile, onClose, onSaved }) {
  const { t } = useApp();
  const [form, setForm] = useState({
    display_name: profile?.display_name || user?.user_metadata?.user_name || "",
    grade: profile?.grade || "",
    age: profile?.age || "",
    student_no: profile?.student_no || "",
    gender: profile?.gender || "",
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const saved = await db.upsertProfile(user.id, form);
    onSaved(saved || form);
  };

  const inputCls = "w-full px-3 h-10 rounded-md text-sm border outline-none";
  const inputStyle = { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" style={{ background: "rgba(0,0,0,0.5)" }} onClick={onClose}>
      <div className={`${R} border w-full max-w-sm p-5 fade-up`}
        style={{ background: "var(--surface)", borderColor: "var(--border)" }} onClick={(e) => e.stopPropagation()}>
        <h3 className="font-bold text-lg mb-1" style={{ color: "var(--text)" }}>👤 {t("editProfile")}</h3>
        <p className="text-xs mb-4" style={{ color: "var(--text-dim)" }}>{t("optional")} — {t("setupProfile")}</p>
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("displayName")}</label>
            <input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              placeholder={t("namePlaceholder")} className={inputCls} style={inputStyle} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("grade")} {t("optional")}</label>
              <div className="flex gap-1 mt-1">
                {["1", "2", "3"].map((g) => (
                  <button key={g} onClick={() => setForm({ ...form, grade: form.grade === g ? "" : g })}
                    className="flex-1 h-10 rounded-md text-sm font-medium border transition"
                    style={form.grade === g
                      ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                      : { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("age")} {t("optional")}</label>
              <input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })}
                className={inputCls} style={inputStyle} />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("studentNo")} {t("optional")}</label>
            <input value={form.student_no} onChange={(e) => setForm({ ...form, student_no: e.target.value })}
              className={inputCls} style={inputStyle} />
          </div>
          <div>
            <label className="text-xs font-semibold" style={{ color: "var(--text-dim)" }}>{t("gender")} {t("optional")}</label>
            <div className="flex gap-1.5 mt-1">
              {[["M", t("genderM")], ["F", t("genderF")], ["N", t("genderN")]].map(([v, label]) => (
                <button key={v} onClick={() => setForm({ ...form, gender: form.gender === v ? "" : v })}
                  className="flex-1 h-10 rounded-md text-xs font-medium border transition"
                  style={form.gender === v
                    ? { background: "var(--accent)", borderColor: "var(--accent)", color: "#fff" }
                    : { background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={onClose} className="flex-1 h-10 rounded-md text-sm font-semibold border"
            style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }}>{t("cancel")}</button>
          <button onClick={save} disabled={busy} className="flex-1 h-10 rounded-md text-sm font-semibold text-white disabled:opacity-50"
            style={{ background: "var(--accent)" }}>{t("save")}</button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
//  AI 튜터 (플로팅)
// ============================================================
function AiTutor({ poseStatus }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const ask = async () => {
    if (!q.trim() || loading) return;
    const userMsg = q.trim();
    setQ(""); setMessages((m) => [...m, { role: "user", text: userMsg }]); setLoading(true);
    try {
      const prompt = `너는 고등학생 전용 친절한 AI 학습 튜터야. 현재 학생 상태는 "${poseStatus}"야.\n질문: ${userMsg}\n\n고등학생이 이해하기 쉽게 핵심 위주로 설명해줘.`;
      const res = await ai.models.generateContent({ model: "gemini-2.0-flash", contents: prompt });
      const text = res.text || res.candidates?.[0]?.content?.parts?.[0]?.text || "응답을 받지 못했어요.";
      setMessages((m) => [...m, { role: "ai", text }]);
    } catch (e) {
      setMessages((m) => [...m, { role: "ai", text: `오류: ${e.message || "API 키를 확인해주세요"}` }]);
    }
    setLoading(false);
  };

  return (
    <>
      <button onClick={() => setOpen((o) => !o)}
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full shadow-lg grid place-items-center text-2xl transition active:scale-90"
        style={{ background: "var(--accent)", boxShadow: "0 8px 24px color-mix(in srgb, var(--accent) 40%, transparent)" }}>
        {open ? "✕" : "🤖"}
      </button>
      {open && (
        <div className={`fixed bottom-24 right-6 z-40 w-[calc(100vw-3rem)] sm:w-96 h-[28rem] ${R} border shadow-2xl flex flex-col fade-up overflow-hidden`}
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="px-4 py-3 border-b flex items-center gap-2" style={{ borderColor: "var(--border)" }}>
            <span className="text-lg">🤖</span>
            <span className="font-bold text-sm" style={{ color: "var(--text)" }}>{t("aiCoach")}</span>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
            {messages.length === 0 && (
              <div className="text-center text-sm py-10" style={{ color: "var(--text-dim)" }}>{t("aiPlaceholder")}</div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 ${R_SM} text-sm whitespace-pre-wrap`}
                  style={m.role === "user" ? { background: "var(--accent)", color: "#fff" } : { background: "var(--surface-2)", color: "var(--text)" }}>
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className={`px-3 py-2 ${R_SM} text-sm animate-pulse`} style={{ background: "var(--surface-2)", color: "var(--text-dim)" }}>{t("aiThinking")}</div>
              </div>
            )}
          </div>
          <div className="p-3 border-t flex gap-2" style={{ borderColor: "var(--border)" }}>
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()}
              placeholder={t("aiPlaceholder")} className={`flex-1 px-3 h-10 ${R_SM} text-sm border outline-none`}
              style={{ background: "var(--surface-2)", borderColor: "var(--border)", color: "var(--text)" }} />
            <button onClick={ask} disabled={loading || !q.trim()} className={`px-4 h-10 ${R_SM} text-sm font-semibold text-white disabled:opacity-40`}
              style={{ background: "var(--accent)" }}>{t("aiAsk")}</button>
          </div>
        </div>
      )}
    </>
  );
}

// ============================================================
//  대시보드
// ============================================================
function Dashboard({ user, profile, setProfile, onSignOut }) {
  const [tab, setTab] = useState("timer");
  const [poseStatus, setPoseStatus] = useState("Normal");
  const [subjectTimes, setSubjectTimes] = useState(Object.fromEntries(SUBJECTS.map((s) => [s.id, 0])));
  const [activeSubject, setActiveSubject] = useState(null);
  const [running, setRunning] = useState(false);
  const [sessionSec, setSessionSec] = useState(0);
  const [todos, setTodos] = useState([]);          // 세션 유지 (로그아웃/창닫기 전까지)
  const [plannerSlots, setPlannerSlots] = useState({}); // { "14-2": "math" }
  const [ranking, setRanking] = useState([]);
  const [showProfile, setShowProfile] = useState(false);

  const myName = profile?.display_name || user?.user_metadata?.user_name || "학생";
  const myTotal = Object.values(subjectTimes).reduce((a, b) => a + b, 0);
  const isAlert = running && (poseStatus === "Drowsy" || poseStatus === "Using_Phone");

  // 플래너 슬롯 색칠
  const fillSlot = useCallback((subjectId) => {
    const now = new Date();
    const h = now.getHours();
    const slot = Math.floor(now.getMinutes() / 10);
    setPlannerSlots((prev) => ({ ...prev, [`${h}-${slot}`]: subjectId }));
  }, []);

  // 실시간 랭킹: 내 세션 업로드 + 전체 구독
  useEffect(() => {
    const push = () => db.upsertSession(user.id, myName, myTotal, running);
    push();
    const iv = setInterval(push, 10000); // 10초마다 동기화
    return () => clearInterval(iv);
  }, [user.id, myName, myTotal, running]);

  useEffect(() => {
    const load = async () => setRanking(await db.fetchRanking());
    load();
    const ch = supabase.channel("rank-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "study_sessions" }, load)
      .subscribe();
    const iv = setInterval(load, 15000);
    return () => { supabase.removeChannel(ch); clearInterval(iv); };
  }, []);

  return (
    <div className={`min-h-screen ${isAlert ? "alert-border" : ""}`} style={{ background: "var(--bg)" }}>
      <Header user={user} profile={profile} onSignOut={onSignOut} onEditProfile={() => setShowProfile(true)} />
      <Tabs active={tab} onChange={setTab} />

      <main className="max-w-7xl mx-auto px-4 py-4">
        {/* 타이머 탭 — PoseCam은 항상 마운트, 다른 탭에서는 숨김 */}
        <div style={{ display: tab === "timer" ? "block" : "none" }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-3">
              <PoseCam onStatus={setPoseStatus} active={running} />
            </div>
            <div className="lg:col-span-6">
              <TimerPanel {...{ subjectTimes, setSubjectTimes, activeSubject, setActiveSubject,
                running, setRunning, sessionSec, setSessionSec, poseStatus, onSlotFill: fillSlot }} />
            </div>
            <div className="lg:col-span-3 h-[600px]">
              <RankingPanel user={user} ranking={ranking} />
            </div>
          </div>
        </div>
        {tab === "planner" && <PlannerPanel todos={todos} setTodos={setTodos} plannerSlots={plannerSlots} />}
        {tab === "stats" && <StatsPanel subjectTimes={subjectTimes} />}
        {tab === "ranking" && <div className="max-w-md mx-auto h-[600px]"><RankingPanel user={user} ranking={ranking} /></div>}
        {tab === "group" && <GroupPanel user={user} />}
        {tab === "board" && <BoardPanel user={user} profile={profile} />}
        {tab === "meal" && <MealPanel />}
      </main>

      <AiTutor poseStatus={poseStatus} />
      {showProfile && (
        <ProfileModal user={user} profile={profile}
          onClose={() => setShowProfile(false)}
          onSaved={(p) => { setProfile(p); setShowProfile(false); }} />
      )}
    </div>
  );
}

// ============================================================
//  로그인
// ============================================================
function LoginScreen() {
  const { t } = useApp();
  const signIn = async () => {
    await supabase.auth.signInWithOAuth({ provider: "github", options: { redirectTo: window.location.origin } });
  };
  return (
    <div className="min-h-screen grid place-items-center px-4" style={{ background: "var(--bg)" }}>
      <div className="text-center max-w-sm fade-up">
        <div className="text-6xl mb-4">🎯</div>
        <h1 className="text-3xl font-bold mb-2" style={{ color: "var(--text)" }}>{t("appName")}</h1>
        <p className="text-sm mb-8 leading-relaxed" style={{ color: "var(--text-dim)" }}>{t("loginDesc")}</p>
        <button onClick={signIn}
          className={`w-full h-12 ${R} font-bold flex items-center justify-center gap-2 transition active:scale-98`}
          style={{ background: "var(--text)", color: "var(--bg)" }}>
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
          </svg>
          {t("login")}
        </button>
      </div>
    </div>
  );
}

// ============================================================
//  루트
// ============================================================
function Root({ __previewUser }) {
  const [user, setUser] = useState(__previewUser || null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(!__previewUser);

  useEffect(() => {
    if (__previewUser) return;
    const init = async () => {
      const hash = window.location.hash;
      if (hash.includes("access_token")) {
        const params = new URLSearchParams(hash.substring(1));
        const at = params.get("access_token"), rt = params.get("refresh_token");
        if (at && rt) {
          const { data } = await supabase.auth.setSession({ access_token: at, refresh_token: rt });
          setUser(data.session?.user ?? null);
          window.history.replaceState(null, "", "/");
        }
      }
      const { data } = await supabase.auth.getSession();
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) setProfile(await db.getProfile(u.id));
      setLoading(false);
    };
    init();
    const { data: listener } = supabase.auth.onAuthStateChange(async (_e, s) => {
      const u = s?.user ?? null;
      setUser(u);
      if (u) setProfile(await db.getProfile(u.id));
      else setProfile(null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); setUser(null); setProfile(null); };

  if (loading) {
    return <div className="min-h-screen grid place-items-center" style={{ background: "var(--bg)" }}>
      <div className="text-2xl animate-pulse">🎯</div>
    </div>;
  }
  return user
    ? <Dashboard user={user} profile={profile} setProfile={setProfile} onSignOut={signOut} />
    : <LoginScreen />;
}

export default function App({ __previewUser }) {
  return <AppProvider><Root __previewUser={__previewUser} /></AppProvider>;
}
