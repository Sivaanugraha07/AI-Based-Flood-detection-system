import {
  AlertTriangle,
  Bot,
  FileBarChart2,
  Info,
  LayoutDashboard,
  MapPin,
  Menu,
  ScanEye,
  ShieldAlert,
  UploadCloud,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/disaster';

interface SidebarNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onSetMobileOpen: (open: boolean) => void;
  pendingRecommendationsCount: number;
}

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  Icon: typeof LayoutDashboard;
}[] = [
  { id: 'overview', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'analysis', label: 'Image & Video Analysis', Icon: UploadCloud },
  { id: 'map', label: 'Disaster Map', Icon: MapPin },
  { id: 'detections', label: 'Object Detection', Icon: ScanEye },
  { id: 'assessment', label: 'Damage Assessment', Icon: AlertTriangle },
  { id: 'recommendations', label: 'AI Recommendations', Icon: Bot },
  { id: 'reports', label: 'Reports', Icon: FileBarChart2 },
  { id: 'about', label: 'About Project', Icon: Info },
];

export function SidebarNav({
  activeSection,
  onSelectSection,
  mobileOpen,
  onSetMobileOpen,
  pendingRecommendationsCount,
}: SidebarNavProps) {
  const handleSelect = (id: NavSection) => {
    onSelectSection(id);
    onSetMobileOpen(false);
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between py-5 px-3">
      <div className="space-y-6">
        {/* Brand Wordmark */}
        <div className="flex items-center justify-between px-3">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-md"
          >
            <ShieldAlert className="h-5 w-5 text-orange-500 shrink-0" aria-hidden="true" />
            <span className="font-display text-lg font-bold tracking-tight text-white">
              DisasterGuard AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSetMobileOpen(false)}
            aria-label="Close navigation sidebar"
            className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 8 Navigation Items */}
        <nav aria-label="Main sidebar navigation" className="space-y-1">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`flex w-full min-h-[42px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  isActive
                    ? 'bg-[#152544] text-white font-semibold border border-orange-500/40'
                    : 'text-slate-400 hover:bg-[#111D35] hover:text-slate-100 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-orange-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </span>

                {id === 'recommendations' && pendingRecommendationsCount > 0 && (
                  <span className="font-mono text-[11px] font-semibold text-orange-400 tabular-nums shrink-0">
                    {pendingRecommendationsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Sidebar Operational Context Note */}
      <div className="mx-1 rounded-lg border border-slate-800/90 bg-[#070D19] p-3 text-xs space-y-1.5">
        <div className="font-semibold text-slate-200">Primary Scenario</div>
        <p className="text-[11px] leading-relaxed text-slate-400">
          Flood Disaster Assessment · Lower River Basin Sectors 1–6
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-800/80 bg-[#0B1324]">
        <div className="sticky top-0 h-screen overflow-y-auto">{navContent}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => onSetMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-[#0B1324] border-r border-slate-800 h-full overflow-y-auto">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

interface TopHeaderBarProps {
  activeSection: NavSection;
  onOpenMobileMenu: () => void;
  onSelectSection: (section: NavSection) => void;
  demoFeedActive: boolean;
  onToggleDemoFeed: () => void;
}

const SECTION_LABELS: Record<NavSection, string> = {
  overview: 'Dashboard',
  analysis: 'Image & Video Analysis',
  map: 'Disaster Map',
  detections: 'Object Detection',
  assessment: 'Damage Assessment',
  recommendations: 'AI Recommendations',
  reports: 'Reports & Export',
  about: 'About Project',
};

export function TopHeaderBar({
  activeSection,
  onOpenMobileMenu,
  onSelectSection,
  demoFeedActive,
  onToggleDemoFeed,
}: TopHeaderBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-slate-800/80 bg-[#070D19]/95 backdrop-blur-md">
      <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation sidebar"
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-[#0F1A2E] text-slate-200 hover:bg-slate-800"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
              DisasterGuard AI
            </span>
            <span className="hidden sm:inline text-slate-600">/</span>
            <span className="font-display font-semibold text-white truncate">
              {SECTION_LABELS[activeSection]}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleDemoFeed}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              demoFeedActive
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-slate-700 bg-[#0F1A2E] text-slate-300 hover:text-white'
            }`}
          >
            <span>{demoFeedActive ? 'Demo Stream: On' : 'Demo Stream: Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection('analysis')}
            className="inline-flex items-center justify-center rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
          >
            Analyze Media
          </button>
        </div>
      </div>
    </header>
  );
}
