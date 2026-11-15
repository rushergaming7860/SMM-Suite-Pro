import React, { useState, useEffect } from 'react';
import { getActivities } from '../utils/activityLog';
import { Play, Pause, RotateCcw, Check, Plus, Clock, Calendar, Flag, Trash2, StopCircle, Target, Flame, ChevronRight, ChevronDown, MoreVertical, Pencil, FolderKanban, ChevronLeft, LayoutList } from 'lucide-react';

// ICON SYSTEM
const I = ({ n, s = 15, c = "currentColor", w = 1.6 }) => {
  const d = {
    users: <><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></>,
    zap: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    download: <><path d="M12 3v13M7 11l5 5 5-5" /><path d="M5 21h14" /></>,
    trending: <><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></>,
    instagram: <><rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></>,
    youtube: <><path d="M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 00-1.95 1.96A29 29 0 001 12a29 29 0 00.46 5.58A2.78 2.78 0 003.41 19.6C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 001.95-1.95A29 29 0 0023 12a29 29 0 00-.46-5.58z" /><polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" stroke="none" /></>,
    facebook: <path d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />,
    tiktok: <path d="M9 12a4 4 0 104 4V4a5 5 0 005 5" />,
    sparkle: <><path d="M12 3l1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5z" /><path d="M5 3l.75 2.25L8 6l-2.25.75L5 9l-.75-2.25L2 6l2.25-.75z" /><path d="M19 15l.75 2.25L22 18l-2.25.75L19 21l-.75-2.25L16 18l2.25-.75z" /></>,
    activity: <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />,
  };
  
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      {d[n] || <circle cx="12" cy="12" r="10" />}
    </svg>
  );
};

const Doughnut = ({ data, size = 64, thickness = 10 }) => {
  const r = (size - thickness) / 2;
  const cx = size / 2, cy = size / 2;
  const circ = 2 * Math.PI * r;
  const total = data.reduce((a, d) => a + d.v, 0);
  let offset = 0;
  const gap = 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={thickness} />
      {data.map((d, i) => {
        const pct = d.v / total;
        const len = pct * circ - gap;
        const seg = (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none"
            stroke={d.c} strokeWidth={thickness}
            strokeDasharray={`${len} ${circ - len}`}
            strokeDashoffset={-offset} strokeLinecap="butt" />
        );
        offset += pct * circ;
        return seg;
      })}
    </svg>
  );
};

const Sparkline = ({ data, w = 80, h = 28, color = "var(--brand-primary)" }) => {
  const mn = Math.min(...data), mx = Math.max(...data);
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - mn) / (mx - mn || 1)) * h;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const DASH_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500;600;700&family=Outfit:wght@300;400;500;600;700;800&display=swap');

.ent-dash-shell {
  --e0: var(--bg-app);
  --e1: var(--bg-surface);
  --e2: var(--bg-card);
  --e3: var(--bg-elev-2);
  --e4: var(--bg-surface-hover);
  --e5: var(--bg-active);
  --bd0: rgba(255,255,255,0.06);
  --bd1: rgba(255,255,255,0.09);
  --bd2: rgba(255,255,255,0.13);
  --ind-300: var(--brand-hover);
  --ind-400: var(--brand-primary);
  --ind-500: var(--brand-primary);
  --ind-glow: rgba(170,181,196,0.18);
  --em-400: var(--success);
  --rose-400: var(--danger);
  --amb-400: #fbbf24;
  --ok-1: oklch(65% 0.18 264);
  --ok-2: oklch(65% 0.17 162);
  --ok-3: oklch(65% 0.17 30);
  --ok-4: oklch(65% 0.18 0);
  --ok-5: oklch(65% 0.16 210);
  --t1: var(--text-primary);
  --t2: var(--text-secondary);
  --t3: var(--text-tertiary);
  --t4: var(--text-dim);
  --ff-head: 'Outfit', sans-serif;
  --ff-mono: 'Geist Mono', monospace;

  font-family: var(--ff-head);
  color: var(--t1);
  font-size: 14px;
}
.ent-dash-shell * { box-sizing: border-box; }

.ent-dash-shell {
  display: flex;
  flex-direction: column;
}

@keyframes fadeUp   { from { opacity:0; transform:translateY(6px) } to { opacity:1; transform:translateY(0) } }
@keyframes popIn    { from { opacity:0; transform:scale(.97) } to { opacity:1; transform:scale(1) } }
@keyframes barRise  { from{transform:scaleY(0)} to{transform:scaleY(1)} }

.card { background: var(--e2); border:1px solid var(--bd0); border-radius:10px; overflow:hidden; }
.card-hd { display:flex; align-items:center; justify-content:space-between; padding: 11px 14px; border-bottom:1px solid var(--bd0); }
.card-title { font-size:12.5px; font-weight:600; display:flex; align-items:center; gap:7px; }
.pip { width:5px; height:5px; border-radius:50%; background:var(--ind-400); flex-shrink:0; }

.stats-row { display:grid; grid-template-columns:repeat(4, 1fr); gap:10px; margin-bottom:16px; }
@media (max-width: 1024px) {
  .stats-row { grid-template-columns:repeat(2, 1fr); }
}
.stat-card {
  background:var(--e2); border:1px solid var(--bd0); border-radius:10px;
  padding:14px; position:relative; overflow:hidden; transition:border-color .15s;
  animation: fadeUp .3s ease both;
}
.stat-card::after {
  content:''; position:absolute; inset:0; top:auto; height:1px;
  background:linear-gradient(90deg,transparent,var(--ind-500) 50%,transparent);
  opacity:0; transition:opacity .2s;
}
.stat-card:hover { border-color:var(--bd1); }
.stat-card:hover::after { opacity:1; }
.stat-top { display:flex; align-items:flex-start; justify-content:space-between; margin-bottom:10px; }
.stat-icon-wrap { width:32px; height:32px; border-radius:8px; display:flex; align-items:center; justify-content:center; }
.stat-delta { font-size:9px; font-weight:700; padding:2px 6px; border-radius:99px; font-family:var(--ff-mono); }
.badge-em  { background:rgba(52,211,153,0.1);   color:var(--em-400);   border:1px solid rgba(52,211,153,0.22); }
.badge-rose{ background:rgba(251,113,133,0.1); color:var(--rose-400); border:1px solid rgba(251,113,133,0.22); }
.stat-val { font-family:var(--ff-mono); font-size:20px; font-weight:700; line-height:1; margin-bottom:2px; }
.stat-lbl { font-size:10px; color:var(--t3); text-transform:uppercase; letter-spacing:.08em; }
.stat-spark { margin-top:8px; }

.dash-body { display:grid; grid-template-columns:1fr 340px 300px; gap:14px; }
@media (max-width: 1024px) {
  .dash-body { grid-template-columns: 1fr; }
}

.dash-main { display:flex; flex-direction:column; gap:14px; min-width:0; }
.dash-side { display:flex; flex-direction:column; gap:14px; }

.session-tab {
  padding:5px 12px; border-radius:5px; font-size:11px; font-weight:600;
  cursor:pointer; font-family:var(--ff-mono); letter-spacing:.03em;
  transition:all .12s; border:1px solid transparent;
}
.session-tab.on { background:var(--e3); border-color:var(--bd1); color:var(--t1); }
.session-tab:not(.on) { color:var(--t3); }
.session-tab:hover:not(.on) { color:var(--t2); }

.activity-item {
  display:flex; align-items:center; gap:10px; padding:9px 0;
  border-bottom:1px solid var(--bd0); animation:fadeUp .3s ease both;
}
.activity-item:last-child { border-bottom:none; }
.act-ico { width:28px; height:28px; border-radius:7px; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.act-ts { font-size:9px; color:var(--t3); font-family:var(--ff-mono); white-space:nowrap; }

.donut-stat { display:flex; align-items:center; gap:12px; }
.donut-legend { display:flex; flex-direction:column; gap:6px; }
.legend-item { display:flex; align-items:center; gap:7px; font-size:11px; }
.legend-dot { width:8px; height:8px; border-radius:2px; flex-shrink:0; }

.popover-item {
  display:flex; align-items:center; gap:8px; padding:7px 10px;
  border-radius:5px; cursor:pointer; font-size:12px; color:var(--t2);
  transition:all .1s; white-space:nowrap;
}
.popover-item:hover { background:var(--e4); color:var(--t1); }

.row { display:flex; align-items:center; gap:8px; }
.col { display:flex; flex-direction:column; gap:4px; }
.ml-auto { margin-left:auto; }
.mb12 { margin-bottom:12px; }
.mb16 { margin-bottom:16px; }
.t1 { color:var(--t1); } .t2{color:var(--t2);} .t3{color:var(--t3);}
.mono { font-family:var(--ff-mono); }
.f9 { font-size:9px; } .f10{font-size:10px;} .f11{font-size:11px;} .f12{font-size:12px;}
.fw6{font-weight:600;} .fw7{font-weight:700;}
.gap4{gap:4px;} .gap6{gap:6px;} .gap8{gap:8px;} .gap10{gap:10px;}
`;

const sparkData = {
  reach: [40, 55, 45, 70, 62, 85, 78],
  engage: [6, 7.2, 6.8, 8.1, 7.9, 8.7, 8.4],
  dl: [80, 120, 95, 140, 110, 180, 160],
  growth: [91, 93, 90, 95, 94, 96, 94],
};

const STATS = [
  { lbl: "Follower Reach", val: "2.4M", delta: "+12.5%", up: true, icon: "users", ok: "var(--ok-1)", spark: sparkData.reach },
  { lbl: "Engagement Rate", val: "8.7%", delta: "+3.2%", up: true, icon: "zap", ok: "var(--ok-2)", spark: sparkData.engage },
  { lbl: "Downloads", val: "1,247", delta: "+89", up: true, icon: "download", ok: "var(--ok-5)", spark: sparkData.dl },
  { lbl: "Growth Score", val: "94.2", delta: "-1.1%", up: false, icon: "trending", ok: "var(--ok-3)", spark: sparkData.growth },
];

const PLAT_DONUT = [
  { label: "Instagram", v: 42, c: "oklch(65% 0.18 0)" },
  { label: "YouTube", v: 31, c: "oklch(65% 0.17 30)" },
  { label: "TikTok", v: 18, c: "oklch(65% 0.16 210)" },
  { label: "Facebook", v: 9, c: "oklch(65% 0.15 264)" },
];

const FALLBACK_ACTIVITIES = [
  { icon: "youtube", ibg: "rgba(251,113,133,.1)", ic: "var(--rose-400)", ttl: "4K Asset Downloaded", sub: "studio.youtube.com", ts: "2m ago" },
  { icon: "instagram", ibg: "rgba(129,140,248,.1)", ic: "var(--ind-300)", ttl: "Insights Snapshot Saved", sub: "instagram.com/novabrand", ts: "14m ago" },
  { icon: "facebook", ibg: "rgba(52,211,153,.1)", ic: "var(--em-400)", ttl: "Caption Generated ×3", sub: "Facebook Post Campaign", ts: "1h ago" },
  { icon: "tiktok", ibg: "rgba(251,191,36,.1)", ic: "var(--amb-400)", ttl: "Reel Exported via yt-dlp", sub: "tiktok.com/@novabrand", ts: "3h ago" },
];

const Dashboard = ({ todos, setTodos, activeTodoId, setActiveTodoId, timerRunning, setTimerRunning, projects, setProjects }) => {
  const [activities, setActivities] = useState([]);
  const getDaysInMonth = (year, month) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year, month) => new Date(year, month, 1).getDay();

  
  
  const [todoTab, setTodoTab] = useState('tasks'); // 'tasks' | 'habits' | 'projects'
  const [activeDate, setActiveDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [schedulingTaskId, setSchedulingTaskId] = useState(null);
  const [dateOffset, setDateOffset] = useState(0);
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(() => new Date());
  const [newProject, setNewProject] = useState('');
  const [expandedProject, setExpandedProject] = useState(null);

  const getDaysArray = () => {
    const arr = [];
    const baseDate = new Date();
    baseDate.setDate(baseDate.getDate() + dateOffset);
    for (let i = -2; i <= 2; i++) {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + i);
      arr.push(d.toISOString().split('T')[0]);
    }
    return arr;
  };

  const getProjectProgress = (projectId) => {
    const projectTodos = todos.filter(t => t.projectId === projectId);
    if (projectTodos.length === 0) return { completed: 0, total: 0, percent: 0, nextTask: null, totalTime: 0 };
    const completed = projectTodos.filter(t => t.status === 'done').length;
    const nextTask = projectTodos.find(t => t.status !== 'done');
    const totalTime = projectTodos.reduce((sum, t) => sum + (t.timeSpent || 0), 0);
    return { completed, total: projectTodos.length, percent: Math.round((completed / projectTodos.length) * 100), nextTask, totalTime };
  };
  const [habits, setHabits] = useState(() => {
    const saved = localStorage.getItem('smm-habits');
    return saved ? JSON.parse(saved) : [];
  });
  const [newHabit, setNewHabit] = useState('');
  const [activeMenuId, setActiveMenuId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');

  useEffect(() => {
    const handler = () => setActiveMenuId(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);


  useEffect(() => {
    localStorage.setItem('smm-habits', JSON.stringify(habits));
  }, [habits]);

  const toggleHabit = (id) => {
    setHabits(prev => prev.map(h => {
      if (h.id === id) {
        const completed = !h.completedToday;
        return { 
          ...h, 
          completedToday: completed,
          streak: completed ? (h.streak || 0) + 1 : Math.max(0, (h.streak || 1) - 1)
        };
      }
      return h;
    }));
  };

  const [newTodo, setNewTodo] = useState('');
  const [todoPriority, setTodoPriority] = useState('Medium');


  

  useEffect(() => {
    const handleAddTodo = (e) => {
      const title = e.detail?.title;
      if (title) {
        const newTask = { id: Date.now().toString(), title, date: new Date().toISOString().split('T')[0], priority: 'Medium', status: 'pending', timeSpent: 0 };
        setTodos(prev => [newTask, ...prev]);
      }
    };
    window.addEventListener('add-todo', handleAddTodo);
    return () => window.removeEventListener('add-todo', handleAddTodo);
  }, []);



  const formatTime = (seconds) => {
    if (!seconds) return '0s';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + 'h ' : ''}${m > 0 ? m + 'm ' : ''}${s}s`;
  };

  const activeTodo = todos.find(t => t.id === activeTodoId);


  useEffect(() => {
    // Load activities
    const load = () => {
      const real = getActivities(8);
      setActivities(real.length > 0 ? real : FALLBACK_ACTIVITIES);
    };
    load();

    // Listen for new activities
    const handler = () => load();
    window.addEventListener('activity-logged', handler);
    // Refresh timestamps every minute
    const interval = setInterval(load, 60000);
    return () => {
      window.removeEventListener('activity-logged', handler);
      clearInterval(interval);
    };
  }, []);

  return (
    <>
      <style>{DASH_CSS}</style>
      <div className="ent-dash-shell" style={{ animation: "popIn .2s ease" }}>

        {/* Stats row with sparklines */}
        <div className="stats-row mb16">
          {STATS.map((s, i) => (
            <div className="stat-card" key={i} style={{ animationDelay: `${i * .06}s` }}>
              <div className="stat-top">
                <div className="stat-icon-wrap" style={{ background: `color-mix(in oklch, ${s.ok} 18%, transparent)` }}>
                  <I n={s.icon} s={15} c={s.ok} />
                </div>
                <div className={`stat-delta ${s.up ? "badge-em" : "badge-rose"}`} style={{ background: "none", border: "none", padding: 0, fontSize: 9 }}>
                  <span style={{ color: s.up ? "var(--em-400)" : "var(--rose-400)" }}>{s.delta}</span>
                </div>
              </div>
              <div className="stat-val">{s.val}</div>
              <div className="stat-lbl">{s.lbl}</div>
              <div className="stat-spark">
                <Sparkline data={s.spark} w={90} h={24} color={s.ok} />
              </div>
            </div>
          ))}
        </div>

        <div className="dash-body">
          <div className="dash-main">
            {/* Performance table-style chart */}
            <div className="card">
              <div className="card-hd">
                <div className="card-title"><span className="pip" /><span>Weekly Performance</span></div>
                <div className="row gap4">
                  {["7D", "14D", "30D"].map(p => (
                    <div key={p} className={p === "7D" ? "session-tab on" : "session-tab"} style={{ padding: "3px 9px", fontSize: 10 }}>{p}</div>
                  ))}
                </div>
              </div>
              <div style={{ padding: 16, display: "flex", alignItems: "flex-end", gap: 6, height: 160 }}>
                {[65, 85, 50, 95, 75, 110, 88].map((v, i) => {
                  const mx = 110;
                  return (
                    <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%" }}>
                      <div style={{ flex: 1, width: "100%", display: "flex", alignItems: "flex-end", gap: 2, position: "relative" }}>
                        <div style={{
                          width: "55%", height: `${(v / mx) * 100}%`,
                          background: "var(--ind-500)", borderRadius: "3px 3px 0 0",
                          transformOrigin: "bottom", animation: `barRise .5s cubic-bezier(.4,0,.2,1) ${i * .06}s both`,
                          transition: "opacity .15s", cursor: "default",
                        }} onMouseEnter={e => e.target.style.opacity = ".7"} onMouseLeave={e => e.target.style.opacity = "1"} />
                        <div style={{
                          width: "40%", height: `${(v * .65 / mx) * 100}%`,
                          background: "rgba(170,181,196,0.24)", borderRadius: "3px 3px 0 0",
                          transformOrigin: "bottom", animation: `barRise .5s cubic-bezier(.4,0,.2,1) ${i * .06 + .05}s both`,
                        }} />
                      </div>
                      <div style={{ fontSize: 9, color: "var(--t3)", fontFamily: "var(--ff-mono)" }}>
                        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"][i]}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div style={{ padding: "4px 16px 10px", display: "flex", gap: 14, fontSize: 9, color: "var(--t3)", fontFamily: "var(--ff-mono)" }}>
                {[["var(--ind-500)", "Views"], ["rgba(170,181,196,0.26)", "Reach"]].map(([c, l]) => (
                  <span key={l} className="row gap4">
                    <span style={{ width: 8, height: 8, background: c, borderRadius: 2, display: "inline-block" }} />{l}
                  </span>
                ))}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="card">
              <div className="card-hd">
                <div className="card-title"><span className="pip" /><span>Recent Activity</span></div>
                <span className="f9 mono t3">Last 24h</span>
              </div>
              <div style={{ padding: "0 14px" }}>
                {activities.map((a, i) => (
                  <div className="activity-item" key={i} style={{ animationDelay: `${i * .07}s` }}>
                    <div className="act-ico" style={{ background: a.ibg }}>
                      <I n={a.icon} s={13} c={a.ic} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className="f12 fw6">{a.ttl}</div>
                      <div className="f10 t3 mono" style={{ marginTop: 1 }}>{a.sub}</div>
                    </div>
                    <div className="act-ts">{a.ts}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>


          {/* TO-DO & HABITS PANEL */}
          <div className="dash-todo" style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', paddingBottom: 0 }}>
              {/* Custom Header with Tabs */}
              <div className="card-hd" style={{ padding: '0', display: 'flex', alignItems: 'center' }}>
                <div 
                  onClick={() => setTodoTab('tasks')}
                  style={{ flex: 1, padding: '12px 0', textAlign: 'center', cursor: 'pointer', fontSize: 12, fontWeight: 600, borderBottom: todoTab === 'tasks' ? '2px solid var(--em-400)' : '2px solid transparent', color: todoTab === 'tasks' ? 'var(--t1)' : 'var(--t3)', transition: 'all .2s' }}
                >
                  <Check size={14} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }} /> Tasks
                </div>
                <div 
                  onClick={() => setTodoTab('projects')}
                  style={{ flex: 1, padding: '12px 0', textAlign: 'center', cursor: 'pointer', fontSize: 12, fontWeight: 600, borderBottom: todoTab === 'projects' ? '2px solid var(--amb-400)' : '2px solid transparent', color: todoTab === 'projects' ? 'var(--t1)' : 'var(--t3)', transition: 'all .2s' }}
                >
                  <FolderKanban size={14} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }} /> Projects
                </div>
                <div 
                  onClick={() => setTodoTab('habits')}
                  style={{ flex: 1, padding: '12px 0', textAlign: 'center', cursor: 'pointer', fontSize: 12, fontWeight: 600, borderBottom: todoTab === 'habits' ? '2px solid var(--ind-500)' : '2px solid transparent', color: todoTab === 'habits' ? 'var(--t1)' : 'var(--t3)', transition: 'all .2s' }}
                >
                  <Target size={14} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 6 }} /> Habits
                </div>
              </div>

              {todoTab === 'habits' ? (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {/* Add Habit Form */}
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--bd0)', display: 'flex', gap: 8 }}>
                    <input 
                      type="text" 
                      placeholder="Enter a new daily habit..." 
                      value={newHabit}
                      onChange={e => setNewHabit(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && newHabit.trim()) {
                          const newTask = { id: Date.now().toString(), name: newHabit.trim(), completedToday: false, streak: 0 };
                          setHabits(prev => [newTask, ...prev]);
                          setNewHabit('');
                        }
                      }}
                      style={{ flex: 1, background: 'var(--e1)', border: '1px solid var(--bd0)', padding: '8px 12px', borderRadius: 6, color: 'var(--t1)', fontSize: 12, outline: 'none' }}
                    />
                    <button 
                      onClick={() => {
                        if (newHabit.trim()) {
                          const newTask = { id: Date.now().toString(), name: newHabit.trim(), completedToday: false, streak: 0 };
                          setHabits(prev => [newTask, ...prev]);
                          setNewHabit('');
                        }
                      }}
                      style={{ background: 'var(--e3)', color: 'var(--t1)', border: '1px solid var(--bd0)', borderRadius: 5, padding: '0 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background .1s' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* Habit List */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '0 14px' }} className="custom-scrollbar">
                    {habits.length === 0 && <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--t3)', fontSize: 12 }}>No habits yet. Start building streaks!</div>}
                    
                    {habits.map(habit => (
                      <div key={habit.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 0', borderBottom: '1px solid var(--bd0)', opacity: habit.completedToday ? 0.6 : 1, transition: 'all .2s' }}>
                        <div 
                          onClick={() => toggleHabit(habit.id)}
                          style={{ width: 22, height: 22, borderRadius: 6, border: `2px solid ${habit.completedToday ? 'var(--ind-500)' : 'var(--t3)'}`, background: habit.completedToday ? 'var(--ind-500)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                        >
                          {habit.completedToday && <Check size={14} color="#fff" strokeWidth={3} />}
                        </div>
                        
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {editingId === habit.id ? (
                            <input 
                              type="text" 
                              value={editingText}
                              autoFocus
                              onChange={e => setEditingText(e.target.value)}
                              onBlur={() => {
                                if (editingText.trim()) setHabits(prev => prev.map(h => h.id === habit.id ? { ...h, name: editingText.trim() } : h));
                                setEditingId(null);
                              }}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  if (editingText.trim()) setHabits(prev => prev.map(h => h.id === habit.id ? { ...h, name: editingText.trim() } : h));
                                  setEditingId(null);
                                }
                              }}
                              style={{ width: '100%', background: 'var(--e1)', border: '1px solid var(--ind-400)', padding: '4px 8px', borderRadius: 4, color: 'var(--t1)', fontSize: 12, outline: 'none' }}
                            />
                          ) : (
                            <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--t1)', textDecoration: habit.completedToday ? 'line-through' : 'none' }}>{habit.name}</div>
                          )}
                        </div>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          {habit.streak > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'rgba(251,146,60,0.1)', color: '#fb923c', padding: '4px 8px', borderRadius: 99, fontSize: 11, fontWeight: 700, marginRight: 6 }}>
                              <Flame size={12} fill="currentColor" /> {habit.streak}
                            </div>
                          )}
                          
                          <div style={{ position: 'relative' }}>
                            <button 
                              onClick={(e) => { e.stopPropagation(); setActiveMenuId(activeMenuId === habit.id ? null : habit.id); }}
                              style={{ background: 'transparent', color: 'var(--t3)', border: 'none', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                              onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                            >
                              <MoreVertical size={14} />
                            </button>
                            
                            {activeMenuId === habit.id && (
                              <div style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, background: 'var(--e2)', border: '1px solid var(--bd0)', borderRadius: 8, padding: 4, zIndex: 50, boxShadow: '0 4px 12px rgba(0,0,0,0.5)', minWidth: 120 }}>
                                <div 
                                  onClick={(e) => { e.stopPropagation(); setEditingId(habit.id); setEditingText(habit.name); setActiveMenuId(null); }}
                                  style={{ padding: '6px 10px', fontSize: 11, color: 'var(--t1)', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6 }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                ><Pencil size={12}/> Edit Habit</div>
                                
                                <div style={{ height: 1, background: 'var(--bd0)', margin: '4px 0' }} />
                                
                                <div 
                                  onClick={(e) => { e.stopPropagation(); setHabits(prev => prev.filter(h => h.id !== habit.id)); setActiveMenuId(null); }}
                                  style={{ padding: '6px 10px', fontSize: 11, color: 'var(--rose-400)', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6 }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,113,133,0.1)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                ><Trash2 size={12}/> Delete</div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : todoTab === 'tasks' ? (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              {/* Add Todo Form */}
              <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--bd0)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <input 
                  type="text" 
                  placeholder="What needs to be done?" 
                  value={newTodo}
                  onChange={e => setNewTodo(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && newTodo.trim()) {
                      const newTask = { id: Date.now().toString(), title: newTodo.trim(), date: activeDate, priority: todoPriority, status: 'pending', timeSpent: 0 };
                      setTodos(prev => [newTask, ...prev]);
                      setNewTodo('');
                    }
                  }}
                  style={{ width: '100%', background: 'var(--e1)', border: '1px solid var(--bd0)', padding: '8px 12px', borderRadius: 6, color: 'var(--t1)', fontSize: 12, outline: 'none' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <select 
                    value={todoPriority} 
                    onChange={e => setTodoPriority(e.target.value)}
                    style={{ background: 'transparent', border: 'none', color: 'var(--t2)', fontSize: 11, outline: 'none', cursor: 'pointer' }}
                  >
                    <option value="High" style={{background: 'var(--e2)'}}>High Priority</option>
                    <option value="Medium" style={{background: 'var(--e2)'}}>Medium Priority</option>
                    <option value="Low" style={{background: 'var(--e2)'}}>Low Priority</option>
                  </select>
                  <button 
                    onClick={() => {
                      if (newTodo.trim()) {
                        const newTask = { id: Date.now().toString(), title: newTodo.trim(), date: activeDate, priority: todoPriority, status: 'pending', timeSpent: 0 };
                        setTodos(prev => [newTask, ...prev]);
                        setNewTodo('');
                      }
                    }}
                    style={{ background: 'var(--e3)', color: 'var(--t1)', border: '1px solid var(--bd0)', borderRadius: 5, padding: '4px 10px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, transition: 'background .1s' }}
                  >
                    <Plus size={12} /> Add
                  </button>
                </div>
              </div>

              {/* Date Selector */}
              <div style={{ display: 'flex', alignItems: 'center', padding: '6px 14px', borderBottom: '1px solid var(--bd0)', gap: 8, background: 'var(--e1)' }}>
                <button onClick={() => setDateOffset(prev => prev - 1)} style={{ background: 'transparent', border: 'none', color: 'var(--t3)', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><ChevronLeft size={16} /></button>
                
                <div style={{ display: 'flex', flex: 1, justifyContent: 'space-between', gap: 2 }}>
                  {getDaysArray().map(d => {
                    const isSelected = d === activeDate;
                    const dateObj = new Date(d);
                    const dayLetter = dateObj.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0);
                    const dateNum = dateObj.getDate();
                    return (
                      <div 
                        key={d} 
                        onClick={() => {
                           setActiveDate(d);
                           const picked = new Date(d);
                           const today = new Date();
                           today.setHours(0,0,0,0);
                           picked.setHours(0,0,0,0);
                           const diffDays = Math.round((picked.getTime() - today.getTime()) / (1000 * 3600 * 24));
                           setDateOffset(diffDays);
                        }}
                        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, minWidth: 28, padding: '4px 2px', borderRadius: 8, cursor: 'pointer', background: isSelected ? 'var(--e2)' : 'transparent', border: isSelected ? '1px solid var(--bd0)' : '1px solid transparent', transition: 'all 0.2s' }}
                      >
                        <span style={{ fontSize: 10, fontWeight: 700, color: isSelected ? 'var(--em-400)' : 'var(--t3)' }}>{dayLetter}</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginTop: 1 }}>{dateNum}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="calendar-dropdown" style={{ position: 'relative', flexShrink: 0 }}>
                  <button onClick={() => setShowCalendar(!showCalendar)} style={{ background: 'transparent', border: 'none', color: showCalendar ? 'var(--em-400)' : 'var(--t2)', cursor: 'pointer', padding: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
                    <Calendar size={18} />
                  </button>
                  {showCalendar && (
                    <div style={{ position: 'absolute', right: 0, top: '100%', marginTop: 8, background: 'var(--e1)', border: '1px solid var(--bd0)', borderRadius: 8, padding: '8px 10px', width: 200, zIndex: 9999, boxShadow: '0 8px 32px rgba(0,0,0,0.8)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <button onClick={() => setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1))} style={{ background: 'transparent', border: 'none', color: 'var(--t2)', cursor: 'pointer', padding: 4 }}><ChevronLeft size={16} /></button>
                        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{calendarViewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}</div>
                        <button onClick={() => setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1))} style={{ background: 'transparent', border: 'none', color: 'var(--t2)', cursor: 'pointer', padding: 4 }}><ChevronRight size={16} /></button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, justifyItems: 'center', marginBottom: 8 }}>
                        {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <div key={d} style={{ fontSize: 10, color: 'var(--t3)', fontWeight: 600 }}>{d}</div>)}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, justifyItems: 'center' }}>
                        {Array.from({length: getFirstDayOfMonth(calendarViewDate.getFullYear(), calendarViewDate.getMonth())}).map((_, i) => <div key={`empty-${i}`} style={{ width: 22, height: 22 }}></div>)}
                        {Array.from({length: getDaysInMonth(calendarViewDate.getFullYear(), calendarViewDate.getMonth())}).map((_, i) => {
                          const dateNum = i + 1;
                          const dObj = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth(), dateNum, 12, 0, 0);
                          const dateStr = dObj.toISOString().split('T')[0];
                          const isSelected = dateStr === activeDate;
                          const isToday = dateStr === new Date().toISOString().split('T')[0];
                          const hasTask = todos.some(t => t.date === dateStr);
                          return (
                            <div 
                              key={dateNum} 
                              onClick={() => {
                                 setActiveDate(dateStr);
                                 setShowCalendar(false);
                                 const picked = new Date(dateStr);
                                 const today = new Date();
                                 today.setHours(0,0,0,0);
                                 picked.setHours(0,0,0,0);
                                 const diffDays = Math.round((picked.getTime() - today.getTime()) / (1000 * 3600 * 24));
                                 setDateOffset(diffDays);
                              }}
                              style={{ 
                                position: 'relative',
                                width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', 
                                borderRadius: '50%', cursor: 'pointer', fontSize: 11,
                                background: isSelected ? 'var(--em-400)' : 'transparent',
                                color: isSelected ? '#000' : (isToday ? 'var(--em-400)' : 'var(--t1)'),
                                fontWeight: isSelected || isToday ? 700 : 400
                              }}
                              onMouseEnter={e => !isSelected && (e.currentTarget.style.background = 'var(--e3)')}
                              onMouseLeave={e => !isSelected && (e.currentTarget.style.background = 'transparent')}
                            >
                              {dateNum}
                              {hasTask && (
                                <div style={{ position: 'absolute', bottom: 1, width: 4, height: 4, borderRadius: '50%', background: isSelected ? '#000' : 'var(--em-400)' }} />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <button onClick={() => setDateOffset(prev => prev + 1)} style={{ background: 'transparent', border: 'none', color: 'var(--t3)', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><ChevronRight size={16} /></button>
              </div>
              
              {/* Todo List */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '0 14px' }} className="custom-scrollbar">
                {todos.filter(t => t.date === activeDate && !t.projectId).length === 0 && <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--t3)', fontSize: 12 }}>No loose tasks for this date.</div>}
                
                {todos.filter(t => t.date === activeDate && !t.projectId).map(todo => (
                  <div key={todo.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 0', borderBottom: '1px solid var(--bd0)', opacity: todo.status === 'done' ? 0.5 : 1 }}>
                    {/* Checkbox */}
                    <div 
                      onClick={() => {
                        if (activeTodoId === todo.id) {
                          setActiveTodoId(null);
                          setTimerRunning(false);
                        }
                        setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, status: t.status === 'done' ? 'pending' : 'done' } : t));
                      }}
                      style={{ width: 18, height: 18, borderRadius: 4, border: `1px solid ${todo.status === 'done' ? 'var(--em-400)' : 'var(--t3)'}`, background: todo.status === 'done' ? 'var(--em-400)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0, marginTop: 2 }}
                    >
                      {todo.status === 'done' && <Check size={12} color="#fff" />}
                    </div>
                    
                    {/* Content */}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {editingId === todo.id ? (
                        <input 
                          type="text" 
                          value={editingText}
                          autoFocus
                          onChange={e => setEditingText(e.target.value)}
                          onBlur={() => {
                            if (editingText.trim()) setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, title: editingText.trim() } : t));
                            setEditingId(null);
                          }}
                          onKeyDown={e => {
                            if (e.key === 'Enter') {
                              if (editingText.trim()) setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, title: editingText.trim() } : t));
                              setEditingId(null);
                            }
                          }}
                          style={{ width: '100%', background: 'var(--e1)', border: '1px solid var(--ind-400)', padding: '4px 8px', borderRadius: 4, color: 'var(--t1)', fontSize: 12, outline: 'none' }}
                        />
                      ) : (
                        <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--t1)', textDecoration: todo.status === 'done' ? 'line-through' : 'none', wordBreak: 'break-word', lineHeight: 1.4 }}>{todo.title}</div>
                      )}
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6, fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 3, color: todo.priority === 'High' ? 'var(--rose-400)' : todo.priority === 'Medium' ? 'var(--amb-400)' : 'var(--ok-1)' }}>
                          <Flag size={10} /> {todo.priority}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                          <Clock size={10} /> {formatTime(todo.timeSpent)}
                        </span>
                      </div>
                    </div>
                    
                    {/* Actions */}
                    {todo.status !== 'done' && (
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                        {activeTodoId !== todo.id ? (
                          <button 
                            onClick={() => { setActiveTodoId(todo.id); setTimerRunning(true); }}
                            style={{ background: 'rgba(52,211,153,0.1)', color: 'var(--em-400)', border: '1px solid rgba(52,211,153,0.2)', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Start Task"
                          >
                            <Play size={12} fill="currentColor" />
                          </button>
                        ) : (
                          <button 
                            onClick={() => { setActiveTodoId(null); setTimerRunning(false); }}
                            style={{ background: 'rgba(251,113,133,0.1)', color: 'var(--rose-400)', border: '1px solid rgba(251,113,133,0.2)', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            title="Stop Task"
                          >
                            <StopCircle size={12} />
                          </button>
                        )}
                        
                        <div style={{ position: 'relative' }}>
                          <button 
                            onClick={(e) => { e.stopPropagation(); setActiveMenuId(activeMenuId === todo.id ? null : todo.id); }}
                            style={{ background: 'transparent', color: 'var(--t3)', border: 'none', width: 26, height: 26, borderRadius: 6, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                            onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <MoreVertical size={14} />
                          </button>
                          
                          {activeMenuId === todo.id && (
                            <div style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, background: 'var(--e2)', border: '1px solid var(--bd0)', borderRadius: 8, padding: 4, zIndex: 50, boxShadow: '0 4px 12px rgba(0,0,0,0.5)', minWidth: 120 }}>
                              <div 
                                onClick={(e) => { e.stopPropagation(); setEditingId(todo.id); setEditingText(todo.title); setActiveMenuId(null); }}
                                style={{ padding: '6px 10px', fontSize: 11, color: 'var(--t1)', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              ><Pencil size={12}/> Edit Name</div>

                              <div style={{ height: 1, background: 'var(--bd0)', margin: '4px 0' }} />
                              
                              <div 
                                onClick={(e) => { e.stopPropagation(); setSchedulingTaskId(todo.id); setActiveMenuId(null); }}
                                style={{ padding: '6px 10px', fontSize: 11, color: 'var(--t1)', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              ><Calendar size={12}/> Schedule Task</div>
                              
                              <div style={{ padding: '4px 10px', fontSize: 9, color: 'var(--t3)', textTransform: 'uppercase', marginTop: 4, letterSpacing: '0.05em' }}>Priority</div>
                              {['High', 'Medium', 'Low'].map(p => (
                                <div 
                                  key={p}
                                  onClick={(e) => { 
                                    e.stopPropagation(); 
                                    setTodos(prev => prev.map(t => t.id === todo.id ? { ...t, priority: p } : t));
                                    setActiveMenuId(null);
                                  }}
                                  style={{ padding: '4px 10px', fontSize: 11, color: todo.priority === p ? 'var(--em-400)' : 'var(--t2)', cursor: 'pointer', borderRadius: 4 }}
                                  onMouseEnter={e => e.currentTarget.style.background = 'var(--e4)'}
                                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                                >{p}</div>
                              ))}
                              
                              <div style={{ height: 1, background: 'var(--bd0)', margin: '4px 0' }} />
                              
                              <div 
                                onClick={(e) => { e.stopPropagation(); setTodos(prev => prev.filter(t => t.id !== todo.id)); setActiveMenuId(null); if (activeTodoId === todo.id) { setActiveTodoId(null); setTimerRunning(false); } }}
                                style={{ padding: '6px 10px', fontSize: 11, color: 'var(--rose-400)', cursor: 'pointer', borderRadius: 4, display: 'flex', alignItems: 'center', gap: 6 }}
                                onMouseEnter={e => e.currentTarget.style.background = 'rgba(251,113,133,0.1)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                              ><Trash2 size={12}/> Delete</div>
                            </div>
                          )}
                          
                          {/* INLINE SCHEDULING CALENDAR */}
                          {schedulingTaskId === todo.id && (
                            <div style={{ position: 'absolute', right: 0, top: '100%', marginTop: 4, background: 'var(--e1)', border: '1px solid var(--bd0)', borderRadius: 12, padding: 16, width: 260, zIndex: 99999, boxShadow: '0 16px 40px rgba(0,0,0,0.8)' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>Schedule Task</div>
                                <button onClick={(e) => { e.stopPropagation(); setSchedulingTaskId(null); }} style={{ background: 'transparent', border: 'none', color: 'var(--t3)', cursor: 'pointer' }}>&times;</button>
                              </div>
                              
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                                <button onClick={(e) => { e.stopPropagation(); setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() - 1, 1)); }} style={{ background: 'var(--e2)', border: '1px solid var(--bd0)', color: 'var(--t2)', cursor: 'pointer', padding: 4, borderRadius: 4 }}><ChevronLeft size={16} /></button>
                                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{calendarViewDate.toLocaleString('default', { month: 'long', year: 'numeric' })}</div>
                                <button onClick={(e) => { e.stopPropagation(); setCalendarViewDate(new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth() + 1, 1)); }} style={{ background: 'var(--e2)', border: '1px solid var(--bd0)', color: 'var(--t2)', cursor: 'pointer', padding: 4, borderRadius: 4 }}><ChevronRight size={16} /></button>
                              </div>
                              
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, justifyItems: 'center', marginBottom: 8 }}>
                                {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => <div key={d} style={{ fontSize: 10, color: 'var(--t3)', fontWeight: 600 }}>{d}</div>)}
                              </div>
                              
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, justifyItems: 'center' }}>
                                {Array.from({length: getFirstDayOfMonth(calendarViewDate.getFullYear(), calendarViewDate.getMonth())}).map((_, i) => <div key={`empty-${i}`} style={{ width: 24, height: 24 }}></div>)}
                                {Array.from({length: getDaysInMonth(calendarViewDate.getFullYear(), calendarViewDate.getMonth())}).map((_, i) => {
                                  const dateNum = i + 1;
                                  const dObj = new Date(calendarViewDate.getFullYear(), calendarViewDate.getMonth(), dateNum, 12, 0, 0);
                                  const dateStr = dObj.toISOString().split('T')[0];
                                  const isSelected = dateStr === activeDate;
                                  const isToday = dateStr === new Date().toISOString().split('T')[0];
                                  return (
                                    <div 
                                      key={dateNum} 
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setTodos(prev => prev.map(t => t.id === schedulingTaskId ? { ...t, date: dateStr } : t));
                                        setSchedulingTaskId(null);
                                      }}
                                      style={{ 
                                        width: 26, height: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', 
                                        borderRadius: '50%', cursor: 'pointer', fontSize: 12,
                                        background: isSelected ? 'var(--em-400)' : 'transparent',
                                        color: isSelected ? '#000' : (isToday ? 'var(--em-400)' : 'var(--t1)'),
                                        fontWeight: isSelected || isToday ? 700 : 400
                                      }}
                                      onMouseEnter={ev => !isSelected && (ev.currentTarget.style.background = 'var(--e3)')}
                                      onMouseLeave={ev => !isSelected && (ev.currentTarget.style.background = 'transparent')}
                                    >
                                      {dateNum}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>


                </div>
              ) : todoTab === 'projects' ? (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {/* Add Project Form */}
                  <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--bd0)', display: 'flex', gap: 8 }}>
                    <input 
                      type="text" 
                      placeholder="New Project Name..." 
                      value={newProject}
                      onChange={e => setNewProject(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && newProject.trim()) {
                          const newProj = { id: 'proj_'+Date.now().toString(), name: newProject.trim(), color: 'var(--ind-500)', createdAt: new Date().toISOString() };
                          setProjects(prev => [newProj, ...prev]);
                          setNewProject('');
                        }
                      }}
                      style={{ flex: 1, background: 'var(--e1)', border: '1px solid var(--bd0)', padding: '8px 12px', borderRadius: 6, color: 'var(--t1)', fontSize: 12, outline: 'none' }}
                    />
                    <button 
                      onClick={() => {
                        if (newProject.trim()) {
                          const newProj = { id: 'proj_'+Date.now().toString(), name: newProject.trim(), color: 'var(--ind-500)', createdAt: new Date().toISOString() };
                          setProjects(prev => [newProj, ...prev]);
                          setNewProject('');
                        }
                      }}
                      style={{ background: 'var(--e3)', color: 'var(--t1)', border: '1px solid var(--bd0)', borderRadius: 5, padding: '0 12px', fontSize: 11, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* Project List */}
                  <div style={{ flex: 1, overflowY: 'auto', padding: '14px' }} className="custom-scrollbar">
                    {projects.length === 0 && <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--t3)', fontSize: 12 }}>No projects yet. Create your first project!</div>}
                    
                    {projects.map(proj => {
                      const progress = getProjectProgress(proj.id);
                      const isExpanded = expandedProject === proj.id;
                      const projectTodos = todos.filter(t => t.projectId === proj.id);

                      return (
                        <div key={proj.id} style={{ marginBottom: 12, background: 'var(--e1)', borderRadius: 10, border: '1px solid var(--bd0)', overflow: 'hidden' }}>
                          <div 
                            onClick={() => setExpandedProject(isExpanded ? null : proj.id)}
                            style={{ padding: '12px 14px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                {isExpanded ? <ChevronDown size={16} color="var(--t3)" /> : <ChevronRight size={16} color="var(--t3)" />}
                                <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)' }}>{proj.name}</div>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t2)', fontFamily: 'var(--ff-mono)' }}>{progress.completed}/{progress.total}</div>
                              </div>
                            </div>
                            
                            {/* Progress Bar */}
                            <div style={{ height: 4, background: 'var(--bd0)', borderRadius: 99, overflow: 'hidden' }}>
                              <div style={{ width: `${progress.percent}%`, height: '100%', background: 'var(--amb-400)', borderRadius: 99, transition: 'width 0.3s ease' }} />
                            </div>

                            {/* Meta Info (Below Bar) */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                              <div style={{ fontSize: 10, color: 'var(--t3)' }}>Last worked: {new Date(proj.createdAt).toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}</div>
                              {progress.totalTime > 0 ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>
                                  <Clock size={10} /> {formatTime(progress.totalTime)}
                                </div>
                              ) : <div />}
                            </div>

                            {/* Next Up Indicator */}
                            {progress.nextTask && !isExpanded && (
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                                <div style={{ background: 'var(--amb-400)', color: '#000', padding: '2px 6px', borderRadius: 4, fontSize: 9, fontWeight: 800, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 3 }}>
                                  <Target size={10} /> Working
                                </div>
                                <div style={{ fontSize: 11, color: 'var(--t2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{progress.nextTask.title}</div>
                              </div>
                            )}
                          </div>

                          {/* Expanded View (Project Tasks) */}
                          {isExpanded && (
                            <div style={{ borderTop: '1px solid var(--bd0)', background: 'var(--bg-app)', padding: '8px 10px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                                {projectTodos.length === 0 && <div style={{ fontSize: 11, color: 'var(--t3)', textAlign: 'center', padding: '10px 0' }}>No tasks in this project.</div>}
                                {projectTodos.map((t, idx) => {
                                  const isNext = progress.nextTask && progress.nextTask.id === t.id;
                                  return (
                                    <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap:  6, padding: '4px 8px', borderRadius: 6, background: isNext ? 'rgba(251,191,36,0.05)' : 'transparent', border: isNext ? '1px solid rgba(251,191,36,0.2)' : '1px solid transparent' }}>
                                      <div 
                                        onClick={() => {
                                          if (activeTodoId === t.id) { setActiveTodoId(null); setTimerRunning(false); }
                                          setTodos(prev => prev.map(pt => pt.id === t.id ? { ...pt, status: pt.status === 'done' ? 'pending' : 'done' } : pt));
                                        }}
                                        style={{ width: 16, height: 16, borderRadius: 4, border: `1px solid ${t.status === 'done' ? 'var(--amb-400)' : 'var(--t3)'}`, background: t.status === 'done' ? 'var(--amb-400)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}
                                      >
                                        {t.status === 'done' && <Check size={10} color="#000" />}
                                      </div>
                                      
                                      <div style={{ flex: 1, fontSize: 12, color: 'var(--t1)', textDecoration: t.status === 'done' ? 'line-through' : 'none', opacity: t.status === 'done' ? 0.5 : 1 }}>
                                        {t.title}
                                      </div>

                                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                        {t.timeSpent > 0 && <span style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--ff-mono)' }}>{formatTime(t.timeSpent)}</span>}
                                        {t.status !== 'done' && (
                                          activeTodoId !== t.id ? (
                                            <button onClick={() => { setActiveTodoId(t.id); setTimerRunning(true); }} style={{ background: 'transparent', color: 'var(--amb-400)', border: 'none', cursor: 'pointer' }}><Play size={12} fill="currentColor" /></button>
                                          ) : (
                                            <button onClick={() => { setActiveTodoId(null); setTimerRunning(false); }} style={{ background: 'transparent', color: 'var(--rose-400)', border: 'none', cursor: 'pointer' }}><StopCircle size={12} /></button>
                                          )
                                        )}
                                        <button onClick={() => { setTodos(prev => prev.filter(pt => pt.id !== t.id)); if(activeTodoId===t.id) {setActiveTodoId(null); setTimerRunning(false);} }} style={{ background: 'transparent', color: 'var(--t3)', border: 'none', cursor: 'pointer' }}><Trash2 size={12}/></button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>

                              <div style={{ display: 'flex', gap: 8 }}>
                                <input 
                                  type="text" 
                                  placeholder="Add project task..." 
                                  id={`new-task-${proj.id}`}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter' && e.target.value.trim()) {
                                      const newTask = { id: Date.now().toString(), title: e.target.value.trim(), projectId: proj.id, date: activeDate, priority: 'Medium', status: 'pending', timeSpent: 0 };
                                      setTodos(prev => [...prev, newTask]);
                                      e.target.value = '';
                                    }
                                  }}
                                  style={{ flex: 1, background: 'var(--e2)', border: '1px solid var(--bd0)', padding: '6px 10px', borderRadius: 4, color: 'var(--t1)', fontSize: 11, outline: 'none' }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* SIDEBAR — doughnut chart */}
          <div className="dash-side">
            <div className="card">
              <div className="card-hd"><div className="card-title"><span className="pip" /><span>Platform Split</span></div></div>
              <div style={{ padding: 16 }}>
                <div className="donut-stat mb12">
                  <div style={{ position: "relative", flexShrink: 0 }}>
                    <Doughnut data={PLAT_DONUT} size={80} thickness={11} />
                    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span className="f9 mono t3">Total</span>
                    </div>
                  </div>
                  <div className="donut-legend">
                    {PLAT_DONUT.map((p, i) => (
                      <div key={i} className="legend-item">
                        <div className="legend-dot" style={{ background: p.c }} />
                        <span className="f10 t2">{p.label}</span>
                        <span className="f9 mono t3 ml-auto">{p.v}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-hd"><div className="card-title"><span className="pip" /><span>Content Score</span></div></div>
              <div style={{ padding: 14 }}>
                {[
                  { lbl: "Viral Rate", v: 27, c: "var(--em-400)" },
                  { lbl: "Avg Engage", v: 60, c: "var(--ok-1)" },
                  { lbl: "Flop Rate", v: 13, c: "var(--rose-400)" },
                ].map((r, i) => (
                  <div key={i} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                      <span className="f11 t2">{r.lbl}</span>
                      <span className="f10 mono" style={{ color: r.c }}>{r.v}%</span>
                    </div>
                    <div style={{ height: 4, background: "var(--e4)", borderRadius: 99, overflow: "hidden" }}>
                      <div style={{ width: `${r.v}%`, height: "100%", background: r.c, borderRadius: 99 }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-hd"><div className="card-title"><span className="pip" /><span>Quick Actions</span></div></div>
              <div style={{ padding: "6px 8px 10px" }}>
                {[
                  { icon: "sparkle", lbl: "Generate Caption", color: "var(--ind-300)" },
                  { icon: "download", lbl: "Bulk Download", color: "var(--em-400)" },
                  { icon: "activity", lbl: "Scan Insights", color: "var(--ok-5)" },
                ].map((q, i) => (
                  <div key={i} className="popover-item" style={{ borderRadius: 6, padding: "8px 10px" }}>
                    <I n={q.icon} s={13} c={q.color} />{q.lbl}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>
    </>
  );
};

export default Dashboard;

