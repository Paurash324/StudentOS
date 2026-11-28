import React, { useState, useEffect } from 'react';
import { 
  X, 
  Play, 
  Pause, 
  RotateCcw, 
  Coffee, 
  Sparkles,
  Volume2,
  VolumeX,
  CheckCircle2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'motion/react';
import { StudentOSLogo } from './StudentOSLogo';

interface FocusTimerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTaskName?: string;
  /** Genuine completed sessions recorded today. */
  sessionsCompletedToday?: number;
  /** Genuine completed study minutes recorded today. */
  minutesToday?: number;
}

function formatStudyMinutes(total: number): string {
  const safe = Math.max(0, Math.round(total));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes}m`;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  isOpen,
  onClose,
  initialTaskName = "Deep Work Session",
  sessionsCompletedToday = 0,
  minutesToday = 0,
}) => {
  const [mode, setMode] = useState<'focus' | 'shortBreak' | 'longBreak'>('focus');
  const [duration, setDuration] = useState<number>(45 * 60); // seconds
  const [timeLeft, setTimeLeft] = useState<number>(45 * 60);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [taskName, setTaskName] = useState<string>(initialTaskName);
  const [sessionsCompleted, setSessionsCompleted] = useState<number>(sessionsCompletedToday);
  const [extraMinutes, setExtraMinutes] = useState<number>(0);

  // Re-sync the displayed totals with genuine records whenever the modal opens.
  useEffect(() => {
    setSessionsCompleted(sessionsCompletedToday);
    setExtraMinutes(0);
  }, [sessionsCompletedToday, isOpen]);

  useEffect(() => {
    setTaskName(initialTaskName);
  }, [initialTaskName]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (isRunning && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (isRunning && timeLeft === 0) {
      setIsRunning(false);
      try {
        confetti({
          particleCount: 80,
          spread: 60,
          origin: { y: 0.6 }
        });
      } catch (e) {
        // Safe confetti fallback
      }
      if (mode === 'focus') {
        setSessionsCompleted(prev => prev + 1);
        setExtraMinutes(prev => prev + Math.round(duration / 60));
      }
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRunning, timeLeft, mode]);

  const selectMode = (newMode: 'focus' | 'shortBreak' | 'longBreak', minutes: number) => {
    setMode(newMode);
    setIsRunning(false);
    setDuration(minutes * 60);
    setTimeLeft(minutes * 60);
  };

  const toggleRun = () => {
    setIsRunning(prev => !prev);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setTimeLeft(duration);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progressPercent = ((duration - timeLeft) / duration) * 100;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', duration: 0.36, bounce: 0.14 }}
            className="bg-white border border-[#E5E9F2] rounded-2xl w-full max-w-md p-6 shadow-xl relative overflow-hidden font-sans"
          >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 font-sans">
          <div className="flex items-center gap-3">
            <StudentOSLogo size="sm" />
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">Focus Deep Work</h3>
              <p className="font-sans text-xs text-slate-500">StudentOS Pomodoro Engine</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-tactile p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl my-5 font-sans">
          {([
            { id: 'focus', label: 'Deep Focus (45m)', mins: 45 },
            { id: 'shortBreak', label: 'Short Break (10m)', mins: 10 },
            { id: 'longBreak', label: 'Long Break (20m)', mins: 20 },
          ] as const).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => selectMode(tab.id, tab.mins)}
                className={`relative flex-1 py-1.5 text-xs font-semibold rounded-lg transition-colors duration-150 cursor-pointer ${
                  active ? 'text-indigo-700 font-bold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="focusModeTabIndicator"
                    transition={{ type: 'spring', duration: 0.32, bounce: 0.15 }}
                    className="absolute inset-0 bg-white rounded-lg shadow-2xs"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Task Name */}
        <div className="mb-4 font-sans">
          <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Current Target
          </label>
          <input
            type="text"
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            className="w-full text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500 font-sans shadow-2xs"
            placeholder="What are you studying right now?"
          />
        </div>

        {/* Timer Display */}
        <div className="py-6 text-center font-sans">
          <div className="font-display text-6xl font-extrabold text-slate-900 tracking-tight tabular-nums mb-3">
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>
          
          {/* Progress bar */}
          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mb-2">
            <div 
              className="h-full bg-indigo-600 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-xs text-slate-400">
            {mode === 'focus' ? 'Stay in the zone · No social media or tab hopping' : 'Rest your eyes, hydrate, and stretch'}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={resetTimer}
            className="p-3 text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            title="Reset timer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            onClick={toggleRun}
            className={`flex items-center gap-2 px-8 py-3 rounded-xl font-bold text-sm text-white transition-all shadow-md ${
              isRunning 
                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20' 
                : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/30'
            }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                <span>{timeLeft === duration ? 'Start Session' : 'Resume'}</span>
              </>
            )}
          </button>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-3 text-slate-500 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            title={soundEnabled ? 'Mute alert' : 'Enable alert'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>

        {/* Footer streak info */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>Today's Sessions: <strong className="text-slate-800 tabular-nums">{sessionsCompleted}</strong></span>
          </div>
          <span>Total Deep Work: <strong className="text-slate-800 tabular-nums">{formatStudyMinutes(minutesToday + extraMinutes)}</strong></span>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
