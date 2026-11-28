import React from 'react';
import { 
  Menu, 
  Timer, 
  Sparkles, 
  CalendarDays,
  Bell,
  Film
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { PageTab } from '../types';
import { StudentOSLogo } from './StudentOSLogo';

interface HeaderProps {
  currentTab: PageTab;
  onOpenMobileNav: () => void;
  onOpenFocusTimer: () => void;
  unreadCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onOpenMobileNav,
  onOpenFocusTimer,
  unreadCount = 2,
}) => {
  const getTabTitle = (tab: PageTab) => {
    switch (tab) {
      case 'dashboard': return 'Dashboard';
      case 'subjects': return 'My Subjects';
      case 'planner': return 'Smart Planner';
      case 'assistant': return 'AI Study Assistant';
      case 'quiz': return 'Quiz Generator';
      case 'exam': return 'Exam Intelligence';
      case 'settings': return 'Settings & Preferences';
      default: return 'Dashboard';
    }
  };

  const todayDateString = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <header className="sticky top-0 z-30 h-18 bg-white/95 backdrop-blur-xs border-b border-[#E5E9F2] px-6 flex items-center justify-between gap-4">
      {/* Left zone: Mobile toggle & Breadcrumb */}
      <div className="flex items-center gap-3 sm:gap-4">
        <button
          onClick={onOpenMobileNav}
          className="md:hidden p-2 -ml-2 rounded-xl text-slate-600 hover:bg-slate-100 transition-colors"
          aria-label="Open sidebar navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 text-sm font-sans">
          <StudentOSLogo size="sm" className="md:hidden" />
          <span className="text-slate-400 font-medium hidden sm:inline">StudentOS</span>
          <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={currentTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="font-display font-bold text-slate-900 tracking-tight text-base sm:text-sm inline-block"
            >
              {getTabTitle(currentTab)}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* Right zone: Date & Primary Focus Action */}
      <div className="flex items-center gap-3">
        {/* Date display */}
        <div className="hidden lg:flex items-center gap-2 text-xs font-medium font-sans text-slate-500 bg-slate-50 border border-slate-200/80 px-3 py-1.5 rounded-lg">
          <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
          <span>{todayDateString}</span>
        </div>

        {/* Motion Graphics Video Reel Link */}
        <a
          href="/motion-graphics.html"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-tactile flex items-center gap-1.5 px-3 py-2 text-xs font-semibold font-sans text-sky-700 bg-sky-50/90 border border-sky-200/80 rounded-xl hover:bg-sky-100/90 whitespace-nowrap shadow-2xs cursor-pointer"
          title="Watch 1-2 min Cinematic Motion Graphics Video"
        >
          <Film className="w-3.5 h-3.5 text-sky-600 stroke-[2.2]" />
          <span className="hidden sm:inline">Motion Reel</span>
        </a>

        {/* Focus Timer CTA Button */}
        <button
          onClick={onOpenFocusTimer}
          className="btn-tactile flex items-center gap-2 px-3.5 py-2 text-xs font-semibold font-sans text-indigo-700 bg-indigo-50/90 border border-indigo-200/80 rounded-xl hover:bg-indigo-100/90 whitespace-nowrap shadow-2xs cursor-pointer"
        >
          <Timer className="w-4 h-4 text-indigo-600 stroke-[2.2]" />
          <span>Focus Mode</span>
          <span className="font-display font-bold text-[11px] bg-white text-indigo-700 px-1.5 py-0.5 rounded-md border border-indigo-200/70 tabular-nums">
            45m
          </span>
        </button>
      </div>
    </header>
  );
};
