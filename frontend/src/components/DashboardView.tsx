import React, { useState } from 'react';
import { 
  BookOpen, 
  Clock, 
  Target,  Calendar,
  CalendarDays,
  CheckCircle2, 
  Circle, 
  ArrowUpRight, 
  AlertTriangle,
  Play,
  TrendingUp,
  Sparkles,
  ChevronRight,
  Plus,
  GraduationCap,
  Info
} from 'lucide-react';
import { Subject, TimetableBlock, Deadline, DailyActivity, StudentProfile, PageTab, ExamSchedule, StudyAvailability } from '../types';
import { sortSubjectsByPriority } from '../utils/priority';
import { buildStudyAllocations, getEligibleExams } from '../utils/examEngine';
import { formatExamDate } from '../utils/dateSheet';
import { subjectPyqCoverage } from '../utils/pyq';
import { resolveBlocksForDisplay } from '../utils/studentState';

export interface DashboardViewProps {
  subjects: Subject[];
  timetableBlocks: TimetableBlock[];
  onToggleBlock: (blockId: string) => void;
  deadlines: Deadline[];
  onToggleDeadline: (deadlineId: string) => void;
  weeklyActivity: DailyActivity[];
  profile: StudentProfile;
  examSchedule: ExamSchedule;
  availability: StudyAvailability;
  onNavigateTab: (tab: PageTab) => void;
  onStartFocus: (taskName?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  subjects,
  timetableBlocks,
  onToggleBlock,
  deadlines,
  onToggleDeadline,
  weeklyActivity,
  profile,
  examSchedule,
  availability,
  onNavigateTab,
  onStartFocus,
}) => {
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [hoveredDay, setHoveredDay] = useState<DailyActivity | null>(null);

  // 1. Compute aggregate statistics from actual application data
  const totalSubjects = subjects.length;
  const totalCredits = subjects.reduce((sum, s) => sum + s.credits, 0);
  const totalStudyHoursThisWeek = weeklyActivity.reduce((sum, d) => sum + d.hours, 0);
  const weeklyGoalHours = (profile?.dailyGoalHours || 5.0) * 7;
  const goalProgressPercent = weeklyGoalHours > 0 
    ? Math.min(100, Math.round((totalStudyHoursThisWeek / weeklyGoalHours) * 100))
    : 0;

  // 2. Syllabus progress: actual completed topics vs total enrolled topics
  const allTopics = subjects.flatMap(s => s.topics);
  const completedTopics = allTopics.filter(t => t.completed).length;
  const syllabusProgressPercent = allTopics.length > 0 
    ? Math.round((completedTopics / allTopics.length) * 100) 
    : 0;

  // 3. Upcoming exams: actual upcoming examination dates from deadlines
  const upcomingExams = deadlines
    .filter(d => d.type === 'Exam' && !d.completed)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
  const nextExam = upcomingExams[0];

  // 4. Study sessions from Smart Planner timetable blocks (excluding breaks).
  //    Blocks are resolved against the active subjects so deleted or renamed
  //    subjects can never render stale demo codes here.
  const displayBlocks = resolveBlocksForDisplay(timetableBlocks, subjects);
  const studySessions = displayBlocks.filter(b => b.blockType !== 'Break');
  const completedSessionsCount = studySessions.filter(s => s.completed).length;
  const pendingSessionsCount = studySessions.length - completedSessionsCount;

  // Filter sessions according to selected tab
  const filteredSessions = studySessions.filter(session => {
    if (taskFilter === 'pending') return !session.completed;
    if (taskFilter === 'completed') return session.completed;
    return true;
  });

  // 5. Subject priority: ordered by the EXACT same priority score algorithm as Smart Planner
  const prioritizedSubjects = sortSubjectsByPriority(subjects, 'exam').slice(0, 4);

  // 6. Exam Intelligence: verified dates, allocation, and attention topics
  const eligibleExams = getEligibleExams(subjects, examSchedule);
  const nextExamIntel = eligibleExams[0];
  const examAllocations = buildStudyAllocations(subjects, examSchedule, availability, 'exam');
  const attentionTopics = examAllocations.subjects
    .flatMap(allocation =>
      allocation.topics.map(topic => ({ ...topic, subjectCode: allocation.code, daysLeft: allocation.daysLeft }))
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // 7. Dynamic time greeting and pending session description
  const currentHour = new Date().getHours();
  const todayShortDay = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];
  const timeGreeting = currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
  const studentName = profile?.name || 'Student';

  // 8. Dynamic daily average for weekly activity chart
  const activeDaysCount = weeklyActivity.filter(d => d.hours > 0).length || 1;
  const dailyAverageHours = (totalStudyHoursThisWeek / Math.min(7, Math.max(1, activeDaysCount))).toFixed(1);

  // Primary task for the Deep Work quick-action button
  const primaryPendingSession = studySessions.find(s => !s.completed);
  const primaryTaskTitle = primaryPendingSession 
    ? `${primaryPendingSession.subjectCode}: ${primaryPendingSession.topic}`
    : (subjects[0] ? `${subjects[0].code}: ${subjects[0].name}` : 'Deep Work Session');

  return (
    <div className="space-y-8 pb-12">
      {/* 1. Greeting & Quick Action Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {`${timeGreeting}, ${studentName}!`}
          </h1>
          <p className="font-sans text-slate-500 text-sm mt-1 leading-relaxed">
            {studySessions.length === 0 ? (
              <span>Welcome to StudentOS. Head to the Smart Planner to algorithmically generate today's schedule.</span>
            ) : (
              <span>
                Let's make today productive. You have {pendingSessionsCount} study block{pendingSessionsCount === 1 ? '' : 's'} scheduled
                {nextExam ? ` before your ${nextExam.subjectCode} exam.` : ' for today.'}
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigateTab('planner')}
            className="btn-tactile font-sans px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/90 rounded-xl hover:bg-slate-50 shadow-2xs whitespace-nowrap cursor-pointer"
          >
            Review Timetable
          </button>
          <button
            onClick={() => onStartFocus(primaryTaskTitle)}
            className="btn-tactile font-sans flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-sm shadow-indigo-600/30 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Start Deep Work</span>
          </button>
        </div>
      </div>

      {/* 2. Four Statistic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Stat 1: Total Subjects */}
        <div className="animate__animated animate__fadeInUp card-interactive bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-indigo-200/70">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Subjects
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {totalSubjects}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500">
              Enrolled
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-sans">
            <span>{totalCredits} Credit Units</span>
            <button 
              onClick={() => onNavigateTab('subjects')}
              className="text-indigo-600 font-semibold hover:text-indigo-700 inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>Manage</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Stat 2: Study Hours */}
        <div
          className="animate__animated animate__fadeInUp card-interactive bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-indigo-200/70"
          style={{ animationDelay: '45ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Study Hours
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {totalStudyHoursThisWeek.toFixed(1)}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500">
              hrs this week
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-sans">
            <span className="text-emerald-600 font-semibold inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{goalProgressPercent}% of weekly goal</span>
            </span>
            <span className="text-slate-400 font-medium tabular-nums">Goal {weeklyGoalHours.toFixed(0)}h</span>
          </div>
        </div>

        {/* Stat 3: Syllabus Progress */}
        <div
          className="animate__animated animate__fadeInUp card-interactive bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-emerald-200/70"
          style={{ animationDelay: '90ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Syllabus Progress
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {syllabusProgressPercent}%
            </span>
            <span className="font-sans text-xs font-medium text-slate-500">
              Average
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-sans">
            <span>{completedTopics} of {allTopics.length} topics</span>
            <span className="text-indigo-600 font-semibold">
              {allTopics.length === 0 ? 'No Topics' : syllabusProgressPercent >= 70 ? 'On Track' : syllabusProgressPercent >= 40 ? 'In Progress' : 'Getting Started'}
            </span>
          </div>
        </div>

        {/* Stat 4: Upcoming Exams */}
        <div
          className="animate__animated animate__fadeInUp card-interactive bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs hover:shadow-md hover:border-amber-200/70"
          style={{ animationDelay: '135ms' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Upcoming Exams
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight tabular-nums">
              {upcomingExams.length}
            </span>
            <span className="font-sans text-xs font-medium text-slate-500">
              Scheduled
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-sans">
            {nextExam ? (
              <span className="truncate text-amber-700 font-medium">
                {nextExam.subjectCode} in {nextExam.daysRemaining} days
              </span>
            ) : (
              <span>No exams scheduled</span>
            )}
            <button 
              onClick={() => onNavigateTab('planner')}
              className="text-indigo-600 font-semibold hover:text-indigo-700 text-xs shrink-0 cursor-pointer"
            >
              Prepare
            </button>
          </div>
        </div>
      </div>

      {/* 3. Exam Intelligence Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Next verified examination */}
        <div className="bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Next Examination
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-600">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          {nextExamIntel ? (
            <>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums">
                  {nextExamIntel.daysLeft}
                </span>
                <span className="font-sans text-xs font-medium text-slate-500">
                  {nextExamIntel.daysLeft === 1 ? 'day left' : 'days left'}
                </span>
              </div>
              <p className="font-display text-sm font-bold text-slate-800 mt-1 truncate">
                {nextExamIntel.subject.code}: {nextExamIntel.subject.name}
              </p>
              <p className="font-sans text-[11px] text-slate-500 mt-0.5">
                {formatExamDate(nextExamIntel.entry.examDate)}
                {nextExamIntel.entry.startTime ? ` · ${nextExamIntel.entry.startTime}` : ''}
              </p>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-sans">
                <span>
                  {nextExamIntel.subject.topics.filter(t => t.completed).length}/{nextExamIntel.subject.topics.length} topics done
                </span>
                <button
                  onClick={() => onNavigateTab('exam')}
                  className="text-indigo-600 font-semibold hover:text-indigo-700 cursor-pointer"
                >
                  Date sheet
                </button>
              </div>
            </>
          ) : (
            <div className="mt-4 space-y-2">
              <p className="font-sans text-sm font-semibold text-slate-700">No verified exam dates</p>
              <p className="font-sans text-xs text-slate-500">
                Upload your date sheet to unlock countdowns and exam-aware study allocation.
              </p>
              <button
                onClick={() => onNavigateTab('exam')}
                className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add exam dates
              </button>
            </div>
          )}
        </div>

        {/* Subject-wise preparation + PYQ coverage */}
        <div className="bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Preparation by Subject
            </span>
            <span className="font-sans text-[10px] font-semibold text-slate-400">
              {examSchedule.entries.length} dated exams
            </span>
          </div>
          <div className="mt-3 space-y-3 font-sans">
            {eligibleExams.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Matching subjects to a verified date sheet shows per-subject readiness and PYQ coverage.
              </p>
            ) : (
              eligibleExams.slice(0, 4).map(exam => {
                const totalTopics = exam.subject.topics.length;
                const completedTopics = exam.subject.topics.filter(t => t.completed).length;
                const progress = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
                const coverage = subjectPyqCoverage(exam.subject);
                return (
                  <div key={exam.subject.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-display font-bold text-slate-800 truncate">
                        {exam.subject.code}
                      </span>
                      <span className="text-slate-500 tabular-nums shrink-0">
                        {progress}% syllabus · {coverage}% PYQ
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-600 rounded-full transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Attention topics */}
        <div className="bg-white border border-[#E5E9F2] rounded-2xl p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="font-sans text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Topics Needing Attention
            </span>
            <Info className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <div className="mt-3 space-y-2.5 font-sans">
            {attentionTopics.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Add verified exam dates and syllabus topics to see weighted recommendations.
              </p>
            ) : (
              attentionTopics.map(topic => (
                <div key={`${topic.subjectId}-${topic.topicId ?? topic.topicName}`} className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-slate-800 truncate">
                      {topic.topicName}
                    </span>
                    <span className="font-display text-[10px] font-bold text-indigo-600 shrink-0 tabular-nums">
                      {topic.recommendedMinutes}m
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 truncate">
                    {topic.subjectCode} · {topic.pending ? 'incomplete' : 'revision'}
                    {topic.paperAppearances > 0 ? ` · PYQ ${topic.paperAppearances}/${topic.totalPapers}` : ''}
                  </p>
                </div>
              ))
            )}
          </div>
          {examAllocations.subjects.length > 0 && (
            <button
              onClick={() => onNavigateTab('planner')}
              className="mt-3 pt-3 border-t border-slate-100 w-full text-left text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 flex items-center justify-between cursor-pointer"
            >
              <span>Generate exam-aware timetable</span>
              <ChevronRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* 4. Main Dashboard 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Today's Study Plan + Weekly Activity (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-8">
          {/* Today's Study Plan (Derived directly from Smart Planner timetableBlocks) */}
          <div className="bg-white border border-[#E5E9F2] rounded-2xl p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 tracking-tight">Today's Study Plan</h2>
                  <span className="text-xs text-slate-300 font-sans" aria-hidden="true">·</span>
                  <span className="font-sans text-xs font-semibold text-slate-500">
                    <strong className="font-display text-slate-800 tabular-nums">{completedSessionsCount}</strong>/{studySessions.length} Done
                  </span>
                </div>
                <p className="font-sans text-xs text-slate-500 mt-0.5">
                  Algorithmic daily schedule calibrated for your upcoming exams
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100/90 rounded-xl font-sans">
                <button
                  onClick={() => setTaskFilter('all')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    taskFilter === 'all'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({studySessions.length})
                </button>
                <button
                  onClick={() => setTaskFilter('pending')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    taskFilter === 'pending'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pending ({pendingSessionsCount})
                </button>
                <button
                  onClick={() => setTaskFilter('completed')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-all cursor-pointer ${
                    taskFilter === 'completed'
                      ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Done ({completedSessionsCount})
                </button>
              </div>
            </div>

            {/* Task Checklist */}
            <div className="divide-y divide-slate-100 mt-2 font-sans">
              {studySessions.length === 0 ? (
                <div className="py-10 text-center font-sans">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">No study sessions scheduled yet</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Use the Smart Planner to algorithmically generate today's study schedule based on your available study time.
                  </p>
                  <button
                    onClick={() => onNavigateTab('planner')}
                    className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Schedule in Planner</span>
                  </button>
                </div>
              ) : filteredSessions.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-sm">
                  No sessions match this filter.
                </div>
              ) : (
                filteredSessions.map((session) => {
                  return (
                    <div 
                      key={session.id}
                      className="py-3.5 flex items-start justify-between gap-3 group hover:bg-slate-50/70 -mx-2 px-2.5 rounded-xl transition-all"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          onClick={() => onToggleBlock(session.id)}
                          className="mt-0.5 text-slate-400 hover:text-indigo-600 transition-colors shrink-0 cursor-pointer"
                          aria-label={session.completed ? "Mark incomplete" : "Mark complete"}
                        >
                          {session.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-indigo-600 fill-indigo-50" />
                          ) : (
                            <Circle className="w-5 h-5" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className={`text-sm transition-all ${
                            session.completed ? 'line-through text-slate-400 font-normal' : 'text-slate-900 font-medium'
                          }`}>
                            {session.topic}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 font-sans">
                            <span className="font-display font-bold text-slate-700">{session.subjectCode}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="font-sans font-medium text-slate-600 tabular-nums">{session.timeRange}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span>{session.blockType}</span>
                          </div>
                          {session.reason && (
                            <p className="text-[10px] text-slate-400 mt-0.5 truncate">{session.reason}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!session.completed && (
                          <button
                            onClick={() => onStartFocus(`${session.subjectCode}: ${session.topic}`)}
                            className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2.5 py-1 text-xs font-semibold font-sans text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-all cursor-pointer"
                            title="Start Focus Timer for this session"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span className="hidden sm:inline">Focus</span>
                          </button>
                        )}
                        <span className="text-xs font-display font-semibold text-slate-500 tabular-nums">
                          {session.durationMinutes}m
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-sans">
              <span>Need to adjust today's hours?</span>
              <button
                onClick={() => onNavigateTab('planner')}
                className="text-indigo-600 font-semibold hover:text-indigo-700 cursor-pointer"
              >
                Regenerate Schedule &rarr;
              </button>
            </div>
          </div>

          {/* Weekly Study Activity Chart */}
          <div className="bg-white border border-[#E5E9F2] rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 tracking-tight">Weekly Study Activity</h2>
                <p className="font-sans text-xs text-slate-500 mt-0.5">
                  Actual hours vs. daily {(profile?.dailyGoalHours || 5.0).toFixed(1)}h baseline target
                </p>
              </div>
              <div className="text-right font-sans">
                <span className="text-xs text-slate-400 block font-medium">Weekly Total</span>
                <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                  {totalStudyHoursThisWeek.toFixed(1)} hrs
                </span>
              </div>
            </div>

            {/* Bar Chart Container */}
            <div className="mt-6">
              <div className="h-44 flex items-end justify-between gap-2 sm:gap-4 pt-6 pb-2 border-b border-slate-100">
                {weeklyActivity.map((day) => {
                  const maxChartHours = 7.0;
                  const heightPercent = Math.min(100, (day.hours / maxChartHours) * 100);
                  const isCurrentDay = day.shortDay === todayShortDay;

                  return (
                    <div 
                      key={day.shortDay} 
                      className="flex-1 flex flex-col items-center gap-2 group relative h-full justify-end cursor-pointer"
                      onMouseEnter={() => setHoveredDay(day)}
                      onMouseLeave={() => setHoveredDay(null)}
                    >
                      {/* Hours label on hover */}
                      <span className="font-display text-[11px] text-slate-600 font-bold opacity-0 group-hover:opacity-100 transition-opacity absolute -top-5 tabular-nums">
                        {day.hours}h
                      </span>

                      {/* Bar */}
                      <div className="w-full max-w-[42px] bg-slate-100 rounded-t-lg relative flex flex-col justify-end overflow-hidden h-full">
                        {/* Target line watermark indicator */}
                        <div 
                          className="absolute w-full border-b border-dashed border-slate-300 z-10"
                          style={{ bottom: `${((profile?.dailyGoalHours || 5.0) / maxChartHours) * 100}%` }}
                        />
                        <div 
                          className={`w-full transition-all duration-300 rounded-t-lg ${
                            isCurrentDay 
                              ? 'bg-indigo-600' 
                              : day.hours >= (profile?.dailyGoalHours || 5.0)
                                ? 'bg-indigo-400 group-hover:bg-indigo-500' 
                                : 'bg-slate-300 group-hover:bg-slate-400'
                          }`}
                          style={{ height: `${heightPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Day Labels */}
              <div className="flex justify-between gap-2 sm:gap-4 mt-2">
                {weeklyActivity.map((day) => {
                  const isCurrentDay = day.shortDay === todayShortDay;
                  return (
                    <div key={day.shortDay} className="flex-1 text-center font-sans">
                      <span className={`text-xs block ${
                        isCurrentDay ? 'font-display text-indigo-600 font-bold' : 'text-slate-500 font-medium'
                      }`}>
                        {day.shortDay}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Legend & Hover Breakdown */}
              <div className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 border-t border-slate-100 font-sans">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 inline-block" />
                    <span>Today (Active)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-indigo-400 inline-block" />
                    <span>Met Target</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 border-b border-dashed border-slate-400 inline-block" />
                    <span>{(profile?.dailyGoalHours || 5.0).toFixed(1)}h Target</span>
                  </div>
                </div>
                {hoveredDay ? (
                  <span className="font-medium text-slate-700">
                    {hoveredDay.day}: <strong className="font-display font-bold text-slate-900 tabular-nums">{hoveredDay.hours}h</strong>
                  </span>
                ) : totalStudyHoursThisWeek === 0 ? (
                  <span>No completed focus sessions recorded this week</span>
                ) : (
                  <span>Daily Avg: <strong className="font-display font-bold text-slate-900 tabular-nums">{dailyAverageHours} hrs</strong></span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Subject Priority + Upcoming Deadlines (5 cols on lg) */}
        <div className="lg:col-span-5 space-y-8">
          {/* Subject Priority Section (Sorted by the exact Smart Planner priority algorithm) */}
          <div className="bg-white border border-[#E5E9F2] rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 tracking-tight">Subject Priority</h2>
                <p className="font-sans text-xs text-slate-500 mt-0.5">
                  Ordered by exam proximity and confidence deficit
                </p>
              </div>
              <button 
                onClick={() => onNavigateTab('subjects')}
                className="font-sans text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="divide-y divide-slate-100 mt-3 font-sans">
              {prioritizedSubjects.length === 0 ? (
                <div className="py-6 text-center text-slate-400 text-xs">
                  No subjects enrolled. Add your first subject to see priority ranking.
                </div>
              ) : (
                prioritizedSubjects.map((sub) => {
                  const priorityBadge = 
                    sub.priority === 'High' ? 'text-rose-700 bg-rose-50 border-rose-200' :
                    sub.priority === 'Medium' ? 'text-amber-700 bg-amber-50 border-amber-200' :
                    'text-slate-600 bg-slate-50 border-slate-200';

                  return (
                    <div key={sub.id} className="py-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {sub.code}
                            </span>
                            <span className="text-xs text-slate-300" aria-hidden="true">·</span>
                            <span className="font-sans text-xs text-slate-600 truncate max-w-[170px]">
                              {sub.name}
                            </span>
                          </div>
                        </div>
                        <span className={`text-[11px] font-semibold font-sans px-2 py-0.5 rounded-md border ${priorityBadge}`}>
                          {sub.priority} Priority
                        </span>
                      </div>

                      {/* Progress & Confidence */}
                      <div className="space-y-1 text-xs">
                        <div className="flex items-center justify-between text-slate-500 font-sans">
                          <span>Confidence</span>
                          <span className="font-display font-bold text-slate-800 tabular-nums">
                            {sub.confidence}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-300"
                            style={{ 
                              width: `${sub.confidence}%`,
                              backgroundColor: sub.color
                            }} 
                          />
                        </div>
                      </div>

                      {/* Next exam callout */}
                      {sub.nextExam && (
                        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5 font-sans">
                          <span className="truncate">
                            Next: {sub.nextExam.title}
                          </span>
                          <span className="font-display font-bold text-indigo-600 shrink-0">
                            in {sub.nextExam.daysLeft} days
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Upcoming Deadlines Section */}
          <div className="bg-white border border-[#E5E9F2] rounded-2xl p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 tracking-tight">Upcoming Deadlines</h2>
                <p className="font-sans text-xs text-slate-500 mt-0.5">
                  Verified exam dates and saved milestones
                </p>
              </div>
              <span className="font-display text-xs font-bold text-slate-600 tabular-nums">
                {deadlines.filter(d => !d.completed).length} Pending
              </span>
            </div>

            <div className="divide-y divide-slate-100 mt-2 font-sans">
              {deadlines.length === 0 ? (
                <div className="py-8 text-center">
                  <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-800">No upcoming deadlines</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto leading-relaxed">
                    Deadlines appear here only from verified date-sheet entries or milestones you save.
                  </p>
                  <button
                    onClick={() => onNavigateTab('exam')}
                    className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-all shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add exam dates</span>
                  </button>
                </div>
              ) : (
                deadlines.map((dl) => {
                  const urgencyColor = 
                    dl.daysRemaining <= 5 ? 'text-rose-600 bg-rose-50 border border-rose-100' :
                    dl.daysRemaining <= 10 ? 'text-amber-600 bg-amber-50 border border-amber-100' :
                    'text-slate-600 bg-slate-50 border border-slate-200/80';

                  return (
                    <div key={dl.id} className="py-3 flex items-start justify-between gap-3 group">
                      <div className="flex items-start gap-3 min-w-0">
                        {dl.source === 'exam-sheet' ? (
                          <span
                            className="mt-0.5 shrink-0 text-indigo-500"
                            title="Verified examination date"
                            aria-label="Verified examination date"
                          >
                            <CalendarDays className="w-4 h-4" />
                          </span>
                        ) : (
                          <button
                            onClick={() => onToggleDeadline(dl.id)}
                            className="mt-0.5 text-slate-400 hover:text-indigo-600 transition-colors shrink-0 cursor-pointer"
                            title={dl.completed ? "Mark incomplete" : "Mark submitted"}
                          >
                            {dl.completed ? (
                              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 fill-emerald-50" />
                            ) : (
                              <Circle className="w-4.5 h-4.5" />
                            )}
                          </button>
                        )}
                        <div className="min-w-0">
                          <p className={`text-xs ${
                            dl.completed ? 'line-through text-slate-400 font-normal' : 'text-slate-900 font-medium'
                          }`}>
                            {dl.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-sans">
                            <span className="font-display font-bold text-slate-700">{dl.subjectCode}</span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span>{dl.dueDate}</span>
                            {dl.weight && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="font-display font-semibold text-slate-600">{dl.weight}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className={`text-[11px] font-display font-bold px-2 py-0.5 rounded-md ${urgencyColor} tabular-nums`}>
                          {dl.daysRemaining}d left
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick Assistant Help CTA */}
            <div className="mt-4 p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-100 flex items-center justify-between gap-3 font-sans">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                <span className="text-xs text-indigo-900 font-semibold truncate">
                  Need a revision plan for {nextExam ? nextExam.subjectCode : (subjects[0]?.code || 'your courses')}?
                </span>
              </div>
              <button
                onClick={() => onNavigateTab('assistant')}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 active:scale-[0.99] transition-all shadow-2xs shrink-0 cursor-pointer"
              >
                Ask AI
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
