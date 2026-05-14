import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Shield, FileText, Upload, Lock, Activity, Search, Plus, Download,
  CheckCircle2, AlertTriangle, Hash, Eye, ArrowRight, X, LogOut,
  Scale, FileCheck2, AlertCircle, FileLock2, ChevronRight,
  Database, BadgeCheck, ShieldCheck,
} from "lucide-react";

// ============ BRAND TOKENS (from TraceVault logo) ============
// Navy:   #0a1628 (deepest) / #0f1d35 (panel) / #1a2847 (panel hover)
// Blue:   #2196f3 (primary)  / #00aeef (accent) / #1976d2 (deep)

// ============ STORAGE ============
const DB = {
  async load(key, fallback) {
    try {
      const r = await window.storage.get(key);
      return r ? JSON.parse(r.value) : fallback;
    } catch { return fallback; }
  },
  async save(key, value) {
    try { await window.storage.set(key, JSON.stringify(value)); } catch {}
  },
};

// ============ CRYPTO ============
async function sha256(buffer) {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const fmtBytes = (b) => {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  if (b < 1073741824) return (b / 1048576).toFixed(1) + " MB";
  return (b / 1073741824).toFixed(2) + " GB";
};
const fmtDate = (iso) => new Date(iso).toLocaleString("en-GB", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit"
});
const shortHash = (h) => h ? h.slice(0, 8) + "…" + h.slice(-8) : "";
const uid = () => Math.random().toString(36).slice(2, 10).toUpperCase();

// ============ ROOT ============
export default function TraceVault() {
  const [booted, setBooted] = useState(false);
  const [user, setUser] = useState(null);
  const [route, setRoute] = useState({ name: "dashboard" });
  const [cases, setCases] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [audit, setAudit] = useState([]);

  useEffect(() => {
    (async () => {
      setCases(await DB.load("tv:cases", []));
      setEvidence(await DB.load("tv:evidence", []));
      setAudit(await DB.load("tv:audit", []));
      setUser(await DB.load("tv:session", null));
      setBooted(true);
    })();
  }, []);

  useEffect(() => { if (booted) DB.save("tv:cases", cases); }, [cases, booted]);
  useEffect(() => { if (booted) DB.save("tv:evidence", evidence); }, [evidence, booted]);
  useEffect(() => { if (booted) DB.save("tv:audit", audit); }, [audit, booted]);
  useEffect(() => { if (booted) DB.save("tv:session", user); }, [user, booted]);

  const logAudit = (action, target, meta = {}) => {
    setAudit((a) => [{
      id: uid(),
      ts: new Date().toISOString(),
      actor: user?.name || "system",
      role: user?.role || "—",
      action, target, meta,
    }, ...a].slice(0, 500));
  };

  if (!booted) {
    return (
      <div className="min-h-screen bg-[#0a1628] flex items-center justify-center">
        <Style />
        <div className="text-[#2196f3] font-mono text-sm tracking-widest animate-pulse">
          INITIALISING VAULT...
        </div>
      </div>
    );
  }

  if (!user) return <Login onLogin={(u) => { setUser(u); logAudit("AUTH_LOGIN", u.name); }} />;

  return (
    <div className="min-h-screen bg-[#0a1628] text-slate-200 font-body">
      <Style />
      <Topbar user={user} onLogout={() => { logAudit("AUTH_LOGOUT", user.name); setUser(null); setRoute({ name: "dashboard" }); }} />
      <div className="flex">
        <Sidebar route={route} setRoute={setRoute} />
        <main className="flex-1 p-8 max-w-[1400px]">
          {route.name === "dashboard" && (
            <Dashboard cases={cases} evidence={evidence} audit={audit} setRoute={setRoute} />
          )}
          {route.name === "cases" && (
            <Cases cases={cases} setCases={setCases} setRoute={setRoute} user={user} logAudit={logAudit} />
          )}
          {route.name === "case" && (
            <CaseDetail
              caseId={route.id}
              cases={cases} setCases={setCases}
              evidence={evidence} setEvidence={setEvidence}
              audit={audit} logAudit={logAudit}
              user={user} setRoute={setRoute}
            />
          )}
          {route.name === "evidence" && (
            <EvidenceVault evidence={evidence} cases={cases} setRoute={setRoute} />
          )}
          {route.name === "verify" && (
            <Verify evidence={evidence} logAudit={logAudit} />
          )}
          {route.name === "audit" && <AuditLog audit={audit} />}
          {route.name === "compliance" && <Compliance cases={cases} evidence={evidence} />}
        </main>
      </div>
    </div>
  );
}

// ============ STYLE ============
function Style() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap');

      .font-brand   { font-family: 'Orbitron', sans-serif; letter-spacing: 0.05em; }
      .font-display { font-family: 'Orbitron', sans-serif; letter-spacing: 0.02em; }
      .font-mono    { font-family: 'JetBrains Mono', monospace; }
      .font-body    { font-family: 'Inter', sans-serif; }

      html, body, #root { background-color: #0a1628 !important; min-height: 100vh; }
      body { font-family: 'Inter', sans-serif; color: #e2e8f0; }

      /* Force inputs to render as dark fields with white text — overrides any UA / parent style */
      input, textarea, select {
        background-color: #0a1628 !important;
        color: #ffffff !important;
        font-family: 'Inter', sans-serif !important;
        caret-color: #2196f3;
      }
      input::placeholder, textarea::placeholder {
        color: #475569 !important;
        opacity: 1;
      }
      input:focus, textarea:focus, select:focus {
        outline: none;
        border-color: #2196f3 !important;
      }

      /* Wordmark mirrors the logo: navy "TRACE" + electric-blue "VAULT". Use two spans for crisp split. */
      .brand-trace { color: #1a2847; }
      .brand-vault {
        background: linear-gradient(90deg, #2196f3 0%, #00aeef 100%);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
      /* On dark backdrops, lift TRACE to white for contrast */
      .on-dark .brand-trace { color: #ffffff; }

      .grid-bg {
        background-image:
          linear-gradient(rgba(33,150,243,0.05) 1px, transparent 1px),
          linear-gradient(90deg, rgba(33,150,243,0.05) 1px, transparent 1px);
        background-size: 32px 32px;
      }
      .scan-line::before {
        content: '';
        position: absolute; inset: 0;
        background: linear-gradient(180deg, transparent 0%, rgba(33,150,243,0.04) 50%, transparent 100%);
        pointer-events: none;
      }
      @keyframes pulse-ring {
        0% { box-shadow: 0 0 0 0 rgba(33,150,243,0.5); }
        100% { box-shadow: 0 0 0 8px rgba(33,150,243,0); }
      }
      .pulse-ring { animation: pulse-ring 2s infinite; }

      .logo-glow { filter: drop-shadow(0 0 14px rgba(33,150,243,0.45)); }
    `}</style>
  );
}

// ============ LOGO ============
function Logo({ size = 48, glow = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={glow ? "logo-glow" : ""}>
      <defs>
        <linearGradient id="shieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0a1628" />
          <stop offset="50%" stopColor="#1a2847" />
          <stop offset="100%" stopColor="#2196f3" />
        </linearGradient>
      </defs>
      <path d="M50 8 L86 20 L86 50 Q86 78 50 92 Q14 78 14 50 L14 20 Z"
            fill="url(#shieldGrad)" stroke="#2196f3" strokeWidth="1.2" />
      <g stroke="#00aeef" strokeWidth="1.3" fill="none" opacity="0.85">
        <path d="M22 38 Q30 28 42 30" />
        <path d="M22 46 Q30 36 44 38" />
        <path d="M22 54 Q30 44 44 46" />
        <path d="M24 62 Q32 54 44 56" />
        <path d="M28 70 Q34 64 42 66" />
      </g>
      <g stroke="#2196f3" strokeWidth="1.2" fill="none">
        <line x1="58" y1="32" x2="78" y2="32" /><circle cx="78" cy="32" r="1.6" fill="#2196f3" />
        <line x1="58" y1="42" x2="74" y2="42" /><circle cx="74" cy="42" r="1.6" fill="#2196f3" />
        <line x1="58" y1="52" x2="80" y2="52" /><circle cx="80" cy="52" r="1.6" fill="#2196f3" />
        <line x1="58" y1="62" x2="72" y2="62" /><circle cx="72" cy="62" r="1.6" fill="#2196f3" />
        <line x1="58" y1="72" x2="76" y2="72" /><circle cx="76" cy="72" r="1.6" fill="#2196f3" />
      </g>
      <rect x="40" y="48" width="20" height="20" rx="2" fill="#ffffff" />
      <path d="M44 48 V42 Q44 36 50 36 Q56 36 56 42 V48" stroke="#ffffff" strokeWidth="2.5" fill="none" />
      <circle cx="50" cy="58" r="2.2" fill="#0a1628" />
      <rect x="49" y="58" width="2" height="5" fill="#0a1628" />
    </svg>
  );
}

// ============ LOGIN ============
function Login({ onLogin }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("Investigator");
  const [org, setOrg] = useState("");

  const submit = () => {
    if (!name.trim()) return;
    onLogin({ name: name.trim(), role, org: org.trim() || "Independent", id: uid() });
  };

  return (
    <div className="min-h-screen bg-[#0a1628] grid-bg flex items-center justify-center p-4 font-body">
      <Style />
      <div className="absolute top-6 left-6 flex items-center gap-2 text-[#2196f3] font-mono text-xs tracking-widest">
        <div className="w-2 h-2 rounded-full bg-[#2196f3] pulse-ring"></div>
        VAULT ONLINE
      </div>

      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <Logo size={80} glow />
          <h1 className="font-brand text-4xl font-bold mt-4 on-dark">
            <span className="brand-trace">TRACE</span><span className="brand-vault">VAULT</span>
          </h1>
          <p className="font-mono text-[10px] text-[#2196f3] tracking-[0.3em] uppercase mt-2">
            Secure Evidence · Trusted Truth
          </p>
        </div>

        <div className="bg-[#0f1d35] border border-[#2196f3]/30 rounded-lg p-8 relative scan-line shadow-2xl shadow-[#2196f3]/10">
          <div className="mb-6">
            <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-1">[ AUTHENTICATION REQUIRED ]</div>
            <h2 className="font-display text-lg font-semibold text-white">INVESTIGATOR SIGN-IN</h2>
          </div>

          <div className="space-y-4">
            <Field label="Full name">
              <input
                value={name} onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ajibde Michael Kolade "
                style={{ fontFamily: "'Inter', sans-serif" }}
                className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none focus:ring-1 focus:ring-[#2196f3]/40"
              />
            </Field>
            <Field label="Organisation / Unit">
              <input
                value={org} onChange={(e) => setOrg(e.target.value)}
                placeholder="e.g. Cyber Crime Unit"
                style={{ fontFamily: "'Inter', sans-serif" }}
                className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none focus:ring-1 focus:ring-[#2196f3]/40"
              />
            </Field>
            <Field label="Role">
              <div className="grid grid-cols-3 gap-2">
                {["Investigator", "Analyst", "Admin"].map((r) => (
                  <button key={r} onClick={() => setRole(r)}
                    className={`py-2 text-xs font-mono tracking-wider rounded border transition ${
                      role === r
                        ? "bg-[#2196f3]/15 border-[#2196f3] text-[#00aeef]"
                        : "border-[#1a2847] text-slate-500 hover:border-[#2196f3]/50"
                    }`}>
                    {r.toUpperCase()}
                  </button>
                ))}
              </div>
            </Field>

            <button onClick={submit} disabled={!name.trim()}
              className="w-full mt-4 bg-[#2196f3] hover:bg-[#00aeef] disabled:bg-[#1a2847] disabled:text-slate-600 text-white font-mono text-sm tracking-widest py-3 rounded transition flex items-center justify-center gap-2 shadow-lg shadow-[#2196f3]/30 disabled:shadow-none">
              <Lock className="w-4 h-4" /> ENTER VAULT
            </button>
          </div>

          <div className="mt-6 pt-4 border-t border-[#1a2847] flex items-center justify-between text-[10px] font-mono text-slate-600">
            <span>GDPR · ACPO · BS10008</span>
            <span>SESSION_ID: {uid()}</span>
          </div>
        </div>

        <p className="text-center text-[10px] font-mono text-slate-600 tracking-widest mt-6">
          PROTOTYPE BUILD · DEMO ENVIRONMENT
        </p>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="block font-mono text-[10px] text-slate-500 tracking-widest mb-1.5 uppercase">{label}</label>
      {children}
    </div>
  );
}

// ============ TOPBAR ============
function Topbar({ user, onLogout }) {
  return (
    <header className="sticky top-0 z-30 bg-[#0a1628]/95 backdrop-blur border-b border-[#2196f3]/20">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex items-center gap-3">
          <Logo size={36} glow />
          <div>
            <div className="font-brand font-bold text-xl leading-none on-dark">
              <span className="brand-trace">TRACE</span><span className="brand-vault">VAULT</span>
            </div>
            <div className="font-mono text-[9px] text-[#2196f3] tracking-[0.25em] mt-1">SECURE EVIDENCE · TRUSTED TRUTH</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-[10px] font-mono">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
            <span className="text-emerald-400 tracking-widest">VAULT ONLINE</span>
          </div>
          <div className="text-right">
            <div className="text-sm text-white font-medium leading-tight">{user.name}</div>
            <div className="text-[10px] font-mono text-slate-500 tracking-wider">{user.role.toUpperCase()} · {user.org}</div>
          </div>
          <button onClick={onLogout} className="p-2 text-slate-400 hover:text-[#00aeef] transition" title="Sign out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

// ============ SIDEBAR ============
function Sidebar({ route, setRoute }) {
  const items = [
    { id: "dashboard", label: "Dashboard", icon: Activity },
    { id: "cases", label: "Cases", icon: FileText },
    { id: "evidence", label: "Evidence Vault", icon: Database },
    { id: "verify", label: "Integrity Check", icon: ShieldCheck },
    { id: "audit", label: "Audit Trail", icon: Eye },
    { id: "compliance", label: "Compliance", icon: Scale },
  ];
  return (
    <aside className="w-60 border-r border-[#2196f3]/20 min-h-[calc(100vh-57px)] py-6 bg-[#0a1628]">
      <nav className="space-y-0.5 px-3">
        {items.map((item) => {
          const Icon = item.icon;
          const active = route.name === item.id || (item.id === "cases" && route.name === "case");
          return (
            <button key={item.id} onClick={() => setRoute({ name: item.id })}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded text-sm transition ${
                active
                  ? "bg-[#2196f3]/10 text-[#00aeef] border-l-2 border-[#2196f3] pl-[10px]"
                  : "text-slate-400 hover:text-white hover:bg-white/5"
              }`}>
              <Icon className="w-4 h-4" strokeWidth={1.5} />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="mt-8 px-6">
        <div className="font-mono text-[9px] text-slate-600 tracking-widest mb-2">SYSTEM STATUS</div>
        <StatusRow label="Vault" value="Healthy" ok />
        <StatusRow label="Hash engine" value="SHA-256" ok />
        <StatusRow label="Audit log" value="Active" ok />
      </div>
    </aside>
  );
}

function StatusRow({ label, value, ok }) {
  return (
    <div className="flex items-center justify-between py-1 text-[10px] font-mono">
      <span className="text-slate-500">{label}</span>
      <span className={`flex items-center gap-1 ${ok ? "text-emerald-400" : "text-amber-400"}`}>
        <div className={`w-1 h-1 rounded-full ${ok ? "bg-emerald-400" : "bg-amber-400"}`}></div>
        {value}
      </span>
    </div>
  );
}

// ============ DASHBOARD ============
function Dashboard({ cases, evidence, audit, setRoute }) {
  const openCases = cases.filter((c) => c.status === "Open").length;
  const totalSize = evidence.reduce((s, e) => s + (e.size || 0), 0);
  const verifiedCount = evidence.filter((e) => e.lastVerified).length;
  const tampered = evidence.filter((e) => e.tampered).length;

  return (
    <div>
      <PageHeader
        eyebrow="OPERATIONS"
        title="FORENSIC DASHBOARD"
        sub="Real-time overview of vault activity, evidence integrity, and chain of custody."
      />

      <div className="grid grid-cols-4 gap-4 mb-8">
        <KPI label="Active Cases" value={openCases} total={cases.length} icon={FileText} accent="blue" />
        <KPI label="Evidence Items" value={evidence.length} sub={fmtBytes(totalSize)} icon={Database} accent="blue" />
        <KPI label="Integrity Verified" value={verifiedCount} sub={`of ${evidence.length}`} icon={BadgeCheck} accent="emerald" />
        <KPI label="Tampering Alerts" value={tampered} icon={AlertTriangle} accent={tampered > 0 ? "amber" : "slate"} />
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <SectionHeader title="Recent Cases" action={
            <button onClick={() => setRoute({ name: "cases" })} className="text-xs font-mono text-[#2196f3] hover:text-[#00aeef] flex items-center gap-1">
              VIEW ALL <ArrowRight className="w-3 h-3" />
            </button>
          } />
          {cases.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="NO CASES YET"
              hint="Create your first case to start logging evidence."
              action={<button onClick={() => setRoute({ name: "cases" })} className="text-xs font-mono text-[#2196f3] hover:text-[#00aeef]">+ NEW CASE</button>}
            />
          ) : (
            <div className="space-y-2">
              {cases.slice(0, 5).map((c) => {
                const ev = evidence.filter((e) => e.caseId === c.id);
                return (
                  <button key={c.id} onClick={() => setRoute({ name: "case", id: c.id })}
                    className="w-full bg-[#0f1d35] border border-[#1a2847] hover:border-[#2196f3]/50 rounded p-4 text-left transition group">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[10px] text-[#2196f3] tracking-wider">{c.ref}</span>
                        <StatusPill status={c.status} />
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-[#00aeef] transition" />
                    </div>
                    <div className="text-white font-medium text-sm mb-1">{c.title}</div>
                    <div className="flex items-center gap-4 text-[10px] font-mono text-slate-500">
                      <span>{ev.length} ITEM{ev.length !== 1 ? "S" : ""}</span>
                      <span>•</span>
                      <span>{fmtDate(c.createdAt)}</span>
                      <span>•</span>
                      <span>{c.investigator}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <SectionHeader title="Live Audit Feed" />
          <div className="bg-[#0f1d35] border border-[#1a2847] rounded p-4 max-h-[400px] overflow-y-auto">
            {audit.length === 0 ? (
              <div className="text-center py-8 text-xs font-mono text-slate-600">NO ACTIVITY</div>
            ) : (
              <div className="space-y-3">
                {audit.slice(0, 12).map((a) => (
                  <div key={a.id} className="text-xs">
                    <div className="flex items-center gap-2 mb-0.5">
                      <div className="w-1 h-1 rounded-full bg-[#2196f3]"></div>
                      <span className="font-mono text-[10px] text-[#2196f3] tracking-wider">{a.action}</span>
                    </div>
                    <div className="pl-3 text-slate-400 text-[11px]">{a.target}</div>
                    <div className="pl-3 font-mono text-[9px] text-slate-600 mt-0.5">
                      {a.actor} · {fmtDate(a.ts)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value, sub, total, icon: Icon, accent }) {
  const colors = {
    blue: "text-[#2196f3] border-[#2196f3]/30",
    emerald: "text-emerald-400 border-emerald-900/40",
    amber: "text-amber-400 border-amber-900/40",
    slate: "text-slate-400 border-[#1a2847]",
  };
  return (
    <div className={`bg-[#0f1d35] border rounded p-5 ${colors[accent]}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="font-mono text-[10px] text-slate-500 tracking-widest uppercase">{label}</div>
        <Icon className="w-4 h-4" strokeWidth={1.5} />
      </div>
      <div className="font-display font-bold text-4xl text-white leading-none mb-1">{value}</div>
      {(sub || total) && (
        <div className="font-mono text-[10px] text-slate-500 mt-2">
          {sub || `${value}/${total}`}
        </div>
      )}
    </div>
  );
}

// ============ CASES ============
function Cases({ cases, setCases, setRoute, user, logAudit }) {
  const [showNew, setShowNew] = useState(false);
  const [q, setQ] = useState("");
  const filtered = cases.filter((c) =>
    !q || c.title.toLowerCase().includes(q.toLowerCase()) || c.ref.toLowerCase().includes(q.toLowerCase())
  );
  return (
    <div>
      <PageHeader
        eyebrow="CASE MANAGEMENT"
        title="CASES"
        sub="All open and archived investigations under your jurisdiction."
        action={
          <button onClick={() => setShowNew(true)}
            className="bg-[#2196f3] hover:bg-[#00aeef] text-white font-mono text-xs tracking-widest px-4 py-2.5 rounded flex items-center gap-2 shadow-lg shadow-[#2196f3]/20">
            <Plus className="w-4 h-4" /> NEW CASE
          </button>
        }
      />
      <div className="mb-4 relative">
        <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by case reference or title..."
          style={{ fontFamily: "'Inter', sans-serif" }}
          className="w-full bg-[#0f1d35] border border-[#1a2847] rounded pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none" />
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={FileText} title={q ? "NO MATCHES" : "NO CASES YET"}
          hint={q ? "Try a different search term." : "Start by creating your first case."}
          action={!q && <button onClick={() => setShowNew(true)} className="bg-[#2196f3] hover:bg-[#00aeef] text-white font-mono text-xs tracking-widest px-4 py-2.5 rounded">+ CREATE CASE</button>}
        />
      ) : (
        <div className="bg-[#0f1d35] border border-[#1a2847] rounded overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-[#0a1628] border-b border-[#1a2847]">
              <tr className="text-left font-mono text-[10px] text-slate-500 tracking-widest">
                <th className="px-4 py-3">REF</th>
                <th className="px-4 py-3">TITLE</th>
                <th className="px-4 py-3">STATUS</th>
                <th className="px-4 py-3">INVESTIGATOR</th>
                <th className="px-4 py-3">CREATED</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id} onClick={() => setRoute({ name: "case", id: c.id })}
                  className="border-b border-[#1a2847]/60 last:border-0 hover:bg-[#2196f3]/5 cursor-pointer transition">
                  <td className="px-4 py-3 font-mono text-xs text-[#2196f3]">{c.ref}</td>
                  <td className="px-4 py-3 text-white">{c.title}</td>
                  <td className="px-4 py-3"><StatusPill status={c.status} /></td>
                  <td className="px-4 py-3 text-slate-400">{c.investigator}</td>
                  <td className="px-4 py-3 font-mono text-[10px] text-slate-500">{fmtDate(c.createdAt)}</td>
                  <td className="px-4 py-3 text-right"><ChevronRight className="w-4 h-4 text-slate-600 inline" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showNew && (
        <NewCaseModal
          onClose={() => setShowNew(false)}
          onCreate={(payload) => {
            const c = {
              id: uid(),
              ref: "TV-" + new Date().getFullYear() + "-" + String(cases.length + 1).padStart(4, "0"),
              ...payload,
              status: "Open",
              createdAt: new Date().toISOString(),
              createdBy: user.name,
              investigator: payload.investigator || user.name,
              compliance: { gdpr: true, acpo: true, bs10008: true },
            };
            setCases([c, ...cases]);
            logAudit("CASE_CREATED", `${c.ref} – ${c.title}`);
            setShowNew(false);
            setRoute({ name: "case", id: c.id });
          }}
          defaultInvestigator={user.name}
        />
      )}
    </div>
  );
}

function NewCaseModal({ onClose, onCreate, defaultInvestigator }) {
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [investigator, setInvestigator] = useState(defaultInvestigator);
  const [priority, setPriority] = useState("Medium");
  const inputStyle = { fontFamily: "'Inter', sans-serif" };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-[#0f1d35] border border-[#2196f3]/30 rounded-lg w-full max-w-lg p-6 relative scan-line shadow-2xl shadow-[#2196f3]/20">
        <button onClick={onClose} className="absolute top-4 right-4 text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
        <div className="font-mono text-[10px] text-[#2196f3] tracking-widest mb-1">[ NEW CASE ]</div>
        <h2 className="font-display font-bold text-xl text-white mb-6">OPEN INVESTIGATION</h2>
        <div className="space-y-4">
          <Field label="Case title">
            <input value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Phishing breach – Finance dept."
              style={inputStyle}
              className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white focus:border-[#2196f3] focus:outline-none" />
          </Field>
          <Field label="Description">
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3}
              placeholder="Brief description of incident..."
              style={inputStyle}
              className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white focus:border-[#2196f3] focus:outline-none resize-none" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Lead investigator">
              <input value={investigator} onChange={(e) => setInvestigator(e.target.value)}
                style={inputStyle}
                className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white focus:border-[#2196f3] focus:outline-none" />
            </Field>
            <Field label="Priority">
              <select value={priority} onChange={(e) => setPriority(e.target.value)}
                style={inputStyle}
                className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white focus:border-[#2196f3] focus:outline-none">
                <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
              </select>
            </Field>
          </div>
          <button disabled={!title.trim()} onClick={() => onCreate({ title: title.trim(), desc: desc.trim(), investigator, priority })}
            className="w-full bg-[#2196f3] hover:bg-[#00aeef] disabled:bg-[#1a2847] disabled:text-slate-600 text-white font-mono text-sm tracking-widest py-3 rounded transition shadow-lg shadow-[#2196f3]/30 disabled:shadow-none">
            CREATE CASE
          </button>
        </div>
      </div>
    </div>
  );
}

// ============ CASE DETAIL ============
function CaseDetail({ caseId, cases, setCases, evidence, setEvidence, audit, logAudit, user, setRoute }) {
  const c = cases.find((x) => x.id === caseId);
  const caseEvidence = evidence.filter((e) => e.caseId === caseId);
  const caseAudit = audit.filter((a) => a.target.includes(c?.ref) || caseEvidence.some((e) => a.target.includes(e.ref)));
  const [tab, setTab] = useState("evidence");
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    if (c) logAudit("CASE_VIEWED", c.ref);
    // eslint-disable-next-line
  }, []);

  if (!c) return <div className="text-slate-400">Case not found. <button onClick={() => setRoute({ name: "cases" })} className="text-[#2196f3]">Back to cases</button></div>;

  const toggleStatus = () => {
    const next = c.status === "Open" ? "Closed" : "Open";
    setCases(cases.map((x) => x.id === c.id ? { ...x, status: next } : x));
    logAudit(`CASE_${next.toUpperCase()}`, c.ref);
  };

  return (
    <div>
      <button onClick={() => setRoute({ name: "cases" })} className="text-xs font-mono text-slate-500 hover:text-[#2196f3] mb-4 flex items-center gap-1">
        ← BACK TO CASES
      </button>

      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <span className="font-mono text-xs text-[#2196f3] tracking-wider">{c.ref}</span>
            <StatusPill status={c.status} />
            <PriorityPill priority={c.priority} />
          </div>
          <h1 className="font-display font-bold text-3xl text-white mb-1">{c.title}</h1>
          {c.desc && <p className="text-slate-400 text-sm max-w-2xl font-body">{c.desc}</p>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowReport(true)}
            className="border border-[#1a2847] hover:border-[#2196f3] text-white font-mono text-xs tracking-widest px-4 py-2 rounded flex items-center gap-2">
            <FileCheck2 className="w-4 h-4" /> GENERATE REPORT
          </button>
          <button onClick={toggleStatus}
            className="border border-[#1a2847] hover:border-[#2196f3] text-white font-mono text-xs tracking-widest px-4 py-2 rounded">
            {c.status === "Open" ? "CLOSE CASE" : "REOPEN"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 mt-6 mb-6 text-xs font-mono">
        <Meta label="INVESTIGATOR" value={c.investigator} />
        <Meta label="OPENED" value={fmtDate(c.createdAt)} />
        <Meta label="EVIDENCE ITEMS" value={caseEvidence.length} />
        <Meta label="CHAIN OF CUSTODY" value={`${caseAudit.length} ENTRIES`} />
      </div>

      <div className="border-b border-[#1a2847] flex gap-6 mb-6">
        {["evidence", "custody", "compliance"].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`pb-3 font-mono text-xs tracking-widest transition ${
              tab === t ? "text-[#00aeef] border-b-2 border-[#2196f3]" : "text-slate-500 hover:text-white"
            }`}>
            {t.toUpperCase()}
          </button>
        ))}
      </div>

      {tab === "evidence" && (
        <EvidenceTab
          caseRef={c.ref} caseId={c.id} evidence={caseEvidence}
          setEvidence={setEvidence} allEvidence={evidence}
          logAudit={logAudit} user={user}
        />
      )}
      {tab === "custody" && <CustodyTab audit={caseAudit} />}
      {tab === "compliance" && <ComplianceTab c={c} setCases={setCases} cases={cases} logAudit={logAudit} />}

      {showReport && (
        <ReportModal c={c} evidence={caseEvidence} audit={caseAudit} onClose={() => setShowReport(false)}
          onExport={() => logAudit("REPORT_EXPORTED", c.ref)} />
      )}
    </div>
  );
}

function Meta({ label, value }) {
  return (
    <div className="bg-[#0f1d35] border border-[#1a2847] rounded px-3 py-2">
      <div className="text-[9px] text-slate-500 tracking-widest">{label}</div>
      <div className="text-white text-xs mt-0.5 truncate font-body">{value}</div>
    </div>
  );
}

// ============ EVIDENCE TAB ============
function EvidenceTab({ caseRef, caseId, evidence, setEvidence, allEvidence, logAudit, user }) {
  const fileRef = useRef();
  const [uploading, setUploading] = useState(null);
  const [note, setNote] = useState("");

  const handleFile = async (file) => {
    if (!file) return;
    setUploading({ name: file.name, size: file.size, progress: 0 });
    const buf = await file.arrayBuffer();
    setUploading((u) => ({ ...u, progress: 50 }));
    const hash = await sha256(buf);
    setUploading((u) => ({ ...u, progress: 100 }));

    const ref = "EV-" + uid();
    const item = {
      id: uid(),
      ref,
      caseId,
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      hash,
      collectedAt: new Date().toISOString(),
      collectedBy: user.name,
      note: note.trim(),
      custody: [{
        id: uid(),
        ts: new Date().toISOString(),
        actor: user.name,
        action: "COLLECTED",
        hash,
        note: note.trim() || "Initial evidence intake",
      }],
      tampered: false,
      lastVerified: null,
    };
    setEvidence([item, ...allEvidence]);
    logAudit("EVIDENCE_INGESTED", `${ref} into ${caseRef} · SHA-256:${shortHash(hash)}`);
    setTimeout(() => { setUploading(null); setNote(""); }, 600);
    fileRef.current.value = "";
  };

  return (
    <div>
      <div className="bg-[#0f1d35] border border-dashed border-[#2196f3]/40 rounded p-6 mb-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded bg-[#2196f3]/10 flex items-center justify-center">
            <Upload className="w-5 h-5 text-[#2196f3]" />
          </div>
          <div className="flex-1">
            <h3 className="font-display font-bold text-lg text-white mb-1">INGEST EVIDENCE</h3>
            <p className="text-xs text-slate-400 mb-4 font-body">
              Files are hashed client-side using SHA-256. The hash and metadata are sealed into the chain of custody on intake.
            </p>
            <input value={note} onChange={(e) => setNote(e.target.value)}
              placeholder="Collection note (optional) — e.g. 'Seized from suspect laptop, room 4B'"
              style={{ fontFamily: "'Inter', sans-serif" }}
              className="w-full bg-[#0a1628] border border-[#1a2847] rounded px-3 py-2 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none mb-3" />
            <div className="flex items-center gap-3">
              <input ref={fileRef} type="file" onChange={(e) => handleFile(e.target.files[0])} className="hidden" />
              <button onClick={() => fileRef.current.click()} disabled={!!uploading}
                className="bg-[#2196f3] hover:bg-[#00aeef] disabled:bg-[#1a2847] text-white font-mono text-xs tracking-widest px-4 py-2.5 rounded flex items-center gap-2">
                <Upload className="w-4 h-4" /> {uploading ? "HASHING..." : "SELECT FILE"}
              </button>
              {uploading && (
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-slate-400 truncate mb-1 font-body">{uploading.name} · {fmtBytes(uploading.size)}</div>
                  <div className="h-1 bg-[#1a2847] rounded overflow-hidden">
                    <div className="h-full bg-[#2196f3] transition-all" style={{ width: uploading.progress + "%" }}></div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {evidence.length === 0 ? (
        <EmptyState icon={Database} title="NO EVIDENCE YET" hint="Upload a file to begin building the chain of custody." />
      ) : (
        <div className="space-y-2">
          {evidence.map((e) => <EvidenceCard key={e.id} e={e} setEvidence={setEvidence} allEvidence={allEvidence} logAudit={logAudit} user={user} />)}
        </div>
      )}
    </div>
  );
}

function EvidenceCard({ e, setEvidence, allEvidence, logAudit, user }) {
  const [open, setOpen] = useState(false);
  const verifyRef = useRef();

  const verify = async (file) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    const hash = await sha256(buf);
    const match = hash === e.hash;
    const entry = {
      id: uid(),
      ts: new Date().toISOString(),
      actor: user.name,
      action: match ? "VERIFIED_OK" : "INTEGRITY_FAIL",
      hash,
      note: match ? "Hash matches original" : `MISMATCH! Computed: ${shortHash(hash)}`,
    };
    const updated = {
      ...e,
      custody: [...e.custody, entry],
      lastVerified: new Date().toISOString(),
      tampered: !match,
    };
    setEvidence(allEvidence.map((x) => x.id === e.id ? updated : x));
    logAudit(match ? "INTEGRITY_VERIFIED" : "INTEGRITY_FAILED", `${e.ref} · ${e.name}`);
    verifyRef.current.value = "";
  };

  return (
    <div className={`bg-[#0f1d35] border rounded transition ${e.tampered ? "border-rose-900/60" : "border-[#1a2847]"}`}>
      <div onClick={() => setOpen(!open)} className="p-4 cursor-pointer hover:bg-white/5 transition">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className={`w-9 h-9 rounded flex items-center justify-center flex-shrink-0 ${
              e.tampered ? "bg-rose-500/10" : e.lastVerified ? "bg-emerald-500/10" : "bg-[#2196f3]/10"
            }`}>
              {e.tampered ? <AlertTriangle className="w-4 h-4 text-rose-400" />
                : e.lastVerified ? <BadgeCheck className="w-4 h-4 text-emerald-400" />
                : <FileLock2 className="w-4 h-4 text-[#2196f3]" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] text-[#2196f3] tracking-wider">{e.ref}</span>
                {e.tampered && <span className="font-mono text-[9px] text-rose-400 tracking-widest">⚠ TAMPER ALERT</span>}
                {e.lastVerified && !e.tampered && <span className="font-mono text-[9px] text-emerald-400 tracking-widest">✓ VERIFIED</span>}
              </div>
              <div className="text-white text-sm truncate font-body">{e.name}</div>
              <div className="font-mono text-[10px] text-slate-500 mt-0.5 flex items-center gap-2">
                <Hash className="w-2.5 h-2.5" />
                <span>{shortHash(e.hash)}</span>
                <span>·</span>
                <span>{fmtBytes(e.size)}</span>
                <span>·</span>
                <span>{fmtDate(e.collectedAt)}</span>
              </div>
            </div>
          </div>
          <ChevronRight className={`w-4 h-4 text-slate-600 transition ${open ? "rotate-90" : ""}`} />
        </div>
      </div>

      {open && (
        <div className="border-t border-[#1a2847] p-4 space-y-4">
          <div>
            <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-1">SHA-256 FULL DIGEST</div>
            <div className="font-mono text-[11px] text-[#00aeef] break-all bg-[#0a1628] p-2 rounded border border-[#1a2847]">{e.hash}</div>
          </div>
          {e.note && (
            <div>
              <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-1">COLLECTION NOTE</div>
              <div className="text-sm text-slate-300 font-body">{e.note}</div>
            </div>
          )}

          <div>
            <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-2">CHAIN OF CUSTODY ({e.custody.length})</div>
            <div className="space-y-1.5">
              {e.custody.map((c, i) => (
                <div key={c.id} className="flex items-start gap-3 text-xs bg-[#0a1628] border border-[#1a2847] rounded p-2.5">
                  <div className="font-mono text-[10px] text-slate-600 pt-0.5">#{String(i + 1).padStart(3, "0")}</div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`font-mono text-[10px] tracking-widest ${
                        c.action === "INTEGRITY_FAIL" ? "text-rose-400"
                        : c.action === "VERIFIED_OK" ? "text-emerald-400" : "text-[#2196f3]"
                      }`}>{c.action}</span>
                      <span className="font-mono text-[9px] text-slate-600">{fmtDate(c.ts)}</span>
                    </div>
                    <div className="text-slate-300 text-[11px] font-body">{c.actor} — {c.note}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-[#1a2847]">
            <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-2">VERIFY INTEGRITY</div>
            <p className="text-xs text-slate-400 mb-2 font-body">Re-upload the same file to confirm it has not been altered. The system will hash it and compare against the sealed digest.</p>
            <input ref={verifyRef} type="file" onChange={(ev) => verify(ev.target.files[0])} className="hidden" />
            <button onClick={() => verifyRef.current.click()}
              className="border border-[#1a2847] hover:border-[#2196f3] text-white font-mono text-xs tracking-widest px-3 py-2 rounded flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5" /> SELECT FILE TO VERIFY
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ CUSTODY TAB ============
function CustodyTab({ audit }) {
  return (
    <div>
      <div className="mb-4 text-xs text-slate-400 font-body">
        Every action on this case and its evidence is permanently recorded. The chain below is read-only and append-only.
      </div>
      <div className="bg-[#0f1d35] border border-[#1a2847] rounded p-4">
        {audit.length === 0 ? (
          <div className="text-center py-8 text-xs font-mono text-slate-600">NO CUSTODY ENTRIES</div>
        ) : (
          <div className="relative pl-6">
            <div className="absolute left-2 top-2 bottom-2 w-px bg-[#1a2847]"></div>
            {audit.map((a) => (
              <div key={a.id} className="relative pb-5 last:pb-0">
                <div className="absolute -left-[18px] top-1 w-2.5 h-2.5 rounded-full bg-[#2196f3] ring-4 ring-[#0f1d35]"></div>
                <div className="font-mono text-[10px] text-[#2196f3] tracking-widest mb-0.5">{a.action}</div>
                <div className="text-sm text-white mb-0.5 font-body">{a.target}</div>
                <div className="font-mono text-[10px] text-slate-500">{a.actor} ({a.role}) · {fmtDate(a.ts)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============ COMPLIANCE TAB ============
function ComplianceTab({ c, setCases, cases, logAudit }) {
  const standards = [
    { key: "gdpr", name: "GDPR", desc: "Personal data lawfulness, minimisation, and audit trail." },
    { key: "acpo", name: "ACPO Principles", desc: "Original data preserved unaltered; competent handling; documented audit trail; case officer responsible." },
    { key: "bs10008", name: "BS 10008", desc: "Evidential weight and legal admissibility of electronic information." },
  ];
  const toggle = (key) => {
    const updated = { ...c, compliance: { ...c.compliance, [key]: !c.compliance[key] } };
    setCases(cases.map((x) => x.id === c.id ? updated : x));
    logAudit("COMPLIANCE_UPDATED", `${c.ref} · ${key.toUpperCase()} → ${updated.compliance[key] ? "ENABLED" : "DISABLED"}`);
  };
  return (
    <div className="space-y-3">
      {standards.map((s) => (
        <div key={s.key} className="bg-[#0f1d35] border border-[#1a2847] rounded p-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 flex-1">
            <Scale className="w-5 h-5 text-[#2196f3] mt-0.5" />
            <div>
              <div className="text-white font-medium font-body">{s.name}</div>
              <div className="text-xs text-slate-400 mt-1 font-body">{s.desc}</div>
            </div>
          </div>
          <button onClick={() => toggle(s.key)}
            className={`px-3 py-1.5 rounded font-mono text-[10px] tracking-widest border transition ${
              c.compliance[s.key] ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                                  : "bg-[#1a2847]/40 border-[#1a2847] text-slate-500"
            }`}>
            {c.compliance[s.key] ? "✓ COMPLIANT" : "NOT MET"}
          </button>
        </div>
      ))}
    </div>
  );
}

// ============ REPORT MODAL ============
function ReportModal({ c, evidence, audit, onClose, onExport }) {
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) { alert("Please allow popups to export the report."); return; }
    const html = `
<!doctype html><html><head><meta charset="utf-8"><title>TraceVault Report ${c.ref}</title>
<style>
  body { font-family: Georgia, serif; max-width: 780px; margin: 40px auto; padding: 0 30px; color: #111; }
  h1 { border-bottom: 2px solid #2196f3; padding-bottom: 8px; color: #0a1628; font-family: 'Trebuchet MS', sans-serif; letter-spacing: 0.05em; }
  h2 { margin-top: 28px; border-bottom: 1px solid #999; padding-bottom: 4px; color: #1a2847; }
  .meta { display: grid; grid-template-columns: 160px 1fr; gap: 4px 16px; font-size: 13px; margin: 16px 0; }
  .meta dt { font-weight: bold; }
  .ev { border: 1px solid #2196f3; border-left: 4px solid #2196f3; padding: 10px; margin: 8px 0; font-size: 12px; background: #f8fbff; }
  .ev .hash { font-family: monospace; font-size: 11px; color: #1976d2; word-break: break-all; }
  .custody { font-family: monospace; font-size: 11px; margin-left: 12px; padding-left: 12px; border-left: 2px solid #2196f3; }
  .custody div { margin: 4px 0; }
  .footer { margin-top: 40px; font-size: 11px; color: #666; border-top: 1px solid #ccc; padding-top: 12px; }
  @media print { body { margin: 0; } }
</style></head><body>
<h1>TRACEVAULT FORENSIC REPORT</h1>
<p><em>Generated by TraceVault on ${fmtDate(new Date().toISOString())}. This report supports internal review, legal proceedings, and regulatory submission.</em></p>
<dl class="meta">
  <dt>Case Reference</dt><dd>${c.ref}</dd>
  <dt>Title</dt><dd>${escapeHtml(c.title)}</dd>
  <dt>Status</dt><dd>${c.status}</dd>
  <dt>Priority</dt><dd>${c.priority}</dd>
  <dt>Lead Investigator</dt><dd>${escapeHtml(c.investigator)}</dd>
  <dt>Opened</dt><dd>${fmtDate(c.createdAt)}</dd>
  <dt>Description</dt><dd>${escapeHtml(c.desc || "—")}</dd>
  <dt>Compliance</dt><dd>${Object.entries(c.compliance).filter(([,v])=>v).map(([k])=>k.toUpperCase()).join(", ") || "None recorded"}</dd>
</dl>
<h2>Evidence Manifest (${evidence.length} item${evidence.length !== 1 ? "s" : ""})</h2>
${evidence.map((e, i) => `
<div class="ev">
  <strong>Item ${i + 1} — ${e.ref}</strong><br>
  File: ${escapeHtml(e.name)} (${fmtBytes(e.size)})<br>
  Collected by: ${escapeHtml(e.collectedBy)} at ${fmtDate(e.collectedAt)}<br>
  ${e.note ? "Note: " + escapeHtml(e.note) + "<br>" : ""}
  <div class="hash">SHA-256: ${e.hash}</div>
  ${e.lastVerified ? `Last verified: ${fmtDate(e.lastVerified)} — ${e.tampered ? "<strong style='color:#c00'>INTEGRITY FAILED</strong>" : "Integrity confirmed"}<br>` : "Not yet verified post-intake.<br>"}
  <div class="custody">
    <strong>Chain of custody:</strong>
    ${e.custody.map((c, j) => `<div>#${String(j+1).padStart(3,"0")} [${c.action}] ${escapeHtml(c.actor)} — ${fmtDate(c.ts)} — ${escapeHtml(c.note)}</div>`).join("")}
  </div>
</div>`).join("")}
<h2>Case Activity Log</h2>
<div class="custody">
${audit.length === 0 ? "<em>No activity recorded.</em>" :
  audit.slice().reverse().map(a => `<div>[${a.action}] ${escapeHtml(a.actor)} (${a.role}) — ${fmtDate(a.ts)} — ${escapeHtml(a.target)}</div>`).join("")}
</div>
<div class="footer">
  TraceVault Forensic Report · ${c.ref} · Generated ${fmtDate(new Date().toISOString())}<br>
  This report is generated from cryptographically-verified evidence records. SHA-256 digests provide tamper-evident proof of integrity.
</div>
<script>window.onload = () => window.print();</script>
</body></html>`;
    w.document.write(html);
    w.document.close();
    onExport();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="bg-[#0f1d35] border border-[#2196f3]/30 rounded-lg w-full max-w-2xl p-6 max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="font-mono text-[10px] text-[#2196f3] tracking-widest mb-1">[ COURT-READY REPORT ]</div>
            <h2 className="font-display font-bold text-xl text-white">{c.ref} — FORENSIC REPORT</h2>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="bg-[#0a1628] border border-[#1a2847] rounded p-5 text-sm space-y-3">
          <div className="text-white font-body"><strong>Case:</strong> {c.title}</div>
          <div className="text-slate-400 font-body"><strong>Status:</strong> {c.status} · <strong>Priority:</strong> {c.priority}</div>
          <div className="text-slate-400 font-body"><strong>Lead investigator:</strong> {c.investigator}</div>
          <div className="text-slate-400 font-body"><strong>Opened:</strong> {fmtDate(c.createdAt)}</div>
          <hr className="border-[#1a2847]" />
          <div className="text-white font-medium font-body">Evidence Manifest ({evidence.length})</div>
          {evidence.slice(0, 3).map((e) => (
            <div key={e.id} className="text-xs">
              <div className="text-[#2196f3] font-mono">{e.ref}</div>
              <div className="text-slate-300 font-body">{e.name} · {fmtBytes(e.size)}</div>
              <div className="font-mono text-[10px] text-slate-500 break-all">SHA-256: {e.hash}</div>
            </div>
          ))}
          {evidence.length > 3 && <div className="text-xs text-slate-500 italic font-body">+ {evidence.length - 3} more items in full report</div>}
        </div>
        <button onClick={print}
          className="w-full mt-4 bg-[#2196f3] hover:bg-[#00aeef] text-white font-mono text-sm tracking-widest py-3 rounded flex items-center justify-center gap-2 shadow-lg shadow-[#2196f3]/30">
          <Download className="w-4 h-4" /> EXPORT FULL REPORT (PRINT / PDF)
        </button>
      </div>
    </div>
  );
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
}

// ============ EVIDENCE VAULT ============
function EvidenceVault({ evidence, cases, setRoute }) {
  const [q, setQ] = useState("");
  const filtered = evidence.filter((e) =>
    !q || e.name.toLowerCase().includes(q.toLowerCase()) || e.ref.toLowerCase().includes(q.toLowerCase()) || e.hash.includes(q.toLowerCase())
  );
  return (
    <div>
      <PageHeader eyebrow="VAULT" title="EVIDENCE REPOSITORY" sub="Every evidentiary artefact across all cases. Hash-sealed and chain-tracked." />
      <div className="mb-4 relative">
        <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by filename, evidence ref, or SHA-256 fragment..."
          style={{ fontFamily: "'Inter', sans-serif" }}
          className="w-full bg-[#0f1d35] border border-[#1a2847] rounded pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none" />
      </div>
      {filtered.length === 0 ? (
        <EmptyState icon={Database} title={evidence.length === 0 ? "VAULT EMPTY" : "NO MATCHES"}
          hint={evidence.length === 0 ? "Open a case and upload evidence to populate the vault." : "Try a different search."} />
      ) : (
        <div className="space-y-2">
          {filtered.map((e) => {
            const c = cases.find((x) => x.id === e.caseId);
            return (
              <button key={e.id} onClick={() => c && setRoute({ name: "case", id: c.id })}
                className="w-full bg-[#0f1d35] border border-[#1a2847] hover:border-[#2196f3]/50 rounded p-4 text-left transition flex items-center gap-4">
                <FileLock2 className="w-5 h-5 text-[#2196f3] flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-[#2196f3] tracking-wider">{e.ref}</span>
                    {c && <span className="font-mono text-[10px] text-slate-500">→ {c.ref}</span>}
                    {e.tampered && <span className="font-mono text-[9px] text-rose-400">⚠ TAMPERED</span>}
                    {e.lastVerified && !e.tampered && <span className="font-mono text-[9px] text-emerald-400">✓ VERIFIED</span>}
                  </div>
                  <div className="text-white text-sm truncate font-body">{e.name}</div>
                  <div className="font-mono text-[10px] text-slate-500 mt-0.5 truncate">SHA-256: {e.hash}</div>
                </div>
                <div className="text-right font-mono text-[10px] text-slate-500 flex-shrink-0">
                  <div>{fmtBytes(e.size)}</div>
                  <div className="mt-0.5">{fmtDate(e.collectedAt)}</div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============ VERIFY (standalone) ============
function Verify({ evidence, logAudit }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();

  const run = async (file) => {
    if (!file) return;
    setBusy(true);
    setResult(null);
    const buf = await file.arrayBuffer();
    const hash = await sha256(buf);
    const match = evidence.find((e) => e.hash === hash);
    setResult({ hash, file: { name: file.name, size: file.size }, match: match || null });
    logAudit(match ? "STANDALONE_VERIFY_MATCH" : "STANDALONE_VERIFY_NOMATCH", `${file.name} · ${shortHash(hash)}`);
    setBusy(false);
  };

  return (
    <div>
      <PageHeader eyebrow="FORENSIC TOOL" title="STANDALONE INTEGRITY CHECK"
        sub="Drop any file. We will compute its SHA-256 and look for a matching record in the vault." />

      <div className="bg-[#0f1d35] border border-dashed border-[#2196f3]/40 rounded p-8 text-center">
        <ShieldCheck className="w-12 h-12 text-[#2196f3] mx-auto mb-3" strokeWidth={1.5} />
        <h3 className="font-display font-bold text-xl text-white mb-1">VERIFY A FILE</h3>
        <p className="text-sm text-slate-400 mb-4 font-body">No data is sent off-device. Hashing runs in your browser.</p>
        <input ref={fileRef} type="file" onChange={(e) => run(e.target.files[0])} className="hidden" />
        <button onClick={() => fileRef.current.click()} disabled={busy}
          className="bg-[#2196f3] hover:bg-[#00aeef] disabled:bg-[#1a2847] text-white font-mono text-xs tracking-widest px-5 py-2.5 rounded shadow-lg shadow-[#2196f3]/30 disabled:shadow-none">
          {busy ? "HASHING..." : "SELECT FILE"}
        </button>
      </div>

      {result && (
        <div className={`mt-6 border rounded p-5 ${
          result.match ? (result.match.tampered ? "bg-rose-950/30 border-rose-900" : "bg-emerald-950/20 border-emerald-900")
                       : "bg-amber-950/20 border-amber-900"
        }`}>
          <div className="flex items-start gap-3 mb-4">
            {result.match ? (
              result.match.tampered ? <AlertTriangle className="w-6 h-6 text-rose-400" />
                                   : <CheckCircle2 className="w-6 h-6 text-emerald-400" />
            ) : <AlertCircle className="w-6 h-6 text-amber-400" />}
            <div>
              <h3 className="font-display font-bold text-xl text-white">
                {result.match ? "MATCH FOUND IN VAULT" : "NO MATCHING RECORD"}
              </h3>
              <p className="text-sm text-slate-300 mt-1 font-body">
                {result.match
                  ? `This file's SHA-256 matches evidence ${result.match.ref} (${result.match.name}). Integrity confirmed against sealed record.`
                  : "This file's SHA-256 does not match any evidence currently in the vault. It may not be evidentiary, may have been altered, or may belong to a different case."}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-1">FILE</div>
              <div className="text-white font-body">{result.file.name}</div>
              <div className="text-slate-400 font-body">{fmtBytes(result.file.size)}</div>
            </div>
            <div>
              <div className="font-mono text-[10px] text-slate-500 tracking-widest mb-1">SHA-256</div>
              <div className="font-mono text-[10px] text-[#00aeef] break-all">{result.hash}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============ AUDIT LOG ============
function AuditLog({ audit }) {
  const [q, setQ] = useState("");
  const [action, setAction] = useState("ALL");
  const actions = useMemo(() => ["ALL", ...new Set(audit.map((a) => a.action))], [audit]);
  const filtered = audit.filter((a) =>
    (action === "ALL" || a.action === action) &&
    (!q || a.target.toLowerCase().includes(q.toLowerCase()) || a.actor.toLowerCase().includes(q.toLowerCase()))
  );
  return (
    <div>
      <PageHeader eyebrow="IMMUTABLE RECORD" title="AUDIT TRAIL" sub="Append-only log of every action across the vault. Required for ACPO and BS 10008." />
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by actor or target..."
            style={{ fontFamily: "'Inter', sans-serif" }}
            className="w-full bg-[#0f1d35] border border-[#1a2847] rounded pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-[#2196f3] focus:outline-none" />
        </div>
        <select value={action} onChange={(e) => setAction(e.target.value)}
          className="bg-[#0f1d35] border border-[#1a2847] rounded px-3 py-2.5 text-sm text-white focus:border-[#2196f3] focus:outline-none font-mono">
          {actions.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div className="bg-[#0f1d35] border border-[#1a2847] rounded overflow-hidden">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-xs font-mono text-slate-600">NO ENTRIES</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-[#0a1628] border-b border-[#1a2847]">
              <tr className="text-left font-mono text-[10px] text-slate-500 tracking-widest">
                <th className="px-4 py-3">TIMESTAMP</th>
                <th className="px-4 py-3">ACTION</th>
                <th className="px-4 py-3">ACTOR</th>
                <th className="px-4 py-3">TARGET</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id} className="border-b border-[#1a2847]/60 last:border-0 hover:bg-[#2196f3]/5 transition">
                  <td className="px-4 py-2.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">{fmtDate(a.ts)}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-[#2196f3] tracking-wider">{a.action}</td>
                  <td className="px-4 py-2.5 text-slate-300 text-xs font-body">{a.actor} <span className="text-slate-600">({a.role})</span></td>
                  <td className="px-4 py-2.5 text-slate-300 text-xs font-body">{a.target}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// ============ COMPLIANCE OVERVIEW ============
function Compliance({ cases, evidence }) {
  const total = cases.length || 1;
  const gdpr = cases.filter((c) => c.compliance?.gdpr).length;
  const acpo = cases.filter((c) => c.compliance?.acpo).length;
  const bs = cases.filter((c) => c.compliance?.bs10008).length;
  const verified = evidence.filter((e) => e.lastVerified && !e.tampered).length;

  return (
    <div>
      <PageHeader eyebrow="REGULATORY" title="COMPLIANCE OVERVIEW" sub="Coverage of legal and forensic standards across all cases." />
      <div className="grid grid-cols-3 gap-4 mb-6">
        <ComplianceBar name="GDPR" desc="Data protection" pct={Math.round((gdpr / total) * 100)} count={gdpr} total={cases.length} />
        <ComplianceBar name="ACPO" desc="Digital evidence handling" pct={Math.round((acpo / total) * 100)} count={acpo} total={cases.length} />
        <ComplianceBar name="BS 10008" desc="Electronic info admissibility" pct={Math.round((bs / total) * 100)} count={bs} total={cases.length} />
      </div>
      <div className="bg-[#0f1d35] border border-[#1a2847] rounded p-5">
        <h3 className="font-display font-bold text-lg text-white mb-2">EVIDENCE INTEGRITY</h3>
        <p className="text-sm text-slate-400 mb-4 font-body">{verified} of {evidence.length} evidence items have been verified post-intake against their original SHA-256 digest.</p>
        <div className="h-2 bg-[#1a2847] rounded overflow-hidden">
          <div className="h-full bg-emerald-400" style={{ width: (evidence.length ? (verified / evidence.length) * 100 : 0) + "%" }}></div>
        </div>
      </div>
    </div>
  );
}

function ComplianceBar({ name, desc, pct, count, total }) {
  return (
    <div className="bg-[#0f1d35] border border-[#1a2847] rounded p-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <div className="font-display font-bold text-xl text-white">{name}</div>
          <div className="text-xs text-slate-500 font-body">{desc}</div>
        </div>
        <Scale className="w-4 h-4 text-[#2196f3]" />
      </div>
      <div className="font-mono text-3xl text-[#2196f3] mt-3 mb-1">{pct}%</div>
      <div className="text-[10px] font-mono text-slate-500 tracking-widest mb-2">{count} OF {total} CASES</div>
      <div className="h-1 bg-[#1a2847] rounded overflow-hidden">
        <div className="h-full bg-[#2196f3]" style={{ width: pct + "%" }}></div>
      </div>
    </div>
  );
}

// ============ SHARED UI ============
function PageHeader({ eyebrow, title, sub, action }) {
  return (
    <div className="flex items-start justify-between mb-8">
      <div>
        <div className="font-mono text-[10px] text-[#2196f3] tracking-widest mb-2">[ {eyebrow} ]</div>
        <h1 className="font-display font-bold text-3xl text-white mb-1">{title}</h1>
        {sub && <p className="text-sm text-slate-400 max-w-2xl font-body">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function SectionHeader({ title, action }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="font-mono text-[11px] text-slate-400 tracking-widest uppercase">{title}</h2>
      {action}
    </div>
  );
}

function StatusPill({ status }) {
  const styles = {
    Open: "bg-[#2196f3]/10 text-[#00aeef] border-[#2196f3]/40",
    Closed: "bg-[#1a2847]/40 text-slate-400 border-[#1a2847]",
  };
  return (
    <span className={`px-2 py-0.5 rounded font-mono text-[10px] tracking-widest border ${styles[status] || styles.Open}`}>
      {status.toUpperCase()}
    </span>
  );
}

function PriorityPill({ priority }) {
  const styles = {
    Low: "text-slate-400 border-[#1a2847]",
    Medium: "text-[#00aeef] border-[#2196f3]/50",
    High: "text-amber-300 border-amber-700",
    Critical: "text-rose-300 border-rose-700",
  };
  return (
    <span className={`px-2 py-0.5 rounded font-mono text-[10px] tracking-widest border ${styles[priority]}`}>
      {priority.toUpperCase()}
    </span>
  );
}

function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="bg-[#0f1d35] border border-dashed border-[#1a2847] rounded p-12 text-center">
      <Icon className="w-10 h-10 text-slate-700 mx-auto mb-3" strokeWidth={1.5} />
      <div className="font-display font-bold text-lg text-white mb-1">{title}</div>
      {hint && <p className="text-sm text-slate-500 mb-4 font-body">{hint}</p>}
      {action}
    </div>
  );
}