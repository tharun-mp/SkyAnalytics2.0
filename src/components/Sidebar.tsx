import { useState } from 'react';
import {
  LayoutDashboard,
  Plane,
  Clock,
  Building2,
  Activity,
  Table2,
  BrainCircuit,
  Database,
  Plane as PlaneIcon,
  Menu,
  X,
  Github,
} from 'lucide-react';
import { useRouter, type Route } from '../router';

interface NavItem {
  route: Route;
  label: string;
  icon: React.ReactNode;
  group: string;
}

const NAV: NavItem[] = [
  { route: 'overview', label: 'Dashboard Overview', icon: <LayoutDashboard size={18} />, group: 'Analytics' },
  { route: 'airlines', label: 'Airline Performance', icon: <Plane size={18} />, group: 'Analytics' },
  { route: 'delays', label: 'Flight Delay Analysis', icon: <Clock size={18} />, group: 'Analytics' },
  { route: 'airports', label: 'Airport Analysis', icon: <Building2 size={18} />, group: 'Analytics' },
  { route: 'status', label: 'Flight Status', icon: <Activity size={18} />, group: 'Analytics' },
  { route: 'explorer', label: 'Data Explorer', icon: <Table2 size={18} />, group: 'Tools' },
  { route: 'prediction', label: 'Delay Prediction (ML)', icon: <BrainCircuit size={18} />, group: 'Tools' },
  { route: 'pipeline', label: 'Sqoop & Hive Pipeline', icon: <Database size={18} />, group: 'Tools' },
];

export default function Sidebar() {
  const { route, navigate } = useRouter();
  const [open, setOpen] = useState(false);

  const groups = Array.from(new Set(NAV.map((n) => n.group)));

  const content = (
    <>
      <div className="flex items-center gap-2.5 px-4 py-5 border-b border-navy-700/50">
        <div className="rounded-xl bg-accent/15 ring-1 ring-accent/30 text-accent p-2">
          <PlaneIcon size={22} />
        </div>
        <div>
          <p className="text-white font-bold text-base leading-tight">SkyAnalytics</p>
          <p className="text-[10px] text-navy-400 uppercase tracking-widest">Airline Dashboard</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto scroll-area px-3 py-4 space-y-5">
        {groups.map((g) => (
          <div key={g}>
            <p className="px-3 mb-1.5 text-[10px] font-semibold text-navy-500 uppercase tracking-widest">{g}</p>
            <div className="space-y-1">
              {NAV.filter((n) => n.group === g).map((n) => (
                <button
                  key={n.route}
                  type="button"
                  aria-current={route === n.route ? 'page' : undefined}
                  onClick={() => {
                    navigate(n.route);
                    setOpen(false);
                  }}
                  className={`nav-link w-full text-left ${route === n.route ? 'nav-link-active' : ''}`}
                >
                  <span className={route === n.route ? 'text-accent' : 'text-navy-400'}>{n.icon}</span>
                  {n.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-navy-700/50">
        <div className="rounded-xl bg-navy-850/70 border border-navy-700/50 p-3">
          <p className="text-xs font-semibold text-white">Apache Sqoop Pipeline</p>
          <p className="text-[11px] text-navy-400 mt-0.5 leading-relaxed">
            MySQL → HDFS → Hive. See the Pipeline page for scripts &amp; execution notes.
          </p>
        </div>
        <div className="mt-3 flex items-center justify-between text-[11px] text-navy-500">
          <span>v1.0 · Mini Project</span>
          <Github size={14} />
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-navy-900/80 border-r border-navy-700/50 h-screen sticky top-0">
        {content}
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-navy-900/90 backdrop-blur border-b border-navy-700/50">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-accent/15 ring-1 ring-accent/30 text-accent p-1.5">
            <PlaneIcon size={18} />
          </div>
          <span className="text-white font-bold text-sm">SkyAnalytics</span>
        </div>
        <button onClick={() => setOpen(true)} className="btn-ghost !p-2" aria-label="Open menu">
          <Menu size={18} />
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-navy-950/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="relative flex w-72 flex-col bg-navy-900 border-r border-navy-700/50 h-full animate-fadeIn">
            <button onClick={() => setOpen(false)} className="absolute top-3 right-3 btn-ghost !p-2 z-10" aria-label="Close">
              <X size={18} />
            </button>
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
