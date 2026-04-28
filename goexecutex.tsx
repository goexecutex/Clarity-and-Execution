import { useState, useEffect, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";

const gStore = {
  async load(k) { try { const r = await window.storage.get(k); return r ? JSON.parse(r.value) : null; } catch { return null; } },
  async save(k, v) { try { await window.storage.set(k, JSON.stringify(v)); } catch {} }
};

const callAI = async (prompt, sys) => {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-sonnet-4-20250514", max_tokens: 1000, system: sys || "You are GoExecuteX's AI coach — warm, direct, zero fluff.", messages: [{ role: "user", content: prompt }] })
    });
    const j = await res.json();
    if (j.error) return `Error: ${j.error.message}`;
    return j.content?.[0]?.text || "No response.";
  } catch(e) { return `Connection error: ${e.message}`; }
};

const mkId = () => Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().split("T")[0];
const fmt = s => { try { return new Date(s + "T12:00:00").toLocaleDateString("en", { month: "short", day: "numeric" }); } catch { return s; } };

/* ── Feature Catalog ── */
const FEATURES = [
  { id: "ai_journal",    label: "AI Journal",          desc: "AI prompts + personal reflections after every entry",   price: 1.99, icon: "✦" },
  { id: "deep_sessions", label: "Deep Sessions",        desc: "12 guided sessions from As Planned, But Alone",        price: 1.49, icon: "🧠" },
  { id: "ai_weekly",     label: "AI Weekly Plan",       desc: "AI-generated execution plan every week",               price: 0.99, icon: "📅" },
  { id: "habits_pro",    label: "Unlimited Habits",     desc: "Track as many habits as you want with full history",   price: 0.99, icon: "🔗" },
  { id: "assignments",   label: "Assignment Tracker",   desc: "Track tasks, deadlines & subjects",                    price: 0.99, icon: "📚" },
  { id: "internships",   label: "Internship Tracker",   desc: "Full application pipeline from wishlist to offer",     price: 0.99, icon: "💼" },
  { id: "creator",       label: "Creator Board",        desc: "Content pipeline from idea to published",              price: 1.49, icon: "🎨" },
  { id: "goals",         label: "Goal Vault",           desc: "Long-term goals with milestones & progress tracking",  price: 0.99, icon: "🎯" },
];

const BUNDLE_THRESHOLD = 5; // if they pick 5+ features, apply bundle discount
const BUNDLE_DISCOUNT = 0.30; // 30% off

const calcPrice = (selected) => {
  const base = FEATURES.filter(f => selected.includes(f.id)).reduce((sum, f) => sum + f.price, 0);
  if (selected.length >= BUNDLE_THRESHOLD) return +(base * (1 - BUNDLE_DISCOUNT)).toFixed(2);
  return +base.toFixed(2);
};

const BLANK = {
  userName: "", activeFeatures: [], // list of purchased feature ids
  journal: [], todayBoard: { intention: "", tasks: [], done: [] },
  habits: [], assignments: [], internships: [],
  goals: [], creator: [],
  weekly: { wins: "", improvements: "", lastWeek: "", nextWeek: "" },
  pomodoroCount: 0, moodLog: []
};

const R = {
  red: "#8B0000", redBg: "#1a0000", redBorder: "#3a0000",
  white: "#FFFFFF", off: "#e8e8e8",
  gray: "#aaa", mid: "#888", deep: "#333",
  bg: "#020202", card: "#0d0d0d", side: "#060606",
  bdr: "#222", bdrMid: "#2e2e2e",
};
const LF = "'Cinzel Decorative', Georgia, serif";
const BF = "'DM Sans', system-ui, sans-serif";

const C = {
  card: { background: R.card, border: `1px solid ${R.bdr}`, borderRadius: 12, padding: 20, marginBottom: 16 },
  inp: { background: "#111", border: `1px solid ${R.bdrMid}`, borderRadius: 8, padding: "10px 14px", color: R.white, fontSize: 14, width: "100%", boxSizing: "border-box", outline: "none", fontFamily: BF },
  page: { padding: "32px 24px", maxWidth: 860, margin: "0 auto" },
  h1: { fontSize: 22, fontWeight: 700, marginBottom: 4, color: R.white, fontFamily: BF },
  sub: { color: R.gray, fontSize: 14, marginBottom: 24, fontFamily: BF },
};

function Btn({ ghost, disabled, onClick, style: sx = {}, children }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{ padding: "9px 16px", borderRadius: 6, cursor: disabled ? "default" : "pointer", fontWeight: 600, fontSize: 13, fontFamily: BF, border: ghost ? `1px solid ${R.deep}` : "none", background: ghost ? "transparent" : (disabled ? R.redBg : R.red), color: ghost ? R.gray : (disabled ? "#3a0000" : R.white), opacity: disabled ? 0.5 : 1, ...sx }}>
      {children}
    </button>
  );
}

const Tag = ({ color = R.red, children }) => (
  <span style={{ display: "inline-block", padding: "3px 10px", borderRadius: 3, fontSize: 11, fontWeight: 600, background: color + "25", color, fontFamily: BF }}>{children}</span>
);

function Ring({ val, label, color }) {
  const r = 36, ci = 2 * Math.PI * r, dash = (val / 100) * ci;
  return (
    <div style={{ textAlign: "center" }}>
      <svg width={88} height={88} viewBox="0 0 90 90">
        <circle cx={45} cy={45} r={r} fill="none" stroke="#1a1a1a" strokeWidth={6} />
        <circle cx={45} cy={45} r={r} fill="none" stroke={color} strokeWidth={6} strokeDasharray={`${dash} ${ci}`} strokeLinecap="round" transform="rotate(-90 45 45)" />
        <text x={45} y={50} textAnchor="middle" fill={R.white} fontSize={15} fontWeight="700">{val}</text>
      </svg>
      <div style={{ fontSize: 11, color: R.gray, marginTop: 4, fontFamily: BF }}>{label}</div>
    </div>
  );
}

function ProGate({ title, sub, onUp }) {
  return (
    <div style={C.page}>
      <div style={C.h1}>{title}</div>
      <div style={C.sub}>{sub}</div>
      <div style={{ ...C.card, textAlign: "center", padding: "52px 24px", border: `1px solid ${R.redBorder}`, background: "#0a0000" }}>
        <div style={{ fontSize: 32, marginBottom: 14 }}>🔒</div>
        <div style={{ fontWeight: 700, fontSize: 17, color: R.white, marginBottom: 10 }}>This is a paid feature</div>
        <div style={{ fontSize: 13, color: R.mid, marginBottom: 28, lineHeight: 1.7 }}>You haven't added this to your plan yet.<br />Go to your plan and add exactly what you need.</div>
        <Btn onClick={onUp} style={{ padding: "13px 36px", fontSize: 14 }}>✦ Manage My Plan →</Btn>
      </div>
    </div>
  );
}

/* ── Plan Builder Modal ── */
function PlanModal({ onClose, onPurchase, currentFeatures = [] }) {
  const [selected, setSelected] = useState([...currentFeatures]);
  const price = calcPrice(selected);
  const isBundle = selected.length >= BUNDLE_THRESHOLD;
  const rawPrice = +FEATURES.filter(f => selected.includes(f.id)).reduce((s, f) => s + f.price, 0).toFixed(2);

  const toggle = (id) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const selectAll = () => setSelected(FEATURES.map(f => f.id));
  const clearAll = () => setSelected([]);

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", zIndex: 999, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" }}>
      <div style={{ background: "#0d0d0d", border: `1px solid ${R.redBorder}`, borderRadius: 16, maxWidth: 520, width: "100%", padding: 28, position: "relative", maxHeight: "90vh", overflowY: "auto" }}>
        <button onClick={onClose} style={{ position: "absolute", top: 14, right: 16, background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 22 }}>×</button>

        <div style={{ fontFamily: LF, fontSize: 18, fontWeight: 900, marginBottom: 4 }}>
          <span style={{ color: R.white }}>Build Your</span> <span style={{ color: R.red }}>Plan</span>
        </div>
        <div style={{ fontSize: 13, color: R.mid, marginBottom: 20 }}>Pick only what you need. Pay only for that.</div>

        {/* Select all / clear */}
        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          <button onClick={selectAll} style={{ fontSize: 12, padding: "5px 14px", background: "transparent", border: `1px solid ${R.deep}`, borderRadius: 6, color: R.gray, cursor: "pointer", fontFamily: BF }}>Select all</button>
          <button onClick={clearAll} style={{ fontSize: 12, padding: "5px 14px", background: "transparent", border: `1px solid ${R.deep}`, borderRadius: 6, color: R.gray, cursor: "pointer", fontFamily: BF }}>Clear</button>
          {isBundle && <span style={{ fontSize: 11, color: "#3a7a5a", padding: "5px 12px", background: "#001a00", border: "1px solid #0a3a0a", borderRadius: 6, fontWeight: 600 }}>🎉 30% bundle discount applied!</span>}
        </div>

        {/* Feature list */}
        <div style={{ marginBottom: 20 }}>
          {FEATURES.map(f => {
            const on = selected.includes(f.id);
            return (
              <div key={f.id} onClick={() => toggle(f.id)} style={{ display: "flex", alignItems: "center", gap: 14, padding: "13px 14px", marginBottom: 8, borderRadius: 10, border: `1.5px solid ${on ? R.red : R.bdr}`, background: on ? R.redBg : "#111", cursor: "pointer", transition: "border-color 0.15s, background 0.15s" }}>
                <div style={{ width: 22, height: 22, borderRadius: 5, border: `1.5px solid ${on ? R.red : R.deep}`, background: on ? R.red : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 12, color: R.white }}>{on && "✓"}</div>
                <div style={{ fontSize: 16, flexShrink: 0 }}>{f.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: R.white, marginBottom: 2 }}>{f.label}</div>
                  <div style={{ fontSize: 12, color: R.mid, lineHeight: 1.4 }}>{f.desc}</div>
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 700, color: on ? R.red : "#444" }}>${f.price}</div>
                  <div style={{ fontSize: 10, color: "#333" }}>/mo</div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Price summary */}
        <div style={{ background: "#0a0000", border: `1px solid ${R.redBorder}`, borderRadius: 10, padding: "16px 18px", marginBottom: 16 }}>
          {isBundle && (
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 13, color: R.mid }}>Subtotal ({selected.length} features)</span>
              <span style={{ fontSize: 13, color: "#555", textDecoration: "line-through" }}>${rawPrice}/mo</span>
            </div>
          )}
          {isBundle && (
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
              <span style={{ fontSize: 13, color: "#3a7a5a" }}>Bundle discount (30%)</span>
              <span style={{ fontSize: 13, color: "#3a7a5a" }}>-${(rawPrice - price).toFixed(2)}/mo</span>
            </div>
          )}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 15, fontWeight: 700, color: R.white }}>Total</span>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: 22, fontWeight: 900, color: selected.length > 0 ? R.red : "#333" }}>${price > 0 ? price : "0.00"}</span>
              <span style={{ fontSize: 13, color: R.mid }}>/month</span>
            </div>
          </div>
          {selected.length === 0 && <div style={{ fontSize: 12, color: "#333", marginTop: 4 }}>Select at least one feature to continue</div>}
        </div>

        <Btn onClick={() => selected.length > 0 && onPurchase(selected)} disabled={selected.length === 0} style={{ width: "100%", padding: 14, fontSize: 14 }}>
          {selected.length === 0 ? "Select features to continue" : `✦ Subscribe for $${price}/month →`}
        </Btn>
        <div style={{ fontSize: 11, color: "#333", textAlign: "center", marginTop: 10 }}>Secure payment via Stripe · Cancel or change anytime</div>
      </div>
    </div>
  );
}

const NAV = [
  { id: "dash", label: "Dashboard" }, { id: "journal", label: "Reset Journal" },
  { id: "today", label: "Today Board" }, { id: "focus", label: "Focus Studio" },
  { id: "assign", label: "Assignment Tracker" }, { id: "habits", label: "Habit Tracker" },
  { id: "intern", label: "Internship Tracker" }, { id: "weekly", label: "Weekly Reset" },
  { id: "creator", label: "Creator Board" }, { id: "goals", label: "Goal Vault" },
  { id: "settings", label: "Settings" },
];

const DEEP = [
  { id: "honest", title: "Right Now, Be Honest", sub: "Stop pretending you're fine.", color: "#c0392b", prompts: ["What am I feeling right now?", "What is actually bothering me?", "When did I start feeling like this?", "What am I trying to ignore?"] },
  { id: "name", title: "Name It Properly", sub: "You can't fix what you won't face.", color: "#b8860b", prompts: ["Am I lonely or just disconnected?", "Am I tired or just avoiding things?", "What truth am I avoiding?"] },
  { id: "planned", title: "As Planned... But Alone", sub: "You got what you wanted. So why does it feel like this?", color: "#b22222", prompts: ["What did I once dream about that I have now?", "Why doesn't it feel how I expected?", "What am I still proud of?"] },
  { id: "unsaid", title: "The Part I Don't Say Out Loud", sub: "The thoughts you carry alone.", color: "#888", prompts: ["What am I overthinking?", "What is one small action I can take today?", "What's stopping me?"] },
  { id: "alone", title: "The Alone Phase", sub: "Maybe it has a purpose you can't see yet.", color: "#5a5a9a", prompts: ["What is this phase teaching me?", "Who am I becoming?", "What if this phase has a purpose?"] },
  { id: "miss", title: "People I Miss", sub: "The ones you never fully said goodbye to.", color: "#3a7a5a", prompts: ["Who do I miss the most?", "What do I wish I could say?", "What kind of love do I want?"] },
  { id: "soft", title: "Soft Reset", sub: "Did you actually take care of yourself today?", color: "#2a5a7a", prompts: ["Did I eat properly today?", "Did I move my body?", "Did I reset or just scroll?", "One small win today:"] },
  { id: "letter", title: "Letter to Yourself", sub: "What would you tell the version of you from 3 years ago?", color: "#b22222", prompts: ["Write a letter to the version of you from 3 years ago."] },
  { id: "becoming", title: "The Version I'm Becoming", sub: "You're not done. Not even close.", color: "#8B0000", prompts: ["Who are you building yourself into?"] },
  { id: "grateful", title: "Things I'm Grateful For", sub: "The ones you felt but never said out loud.", color: "#3a7a5a", prompts: ["Write everything you're grateful for that you've never actually said out loud."] },
  { id: "milestone", title: "A Milestone Worth Remembering", sub: "You did it. Alone. And that counts.", color: "#b8860b", prompts: ["The date + occasion + city:", "What did I actually do today?", "What moment made me feel something real?", "Who did I wish was here?", "What did I prove to myself today?"] },
  { id: "free", title: "You Don't Have to Make Sense Here", sub: "No rules. No judgment. Just write.", color: "#666", prompts: [] },
];

const MOODS = [
  { label: "Overwhelmed", idx: 0, color: "#c0392b" }, { label: "Numb", idx: 1, color: "#666" },
  { label: "Low", idx: 2, color: "#b8860b" }, { label: "Okay", idx: 3, color: "#777" },
  { label: "Clear", idx: 4, color: "#3a7a5a" }, { label: "Focused", idx: 5, color: "#8B0000" },
];

const has = (appState, feature) => (appState.activeFeatures || []).includes(feature);

// ── ONBOARDING ──────────────────────────────────────────────────────────────
function Onboarding({ onFinish }) {
  const [name, setName] = useState("");
  const [step, setStep] = useState(0);
  const lines = ["Life looks right...", "but something feels off.", "You have plans.", "Now let's execute them."];
  useEffect(() => {
    if (step < lines.length) { const t = setTimeout(() => setStep(s => s + 1), 900); return () => clearTimeout(t); }
  }, [step]);
  return (
    <div style={{ minHeight: "100vh", background: R.bg, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: BF, padding: 24 }}>
      <div style={{ fontFamily: LF, fontSize: 28, fontWeight: 900, letterSpacing: 2, marginBottom: 56, textAlign: "center" }}>
        <span style={{ color: R.white }}>GoExecute</span><span style={{ color: R.red }}>X</span>
      </div>
      <div style={{ minHeight: 140, marginBottom: 52, textAlign: "center" }}>
        {lines.map((line, i) => (
          <div key={i} style={{ fontSize: i < 2 ? 20 : 17, fontStyle: i < 2 ? "italic" : "normal", color: i < 2 ? R.gray : R.white, fontWeight: i >= 2 ? 600 : 400, marginBottom: 12, opacity: step > i ? 1 : 0, transform: step > i ? "translateY(0)" : "translateY(12px)", transition: "opacity 0.7s ease, transform 0.7s ease" }}>{line}</div>
        ))}
      </div>
      {step >= lines.length && (
        <div style={{ width: "100%", maxWidth: 340, textAlign: "center" }}>
          <div style={{ fontSize: 15, color: R.mid, marginBottom: 16 }}>What's your name?</div>
          <input autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === "Enter" && name.trim() && onFinish(name.trim())} placeholder="Your name..." style={{ ...C.inp, textAlign: "center", fontSize: 17, padding: "14px", marginBottom: 12 }} />
          <Btn onClick={() => name.trim() && onFinish(name.trim())} disabled={!name.trim()} style={{ width: "100%", padding: 14, fontSize: 15 }}>Let's go →</Btn>
          <div style={{ fontSize: 11, color: "#333", marginTop: 10 }}>Stays on your device only.</div>
        </div>
      )}
    </div>
  );
}

// ── APP ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dash");
  const [sideOpen, setSideOpen] = useState(true);
  const [appState, setAppState] = useState(BLANK);
  const [loaded, setLoaded] = useState(false);
  const [planModal, setPlanModal] = useState(false);

  useEffect(() => {
    const link = document.createElement("link");
    link.href = "https://fonts.googleapis.com/css2?family=Cinzel+Decorative:wght@700;900&family=DM+Sans:wght@400;500;600;700&display=swap";
    link.rel = "stylesheet"; document.head.appendChild(link);
  }, []);

  useEffect(() => {
    gStore.load("gex-v8").then(saved => {
      if (saved) setAppState(p => ({ ...BLANK, ...saved }));
      setLoaded(true);
    });
  }, []);

  useEffect(() => { if (loaded) gStore.save("gex-v8", appState); }, [appState, loaded]);

  const set = (key, val) => setAppState(p => ({ ...p, [key]: typeof val === "function" ? val(p[key]) : val }));

  if (!loaded) return <div style={{ background: R.bg, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: R.gray, fontFamily: BF }}>Loading...</div>;
  if (!appState.userName) return <Onboarding onFinish={name => set("userName", name)} />;

  const cScore = Math.min(100, appState.journal.length * 8 + appState.moodLog.filter(m => m.idx >= 3).length * 3);
  const eScore = Math.min(100, (appState.todayBoard.done?.length || 0) * 6 + appState.habits.reduce((a, h) => a + Math.min(h.streak || 0, 5), 0) * 2 + appState.assignments.filter(a => a.status === "done").length * 5);
  const gex = Math.round((cScore + eScore) / 2);
  const up = () => setPlanModal(true);
  const shared = { appState, set, cScore, eScore, gex, up };

  const PAGES = { dash: DashPage, journal: JournalPage, today: TodayPage, focus: FocusPage, assign: AssignPage, habits: HabitsPage, intern: InternPage, weekly: WeeklyPage, creator: CreatorPage, goals: GoalsPage, settings: SettingsPage };
  const Active = PAGES[page] || DashPage;

  const activeCount = (appState.activeFeatures || []).length;
  const monthlyTotal = calcPrice(appState.activeFeatures || []);

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: R.bg, color: R.white, fontFamily: BF }}>
      {planModal && (
        <PlanModal
          currentFeatures={appState.activeFeatures || []}
          onClose={() => setPlanModal(false)}
          onPurchase={features => {
            /* Replace with: window.location.href = `https://buy.stripe.com/your_link`; */
            alert(`In your live app this opens Stripe checkout.\n\nActivating ${features.length} features for demo: $${calcPrice(features)}/mo`);
            set("activeFeatures", features);
            setPlanModal(false);
          }}
        />
      )}
      <aside style={{ width: sideOpen ? 220 : 52, background: R.side, borderRight: `1px solid ${R.bdr}`, display: "flex", flexDirection: "column", position: "fixed", top: 0, left: 0, height: "100vh", zIndex: 100, transition: "width 0.2s", overflow: "hidden" }}>
        <div style={{ padding: sideOpen ? "22px 18px 18px" : "18px 10px", borderBottom: `1px solid ${R.bdr}`, whiteSpace: "nowrap" }}>
          {sideOpen
            ? <><div style={{ fontFamily: LF, fontWeight: 900, fontSize: 16, letterSpacing: 1 }}><span style={{ color: R.white }}>GoExecute</span><span style={{ color: R.red }}>X</span></div><div style={{ fontSize: 11, color: "#666", marginTop: 6 }}>GET CLEAR · THEN EXECUTE</div></>
            : <div style={{ fontFamily: LF, fontWeight: 900, fontSize: 18 }}><span style={{ color: R.white }}>G</span><span style={{ color: R.red }}>X</span></div>
          }
        </div>
        <nav style={{ flex: 1, overflowY: "auto", padding: "8px 0" }}>
          {NAV.map(n => (
            <button key={n.id} onClick={() => setPage(n.id)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: sideOpen ? "10px 18px" : "10px 0", justifyContent: sideOpen ? "flex-start" : "center", background: page === n.id ? R.redBg : "transparent", color: page === n.id ? R.white : "#707070", border: "none", borderLeft: page === n.id ? `2px solid ${R.red}` : "2px solid transparent", cursor: "pointer", fontSize: 13, fontWeight: page === n.id ? 600 : 400, whiteSpace: "nowrap", fontFamily: BF }}>
              {sideOpen ? n.label : n.label[0]}
            </button>
          ))}
        </nav>
        {sideOpen && (
          <div style={{ padding: "12px 14px", borderTop: `1px solid ${R.bdr}` }}>
            {activeCount > 0
              ? <button onClick={up} style={{ width: "100%", padding: 10, background: R.redBg, border: `1px solid ${R.redBorder}`, borderRadius: 8, color: R.red, fontWeight: 700, fontSize: 11, cursor: "pointer", fontFamily: BF, textAlign: "left" }}>
                  <div>✦ {activeCount} feature{activeCount > 1 ? "s" : ""} active</div>
                  <div style={{ fontSize: 10, color: "#4a0000", marginTop: 2 }}>${monthlyTotal}/mo · Manage plan</div>
                </button>
              : <button onClick={up} style={{ width: "100%", padding: 10, background: R.redBg, border: `1px solid ${R.redBorder}`, borderRadius: 8, color: R.red, fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: BF }}>✦ Build Your Plan</button>
            }
          </div>
        )}
        <button onClick={() => setSideOpen(o => !o)} style={{ padding: 13, background: "transparent", border: "none", color: "#444", cursor: "pointer", fontSize: 11 }}>
          {sideOpen ? "◀ collapse" : "▶"}
        </button>
      </aside>
      <main style={{ marginLeft: sideOpen ? 220 : 52, flex: 1, minHeight: "100vh", transition: "margin-left 0.2s" }}>
        <Active {...shared} />
      </main>
    </div>
  );
}

// ── DASHBOARD ───────────────────────────────────────────────────────────────
function DashPage({ appState, gex, cScore, eScore, up }) {
  const mData = appState.moodLog.slice(-14).map((m, i) => ({ d: i + 1, v: m.idx }));
  const hData = appState.habits.slice(0, 6).map(h => ({ n: h.name?.slice(0, 10), s: h.streak || 0 }));
  const phrase = gex < 20 ? "The journey begins." : gex < 40 ? "Building awareness." : gex < 60 ? "Finding your rhythm." : gex < 80 ? "Locked in." : "Elite execution.";
  const activeCount = (appState.activeFeatures || []).length;
  return (
    <div style={C.page}>
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontFamily: LF, fontSize: 22, fontWeight: 900, color: R.white, letterSpacing: 1 }}>GoExecute<span style={{ color: R.red }}>X</span></div>
        <div style={{ fontSize: 14, color: R.mid, marginTop: 6 }}>
          Welcome back, {appState.userName}.
          {activeCount > 0 && <span style={{ color: R.red, fontSize: 11, marginLeft: 8, fontWeight: 700 }}>✦ {activeCount} features active</span>}
        </div>
      </div>

      <div style={{ ...C.card, background: "#0a0000", border: `1px solid ${R.redBorder}`, marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-around", flexWrap: "wrap", gap: 24, padding: "16px 0" }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 72, fontWeight: 900, color: R.red, lineHeight: 1 }}>{gex}</div>
            <div style={{ fontSize: 10, color: R.red, fontWeight: 700, letterSpacing: 2, marginTop: 8 }}>GOEXECUTEX SCORE</div>
            <div style={{ fontSize: 13, color: R.gray, marginTop: 8, fontStyle: "italic" }}>{phrase}</div>
          </div>
          <Ring val={cScore} label="CLARITY" color="#3a7a5a" />
          <Ring val={eScore} label="EXECUTION" color={R.red} />
        </div>
      </div>

      {activeCount === 0 && (
        <div style={{ ...C.card, background: R.redBg, border: `1px solid ${R.redBorder}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: R.white, marginBottom: 4 }}>Build your plan</div>
              <div style={{ fontSize: 13, color: R.mid }}>Pick only the features you need. Pay only for those.</div>
            </div>
            <Btn onClick={up} style={{ flexShrink: 0 }}>✦ Build My Plan →</Btn>
          </div>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={C.card}>
          <div style={{ fontSize: 10, color: R.mid, fontWeight: 700, letterSpacing: 1.5, marginBottom: 16 }}>QUICK STATS</div>
          {[["Journal Entries", appState.journal.length], ["Active Habits", appState.habits.length], ["Open Tasks", appState.assignments.filter(a => a.status !== "done").length], ["Goals", appState.goals.length], ["Focus Sessions", appState.pomodoroCount], ["Applications", appState.internships.length]].map(([lbl, num]) => (
            <div key={lbl} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: `1px solid ${R.bdr}` }}>
              <span style={{ color: R.mid, fontSize: 13 }}>{lbl}</span>
              <span style={{ fontWeight: 700, color: num > 0 ? R.white : "#333", fontSize: 13 }}>{num}</span>
            </div>
          ))}
        </div>
        <div style={C.card}>
          <div style={{ fontSize: 10, color: R.mid, fontWeight: 700, letterSpacing: 1.5, marginBottom: 16 }}>MOOD TREND</div>
          {mData.length > 0 ? (
            <ResponsiveContainer width="100%" height={175}>
              <LineChart data={mData}>
                <XAxis dataKey="d" tick={{ fill: "#555", fontSize: 10 }} />
                <YAxis domain={[0, 5]} tick={{ fill: "#555", fontSize: 10 }} />
                <Tooltip contentStyle={{ background: "#0d0d0d", border: `1px solid ${R.bdr}`, borderRadius: 6, fontSize: 12 }} formatter={v => [`Mood: ${v}`]} />
                <Line type="monotone" dataKey="v" stroke={R.red} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : <div style={{ color: "#444", fontSize: 13, textAlign: "center", paddingTop: 60 }}>Start journaling to see your mood trend</div>}
        </div>
      </div>
      {hData.length > 0 && <div style={C.card}><div style={{ fontSize: 10, color: R.mid, fontWeight: 700, letterSpacing: 1.5, marginBottom: 16 }}>HABIT STREAKS</div><ResponsiveContainer width="100%" height={110}><BarChart data={hData}><XAxis dataKey="n" tick={{ fill: "#555", fontSize: 11 }} /><YAxis tick={{ fill: "#555", fontSize: 11 }} /><Tooltip contentStyle={{ background: "#0d0d0d", border: `1px solid ${R.bdr}`, borderRadius: 6 }} /><Bar dataKey="s" fill={R.red} radius={[3, 3, 0, 0]} /></BarChart></ResponsiveContainer></div>}
      {appState.todayBoard?.intention && <div style={{ ...C.card, background: "#0a0000", borderColor: R.redBorder }}><div style={{ fontSize: 10, color: R.red, fontWeight: 700, letterSpacing: 1.5, marginBottom: 10 }}>TODAY'S INTENTION</div><div style={{ fontSize: 15, fontStyle: "italic", color: R.off }}>"{appState.todayBoard.intention}"</div></div>}
    </div>
  );
}

// ── RESET JOURNAL ────────────────────────────────────────────────────────────
function JournalPage({ appState, set, up }) {
  const [tab, setTab] = useState("free");
  const [mood, setMood] = useState(null);
  const [text, setText] = useState("");
  const [aiText, setAiText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [activeSection, setActiveSection] = useState(null);
  const [answers, setAnswers] = useState({});
  const [saved, setSaved] = useState("");

  const fetchPrompts = async () => {
    if (!mood) { setErr("Select a mood first."); return; }
    if (!has(appState, "ai_journal")) { up(); return; }
    setBusy(true); setErr(""); setAiText("");
    const r = await callAI(`User mood: "${mood.label}". Give exactly 3 numbered journaling prompts. Warm, honest, max 15 words each.`);
    if (r.startsWith("Error:") || r.startsWith("Connection")) setErr(r); else setAiText(r);
    setBusy(false);
  };

  const saveFree = async () => {
    if (!text.trim() || !mood) return;
    setBusy(true);
    let reflection = "";
    if (has(appState, "ai_journal")) reflection = await callAI(`Entry: "${text}"\n\nWrite 2 sentences: validate their feeling, then one gentle insight. Real, not preachy.`);
    set("journal", prev => [{ id: mkId(), date: today(), type: "free", mood: mood.label, moodIdx: mood.idx, text, reflection, section: "Free Write", color: mood.color }, ...prev]);
    set("moodLog", prev => [...prev, { date: today(), idx: mood.idx }]);
    setText(""); setMood(null); setAiText(""); setErr(""); setBusy(false);
  };

  const saveGuided = async (sec) => {
    const entries = Object.entries(answers).filter(([, v]) => v.trim());
    if (!entries.length) return;
    setBusy(true);
    const combined = entries.map(([k, v]) => `${k}: ${v}`).join("\n");
    const reflection = has(appState, "ai_journal") ? await callAI(`Section: "${sec.title}"\n${combined}\n\nWrite 2 sentences: validate + one honest insight.`) : "";
    set("journal", prev => [{ id: mkId(), date: today(), type: "guided", section: sec.title, color: sec.color, text: combined, reflection, moodIdx: mood?.idx ?? 3 }, ...prev]);
    set("moodLog", prev => [...prev, { date: today(), idx: mood?.idx ?? 3 }]);
    setAnswers({}); setSaved("Saved. You showed up for yourself."); setBusy(false);
    setTimeout(() => setSaved(""), 2500);
  };

  return (
    <div style={C.page}>
      <div style={C.h1}>Reset Journal</div>
      <div style={C.sub}>Get out of your head. Process. Gain clarity.</div>
      <div style={{ display: "flex", gap: 2, marginBottom: 24, borderBottom: `1px solid ${R.bdr}` }}>
        {[["free", "✦ Free Write"], ["guided", `◈ Deep Sessions${!has(appState,"deep_sessions")?" 🔒":""}`], ["past", `◻ Past (${appState.journal.length})`]].map(([id, lbl]) => (
          <button key={id} onClick={() => setTab(id)} style={{ padding: "10px 16px", background: "transparent", border: "none", borderBottom: tab === id ? `2px solid ${R.red}` : "2px solid transparent", color: tab === id ? R.white : R.gray, cursor: "pointer", fontSize: 13, fontFamily: BF, fontWeight: tab === id ? 600 : 400, marginBottom: -1 }}>{lbl}</button>
        ))}
      </div>

      {tab === "free" && (
        <div style={C.card}>
          <div style={{ fontSize: 11, color: R.mid, fontWeight: 600, letterSpacing: 1, marginBottom: 14 }}>HOW ARE YOU FEELING RIGHT NOW?</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
            {MOODS.map(m => <button key={m.idx} onClick={() => { setMood(m); setErr(""); }} style={{ padding: "7px 16px", borderRadius: 6, fontSize: 13, fontFamily: BF, fontWeight: 500, border: `1px solid ${mood?.idx === m.idx ? m.color : R.deep}`, background: mood?.idx === m.idx ? m.color + "20" : "transparent", color: mood?.idx === m.idx ? m.color : R.mid, cursor: "pointer" }}>{m.label}</button>)}
          </div>
          <div style={{ marginBottom: 14 }}>
            <Btn onClick={fetchPrompts} disabled={busy}>{!has(appState, "ai_journal") ? "🔒 AI Prompts — add to plan" : busy ? "Thinking..." : "✦ Get AI Prompts"}</Btn>
          </div>
          {err && <div style={{ background: "#1a0000", border: `1px solid ${R.redBorder}`, borderRadius: 6, padding: 12, marginBottom: 12, fontSize: 13, color: "#f87171" }}>{err}</div>}
          {aiText && <div style={{ background: "#0a0000", borderLeft: `3px solid ${R.red}`, borderRadius: 6, padding: 14, marginBottom: 14, fontSize: 13, color: R.off, lineHeight: 1.9, whiteSpace: "pre-wrap" }}>{aiText}</div>}
          <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Write freely... no rules, no judgment. Just you." style={{ ...C.inp, height: 180, resize: "vertical", lineHeight: 1.7 }} />
          <div style={{ marginTop: 12, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 12 }}>
            {!has(appState, "ai_journal") && text.trim() && <span style={{ fontSize: 12, color: R.mid }}>Saving without AI · <button onClick={up} style={{ background: "none", border: "none", color: R.red, cursor: "pointer", fontSize: 12, fontFamily: BF }}>Add AI Reflection to plan</button></span>}
            <Btn onClick={saveFree} disabled={!text.trim() || !mood || busy}>{busy ? "Saving..." : "Save →"}</Btn>
          </div>
        </div>
      )}

      {tab === "guided" && (
        !has(appState, "deep_sessions")
          ? <div style={C.card}>
              <div style={{ textAlign: "center", padding: "40px 20px" }}>
                <div style={{ fontSize: 28, marginBottom: 14 }}>🔒</div>
                <div style={{ fontWeight: 700, fontSize: 16, color: R.white, marginBottom: 10 }}>Deep Sessions</div>
                <div style={{ fontSize: 13, color: R.mid, marginBottom: 6, lineHeight: 1.7 }}>12 guided sessions from "As Planned, But Alone."</div>
                <div style={{ fontSize: 13, color: R.red, fontWeight: 600, marginBottom: 24 }}>$1.49/month — add to your plan</div>
                <Btn onClick={up} style={{ padding: "13px 36px", fontSize: 14 }}>✦ Add to My Plan →</Btn>
              </div>
            </div>
          : !activeSection
            ? <div>
                <div style={{ fontSize: 13, color: R.gray, marginBottom: 18, borderLeft: `2px solid ${R.red}`, paddingLeft: 14, lineHeight: 1.7, fontStyle: "italic" }}>12 sessions for when you're holding too much inside. Pick the one that hits.</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(195px, 1fr))", gap: 10 }}>
                  {DEEP.map(sec => (
                    <button key={sec.id} onClick={() => { setActiveSection(sec); setAnswers({}); setErr(""); }} style={{ background: R.card, border: `1px solid ${R.bdr}`, borderLeft: `3px solid ${sec.color}`, borderRadius: 8, padding: 16, textAlign: "left", cursor: "pointer" }}>
                      <div style={{ fontWeight: 700, fontSize: 13, color: R.white, marginBottom: 6 }}>{sec.title}</div>
                      <div style={{ fontSize: 12, color: sec.color, fontStyle: "italic", lineHeight: 1.5 }}>{sec.sub}</div>
                    </button>
                  ))}
                </div>
              </div>
            : <div style={C.card}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
                  <button onClick={() => setActiveSection(null)} style={{ background: "none", border: `1px solid ${R.deep}`, borderRadius: 4, color: R.gray, cursor: "pointer", fontSize: 12, padding: "4px 10px", fontFamily: BF }}>← back</button>
                  <div><div style={{ fontWeight: 700, fontSize: 16, color: activeSection.color }}>{activeSection.title}</div><div style={{ fontSize: 12, color: R.mid, marginTop: 3, fontStyle: "italic" }}>{activeSection.sub}</div></div>
                </div>
                {activeSection.prompts.length > 0
                  ? activeSection.prompts.map((p, i) => (
                      <div key={i} style={{ marginBottom: 18 }}>
                        <div style={{ fontSize: 13, color: activeSection.color, marginBottom: 8, fontStyle: "italic" }}>{p}</div>
                        <textarea value={answers[p] || ""} onChange={e => setAnswers(prev => ({ ...prev, [p]: e.target.value }))} placeholder="Write here..." style={{ ...C.inp, height: 80, resize: "none", lineHeight: 1.6 }} />
                      </div>
                    ))
                  : <textarea value={answers["free"] || ""} onChange={e => setAnswers({ free: e.target.value })} placeholder="Write anything." style={{ ...C.inp, height: 200, resize: "vertical", lineHeight: 1.7 }} />
                }
                {saved && <div style={{ background: "#001a00", border: "1px solid #0a3a0a", borderRadius: 6, padding: 12, marginBottom: 12, fontSize: 13, color: "#4a9a4a", textAlign: "center", fontStyle: "italic" }}>{saved}</div>}
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
                  <Btn onClick={() => saveGuided(activeSection)} disabled={busy || !Object.values(answers).some(v => v.trim())}>{busy ? "Saving..." : "Save + Reflect →"}</Btn>
                </div>
              </div>
      )}

      {tab === "past" && (
        appState.journal.length === 0
          ? <div style={{ ...C.card, textAlign: "center", color: "#444", padding: 56 }}>No entries yet. Start writing.</div>
          : appState.journal.map(e => (
              <div key={e.id} style={{ ...C.card, borderLeft: `3px solid ${e.color || R.red}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <Tag color={e.color || R.red}>{e.section || e.mood}</Tag>
                  <span style={{ fontSize: 11, color: "#444" }}>{fmt(e.date)}</span>
                </div>
                <div style={{ fontSize: 13, color: "#999", lineHeight: 1.8, marginBottom: e.reflection ? 14 : 0, whiteSpace: "pre-wrap" }}>{e.text}</div>
                {e.reflection && <div style={{ background: "#0a0000", borderRadius: 6, padding: 14, fontSize: 13, color: R.off, lineHeight: 1.8, borderLeft: `2px solid ${R.red}` }}><div style={{ fontSize: 9, color: R.red, fontWeight: 700, letterSpacing: 1.5, marginBottom: 8 }}>AI REFLECTION</div>{e.reflection}</div>}
              </div>
            ))
      )}
    </div>
  );
}

// ── TODAY BOARD ──────────────────────────────────────────────────────────────
function TodayPage({ appState, set }) {
  const [inp, setInp] = useState("");
  const bd = appState.todayBoard;
  const setBd = v => set("todayBoard", v);
  const add = () => { if (!inp.trim()) return; setBd({ ...bd, tasks: [...(bd.tasks || []), { id: mkId(), text: inp }] }); setInp(""); };
  const tog = id => { const done = bd.done || []; setBd({ ...bd, done: done.includes(id) ? done.filter(x => x !== id) : [...done, id] }); };
  return (
    <div style={C.page}>
      <div style={C.h1}>Today Board</div>
      <div style={C.sub}>Set your intention. Win the day.</div>
      <div style={C.card}>
        <div style={{ fontSize: 11, color: R.mid, fontWeight: 600, letterSpacing: 1, marginBottom: 12 }}>TODAY'S INTENTION</div>
        <input value={bd.intention || ""} onChange={e => setBd({ ...bd, intention: e.target.value })} placeholder="What does winning today look like for you?" style={{ ...C.inp, fontSize: 15 }} />
      </div>
      <div style={C.card}>
        <div style={{ fontSize: 11, color: R.mid, fontWeight: 600, letterSpacing: 1, marginBottom: 14 }}>TASKS</div>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <input value={inp} onChange={e => setInp(e.target.value)} onKeyDown={e => e.key === "Enter" && add()} placeholder="Add a task..." style={{ ...C.inp, flex: 1 }} />
          <Btn onClick={add}>Add</Btn>
        </div>
        {!(bd.tasks || []).length ? <div style={{ color: "#444", textAlign: "center", padding: 28, fontSize: 13 }}>No tasks yet</div> :
          (bd.tasks || []).map(task => {
            const done = (bd.done || []).includes(task.id);
            return (
              <div key={task.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 0", borderBottom: `1px solid ${R.bdr}` }}>
                <button onClick={() => tog(task.id)} style={{ width: 22, height: 22, borderRadius: 4, border: `1px solid ${done ? R.red : R.deep}`, background: done ? R.red : "transparent", cursor: "pointer", color: R.white, fontSize: 11, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{done && "✓"}</button>
                <span style={{ flex: 1, fontSize: 14, color: done ? "#444" : R.off, textDecoration: done ? "line-through" : "none" }}>{task.text}</span>
                <button onClick={() => setBd({ ...bd, tasks: bd.tasks.filter(x => x.id !== task.id), done: (bd.done || []).filter(x => x !== task.id) })} style={{ background: "none", border: "none", color: "#333", cursor: "pointer", fontSize: 18 }}>×</button>
              </div>
            );
          })}
        {(bd.tasks || []).length > 0 && <div style={{ marginTop: 10, fontSize: 12, color: R.mid }}>{(bd.done || []).length}/{bd.tasks.length} completed</div>}
      </div>
    </div>
  );
}

// ── FOCUS STUDIO ─────────────────────────────────────────────────────────────
function FocusPage({ appState, set }) {
  const [mins, setMins] = useState(25);
  const [secs, setSecs] = useState(0);
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState("work");
  const [note, setNote] = useState("");
  const tRef = useRef(null);
  const mR = useRef(25), sR = useRef(0), phR = useRef("work");
  useEffect(() => {
    if (running) {
      tRef.current = setInterval(() => {
        sR.current -= 1;
        if (sR.current < 0) { mR.current -= 1; sR.current = 59; }
        if (mR.current < 0) {
          clearInterval(tRef.current); setRunning(false);
          if (phR.current === "work") { set("pomodoroCount", p => (p || 0) + 1); phR.current = "break"; setPhase("break"); mR.current = 5; sR.current = 0; setMins(5); setSecs(0); }
          else { phR.current = "work"; setPhase("work"); mR.current = 25; sR.current = 0; setMins(25); setSecs(0); }
          return;
        }
        setMins(mR.current); setSecs(sR.current);
      }, 1000);
    } else clearInterval(tRef.current);
    return () => clearInterval(tRef.current);
  }, [running]);
  useEffect(() => { phR.current = phase; }, [phase]);
  const total = phase === "work" ? 1500 : 300;
  const pct = (total - (mins * 60 + secs)) / total * 100;
  return (
    <div style={C.page}>
      <div style={C.h1}>Focus Studio</div>
      <div style={C.sub}>Deep work. No distractions. Pure execution.</div>
      <div style={{ ...C.card, textAlign: "center", padding: "44px 20px" }}>
        <div style={{ fontSize: 11, color: phase === "work" ? R.red : "#3a7a5a", fontWeight: 700, letterSpacing: 2, marginBottom: 28 }}>{phase === "work" ? "FOCUS SESSION" : "BREAK TIME"}</div>
        <div style={{ position: "relative", display: "inline-block", marginBottom: 32 }}>
          <svg width={200} height={200} viewBox="0 0 200 200">
            <circle cx={100} cy={100} r={88} fill="none" stroke="#111" strokeWidth={8} />
            <circle cx={100} cy={100} r={88} fill="none" stroke={phase === "work" ? R.red : "#3a7a5a"} strokeWidth={8} strokeDasharray={`${pct / 100 * 2 * Math.PI * 88} ${2 * Math.PI * 88}`} strokeLinecap="butt" transform="rotate(-90 100 100)" />
          </svg>
          <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", textAlign: "center" }}>
            <div style={{ fontSize: 44, fontWeight: 700, color: R.white }}>{String(mins).padStart(2,"0")}:{String(secs).padStart(2,"0")}</div>
            <div style={{ fontSize: 11, color: R.mid, marginTop: 4 }}>{appState.pomodoroCount || 0} sessions today</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 20 }}>
          <Btn onClick={() => setRunning(r => !r)} style={{ padding: "12px 36px", fontSize: 14 }}>{running ? "Pause" : "Start"}</Btn>
          <Btn ghost onClick={() => { setRunning(false); const m = phase === "work" ? 25 : 5; setMins(m); setSecs(0); mR.current = m; sR.current = 0; }}>↺ Reset</Btn>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
          {[25, 45, 60, 90].map(m => <Btn key={m} ghost onClick={() => { if (!running) { setMins(m); setSecs(0); setPhase("work"); mR.current = m; sR.current = 0; phR.current = "work"; } }} style={{ fontSize: 12 }}>{m}m</Btn>)}
        </div>
      </div>
      <div style={C.card}>
        <div style={{ fontSize: 11, color: R.mid, fontWeight: 600, letterSpacing: 1, marginBottom: 10 }}>SESSION NOTE</div>
        <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="What are you working on this session?" style={{ ...C.inp, height: 80, resize: "none" }} />
      </div>
    </div>
  );
}

// ── ASSIGNMENT TRACKER ────────────────────────────────────────────────────────
const ASTATUS = ["todo","in progress","done"];
const APRI = { high:"#8B0000", medium:"#b8860b", low:"#3a5a3a" };
function AssignPage({ appState, set, up }) {
  if (!has(appState, "assignments")) return <ProGate title="Assignment Tracker" sub="Never miss a deadline again." onUp={up} />;
  const [form, setForm] = useState({ title:"", subject:"", due:"", status:"todo", priority:"medium" });
  const [filter, setFilter] = useState("all");
  const add = () => { if (!form.title.trim()) return; set("assignments", p => [{ ...form, id: mkId() }, ...p]); setForm({ title:"", subject:"", due:"", status:"todo", priority:"medium" }); };
  const list = appState.assignments.filter(a => filter === "all" || a.status === filter);
  return (
    <div style={C.page}>
      <div style={C.h1}>Assignment Tracker</div>
      <div style={C.sub}>Never miss a deadline again.</div>
      <div style={C.card}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:8 }}>
          <input value={form.title} onChange={e => setForm(p=>({...p,title:e.target.value}))} placeholder="Assignment title" style={{ ...C.inp, flex:2, minWidth:140 }} />
          <input value={form.subject} onChange={e => setForm(p=>({...p,subject:e.target.value}))} placeholder="Subject" style={{ ...C.inp, flex:1, minWidth:100 }} />
        </div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <input type="date" value={form.due} onChange={e => setForm(p=>({...p,due:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:120 }} />
          <select value={form.priority} onChange={e => setForm(p=>({...p,priority:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:100 }}>{["low","medium","high"].map(x=><option key={x}>{x}</option>)}</select>
          <Btn onClick={add}>Add</Btn>
        </div>
      </div>
      <div style={{ display:"flex", gap:6, marginBottom:16, flexWrap:"wrap" }}>
        {["all",...ASTATUS].map(s=><Btn key={s} ghost={filter!==s} onClick={()=>setFilter(s)} style={{ fontSize:12, textTransform:"capitalize", ...(filter===s?{background:R.red,color:R.white,border:"none"}:{}) }}>{s}</Btn>)}
      </div>
      {!list.length ? <div style={{ ...C.card, textAlign:"center", color:"#444", padding:40 }}>No assignments here.</div> :
        list.map(item => (
          <div key={item.id} style={{ ...C.card, borderLeft:`3px solid ${APRI[item.priority]||R.deep}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:600, fontSize:14, color:item.status==="done"?"#444":R.white, textDecoration:item.status==="done"?"line-through":"none" }}>{item.title}</div>
                <div style={{ fontSize:12, color:R.mid, marginTop:3 }}>{item.subject}{item.due&&` · Due ${fmt(item.due)}`}</div>
              </div>
              <select value={item.status} onChange={e=>set("assignments",p=>p.map(x=>x.id===item.id?{...x,status:e.target.value}:x))} style={{ ...C.inp, width:"auto", fontSize:12, padding:"6px 10px" }}>{ASTATUS.map(s=><option key={s}>{s}</option>)}</select>
              <button onClick={()=>set("assignments",p=>p.filter(x=>x.id!==item.id))} style={{ background:"none", border:"none", color:"#333", cursor:"pointer", fontSize:18 }}>×</button>
            </div>
          </div>
        ))}
    </div>
  );
}

// ── HABIT TRACKER ─────────────────────────────────────────────────────────────
function HabitsPage({ appState, set, up }) {
  const [hname, setHname] = useState("");
  const FREE_LIMIT = 3;
  const addH = () => {
    if (!hname.trim()) return;
    if (!has(appState, "habits_pro") && appState.habits.length >= FREE_LIMIT) { up(); return; }
    set("habits", p => [...p, { id: mkId(), name: hname, streak: 0, lastDone: null, history: [] }]);
    setHname("");
  };
  const checkH = id => {
    const td = today();
    set("habits", prev => prev.map(h => {
      if (h.id !== id || h.lastDone === td) return h;
      const yest = new Date(); yest.setDate(yest.getDate() - 1);
      const ys = yest.toISOString().split("T")[0];
      return { ...h, streak: h.lastDone === ys ? (h.streak || 0) + 1 : 1, lastDone: td, history: [...(h.history || []), td] };
    }));
  };
  return (
    <div style={C.page}>
      <div style={C.h1}>Habit Tracker</div>
      <div style={C.sub}>Small consistent actions. Massive results over time.</div>
      {!has(appState, "habits_pro") && <div style={{ ...C.card, background:"#0a0a00", border:`1px solid #2a2a00`, marginBottom:16, display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:10 }}>
        <div style={{ fontSize:12, color:R.mid }}>{appState.habits.length}/{FREE_LIMIT} free habits used · Unlimited habits = $0.99/mo</div>
        <Btn onClick={up} style={{ fontSize:12, padding:"7px 14px" }}>Add Unlimited Habits</Btn>
      </div>}
      <div style={{ display:"flex", gap:8, marginBottom:20 }}>
        <input value={hname} onChange={e=>setHname(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addH()} placeholder="New habit..." style={{ ...C.inp, flex:1 }} />
        <Btn onClick={addH}>Add Habit</Btn>
      </div>
      {!appState.habits.length ? <div style={{ ...C.card, textAlign:"center", color:"#444", padding:56 }}>No habits yet.</div> :
        appState.habits.map(h => {
          const doneToday = h.lastDone === today();
          return (
            <div key={h.id} style={{ ...C.card, borderLeft:`3px solid ${doneToday?"#3a7a5a":R.bdr}` }}>
              <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:12 }}>
                <button onClick={()=>checkH(h.id)} style={{ width:36, height:36, borderRadius:4, border:`1px solid ${doneToday?"#3a7a5a":R.deep}`, background:doneToday?"#3a7a5a18":"transparent", cursor:"pointer", fontSize:14, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0, color:"#3a7a5a" }}>{doneToday?"✓":"○"}</button>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:600, fontSize:14, color:R.white }}>{h.name}</div>
                  <div style={{ fontSize:12, color:R.mid, marginTop:2 }}>{doneToday?"Done today":"Not yet"} · {h.history?.length||0} total days</div>
                </div>
                <div style={{ textAlign:"center", minWidth:44 }}>
                  <div style={{ fontSize:26, fontWeight:900, color:h.streak>2?R.red:"#333" }}>{h.streak||0}</div>
                  <div style={{ fontSize:10, color:R.mid }}>streak</div>
                </div>
                <button onClick={()=>set("habits",p=>p.filter(x=>x.id!==h.id))} style={{ background:"none", border:"none", color:"#333", cursor:"pointer", fontSize:18 }}>×</button>
              </div>
              <div style={{ display:"flex", gap:3 }}>
                {Array.from({length:21},(_,i)=>{ const d=new Date(); d.setDate(d.getDate()-20+i); const ds=d.toISOString().split("T")[0]; return <div key={i} style={{ flex:1, height:6, borderRadius:1, background:(h.history||[]).includes(ds)?R.red:"#151515" }} />; })}
              </div>
            </div>
          );
        })}
    </div>
  );
}

// ── INTERNSHIP TRACKER ────────────────────────────────────────────────────────
const ISTATUS = ["Wishlist","Applied","Interviewing","Offer","Rejected"];
const ICOLOR = { Wishlist:"#555", Applied:"#2a5a8a", Interviewing:"#b8860b", Offer:"#3a7a5a", Rejected:"#8B0000" };
function InternPage({ appState, set, up }) {
  if (!has(appState, "internships")) return <ProGate title="Internship Tracker" sub="Track every application. Land the role." onUp={up} />;
  const [form, setForm] = useState({ company:"", role:"", status:"Wishlist", notes:"" });
  const add = () => { if (!form.company.trim()) return; set("internships", p=>[{...form,id:mkId(),date:today()},...p]); setForm({company:"",role:"",status:"Wishlist",notes:""}); };
  const counts = ISTATUS.reduce((a,s)=>({...a,[s]:appState.internships.filter(i=>i.status===s).length}),{});
  return (
    <div style={C.page}>
      <div style={C.h1}>Internship Tracker</div>
      <div style={C.sub}>Track every application. Land the role.</div>
      <div style={C.card}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:8 }}>
          <input value={form.company} onChange={e=>setForm(p=>({...p,company:e.target.value}))} placeholder="Company name" style={{ ...C.inp, flex:1, minWidth:120 }} />
          <input value={form.role} onChange={e=>setForm(p=>({...p,role:e.target.value}))} placeholder="Role title" style={{ ...C.inp, flex:1, minWidth:120 }} />
          <select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:100 }}>{ISTATUS.map(s=><option key={s}>{s}</option>)}</select>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <input value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} placeholder="Notes, links, contacts..." style={{ ...C.inp, flex:1 }} />
          <Btn onClick={add}>Add</Btn>
        </div>
      </div>
      <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:20 }}>
        {ISTATUS.map(s=><div key={s} style={{ ...C.card, padding:"14px 16px", marginBottom:0, flex:1, minWidth:72, textAlign:"center", borderTop:`2px solid ${ICOLOR[s]}` }}><div style={{ fontSize:24, fontWeight:900, color:ICOLOR[s] }}>{counts[s]}</div><div style={{ fontSize:11, color:R.mid, marginTop:3 }}>{s}</div></div>)}
      </div>
      {!appState.internships.length ? <div style={{ ...C.card, textAlign:"center", color:"#444", padding:40 }}>No applications tracked yet.</div> :
        appState.internships.map(item=>(
          <div key={item.id} style={{ ...C.card, borderLeft:`3px solid ${ICOLOR[item.status]||R.deep}` }}>
            <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700, fontSize:14, color:R.white }}>{item.company}</div>
                <div style={{ fontSize:12, color:R.mid }}>{item.role} · {fmt(item.date)}</div>
                {item.notes&&<div style={{ fontSize:11, color:"#555", marginTop:4 }}>{item.notes}</div>}
              </div>
              <select value={item.status} onChange={e=>set("internships",p=>p.map(x=>x.id===item.id?{...x,status:e.target.value}:x))} style={{ ...C.inp, width:"auto", fontSize:12, padding:"6px 10px", color:ICOLOR[item.status] }}>{ISTATUS.map(s=><option key={s}>{s}</option>)}</select>
              <button onClick={()=>set("internships",p=>p.filter(x=>x.id!==item.id))} style={{ background:"none", border:"none", color:"#333", cursor:"pointer", fontSize:18 }}>×</button>
            </div>
          </div>
        ))}
    </div>
  );
}

// ── WEEKLY RESET ─────────────────────────────────────────────────────────────
function WeeklyPage({ appState, set, up }) {
  const wk = appState.weekly || {};
  const setF = (k,v) => set("weekly",{...wk,[k]:v});
  const [plan, setPlan] = useState(""); const [busy, setBusy] = useState(false);
  const gen = async () => {
    if (!has(appState, "ai_weekly")) { up(); return; }
    setBusy(true);
    const r = await callAI(`Weekly reset — Wins: ${wk.wins||"n/a"}\nImprovements: ${wk.improvements||"n/a"}\nNext week: ${wk.nextWeek||"n/a"}\n\nGive a concise 5-point execution plan for next week.`);
    setPlan(r); setBusy(false);
  };
  return (
    <div style={C.page}>
      <div style={C.h1}>Weekly Reset</div>
      <div style={C.sub}>Review. Reflect. Recharge. Plan. Repeat.</div>
      {[["lastWeek","Last week recap","What happened?"],["wins","Wins","What went well?"],["improvements","What to improve","What didn't work?"],["nextWeek","Next week's focus","Top 3 priorities..."]].map(([k,lbl,ph])=>(
        <div key={k} style={C.card}>
          <div style={{ fontSize:13, fontWeight:600, marginBottom:10, color:R.white }}>{lbl}</div>
          <textarea value={wk[k]||""} onChange={e=>setF(k,e.target.value)} placeholder={ph} style={{ ...C.inp, height:90, resize:"none", lineHeight:1.6 }} />
        </div>
      ))}
      <Btn onClick={gen} disabled={busy} style={{ width:"100%", padding:14, fontSize:14, marginBottom:16 }}>
        {busy?"Generating...":has(appState,"ai_weekly")?"✦ Generate AI Weekly Plan":"🔒 AI Weekly Plan — add to plan ($0.99/mo)"}
      </Btn>
      {plan&&<div style={{ ...C.card, background:"#0a0000", borderColor:R.redBorder }}><div style={{ fontSize:10, color:R.red, fontWeight:700, letterSpacing:1.5, marginBottom:12 }}>YOUR AI WEEKLY PLAN</div><div style={{ fontSize:13, color:R.off, lineHeight:1.9, whiteSpace:"pre-wrap" }}>{plan}</div></div>}
    </div>
  );
}

// ── CREATOR BOARD ─────────────────────────────────────────────────────────────
const CRSTATUS = ["Idea","In Progress","Ready","Published"];
const CRPLAT = ["YouTube","Instagram","TikTok","X/Twitter","LinkedIn","Newsletter","Podcast","Blog"];
const CRCOLOR = { Idea:"#555","In Progress":"#2a5a8a",Ready:"#b8860b",Published:"#3a7a5a" };
function CreatorPage({ appState, set, up }) {
  if (!has(appState, "creator")) return <ProGate title="Creator Board" sub="Your content pipeline. From idea to published." onUp={up} />;
  const [form, setForm] = useState({ title:"", platform:"YouTube", type:"", status:"Idea" });
  const add = () => { if (!form.title.trim()) return; set("creator",p=>[{...form,id:mkId(),date:today()},...p]); setForm({title:"",platform:"YouTube",type:"",status:"Idea"}); };
  return (
    <div style={C.page}>
      <div style={C.h1}>Creator Board</div>
      <div style={C.sub}>Your content pipeline. From idea to published.</div>
      <div style={C.card}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:8 }}>
          <input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="Content title / idea" style={{ ...C.inp, flex:2, minWidth:140 }} />
          <select value={form.platform} onChange={e=>setForm(p=>({...p,platform:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:100 }}>{CRPLAT.map(x=><option key={x}>{x}</option>)}</select>
        </div>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          <input value={form.type} onChange={e=>setForm(p=>({...p,type:e.target.value}))} placeholder="Format (vlog, reel, thread...)" style={{ ...C.inp, flex:1 }} />
          <select value={form.status} onChange={e=>setForm(p=>({...p,status:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:100 }}>{CRSTATUS.map(x=><option key={x}>{x}</option>)}</select>
          <Btn onClick={add}>Add</Btn>
        </div>
      </div>
      <div style={{ overflowX:"auto", paddingBottom:8 }}>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,minmax(150px,1fr))", gap:12, minWidth:580 }}>
          {CRSTATUS.map(st=>(
            <div key={st}>
              <div style={{ fontSize:11, fontWeight:700, color:CRCOLOR[st], padding:"7px 10px", background:CRCOLOR[st]+"18", borderRadius:6, textAlign:"center", marginBottom:10 }}>{st} ({(appState.creator||[]).filter(c=>c.status===st).length})</div>
              {(appState.creator||[]).filter(c=>c.status===st).map(item=>(
                <div key={item.id} style={{ background:R.card, border:`1px solid ${R.bdr}`, borderTop:`2px solid ${CRCOLOR[st]}`, borderRadius:8, padding:12, marginBottom:8 }}>
                  <div style={{ fontSize:12, fontWeight:600, marginBottom:4, color:R.white }}>{item.title}</div>
                  <div style={{ fontSize:11, color:"#555", marginBottom:10 }}>{item.platform}{item.type&&` · ${item.type}`}</div>
                  <div style={{ display:"flex", flexWrap:"wrap", gap:4 }}>
                    {CRSTATUS.filter(ns=>ns!==st).map(ns=><button key={ns} onClick={()=>set("creator",p=>p.map(x=>x.id===item.id?{...x,status:ns}:x))} style={{ fontSize:10, padding:"3px 7px", borderRadius:4, border:`1px solid ${R.deep}`, background:"transparent", color:"#555", cursor:"pointer" }}>→{ns}</button>)}
                    <button onClick={()=>set("creator",p=>p.filter(x=>x.id!==item.id))} style={{ fontSize:10, border:"none", background:"transparent", color:"#333", cursor:"pointer" }}>✕</button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── GOAL VAULT ────────────────────────────────────────────────────────────────
const GCATS = ["Life","Career","Health","Finance","Learning","Creator","Relationships"];
const GCOLOR = { Life:"#8B0000",Career:"#2a5a8a",Health:"#3a7a5a",Finance:"#b8860b",Learning:"#6a4a2a",Creator:"#6a2a5a",Relationships:"#c0392b" };
function GoalsPage({ appState, set, up }) {
  if (!has(appState, "goals")) return <ProGate title="Goal Vault" sub="Big visions. Real milestones. Actual progress." onUp={up} />;
  const [form, setForm] = useState({ title:"", category:"Life", deadline:"", ms:["","",""] });
  const [exp, setExp] = useState(null);
  const add = () => {
    if (!form.title.trim()) return;
    const milestones = form.ms.filter(m=>m.trim()).map(m=>({id:mkId(),text:m,done:false}));
    set("goals",p=>[{id:mkId(),title:form.title,category:form.category,deadline:form.deadline,milestones,progress:0,date:today()},...p]);
    setForm({title:"",category:"Life",deadline:"",ms:["","",""]});
  };
  const togMs = (gId,mId) => set("goals",prev=>prev.map(g=>{
    if(g.id!==gId)return g;
    const ms=g.milestones.map(m=>m.id===mId?{...m,done:!m.done}:m);
    return{...g,milestones:ms,progress:ms.length?Math.round(ms.filter(m=>m.done).length/ms.length*100):0};
  }));
  return (
    <div style={C.page}>
      <div style={C.h1}>Goal Vault</div>
      <div style={C.sub}>Big visions. Real milestones. Actual progress.</div>
      <div style={C.card}>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:8 }}>
          <input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="Goal title" style={{ ...C.inp, flex:2, minWidth:140 }} />
          <select value={form.category} onChange={e=>setForm(p=>({...p,category:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:100 }}>{GCATS.map(x=><option key={x}>{x}</option>)}</select>
          <input type="date" value={form.deadline} onChange={e=>setForm(p=>({...p,deadline:e.target.value}))} style={{ ...C.inp, flex:1, minWidth:120 }} />
        </div>
        <div style={{ fontSize:11, color:R.mid, fontWeight:600, letterSpacing:1, marginBottom:8 }}>MILESTONES</div>
        {form.ms.map((m,i)=><input key={i} value={m} onChange={e=>setForm(p=>{const ms=[...p.ms];ms[i]=e.target.value;return{...p,ms};})} placeholder={`Milestone ${i+1}`} style={{ ...C.inp, marginBottom:6 }} />)}
        <div style={{ marginTop:10 }}><Btn onClick={add}>Add Goal</Btn></div>
      </div>
      {!appState.goals.length?<div style={{ ...C.card, textAlign:"center", color:"#444", padding:56 }}>No goals yet. What do you want to achieve?</div>:
        appState.goals.map(goal=>{
          const color=GCOLOR[goal.category]||R.red;
          return(
            <div key={goal.id} style={{ ...C.card, borderLeft:`3px solid ${color}` }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontWeight:700, fontSize:15, color:R.white }}>{goal.title}</div>
                  <div style={{ display:"flex", gap:8, marginTop:6, alignItems:"center" }}><Tag color={color}>{goal.category}</Tag>{goal.deadline&&<span style={{ fontSize:11, color:"#555" }}>Due {fmt(goal.deadline)}</span>}</div>
                </div>
                <div style={{ textAlign:"center", minWidth:48 }}>
                  <div style={{ fontSize:22, fontWeight:900, color }}>{goal.progress||0}%</div>
                  <div style={{ fontSize:10, color:R.mid }}>done</div>
                </div>
                <Btn ghost onClick={()=>setExp(exp===goal.id?null:goal.id)} style={{ padding:"6px 10px" }}>{exp===goal.id?"▲":"▼"}</Btn>
                <button onClick={()=>set("goals",p=>p.filter(x=>x.id!==goal.id))} style={{ background:"none", border:"none", color:"#333", cursor:"pointer", fontSize:18 }}>×</button>
              </div>
              <div style={{ height:3, background:"#111", borderRadius:1, overflow:"hidden", marginTop:14 }}><div style={{ width:`${goal.progress||0}%`, height:"100%", background:color, transition:"width 0.3s" }} /></div>
              {exp===goal.id&&goal.milestones?.length>0&&(
                <div style={{ marginTop:12 }}>
                  {goal.milestones.map(ms=>(
                    <div key={ms.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 0", borderTop:`1px solid ${R.bdr}` }}>
                      <button onClick={()=>togMs(goal.id,ms.id)} style={{ width:20, height:20, borderRadius:3, border:`1px solid ${ms.done?color:R.deep}`, background:ms.done?color+"30":"transparent", cursor:"pointer", color, fontSize:11, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{ms.done&&"✓"}</button>
                      <span style={{ fontSize:13, color:ms.done?"#444":R.off, textDecoration:ms.done?"line-through":"none" }}>{ms.text}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────
function SettingsPage({ appState, set, up }) {
  const [editName, setEditName] = useState(appState.userName);
  const [nameSaved, setNameSaved] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const saveName = () => { if (!editName.trim()) return; set("userName", editName.trim()); setNameSaved(true); setTimeout(()=>setNameSaved(false),2000); };
  const activeFeatures = appState.activeFeatures || [];
  const monthlyTotal = calcPrice(activeFeatures);
  return (
    <div style={C.page}>
      <div style={C.h1}>Settings</div>
      <div style={C.sub}>Manage your account and plan.</div>

      <div style={C.card}>
        <div style={{ fontSize:11, color:R.mid, fontWeight:700, letterSpacing:1.5, marginBottom:14 }}>YOUR NAME</div>
        <div style={{ display:"flex", gap:8 }}>
          <input value={editName} onChange={e=>setEditName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&saveName()} style={{ ...C.inp, flex:1 }} />
          <Btn onClick={saveName} disabled={!editName.trim()||editName.trim()===appState.userName}>Save</Btn>
        </div>
        {nameSaved&&<div style={{ fontSize:12, color:"#3a7a5a", marginTop:8 }}>✓ Name updated</div>}
      </div>

      <div style={C.card}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:10 }}>
          <div>
            <div style={{ fontSize:11, color:R.mid, fontWeight:700, letterSpacing:1.5 }}>YOUR PLAN</div>
            {activeFeatures.length > 0 && <div style={{ fontSize:13, color:R.red, marginTop:4, fontWeight:600 }}>${monthlyTotal}/month · {activeFeatures.length} feature{activeFeatures.length>1?"s":""} active</div>}
          </div>
          <Btn onClick={up} style={{ fontSize:13 }}>{activeFeatures.length>0?"✦ Manage Features":"✦ Build Your Plan"}</Btn>
        </div>
        {activeFeatures.length === 0
          ? <div style={{ fontSize:13, color:"#444", textAlign:"center", padding:"24px 0", fontStyle:"italic" }}>No features added yet. Everything free so far.</div>
          : FEATURES.filter(f=>activeFeatures.includes(f.id)).map(f=>(
              <div key={f.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0", borderBottom:`1px solid ${R.bdr}` }}>
                <span style={{ fontSize:16 }}>{f.icon}</span>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:13, fontWeight:600, color:R.white }}>{f.label}</div>
                  <div style={{ fontSize:11, color:R.mid }}>{f.desc}</div>
                </div>
                <div style={{ fontSize:13, color:R.red, fontWeight:600 }}>${f.price}/mo</div>
              </div>
            ))
        }
        {activeFeatures.length > 0 && (
          <div style={{ display:"flex", justifyContent:"space-between", padding:"14px 0 0", marginTop:4 }}>
            <span style={{ fontSize:14, fontWeight:700, color:R.white }}>Total</span>
            <span style={{ fontSize:16, fontWeight:900, color:R.red }}>${monthlyTotal}/mo{activeFeatures.length>=BUNDLE_THRESHOLD&&<span style={{ fontSize:11, color:"#3a7a5a", marginLeft:8 }}>30% bundle discount applied</span>}</span>
          </div>
        )}
      </div>

      <div style={C.card}>
        <div style={{ fontSize:11, color:"#c0392b", fontWeight:700, letterSpacing:1.5, marginBottom:14 }}>DANGER ZONE</div>
        {!confirmReset
          ? <button onClick={()=>setConfirmReset(true)} style={{ background:"none", border:`1px solid #2a1a1a`, borderRadius:6, color:"#555", cursor:"pointer", fontSize:13, padding:"9px 16px", fontFamily:BF }}>Reset all data & start over</button>
          : <div>
              <div style={{ fontSize:13, color:"#f87171", marginBottom:14 }}>This deletes everything. Are you sure?</div>
              <div style={{ display:"flex", gap:10 }}>
                <button onClick={()=>{ set("userName",""); set("activeFeatures",[]); set("journal",[]); set("habits",[]); set("assignments",[]); set("internships",[]); set("goals",[]); set("creator",[]); set("moodLog",[]); set("todayBoard",{intention:"",tasks:[],done:[]}); }} style={{ padding:"9px 18px", background:"#3a0000", border:`1px solid ${R.redBorder}`, borderRadius:6, color:"#f87171", cursor:"pointer", fontSize:13, fontFamily:BF, fontWeight:600 }}>Yes, reset everything</button>
                <Btn ghost onClick={()=>setConfirmReset(false)}>Cancel</Btn>
              </div>
            </div>
        }
      </div>
    </div>
  );
}
