import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileText,
  GraduationCap,
  Info,
  LayoutDashboard,
  ListChecks,
  LogIn,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Tv,
  UserCheck,
  ArrowRight,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import type { TranslationDict } from '../i18n/translations';
import type {
  AgencySettings,
  AiTutorMode,
  CourseEnrollment,
  Language,
  OnlineCourse,
  OnlineSubscription,
  SavedStudyItem,
  StudentProfile,
  StudentVideoProgress,
  StudyGoal,
  StudyMaterial,
  VideoLesson,
} from '../types';
import { printCompletionCertificate } from '../utils/pdfNotes';
import { getSubscriptionTimeState } from '../utils/platformConfig';
import { StudyGoalsBar } from './StudyGoalsBar';
import { SubjectMasteryHeatmap } from './SubjectMasteryHeatmap';
import { ExamCountdownPlanner } from './ExamCountdownPlanner';
import { AcademicPerformancePanel } from './AcademicPerformancePanel';
import { SubscriptionAndReferralPanel } from './SubscriptionAndReferralPanel';
import { PaginationBar } from './PaginationBar';

type DashboardSubTab = 'overview' | 'courses' | 'history' | 'exams' | 'subscription';

export interface StudentOnlineDashboardProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  studentProfile: StudentProfile | null;
  enrollments: CourseEnrollment[];
  loadingStudentData: boolean;
  allCourses: OnlineCourse[];
  videoLessons: VideoLesson[];
  videoProgress: StudentVideoProgress | null;
  materials: StudyMaterial[];
  savedItems: SavedStudyItem[];
  studyGoal: StudyGoal | null;
  agencySettings?: Partial<AgencySettings> | null;
  onSignIn: () => void;
  onEditProfile: () => void;
  onOpenCourse: (course: OnlineCourse, initialTab?: 'video' | 'notes' | 'quiz' | 'practice') => void;
  onEnrollCourse: (course: OnlineCourse) => Promise<CourseEnrollment | null>;
  onUnenrollCourse: (courseId: string) => Promise<void>;
  onNavigateOnlineTab: (tab: 'platforms' | 'freehub' | 'catalog' | 'videos' | 'aitutor' | 'resources') => void;
  onOpenAiPreset: (preset: { mode: AiTutorMode; gradeLevel?: string; subject?: string; topic?: string; prompt?: string }) => void;
  onOpenResourcesSubTab: (sub: 'materials' | 'textbooks' | 'planner' | 'studyhub') => void;
  onRefreshStudyGoal?: () => void;
  onBookTutor?: () => void;
}

function formatItemDate(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') return value.slice(0, 10);
  if (typeof value === 'object' && value !== null) {
    const maybe = value as { toDate?: () => Date; seconds?: number };
    if (typeof maybe.toDate === 'function') {
      return maybe.toDate().toISOString().slice(0, 10);
    }
    if (typeof maybe.seconds === 'number') {
      return new Date(maybe.seconds * 1000).toISOString().slice(0, 10);
    }
  }
  return '—';
}

export const StudentOnlineDashboard: React.FC<StudentOnlineDashboardProps> = ({
  t,
  lang,
  user,
  studentProfile,
  enrollments,
  loadingStudentData,
  allCourses,
  videoLessons,
  videoProgress,
  materials,
  savedItems,
  studyGoal,
  agencySettings = null,
  onSignIn,
  onEditProfile,
  onOpenCourse,
  onEnrollCourse,
  onUnenrollCourse,
  onNavigateOnlineTab,
  onOpenAiPreset,
  onOpenResourcesSubTab,
  onRefreshStudyGoal,
  onBookTutor,
}) => {
  const isAm = lang === 'am';
  const [subTab, setSubTab] = useState<DashboardSubTab>('overview');
  const [courseSearch, setCourseSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [confirmUnenrollId, setConfirmUnenrollId] = useState<string | null>(null);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'quiz' | 'exam' | 'bookmark' | 'hint'>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);
  const [subscription, setSubscription] = useState<OnlineSubscription | null>(null);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setSubscription(null);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'onlineSubscriptions', user.uid))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          setSubscription({
            id: snap.id,
            ...(snap.data() as Omit<OnlineSubscription, 'id'>),
          });
        } else {
          setSubscription(null);
        }
      })
      .catch(() => {
        if (!cancelled) setSubscription(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user, subTab]);

  const subTimeState = useMemo(() => getSubscriptionTimeState(subscription), [subscription]);

  const stats = useMemo(() => {
    const enrolledCount = enrollments.length;
    const completedLessons = enrollments.reduce(
      (sum, e) => sum + (e.completedLessonIds?.length || 0),
      0
    );
    const completedVideos = videoProgress?.completedVideoIds?.length || 0;
    const quizEntries = enrollments.filter((e) => e.quizAttempts > 0);
    const avgQuiz =
      quizEntries.length > 0
        ? Math.round(
            quizEntries.reduce((sum, e) => sum + e.bestQuizScore, 0) / quizEntries.length
          )
        : 0;
    const certificates = enrollments.filter((e) => e.progressPercent >= 100).length;
    return { enrolledCount, completedLessons, completedVideos, avgQuiz, certificates };
  }, [enrollments, videoProgress]);

  const enrolledIds = useMemo(
    () => new Set(enrollments.map((e) => e.courseId)),
    [enrollments]
  );

  const filteredEnrollments = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return enrollments.filter((enr) => {
      const course = allCourses.find((c) => c.id === enr.courseId);
      if (!course) return false;
      if (courseFilter === 'in_progress' && enr.progressPercent >= 100) return false;
      if (courseFilter === 'completed' && enr.progressPercent < 100) return false;
      if (!q) return true;
      return (
        course.titleEn.toLowerCase().includes(q) ||
        course.titleAm.toLowerCase().includes(q) ||
        course.subject.toLowerCase().includes(q) ||
        course.gradeLevel.toLowerCase().includes(q)
      );
    });
  }, [enrollments, allCourses, courseSearch, courseFilter]);

  const recommendedCourses = useMemo(() => {
    const targetGrade = studentProfile?.gradeLevel;
    const unenrolled = allCourses.filter((c) => !enrolledIds.has(c.id));
    if (targetGrade) {
      const sameGrade = unenrolled.filter((c) => c.gradeLevel === targetGrade);
      if (sameGrade.length > 0) return sameGrade.slice(0, 4);
    }
    return unenrolled.slice(0, 4);
  }, [allCourses, enrolledIds, studentProfile?.gradeLevel]);

  const completedVideosList = useMemo(() => {
    const ids = new Set(videoProgress?.completedVideoIds || []);
    return videoLessons.filter((v) => ids.has(v.id));
  }, [videoLessons, videoProgress]);

  const resumeCourse = useMemo(() => {
    const inProgress = enrollments.find((e) => e.progressPercent < 100);
    const chosen = inProgress || enrollments[0];
    if (!chosen) return null;
    const course = allCourses.find((c) => c.id === chosen.courseId);
    return course ? { course, enrollment: chosen } : null;
  }, [enrollments, allCourses]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return savedItems.filter((item) => {
      if (historyFilter !== 'all' && item.kind !== historyFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.gradeLevel.toLowerCase().includes(q)
      );
    });
  }, [savedItems, historyFilter, historySearch]);

  const pagedHistory = useMemo(() => {
    const start = (historyPage - 1) * historyPageSize;
    return filteredHistory.slice(start, start + historyPageSize);
  }, [filteredHistory, historyPage, historyPageSize]);

  const handleUpdateQuizTarget = async (newTarget: number) => {
    if (!user) return;
    const clamped = Math.max(1, Math.min(50, Math.round(newTarget)));
    const ref = doc(db, 'studyGoals', user.uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: user.uid,
          weeklyQuizTarget: clamped,
          currentStreak: 0,
          longestStreak: 0,
          lastStudyDate: '',
          totalQuizzesCompleted: 0,
          totalExamsCompleted: 0,
          totalHintsUsed: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          weeklyQuizTarget: clamped,
          updatedAt: serverTimestamp(),
        });
      }
      onRefreshStudyGoal?.();
    } catch {
      // ignore non-blocking target error
    }
  };

  const handleQuickEnroll = async (course: OnlineCourse) => {
    setEnrollingId(course.id);
    try {
      await onEnrollCourse(course);
    } finally {
      setEnrollingId(null);
    }
  };

  const subscriptionBadge = !subscription
    ? { label: isAm ? 'ነፃ ሙከራ አልተጀመረም' : 'Trial Available', cls: 'bg-white/15 text-[#F2B93B] border-[#F2B93B]/40' }
    : subTimeState.isPaidActive
      ? { label: isAm ? 'ንቁ ምዝገባ' : `Active · ${subTimeState.remainingDays}d left`, cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' }
      : subTimeState.isTrialActive
        ? { label: isAm ? 'ነፃ ሙከራ ንቁ' : `Free Trial · ${subTimeState.remainingDays > 0 ? `${subTimeState.remainingDays}d` : `${subTimeState.remainingHours}h`} left`, cls: 'bg-[#F2B93B]/20 text-[#F2B93B] border-[#F2B93B]/50' }
        : subscription.status === 'pending_verification'
          ? { label: isAm ? 'ማረጋገጫ በመጠባበቅ ላይ' : 'Payment Under Review', cls: 'bg-sky-500/20 text-sky-200 border-sky-400/40' }
          : { label: isAm ? 'ጊዜው አልፏል' : 'Renewal Needed', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/40' };

  return (
    <div className="space-y-6">
      {/* Scope clarity banner — Online Learning ONLY */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 text-xs text-slate-700 dark:text-slate-300">
        <Info className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-[#142C4F] dark:text-[#F2B93B]">
            {isAm ? 'ለኦንላይን ትምህርት ብቻ፡' : 'Online Learning Student Dashboard:'}
          </strong>{' '}
          {isAm
            ? 'ይህ ዳሽቦርድ ለራስ-አገዝ ኦንላይን ኮርሶች፣ ቪዲዮዎች፣ ፈተናዎች እና የAI ጥናት መሣሪያዎች ብቻ ነው። የቤት-ለቤት (Home-to-Home) ቱተር ጥያቄዎች በወላጅ መለያ በኩል ይተዳደራሉ።'
            : 'This workspace is exclusively for online self-paced courses, video lessons, quizzes, exam planning, and AI study tools. Home-to-Home tutoring requests remain managed through Parent accounts.'}
        </p>
      </div>

      {!user ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-12 text-center space-y-5 max-w-2xl mx-auto shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0B1F3A] text-[#F2B93B] flex items-center justify-center shadow-md">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1F3A] dark:text-white tracking-tight">
              {isAm ? 'የኦንላይን ተማሪ ዳሽቦርድ' : 'Online Student Dashboard'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto">
              {isAm
                ? 'በ1ኛ–12ኛ ክፍል ኮርሶች ላይ ለመመዝገብ፣ የቪዲዮ ትምህርቶችን ለመከታተል፣ የፈተና እቅድ ለማዘጋጀት እና የምስክር ወረቀቶችን ለማግኘት በGoogle ይግቡ።'
                : 'Sign in with Google to access your online courses, track watched videos and quiz mastery, set weekly study goals, build an exam countdown plan, and earn completion certificates.'}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-2 text-left">
            {[
              { icon: BookOpen, label: isAm ? '1–12 ኮርሶች' : 'Courses & Progress' },
              { icon: Tv, label: isAm ? 'ቪዲዮ ትምህርቶች' : 'Video Tracking' },
              { icon: CalendarClock, label: isAm ? 'የፈተና እቅድ' : 'Exam Planner' },
              { icon: Award, label: isAm ? 'ምስክር ወረቀት' : 'Certificates' },
            ].map(({ icon: Icon, label }) => (
              <div
                key={label}
                className="p-3 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200"
              >
                <Icon className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B] shrink-0" />
                <span>{label}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F2B93B] hover:bg-[#e5aa2b] text-[#0B1F3A] text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{isAm ? 'በGoogle ይግቡ / ይመዝገቡ' : 'Sign In with Google'}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Navy & Gold Executive Student Header */}
          <div className="rounded-3xl bg-gradient-to-br from-[#0B1F3A] via-[#142C4F] to-[#1D3E6E] text-white p-6 sm:p-7 border border-[#F2B93B]/25 shadow-lg space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#F2B93B] text-[#0B1F3A] font-display text-xl font-extrabold flex items-center justify-center shrink-0">
                  {(studentProfile?.fullName || user.displayName || user.email || 'S').charAt(0).toUpperCase()}
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#F2B93B]">
                      {isAm ? 'የኦንላይን ተማሪ ዳሽቦርድ' : 'Online Learning Student'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubTab('subscription')}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-opacity hover:opacity-90 cursor-pointer ${subscriptionBadge.cls}`}
                    >
                      {subscriptionBadge.label}
                    </button>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight truncate">
                    {studentProfile?.fullName || user.displayName || user.email?.split('@')[0]}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-200/90">
                    {studentProfile
                      ? `${studentProfile.gradeLevel}${studentProfile.schoolName ? ` · ${studentProfile.schoolName}` : ''} · ${studentProfile.preferredLanguage.toUpperCase()}`
                      : isAm
                        ? 'የክፍል ደረጃዎን ለማዘጋጀት መገለጫዎን ያሟሉ።'
                        : 'Set your grade level and school to personalize course recommendations.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onEditProfile}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5 text-[#F2B93B]" />
                  <span>{studentProfile ? (isAm ? 'መገለጫ አስተካክል' : 'Edit Profile') : (isAm ? 'መገለጫ አሟላ' : 'Complete Profile')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateOnlineTab('catalog')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F2B93B] hover:bg-[#e5aa2b] text-[#0B1F3A] text-xs font-bold transition-colors cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{isAm ? 'ኮርሶችን ይመልከቱ' : 'Browse Courses'}</span>
                </button>
              </div>
            </div>

            {/* Sub-Navigation Rail */}
            <div className="pt-4 border-t border-white/15 flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'overview', label: isAm ? 'አጠቃላይ' : 'Overview', icon: LayoutDashboard },
                  { id: 'courses', label: isAm ? `ኮርሶቼ (${enrollments.length})` : `My Courses (${enrollments.length})`, icon: BookOpen },
                  { id: 'history', label: isAm ? 'ቪዲዮ እና ታሪክ' : 'Videos & History', icon: Tv },
                  { id: 'exams', label: isAm ? 'የፈተና እቅድና ውጤት' : 'Exam Planner & Grades', icon: CalendarClock },
                  { id: 'subscription', label: isAm ? 'የኦንላይን ምዝገባ' : 'Online Subscription', icon: CreditCard },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSubTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    subTab === id
                      ? 'bg-white text-[#0B1F3A] shadow-sm'
                      : 'text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* ==================== 1. OVERVIEW ==================== */}
          {subTab === 'overview' && (
            <div className="space-y-6">
              {/* 5 Live KPI Cards */}
              <div id="student-progress-section" className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: isAm ? 'የተመዘገቡ ኮርሶች' : 'Enrolled Courses', value: stats.enrolledCount, accent: 'text-[#142C4F] dark:text-[#F2B93B]' },
                  { label: isAm ? 'የተጠናቀቁ ትምህርቶች' : 'Lessons Completed', value: stats.completedLessons, accent: 'text-emerald-600 dark:text-emerald-400' },
                  { label: isAm ? 'የተታዩ ቪዲዮዎች' : 'Videos Watched', value: stats.completedVideos, accent: 'text-sky-600 dark:text-sky-400' },
                  { label: isAm ? 'አማካይ የፈተና ውጤት' : 'Avg Quiz Score', value: `${stats.avgQuiz}%`, accent: 'text-amber-600 dark:text-amber-400' },
                  { label: isAm ? 'ምስክር ወረቀቶች' : 'Certificates', value: stats.certificates, accent: 'text-[#0B1F3A] dark:text-white' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                  >
                    <div className={`font-mono-nums text-2xl sm:text-3xl font-bold ${stat.accent}`}>
                      {stat.value}
                    </div>
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Real Study Streak & Weekly Target Bar */}
              <StudyGoalsBar
                t={t}
                goal={studyGoal}
                savedItems={savedItems}
                isSignedIn={Boolean(user)}
                onUpdateTarget={handleUpdateQuizTarget}
              />

              {/* Resume Learning Spotlight */}
              {(resumeCourse || videoProgress?.lastVideoTitle) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {resumeCourse && (
                    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#142C4F] dark:text-[#F2B93B]">
                          {isAm ? 'ትምህርትዎን ይቀጥሉ' : 'Continue Course'}
                        </span>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                          {isAm ? resumeCourse.course.titleAm : resumeCourse.course.titleEn}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {resumeCourse.course.gradeLevel} · {resumeCourse.enrollment.completedLessonIds.length} / {resumeCourse.course.lessons.length} {isAm ? 'ትምህርቶች' : 'lessons'}
                        </p>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-[#142C4F] to-[#F2B93B] transition-all"
                            style={{ width: `${resumeCourse.enrollment.progressPercent}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenCourse(resumeCourse.course, 'video')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#142C4F] hover:bg-[#0B1F3A] text-white text-xs font-semibold w-fit cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 text-[#F2B93B]" />
                        <span>{isAm ? 'ቀጥል' : 'Resume Course'}</span>
                      </button>
                    </div>
                  )}

                  {videoProgress?.lastVideoTitle && (
                    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                          {isAm ? 'የመጨረሻ ቪዲዮ' : 'Last Watched Video'}
                        </span>
                        <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white line-clamp-2">
                          {videoProgress.lastVideoTitle}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {stats.completedVideos} {isAm ? 'ቪዲዮዎች ተጠናቀዋል' : 'video lessons completed overall'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateOnlineTab('videos')}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold w-fit cursor-pointer"
                      >
                        <Tv className="w-3.5 h-3.5" />
                        <span>{isAm ? 'ወደ ቪዲዮዎች ሂድ' : 'Open Video Library'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Subject Mastery Heatmap from real saved quiz/exam records */}
              <SubjectMasteryHeatmap t={t} savedItems={savedItems} />

              {/* Quick Learning Tools Bento Grid */}
              <div className="space-y-3">
                <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
                  {isAm ? 'ፈጣን የኦንላይን መማሪያ መሣሪያዎች' : 'Online Learning Workspace'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {
                      label: isAm ? 'ኮርሶች (KG1–12)' : 'Structured Courses',
                      sub: isAm ? `${allCourses.length} ኮርሶች` : `${allCourses.length} Grades 1–12 courses`,
                      icon: BookOpen,
                      onClick: () => onNavigateOnlineTab('catalog'),
                    },
                    {
                      label: isAm ? 'ቪዲዮ ትምህርቶች' : 'Video Lessons',
                      sub: isAm ? `${videoLessons.length} YouTube ትምህርቶች` : `${videoLessons.length} curated lessons`,
                      icon: Tv,
                      onClick: () => onNavigateOnlineTab('videos'),
                    },
                    {
                      label: isAm ? 'AI ቱተር' : 'AI Tutor',
                      sub: 'Gemini & ChatGPT · 4 languages',
                      icon: Bot,
                      onClick: () => onNavigateOnlineTab('aitutor'),
                    },
                    {
                      label: isAm ? 'የልምምድ ጥያቄዎች' : 'Practice Questions',
                      sub: isAm ? 'በAI የተዘጋጁ ልምምዶች' : 'Custom drills & step hints',
                      icon: ListChecks,
                      onClick: () => onOpenAiPreset({ mode: 'practice', gradeLevel: studentProfile?.gradeLevel }),
                    },
                    {
                      label: isAm ? 'ነፃ ግብዓቶች' : 'Free Resources Hub',
                      sub: isAm ? 'የተረጋገጡ ሊንኮች እና ቻናሎች' : 'Curated channels & links',
                      icon: Sparkles,
                      onClick: () => onNavigateOnlineTab('freehub'),
                    },
                    {
                      label: isAm ? 'ማስታወሻዎችና መጽሐፍት' : 'Notes & Textbooks',
                      sub: isAm ? `${allCourses.length + materials.length} ግብዓቶች` : `${allCourses.length + materials.length} PDFs & textbooks`,
                      icon: FileText,
                      onClick: () => {
                        onOpenResourcesSubTab('materials');
                        onNavigateOnlineTab('resources');
                      },
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.onClick}
                        className="text-left p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[#142C4F]/50 dark:hover:border-[#F2B93B]/50 transition-all flex items-start gap-3.5 group cursor-pointer"
                      >
                        <div className="p-2.5 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 text-[#142C4F] dark:text-[#F2B93B] group-hover:bg-[#142C4F] group-hover:text-[#F2B93B] transition-colors shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                            {item.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {item.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {onBookTutor && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    {isAm
                      ? 'በቤት ውስጥ 1-ለ-1 መምህር ይፈልጋሉ? የወላጅ መለያ በመጠቀም የቤት-ለቤት ቱተር መጠየቅ ይቻላል።'
                      : 'Need an in-person Home-to-Home tutor? A parent or guardian can submit a request from the Parent Portal.'}
                  </span>
                  <button
                    type="button"
                    onClick={onBookTutor}
                    className="inline-flex items-center gap-1 font-bold text-[#142C4F] dark:text-[#F2B93B] hover:underline whitespace-nowrap cursor-pointer"
                  >
                    <span>{isAm ? 'ወደ ወላጅ ጥያቄ ሂድ' : 'Go to Parent Portal'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== 2. MY COURSES ==================== */}
          {subTab === 'courses' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={courseSearch}
                    onChange={(e) => setCourseSearch(e.target.value)}
                    placeholder={isAm ? 'ኮርስ ወይም ትምህርት ፈልግ...' : 'Search your courses, subjects, or grades...'}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#142C4F]/20"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: isAm ? 'ሁሉም' : 'All' },
                      { id: 'in_progress', label: isAm ? 'በሂደት ላይ' : 'In Progress' },
                      { id: 'completed', label: isAm ? 'የተጠናቀቁ' : 'Completed' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCourseFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        courseFilter === opt.id
                          ? 'bg-[#142C4F] text-[#F2B93B]'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingStudentData ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  {isAm ? 'ኮርሶችዎ በመጫን ላይ...' : 'Loading your enrolled courses...'}
                </div>
              ) : filteredEnrollments.length === 0 ? (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {enrollments.length === 0
                      ? isAm
                        ? 'እስካሁን በምንም ኮርስ ላይ አልተመዘገቡም።'
                        : 'You have not enrolled in any online courses yet.'
                      : isAm
                        ? 'ከፍለጋዎ ጋር የሚዛመድ ኮርስ አልተገኘም።'
                        : 'No enrolled courses match your current filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateOnlineTab('catalog')}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#142C4F] text-[#F2B93B] text-xs font-bold cursor-pointer"
                  >
                    <span>{isAm ? 'ኮርሶችን ይመልከቱ' : 'Explore Online Courses'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredEnrollments.map((enr) => {
                    const course = allCourses.find((c) => c.id === enr.courseId);
                    if (!course) return null;
                    const confirming = confirmUnenrollId === course.id;
                    return (
                      <div
                        key={enr.id}
                        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] font-bold text-[#142C4F] dark:text-[#F2B93B]">
                              {course.gradeLevel} · {isAm ? course.subjectAm : course.subject}
                            </span>
                            <h4 className="font-display text-base font-bold text-slate-900 dark:text-white mt-0.5">
                              {isAm ? course.titleAm : course.titleEn}
                            </h4>
                          </div>
                          {confirming ? (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await onUnenrollCourse(course.id);
                                  setConfirmUnenrollId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                {isAm ? 'አስወግድ' : 'Remove'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmUnenrollId(null)}
                                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer"
                              >
                                {isAm ? 'ተው' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmUnenrollId(course.id)}
                              title={isAm ? 'ከኮርስ ውጣ' : 'Remove course'}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                            <span>
                              {enr.completedLessonIds.length} / {course.lessons.length}{' '}
                              {isAm ? 'ትምህርቶች' : 'lessons'}
                            </span>
                            <span className="font-mono-nums text-[#142C4F] dark:text-[#F2B93B]">
                              {enr.progressPercent}%
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#142C4F] to-[#F2B93B] transition-all"
                              style={{ width: `${enr.progressPercent}%` }}
                            />
                          </div>
                          {enr.quizAttempts > 0 && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {isAm ? 'ከፍተኛ የፈተና ውጤት፡' : 'Best quiz:'}{' '}
                              <strong className="text-amber-600 dark:text-amber-400 font-mono-nums">
                                {enr.bestQuizScore}%
                              </strong>{' '}
                              ({enr.quizAttempts} {isAm ? 'ሙከራ' : 'attempts'})
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenCourse(course, 'video')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#142C4F] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 text-[#F2B93B]" />
                            <span>{isAm ? 'ቀጥል' : 'Continue'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCourse(course, 'quiz')}
                            className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#142C4F] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-semibold cursor-pointer"
                          >
                            {isAm ? 'ፈተና' : 'Quiz'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCourse(course, 'notes')}
                            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                          >
                            {isAm ? 'ማስታወሻ' : 'Notes'}
                          </button>
                          {enr.progressPercent >= 100 && (
                            <button
                              type="button"
                              onClick={() =>
                                printCompletionCertificate({
                                  studentName:
                                    studentProfile?.fullName ||
                                    user.displayName ||
                                    'Birhan Student',
                                  course,
                                  bestQuizScore: enr.bestQuizScore,
                                  lang,
                                })
                              }
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F2B93B] text-[#0B1F3A] text-xs font-bold cursor-pointer"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>{isAm ? 'ሰርተፊኬት' : 'Certificate'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Recommended courses for the student's grade */}
              {recommendedCourses.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white">
                      {studentProfile?.gradeLevel
                        ? isAm
                          ? `ለ${studentProfile.gradeLevel} የሚመከሩ ኮርሶች`
                          : `Recommended for ${studentProfile.gradeLevel}`
                        : isAm
                          ? 'ሌሎች የኦንላይን ኮርሶች'
                          : 'Discover More Courses'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigateOnlineTab('catalog')}
                      className="text-xs font-semibold text-[#142C4F] dark:text-[#F2B93B] hover:underline cursor-pointer"
                    >
                      {isAm ? 'ሁሉንም ይመልከቱ' : 'View All'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {recommendedCourses.map((course) => (
                      <div
                        key={course.id}
                        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-[#142C4F] dark:text-[#F2B93B]">
                            {course.gradeLevel} · {isAm ? course.subjectAm : course.subject}
                          </span>
                          <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                            {isAm ? course.titleAm : course.titleEn}
                          </h4>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>{course.lessons.length} lessons · {course.quiz.length} quiz Qs</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={enrollingId === course.id}
                          onClick={() => handleQuickEnroll(course)}
                          className="w-full py-2 rounded-xl bg-[#F7F9FC] dark:bg-slate-800 hover:bg-[#142C4F] hover:text-[#F2B93B] border border-slate-200 dark:border-slate-700 text-xs font-bold text-[#142C4F] dark:text-white transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          {enrollingId === course.id ? (isAm ? 'በመመዝገብ ላይ...' : 'Enrolling...') : (isAm ? 'ተመዝገብ' : 'Enroll Now')}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. VIDEOS & STUDY HISTORY ==================== */}
          {subTab === 'history' && (
            <div className="space-y-6">
              {/* Completed Video Lessons */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>{isAm ? 'የተጠናቀቁ ቪዲዮ ትምህርቶች' : 'Completed Video Lessons'} ({completedVideosList.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isAm ? 'የጨረሷቸውን YouTube ቪዲዮዎች በቀላሉ ይከልሱ።' : 'Review completed curated video lessons and ask the AI Tutor follow-up questions.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateOnlineTab('videos')}
                    className="text-xs font-bold text-[#142C4F] dark:text-[#F2B93B] hover:underline cursor-pointer"
                  >
                    {isAm ? 'ሁሉንም ቪዲዮዎች ክፈት' : 'Open Video Library'}
                  </button>
                </div>

                {completedVideosList.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    {isAm
                      ? 'እስካሁን እንደተጠናቀቀ ምልክት ያደረጉት ቪዲዮ የለም።'
                      : 'No completed video lessons yet. Mark videos as complete inside the Video Lessons tab.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {completedVideosList.map((video) => (
                      <div
                        key={video.id}
                        className="p-3.5 rounded-xl bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {video.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {video.gradeLevel} · {video.subject}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenAiPreset({
                              mode: 'explain',
                              gradeLevel: video.gradeLevel,
                              subject: video.subject,
                              topic: video.topic,
                              prompt: `Help me review "${video.title}" (${video.topic}) with 3 quick practice questions.`,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#142C4F] text-[#F2B93B] text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          {isAm ? 'ከልስ' : 'Review'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Saved Study & Quiz History Table */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white inline-flex items-center gap-2">
                      <ClipboardCheck className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                      <span>{isAm ? 'የተቀመጡ ፈተናዎች እና ጥናቶች' : 'Saved Quiz & Study History'}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {filteredHistory.length} {isAm ? 'መዝገቦች' : 'saved records'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={historySearch}
                        onChange={(e) => {
                          setHistorySearch(e.target.value);
                          setHistoryPage(1);
                        }}
                        placeholder={isAm ? 'ፈልግ...' : 'Search history...'}
                        className="pl-8 pr-3 py-1.5 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                      />
                    </div>
                    <select
                      value={historyFilter}
                      onChange={(e) => {
                        setHistoryFilter(e.target.value as typeof historyFilter);
                        setHistoryPage(1);
                      }}
                      aria-label="Filter saved study items"
                      className="px-2.5 py-1.5 text-xs bg-[#F7F9FC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    >
                      <option value="all">{isAm ? 'ሁሉም አይነቶች' : 'All types'}</option>
                      <option value="quiz">{isAm ? 'ፈተና' : 'Quizzes'}</option>
                      <option value="exam">{isAm ? 'ሞክ ፈተና' : 'Exams'}</option>
                      <option value="bookmark">{isAm ? 'ዕልባት' : 'Bookmarks'}</option>
                      <option value="hint">{isAm ? 'ፍንጭ' : 'Hints'}</option>
                    </select>
                  </div>
                </div>

                {pagedHistory.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    {isAm
                      ? 'እስካሁን የተቀመጠ የጥናት ታሪክ የለም። በመማሪያ መሣሪያዎች ውስጥ ፈተናዎችን ይውሰዱ።'
                      : 'No saved study activity yet. Take a quiz or save bookmarks in More Study Tools.'}
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead className="bg-[#F7F9FC] dark:bg-[#0B1120] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="text-left py-3 px-4 font-semibold">Date</th>
                            <th className="text-left py-3 px-4 font-semibold">Type</th>
                            <th className="text-left py-3 px-4 font-semibold">Topic / Title</th>
                            <th className="text-left py-3 px-4 font-semibold">Subject &amp; Grade</th>
                            <th className="text-right py-3 px-4 font-semibold">Score</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {pagedHistory.map((item) => {
                            const hasScore = item.totalQuestions > 0;
                            const pct = hasScore ? Math.round((item.score / item.totalQuestions) * 100) : null;
                            return (
                              <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                                <td className="py-3 px-4 font-mono-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                                  {formatItemDate(item.createdAt)}
                                </td>
                                <td className="py-3 px-4 capitalize font-semibold text-[#142C4F] dark:text-[#F2B93B]">
                                  {item.kind}
                                </td>
                                <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-[260px] truncate">
                                  {item.title}
                                </td>
                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {item.subject} · {item.gradeLevel}
                                </td>
                                <td className="py-3 px-4 text-right font-mono-nums whitespace-nowrap">
                                  {pct !== null ? (
                                    <span
                                      className={`font-bold ${
                                        pct >= 80
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : pct >= 55
                                            ? 'text-amber-600 dark:text-amber-400'
                                            : 'text-rose-600 dark:text-rose-400'
                                      }`}
                                    >
                                      {item.score}/{item.totalQuestions} ({pct}%)
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800">
                      <PaginationBar
                        page={historyPage}
                        pageSize={historyPageSize}
                        totalItems={filteredHistory.length}
                        onPageChange={setHistoryPage}
                        onPageSizeChange={(sz) => {
                          setHistoryPageSize(sz);
                          setHistoryPage(1);
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. EXAM PLANNER & GRADES ==================== */}
          {subTab === 'exams' && (
            <div className="space-y-8">
              <ExamCountdownPlanner lang={lang} user={user} onSignIn={onSignIn} />

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white inline-flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#142C4F] dark:text-[#F2B93B]" />
                      <span>{isAm ? 'የትምህርት ውጤት ሪፖርቶች' : 'My Academic Reports'}</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {isAm
                        ? 'በመምህራን ወይም አስተዳዳሪዎች ከመለያዎ ጋር የተገናኙ የውጤት ሪፖርቶች።'
                        : 'Read-only academic performance reports linked directly to your online student account.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('overview')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#142C4F] dark:hover:text-[#F2B93B] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{isAm ? 'አጠቃላይ' : 'Overview'}</span>
                  </button>
                </div>
                <AcademicPerformancePanel
                  user={user}
                  isAdmin={false}
                  isTutor={false}
                  lang={lang}
                />
              </div>
            </div>
          )}

          {/* ==================== 5. ONLINE SUBSCRIPTION & REFERRALS ==================== */}
          {subTab === 'subscription' && (
            <SubscriptionAndReferralPanel
              user={user}
              lang={lang}
              agencySettings={agencySettings}
            />
          )}
        </>
      )}
    </div>
  );
};
