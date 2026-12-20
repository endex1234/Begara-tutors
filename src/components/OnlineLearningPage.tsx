import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  LogIn,
  Play,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { type TranslationDict } from '../i18n/translations';
import {
  type CourseEnrollment,
  type GradeLevel,
  type Language,
  type OnlineCourse,
  type OnlineSubjectCategory,
  type SavedStudyItem,
  type StudentProfile,
  type StudyGoal,
  type StudyMaterial,
} from '../types';
import { ONLINE_COURSES, ONLINE_SUBJECT_CATEGORIES } from '../data/onlineCourses';
import { VideoLessonPlayer } from './VideoLessonPlayer';
import { LearnOnlineSection } from './LearnOnlineSection';
import {
  downloadCourseNotesFile,
  printCompletionCertificate,
  printCourseNotesPdf,
} from '../utils/pdfNotes';
import { downloadDocumentDataUrl, reassembleStudyMaterialDataUrl } from '../utils/fileUpload';
import { mapFirestoreCourse, type RawFirestoreCourse } from '../utils/onlineCourseMapper';
import { NationalExamLinks } from './NationalExamLinks';
import { TextbookDirectory } from './TextbookDirectory';
import { ExamCountdownPlanner } from './ExamCountdownPlanner';

interface OnlineLearningPageProps {
  t: TranslationDict;
  lang: Language;
  onChangeLang: (lang: Language) => void;
  user: User | null;
  isAdmin: boolean;
  materials: StudyMaterial[];
  loadingMaterials: boolean;
  savedItems?: SavedStudyItem[];
  studyGoal?: StudyGoal | null;
  onSignIn: () => void;
  onRefreshMaterials: () => void;
  onRefreshSavedItems?: () => void;
  onRefreshStudyGoal?: () => void;
  onOpenAdmin?: () => void;
  onBack: () => void;
}

const GRADES_1_TO_12: GradeLevel[] = [
  'Grade 1',
  'Grade 2',
  'Grade 3',
  'Grade 4',
  'Grade 5',
  'Grade 6',
  'Grade 7',
  'Grade 8',
  'Grade 9',
  'Grade 10',
  'Grade 11',
  'Grade 12',
];

const SUBJECT_BADGE_COLORS: Record<OnlineSubjectCategory, string> = {
  Mathematics: 'bg-blue-100 text-[#1E3A8A] border-blue-200 dark:bg-blue-950/70 dark:text-blue-300 dark:border-blue-800',
  Physics: 'bg-indigo-100 text-indigo-900 border-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-300 dark:border-indigo-800',
  Chemistry: 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  Biology: 'bg-emerald-100 text-emerald-900 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
  English: 'bg-sky-100 text-sky-900 border-sky-200 dark:bg-sky-950/70 dark:text-sky-300 dark:border-sky-800',
  Other: 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
};

type MainTab = 'catalog' | 'dashboard' | 'materials' | 'textbooks' | 'planner' | 'studyhub';
type CourseTab = 'video' | 'notes' | 'quiz' | 'practice';

export const OnlineLearningPage: React.FC<OnlineLearningPageProps> = ({
  t,
  lang,
  onChangeLang,
  user,
  isAdmin,
  materials,
  loadingMaterials,
  savedItems = [],
  studyGoal = null,
  onSignIn,
  onRefreshMaterials,
  onRefreshSavedItems,
  onRefreshStudyGoal,
  onOpenAdmin,
  onBack,
}) => {
  const isAm = lang === 'am';

  const [mainTab, setMainTab] = useState<MainTab>('catalog');
  const [selectedGrade, setSelectedGrade] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | OnlineSubjectCategory>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Active course workspace
  const [activeCourse, setActiveCourse] = useState<OnlineCourse | null>(null);
  const [courseTab, setCourseTab] = useState<CourseTab>('video');
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);

  // Quiz & practice state
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [openPracticeIdx, setOpenPracticeIdx] = useState<Record<number, boolean>>({});

  // Student Profile & Enrollments (Firestore)
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [enrollments, setEnrollments] = useState<CourseEnrollment[]>([]);
  const [loadingStudentData, setLoadingStudentData] = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regName, setRegName] = useState('');
  const [regGrade, setRegGrade] = useState<GradeLevel>('Grade 8');
  const [regSchool, setRegSchool] = useState('');
  const [regLang, setRegLang] = useState<Language>(isAm ? 'am' : 'en');
  const [savingProfile, setSavingProfile] = useState(false);
  const [enrollingId, setEnrollingId] = useState<string | null>(null);
  const [downloadingMatId, setDownloadingMatId] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [customCourses, setCustomCourses] = useState<OnlineCourse[]>([]);

  // Load published admin-created courses from Firestore
  useEffect(() => {
    let active = true;
    const loadCustomCourses = async () => {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'onlineCourses'),
            where('published', '==', true),
            limit(60)
          )
        );
        if (!active) return;
        setCustomCourses(
          snap.docs.map((d) => mapFirestoreCourse(d.id, d.data() as RawFirestoreCourse))
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'onlineCourses');
      }
    };
    loadCustomCourses();
    return () => {
      active = false;
    };
  }, []);

  const allCourses = useMemo(() => {
    const customIds = new Set(customCourses.map((c) => c.id));
    return [
      ...customCourses,
      ...ONLINE_COURSES.filter((c) => !customIds.has(c.id)),
    ];
  }, [customCourses]);

  // Load Student Profile + Course Enrollments
  const fetchStudentData = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setStudentProfile(null);
      setEnrollments([]);
      return;
    }
    setLoadingStudentData(true);
    try {
      const [profSnap, enrollSnap] = await Promise.all([
        getDoc(doc(db, 'studentProfiles', user.uid)),
        getDocs(
          query(
            collection(db, 'courseEnrollments'),
            where('ownerId', '==', user.uid),
            limit(50)
          )
        ),
      ]);
      if (profSnap.exists()) {
        const data = {
          id: profSnap.id,
          ...(profSnap.data() as Omit<StudentProfile, 'id'>),
        };
        setStudentProfile(data);
        setRegName(data.fullName);
        setRegGrade(data.gradeLevel);
        setRegSchool(data.schoolName);
        setRegLang(data.preferredLanguage);
      } else {
        setStudentProfile(null);
        setRegName(user.displayName || user.email?.split('@')[0] || '');
      }
      setEnrollments(
        enrollSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CourseEnrollment, 'id'>),
        }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'studentProfiles|courseEnrollments');
    } finally {
      setLoadingStudentData(false);
    }
  }, [user]);

  useEffect(() => {
    fetchStudentData();
  }, [fetchStudentData]);

  const enrollmentMap = useMemo(() => {
    const m = new Map<string, CourseEnrollment>();
    enrollments.forEach((e) => m.set(e.courseId, e));
    return m;
  }, [enrollments]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCourses.filter((c) => {
      if (selectedGrade !== 'ALL' && c.gradeLevel !== selectedGrade) return false;
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) return false;
      if (q) {
        const hay = `${c.titleEn} ${c.titleAm} ${c.subject} ${c.subjectAm} ${c.gradeLevel} ${c.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCourses, selectedGrade, selectedCategory, searchQuery]);

  const dashboardStats = useMemo(() => {
    const enrolledCount = enrollments.length;
    const completedLessons = enrollments.reduce(
      (sum, e) => sum + (e.completedLessonIds?.length || 0),
      0
    );
    const quizEntries = enrollments.filter((e) => e.quizAttempts > 0);
    const avgQuiz =
      quizEntries.length > 0
        ? Math.round(
            quizEntries.reduce((sum, e) => sum + e.bestQuizScore, 0) / quizEntries.length
          )
        : 0;
    const certificates = enrollments.filter((e) => e.progressPercent >= 100).length;
    return { enrolledCount, completedLessons, avgQuiz, certificates };
  }, [enrollments]);

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onSignIn();
      return;
    }
    const cleanName = regName.trim().slice(0, 100);
    if (cleanName.length < 2) {
      setBannerMsg({
        type: 'err',
        text: isAm ? 'እባክዎ ሙሉ ስምዎን ያስገቡ።' : 'Please enter your full name (at least 2 characters).',
      });
      return;
    }
    setSavingProfile(true);
    setBannerMsg(null);
    try {
      const ref = doc(db, 'studentProfiles', user.uid);
      const payload = {
        ownerId: user.uid,
        fullName: cleanName,
        gradeLevel: regGrade,
        schoolName: regSchool.trim().slice(0, 120),
        preferredLanguage: regLang,
        email: (user.email || '').slice(0, 120),
      };
      if (studentProfile) {
        await updateDoc(ref, {
          fullName: payload.fullName,
          gradeLevel: payload.gradeLevel,
          schoolName: payload.schoolName,
          preferredLanguage: payload.preferredLanguage,
          email: payload.email,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      onChangeLang(regLang);
      setShowRegisterModal(false);
      setBannerMsg({
        type: 'ok',
        text: isAm
          ? 'የተማሪ መገለጫዎ በተሳካ ሁኔታ ተቀምጧል።'
          : 'Your student profile has been saved!',
      });
      await fetchStudentData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `studentProfiles/${user.uid}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEnroll = async (course: OnlineCourse): Promise<CourseEnrollment | null> => {
    if (!user || !user.emailVerified) {
      setShowRegisterModal(true);
      return null;
    }
    const existing = enrollmentMap.get(course.id);
    if (existing) return existing;
    setEnrollingId(course.id);
    setBannerMsg(null);
    const enrollmentId = `${user.uid}_${course.id}`;
    try {
      await setDoc(doc(db, 'courseEnrollments', enrollmentId), {
        ownerId: user.uid,
        courseId: course.id,
        gradeLevel: course.gradeLevel,
        subject: course.subject.slice(0, 60),
        completedLessonIds: [],
        bestQuizScore: 0,
        quizAttempts: 0,
        progressPercent: 0,
        enrolledAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const created: CourseEnrollment = {
        id: enrollmentId,
        ownerId: user.uid,
        courseId: course.id,
        gradeLevel: course.gradeLevel,
        subject: course.subject,
        completedLessonIds: [],
        bestQuizScore: 0,
        quizAttempts: 0,
        progressPercent: 0,
      };
      setEnrollments((prev) => [...prev, created]);
      setBannerMsg({
        type: 'ok',
        text: isAm
          ? `በ"${course.titleAm}" ኮርስ ላይ ተመዝግበዋል።`
          : `Enrolled in "${course.titleEn}"!`,
      });
      return created;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courseEnrollments/${enrollmentId}`);
      return null;
    } finally {
      setEnrollingId(null);
    }
  };

  const handleUnenroll = async (courseId: string) => {
    if (!user) return;
    const enrollmentId = `${user.uid}_${courseId}`;
    try {
      await deleteDoc(doc(db, 'courseEnrollments', enrollmentId));
      setEnrollments((prev) => prev.filter((e) => e.courseId !== courseId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `courseEnrollments/${enrollmentId}`);
    }
  };

  const openCourseWorkspace = async (course: OnlineCourse, initialTab: CourseTab = 'video') => {
    setActiveCourse(course);
    setCourseTab(initialTab);
    setQuizAnswers({});
    setQuizSubmitted(false);
    setOpenPracticeIdx({});
    const existing = enrollmentMap.get(course.id);
    if (existing) {
      const nextIdx = course.lessons.findIndex(
        (l) => !existing.completedLessonIds.includes(l.id)
      );
      setActiveLessonIdx(nextIdx >= 0 ? nextIdx : 0);
    } else {
      setActiveLessonIdx(0);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLessonComplete = async (course: OnlineCourse, lessonId: string) => {
    if (!user || !user.emailVerified) {
      setShowRegisterModal(true);
      return;
    }
    let enrollment = enrollmentMap.get(course.id);
    if (!enrollment) {
      enrollment = (await handleEnroll(course)) || undefined;
      if (!enrollment) return;
    }
    const already = enrollment.completedLessonIds.includes(lessonId);
    const updatedLessons = already
      ? enrollment.completedLessonIds.filter((id) => id !== lessonId)
      : [...enrollment.completedLessonIds, lessonId].slice(0, 30);
    const pct = Math.min(
      100,
      Math.round((updatedLessons.length / Math.max(1, course.lessons.length)) * 100)
    );
    const enrollmentId = `${user.uid}_${course.id}`;
    try {
      await updateDoc(doc(db, 'courseEnrollments', enrollmentId), {
        completedLessonIds: updatedLessons,
        progressPercent: pct,
        updatedAt: serverTimestamp(),
      });
      setEnrollments((prev) =>
        prev.map((e) =>
          e.courseId === course.id
            ? { ...e, completedLessonIds: updatedLessons, progressPercent: pct }
            : e
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `courseEnrollments/${enrollmentId}`);
    }
  };

  const handleSubmitQuiz = async (course: OnlineCourse) => {
    setQuizSubmitted(true);
    if (!user || !user.emailVerified) return;
    const correctCount = course.quiz.filter(
      (q, i) => quizAnswers[i] === q.correctIndex
    ).length;
    const scorePct = Math.round((correctCount / Math.max(1, course.quiz.length)) * 100);
    let enrollment = enrollmentMap.get(course.id);
    if (!enrollment) {
      enrollment = (await handleEnroll(course)) || undefined;
      if (!enrollment) return;
    }
    const nextBest = Math.max(enrollment.bestQuizScore || 0, scorePct);
    const nextAttempts = Math.min(500, (enrollment.quizAttempts || 0) + 1);
    const enrollmentId = `${user.uid}_${course.id}`;
    try {
      await updateDoc(doc(db, 'courseEnrollments', enrollmentId), {
        bestQuizScore: nextBest,
        quizAttempts: nextAttempts,
        updatedAt: serverTimestamp(),
      });
      setEnrollments((prev) =>
        prev.map((e) =>
          e.courseId === course.id
            ? { ...e, bestQuizScore: nextBest, quizAttempts: nextAttempts }
            : e
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `courseEnrollments/${enrollmentId}`);
    }
  };

  const handleDownloadUploadedMaterial = async (mat: StudyMaterial) => {
    if (!mat.hasFile) return;
    setDownloadingMatId(mat.id);
    setBannerMsg(null);
    try {
      const { dataUrl, chunkError } = await reassembleStudyMaterialDataUrl(
        db,
        mat.id,
        mat.fileDataUrl
      );
      if (dataUrl && !dataUrl.startsWith('chunked://')) {
        downloadDocumentDataUrl(dataUrl, mat.fileName || `${mat.title}.pdf`);
      } else if (chunkError) {
        setBannerMsg({ type: 'err', text: chunkError });
      }
    } finally {
      setDownloadingMatId(null);
    }
  };

  const activeEnrollment = activeCourse ? enrollmentMap.get(activeCourse.id) : undefined;
  const activeCourseMatchingMaterials = activeCourse
    ? materials.filter(
        (m) =>
          m.gradeLevel === activeCourse.gradeLevel ||
          m.subject.toLowerCase().includes(activeCourse.subject.toLowerCase().split(' ')[0])
      )
    : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* ===== NAVY, WHITE & GOLD ONLINE LEARNING HERO ===== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white border-b-4 border-amber-400">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-400/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 rounded-full bg-blue-400/15 blur-3xl"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (activeCourse ? setActiveCourse(null) : onBack())}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-100 hover:text-amber-300 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                {activeCourse
                  ? isAm
                    ? 'ወደ ኮርሶች ተመለስ'
                    : 'Back to Courses'
                  : isAm
                    ? 'ወደ መነሻ ገጽ ተመለስ'
                    : 'Back to Home'}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeLang(isAm ? 'en' : 'am')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold text-amber-300 transition-colors"
              >
                {isAm ? 'Switch to English' : 'በአማርኛ ይመልከቱ'}
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold transition-colors"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>
                    {studentProfile ? studentProfile.fullName.split(' ')[0] : isAm ? 'መገለጫ አሟላ' : 'Student Profile'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold transition-colors shadow-sm"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isAm ? 'ተማሪ ምዝገባ / መግቢያ' : 'Student Register / Login'}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/45 text-xs font-bold text-amber-300">
                <GraduationCap className="w-3.5 h-3.5" />
                <span>
                  {isAm
                    ? 'ብርሃን ቱተርስ · የኦንላይን ትምህርት (1ኛ–12ኛ ክፍል)'
                    : 'Birhan Tutors · Online Learning (Grades 1–12)'}
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight leading-tight text-balance">
                {isAm
                  ? 'ከ1ኛ እስከ 12ኛ ክፍል የኦንላይን ኮርሶች፣ ቪዲዮ ትምህርቶች እና ፈተናዎች'
                  : 'Structured Grades 1–12 Online Courses, Video Lessons & Quizzes'}
              </h1>
              <p className="text-sm sm:text-base text-blue-100 max-w-2xl leading-relaxed">
                {isAm
                  ? 'ሒሳብ፣ ፊዚክስ፣ ኬሚስትሪ፣ ባዮሎጂ፣ እንግሊዝኛ፣ አማርኛ እና ICT በቪዲዮ ትምህርት፣ በPDF ማስታወሻ እና በልምምድ ፈተናዎች በራስዎ ፍጥነት ይማሩ።'
                  : 'Master Mathematics, Physics, Chemistry, Biology, English, Amharic, Science, and ICT with interactive video lessons, printable PDF notes, quizzes, and live progress tracking.'}
              </p>
            </div>

            <div className="lg:col-span-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                <div className="font-mono-nums text-2xl font-extrabold text-amber-300">1–12</div>
                <div className="text-xs text-blue-100 mt-0.5">
                  {isAm ? 'ክፍል ደረጃዎች' : 'Grade Levels'}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                <div className="font-mono-nums text-2xl font-extrabold text-white">
                  {allCourses.length}+
                </div>
                <div className="text-xs text-blue-100 mt-0.5">
                  {isAm ? 'የተሟሉ ኮርሶች' : 'Curated Courses'}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                <div className="font-mono-nums text-2xl font-extrabold text-white">
                  {enrollments.length}
                </div>
                <div className="text-xs text-blue-100 mt-0.5">
                  {isAm ? 'የተመዘገቡ ኮርሶች' : 'My Enrolled'}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 backdrop-blur-sm p-4">
                <div className="font-mono-nums text-2xl font-extrabold text-amber-300">
                  EN / አማ
                </div>
                <div className="text-xs text-blue-100 mt-0.5">
                  {isAm ? 'ሁለት ቋንቋ' : 'Bilingual Ready'}
                </div>
              </div>
            </div>
          </div>

          {/* Sub-Navigation Bar */}
          {!activeCourse && (
            <div className="flex flex-wrap gap-2 pt-2">
              {[
                {
                  id: 'catalog' as MainTab,
                  icon: BookOpen,
                  label: isAm ? 'ኮርሶች (1–12)' : 'Courses (G1–12)',
                },
                {
                  id: 'dashboard' as MainTab,
                  icon: LayoutDashboard,
                  label: isAm ? 'የተማሪ ዳሽቦርድ' : 'Student Dashboard',
                  badge: enrollments.length > 0 ? enrollments.length : undefined,
                },
                {
                  id: 'materials' as MainTab,
                  icon: FileText,
                  label: isAm ? 'PDF ማስታወሻዎች' : 'PDF Notes & Materials',
                },
                {
                  id: 'textbooks' as MainTab,
                  icon: Library,
                  label: isAm ? 'መጽሐፍት (1–12)' : 'Textbooks (G1–12)',
                },
                {
                  id: 'planner' as MainTab,
                  icon: CalendarClock,
                  label: isAm ? 'የፈተና እቅድ' : 'Exam Planner',
                },
                {
                  id: 'studyhub' as MainTab,
                  icon: Sparkles,
                  label: isAm ? 'የAI ጥናት እና ፈተናዎች' : 'Study Hub & AI Tools',
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = mainTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMainTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                      active
                        ? 'bg-amber-400 text-[#0F172A] shadow-md'
                        : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && (
                      <span className="px-1.5 py-0.5 text-[10px] font-extrabold rounded-full bg-[#0F172A] text-amber-300">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white text-[#0F172A] hover:bg-amber-100 border border-amber-300 shadow-sm transition-all ml-auto"
                >
                  <Video className="w-4 h-4 text-[#1D4ED8]" />
                  <span>{isAm ? 'ኮርሶችን አስተዳድር' : 'Manage Courses'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl text-sm font-medium border ${
              bannerMsg.type === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
            }`}
          >
            <span>{bannerMsg.text}</span>
            <button type="button" onClick={() => setBannerMsg(null)} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===== COURSE WORKSPACE VIEW ===== */}
      {activeCourse ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {/* Course header card */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#0F172A] text-amber-300">
                  {activeCourse.gradeLevel}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${SUBJECT_BADGE_COLORS[activeCourse.category]}`}
                >
                  {isAm ? activeCourse.subjectAm : activeCourse.subject}
                </span>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {activeCourse.totalMinutes} min
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] dark:text-white">
                {isAm ? activeCourse.titleAm : activeCourse.titleEn}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
                {isAm ? activeCourse.descriptionAm : activeCourse.descriptionEn}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {activeEnrollment ? (
                <div className="min-w-[170px] bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 rounded-xl px-4 py-2.5">
                  <div className="flex justify-between text-xs font-bold text-[#1E3A8A] dark:text-blue-200 mb-1">
                    <span>{isAm ? 'እድገት' : 'Progress'}</span>
                    <span className="font-mono-nums">{activeEnrollment.progressPercent}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#1E3A8A] to-amber-400 transition-all"
                      style={{ width: `${activeEnrollment.progressPercent}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={enrollingId === activeCourse.id}
                  onClick={() => handleEnroll(activeCourse)}
                  className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-sm font-extrabold shadow-xs transition-colors"
                >
                  {enrollingId === activeCourse.id
                    ? isAm
                      ? 'በመመዝገብ ላይ...'
                      : 'Enrolling...'
                    : isAm
                      ? 'በኮርሱ ተመዝገብ'
                      : 'Enroll to Track Progress'}
                </button>
              )}

              {activeEnrollment && activeEnrollment.progressPercent >= 100 && (
                <button
                  type="button"
                  onClick={() =>
                    printCompletionCertificate({
                      studentName:
                        studentProfile?.fullName ||
                        user?.displayName ||
                        'Birhan Student',
                      course: activeCourse,
                      bestQuizScore: activeEnrollment.bestQuizScore,
                      lang,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-amber-300 text-xs font-extrabold border border-amber-400/50"
                >
                  <Award className="w-4 h-4" />
                  <span>{isAm ? 'ምስክር ወረቀት' : 'Get Certificate'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Course inner tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
            {[
              { id: 'video' as CourseTab, icon: Video, label: isAm ? `ቪዲዮ ትምህርቶች (${activeCourse.lessons.length})` : `Video Lessons (${activeCourse.lessons.length})` },
              { id: 'notes' as CourseTab, icon: FileText, label: isAm ? 'PDF ማስታወሻዎች' : 'PDF Notes & Materials' },
              { id: 'quiz' as CourseTab, icon: HelpCircle, label: isAm ? `ፈተና (${activeCourse.quiz.length})` : `Quiz (${activeCourse.quiz.length})` },
              { id: 'practice' as CourseTab, icon: BookOpen, label: isAm ? `ልምምድ (${activeCourse.practice.length})` : `Practice Exercises (${activeCourse.practice.length})` },
            ].map((ct) => {
              const Icon = ct.icon;
              const active = courseTab === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setCourseTab(ct.id)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                    active
                      ? 'bg-[#0F172A] text-amber-300 dark:bg-amber-400 dark:text-[#0F172A]'
                      : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#1E3A8A]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{ct.label}</span>
                </button>
              );
            })}
          </div>

          {/* Video Lessons Tab */}
          {courseTab === 'video' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 space-y-4">
                {activeCourse.lessons[activeLessonIdx] && (
                  <>
                    <VideoLessonPlayer
                      lesson={activeCourse.lessons[activeLessonIdx]}
                      lang={lang}
                      courseTitle={`${activeCourse.gradeLevel} · ${isAm ? activeCourse.subjectAm : activeCourse.subject}`}
                      isCompleted={Boolean(
                        activeEnrollment?.completedLessonIds.includes(
                          activeCourse.lessons[activeLessonIdx].id
                        )
                      )}
                      onToggleComplete={() =>
                        handleToggleLessonComplete(
                          activeCourse,
                          activeCourse.lessons[activeLessonIdx].id
                        )
                      }
                      onPrevLesson={
                        activeLessonIdx > 0
                          ? () => setActiveLessonIdx((i) => Math.max(0, i - 1))
                          : undefined
                      }
                      onNextLesson={
                        activeLessonIdx < activeCourse.lessons.length - 1
                          ? () =>
                              setActiveLessonIdx((i) =>
                                Math.min(activeCourse.lessons.length - 1, i + 1)
                              )
                          : undefined
                      }
                    />
                    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-2">
                      <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                        {isAm ? 'የትምህርቱ ማጠቃለያ' : 'Lesson Summary'}
                      </h4>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {isAm
                          ? activeCourse.lessons[activeLessonIdx].summaryAm
                          : activeCourse.lessons[activeLessonIdx].summaryEn}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {/* Playlist Sidebar */}
              <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#1E3A8A] dark:text-amber-300 px-1">
                  {isAm ? 'የትምህርቶች ዝርዝር' : 'Course Lessons'}
                </h4>
                {activeCourse.lessons.map((lesson, idx) => {
                  const done = Boolean(
                    activeEnrollment?.completedLessonIds.includes(lesson.id)
                  );
                  const current = idx === activeLessonIdx;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setActiveLessonIdx(idx)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 ${
                        current
                          ? 'bg-[#0F172A] text-white border-[#0F172A] dark:border-amber-400/60'
                          : 'bg-[#F8FAFC] dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#1E3A8A]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-extrabold ${
                          done
                            ? 'bg-emerald-500 text-white'
                            : current
                              ? 'bg-amber-400 text-[#0F172A]'
                              : 'bg-blue-100 text-[#1E3A8A] dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-bold leading-snug">
                          {isAm ? lesson.titleAm : lesson.titleEn}
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 ${
                            current ? 'text-amber-300' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {lesson.durationMin} min · {lesson.slides.length}{' '}
                          {isAm ? 'ክፍሎች' : 'chapters'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* PDF Notes Tab */}
          {courseTab === 'notes' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white">
                      {isAm ? 'የኮርሱ PDF ማስታወሻ እና ቀመሮች' : 'Downloadable Course PDF Study Notes'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {isAm
                        ? 'ቁልፍ ነጥቦችን፣ ቀመሮችን እና የልምምድ መፍትሔዎችን በPDF ያትሙ ወይም ያውርዱ።'
                        : 'Print directly to PDF or download a complete formatted study guide for offline revision.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => printCourseNotesPdf(activeCourse, lang)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-amber-300 text-xs sm:text-sm font-extrabold"
                    >
                      <Printer className="w-4 h-4" />
                      <span>{isAm ? 'PDF አትም / አስቀምጥ' : 'Print / Save as PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadCourseNotesFile(activeCourse, lang)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs sm:text-sm font-extrabold"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isAm ? 'ማስታወሻ አውርድ' : 'Download Notes'}</span>
                    </button>
                  </div>
                </div>

                <ul className="space-y-2">
                  {(isAm ? activeCourse.pdfSummaryPointsAm : activeCourse.pdfSummaryPointsEn).map(
                    (pt) => (
                      <li
                        key={pt}
                        className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200 bg-blue-50/70 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 rounded-xl p-3"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#1E3A8A] dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    )
                  )}
                </ul>

                {activeCourse.keyFormulas.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {isAm ? 'ቁልፍ ቀመሮች' : 'Key Formulas & Rules'}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {activeCourse.keyFormulas.map((f) => (
                        <span
                          key={f}
                          className="px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 font-mono-nums text-xs sm:text-sm font-bold text-[#0F172A] dark:text-amber-200"
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {activeCourseMatchingMaterials.length > 0 && (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                  <h4 className="font-display text-base font-bold text-[#0F172A] dark:text-white">
                    {isAm ? 'ተጨማሪ የተጫኑ የትምህርት ፋይሎች' : 'Uploaded Textbook Chapters & PDFs'}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {activeCourseMatchingMaterials.map((mat) => (
                      <div
                        key={mat.id}
                        className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {mat.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {mat.gradeLevel} · {mat.chapterLabel}
                          </div>
                        </div>
                        {mat.hasFile && (
                          <button
                            type="button"
                            disabled={downloadingMatId === mat.id}
                            onClick={() => handleDownloadUploadedMaterial(mat)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingMatId === mat.id ? '...' : 'PDF'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Quiz Tab */}
          {courseTab === 'quiz' && (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white">
                    {isAm ? 'የኮርስ ፈተና (Quiz)' : 'Course Check Quiz'}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {isAm
                      ? 'መልሶችዎን ይምረጡ እና ውጤትዎን ወዲያውኑ ይመልከቱ።'
                      : 'Answer all questions and submit to record your best score on your Student Dashboard.'}
                  </p>
                </div>
                {activeEnrollment && activeEnrollment.quizAttempts > 0 && (
                  <span className="px-3 py-1.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-xs font-extrabold text-amber-900 dark:text-amber-300 font-mono-nums">
                    {isAm ? 'ከፍተኛ ውጤት፡' : 'Best Score:'} {activeEnrollment.bestQuizScore}%
                  </span>
                )}
              </div>

              <div className="space-y-5">
                {activeCourse.quiz.map((q, qIdx) => {
                  const chosen = quizAnswers[qIdx];
                  const options = isAm ? q.optionsAm : q.optionsEn;
                  return (
                    <div
                      key={q.questionEn}
                      className="p-4 sm:p-5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3"
                    >
                      <div className="font-bold text-sm sm:text-base text-[#0F172A] dark:text-white">
                        {qIdx + 1}. {isAm ? q.questionAm : q.questionEn}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = optIdx === q.correctIndex;
                          let cls =
                            'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#1E3A8A]';
                          if (quizSubmitted) {
                            if (isCorrect) {
                              cls =
                                'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isSelected && !isCorrect) {
                              cls =
                                'bg-red-50 dark:bg-red-950/50 border-red-400 text-red-900 dark:text-red-200';
                            }
                          } else if (isSelected) {
                            cls =
                              'bg-[#0F172A] border-[#0F172A] text-amber-300 font-bold dark:bg-amber-400 dark:text-[#0F172A]';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`text-left px-4 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <p className="text-xs sm:text-sm text-[#1E3A8A] dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 rounded-lg px-3 py-2">
                          <strong>{isAm ? 'ማብራሪያ፡ ' : 'Explanation: '}</strong>
                          {isAm ? q.explanationAm : q.explanationEn}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                {quizSubmitted ? (
                  <>
                    <div className="text-base font-extrabold text-[#0F172A] dark:text-white font-mono-nums">
                      {isAm ? 'ውጤትዎ፡ ' : 'Your Score: '}
                      {
                        activeCourse.quiz.filter((q, i) => quizAnswers[i] === q.correctIndex)
                          .length
                      }{' '}
                      / {activeCourse.quiz.length} (
                      {Math.round(
                        (activeCourse.quiz.filter((q, i) => quizAnswers[i] === q.correctIndex)
                          .length /
                          Math.max(1, activeCourse.quiz.length)) *
                          100
                      )}
                      %)
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizSubmitted(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] text-amber-300 text-xs sm:text-sm font-bold"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{isAm ? 'እንደገና ሞክር' : 'Retry Quiz'}</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={Object.keys(quizAnswers).length === 0}
                    onClick={() => handleSubmitQuiz(activeCourse)}
                    className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#0F172A] text-sm font-extrabold shadow-xs"
                  >
                    {isAm ? 'ፈተና አስረክብ' : 'Submit Quiz Answers'}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Practice Tab */}
          {courseTab === 'practice' && (
            <div className="space-y-4">
              {activeCourse.practice.map((item, idx) => {
                const open = Boolean(openPracticeIdx[idx]);
                return (
                  <div
                    key={item.problemEn}
                    className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3"
                  >
                    <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      {isAm ? `ልምምድ ${idx + 1}` : `Practice Exercise ${idx + 1}`}
                    </div>
                    <p className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white">
                      {isAm ? item.problemAm : item.problemEn}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenPracticeIdx((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A] dark:text-blue-400 hover:underline"
                    >
                      {open ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                      <span>
                        {open
                          ? isAm
                            ? 'መፍትሔ ደብቅ'
                            : 'Hide Solution'
                          : isAm
                            ? 'መፍትሔ አሳይ'
                            : 'Show Step-by-Step Solution'}
                      </span>
                    </button>
                    {open && (
                      <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border-l-4 border-amber-400 text-sm text-slate-900 dark:text-amber-100">
                        {isAm ? item.solutionAm : item.solutionEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* ===== COURSE CATALOG TAB ===== */}
          {mainTab === 'catalog' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
              {/* Filter bar */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isAm
                          ? 'ኮርስ፣ ትምህርት ወይም ክፍል ይፈልጉ...'
                          : 'Search courses, topics, or grade (e.g., Calculus, Algebra, Physics)...'
                      }
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-[#1E3A8A]"
                    />
                  </div>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    aria-label="Filter by grade"
                    className="px-4 py-2.5 text-sm font-semibold rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="ALL">
                      {isAm ? 'ሁሉም ክፍሎች (1–12)' : 'All Grades (1–12)'}
                    </option>
                    {GRADES_1_TO_12.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subject Category Chips */}
                <div className="flex flex-wrap gap-2">
                  {ONLINE_SUBJECT_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                          active
                            ? 'bg-[#0F172A] border-[#0F172A] text-amber-300 dark:bg-amber-400 dark:border-amber-400 dark:text-[#0F172A]'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#1E3A8A]'
                        }`}
                      >
                        {isAm ? cat.labelAm : cat.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Course Grid */}
              {filteredCourses.length === 0 ? (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {isAm
                      ? 'በዚህ ማጣሪያ ምንም ኮርስ አልተገኘም።'
                      : 'No courses match your selected grade or subject filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGrade('ALL');
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                    className="text-xs font-bold text-[#1E3A8A] dark:text-amber-300 underline"
                  >
                    {isAm ? 'ማጣሪያ አጽዳ' : 'Reset filters'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCourses.map((course) => {
                    const enrollment = enrollmentMap.get(course.id);
                    return (
                      <article
                        key={course.id}
                        className="group bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-amber-400 hover:shadow-lg transition-all duration-200"
                      >
                        {/* Navy & Gold card header strip */}
                        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] px-5 py-4 border-b-2 border-amber-400 flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#0F172A] text-[11px] font-extrabold">
                            {course.gradeLevel}
                          </span>
                          <span className="text-[11px] font-bold text-blue-100">
                            {isAm ? course.subjectAm : course.subject}
                          </span>
                        </div>

                        <div className="p-5 space-y-3 flex-1">
                          <h3 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#1E3A8A] dark:group-hover:text-amber-300 transition-colors">
                            {isAm ? course.titleAm : course.titleEn}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                            {isAm ? course.descriptionAm : course.descriptionEn}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-1">
                            <span className="inline-flex items-center gap-1">
                              <Video className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-amber-400" />
                              {course.lessons.length} {isAm ? 'ቪዲዮዎች' : 'Lessons'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <HelpCircle className="w-3.5 h-3.5 text-[#1E3A8A] dark:text-amber-400" />
                              {course.quiz.length} {isAm ? 'ፈተና' : 'Quiz Qs'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              PDF
                            </span>
                          </div>

                          {enrollment && (
                            <div className="pt-2 space-y-1">
                              <div className="flex justify-between text-[11px] font-bold text-[#1E3A8A] dark:text-amber-300">
                                <span>{isAm ? 'የትምህርት እድገት' : 'Progress'}</span>
                                <span className="font-mono-nums">{enrollment.progressPercent}%</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-gradient-to-r from-[#1E3A8A] to-amber-400"
                                  style={{ width: `${enrollment.progressPercent}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="px-5 pb-5 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCourseWorkspace(course, 'video')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-bold transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 text-amber-400" />
                            <span>
                              {enrollment
                                ? isAm
                                  ? 'ቀጥል'
                                  : 'Continue Learning'
                                : isAm
                                  ? 'ትምህርት ጀምር'
                                  : 'Start Course'}
                            </span>
                          </button>
                          {!enrollment && (
                            <button
                              type="button"
                              disabled={enrollingId === course.id}
                              onClick={() => handleEnroll(course)}
                              className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold transition-colors shrink-0"
                            >
                              {isAm ? 'ተመዝገብ' : 'Enroll'}
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              <div className="pt-4">
                <NationalExamLinks lang={lang} variant="section" />
              </div>
            </section>
          )}

          {/* ===== STUDENT DASHBOARD TAB ===== */}
          {mainTab === 'dashboard' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
              {!user ? (
                <div className="bg-white dark:bg-[#111827] border-2 border-amber-300 dark:border-amber-600/60 rounded-3xl p-8 sm:p-12 text-center space-y-4 max-w-2xl mx-auto shadow-sm">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0F172A] text-amber-400 flex items-center justify-center">
                    <GraduationCap className="w-7 h-7" />
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
                    {isAm ? 'የተማሪ መግቢያ እና ምዝገባ' : 'Student Registration & Login'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isAm
                      ? 'የተመዘገቡ ኮርሶችዎን፣ የተጠናቀቁ ቪዲዮ ትምህርቶችን፣ የፈተና ውጤቶችን እና የምስክር ወረቀቶችን ለማስቀመጥ በGoogle ይግቡ።'
                      : 'Sign in with Google to register as a Birhan Tutors student, enroll in Grades 1–12 courses, save quiz scores, track progress, and earn certificates.'}
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-sm font-extrabold shadow-sm"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{isAm ? 'በGoogle ይግቡ / ይመዝገቡ' : 'Sign In / Register with Google'}</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Student Profile Card */}
                  <div className="bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white rounded-3xl p-6 sm:p-8 border-b-4 border-amber-400 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                        {isAm ? 'የተማሪ ዳሽቦርድ' : 'Student Dashboard'}
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                        {studentProfile?.fullName || user.displayName || user.email?.split('@')[0]}
                      </h2>
                      <p className="text-xs sm:text-sm text-blue-100">
                        {studentProfile
                          ? `${studentProfile.gradeLevel}${studentProfile.schoolName ? ` · ${studentProfile.schoolName}` : ''}`
                          : isAm
                            ? 'ክፍልዎን ለማዘጋጀት መገለጫዎን ያሟሉ።'
                            : 'Complete your student registration to personalize your grade level.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRegisterModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold self-start sm:self-center shrink-0"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>
                        {studentProfile
                          ? isAm
                            ? 'መገለጫ አስተካክል'
                            : 'Edit Profile'
                          : isAm
                            ? 'ምዝገባ አጠናቅ'
                            : 'Complete Registration'}
                      </span>
                    </button>
                  </div>

                  {/* 4 KPI Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                      { label: isAm ? 'የተመዘገቡ ኮርሶች' : 'Enrolled Courses', value: dashboardStats.enrolledCount, accent: 'text-[#1E3A8A] dark:text-blue-400' },
                      { label: isAm ? 'የተጠናቀቁ ትምህርቶች' : 'Lessons Completed', value: dashboardStats.completedLessons, accent: 'text-emerald-600 dark:text-emerald-400' },
                      { label: isAm ? 'አማካይ የፈተና ውጤት' : 'Avg Quiz Score', value: `${dashboardStats.avgQuiz}%`, accent: 'text-amber-600 dark:text-amber-400' },
                      { label: isAm ? 'ምስክር ወረቀቶች' : 'Certificates Earned', value: dashboardStats.certificates, accent: 'text-[#0F172A] dark:text-white' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5"
                      >
                        <div className={`font-mono-nums text-2xl sm:text-3xl font-extrabold ${stat.accent}`}>
                          {stat.value}
                        </div>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                          {stat.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Enrolled Courses List */}
                  <div className="space-y-4">
                    <h3 className="font-display text-lg font-extrabold text-[#0F172A] dark:text-white">
                      {isAm ? 'የተመዘገቡ ኮርሶቼ እና እድገት' : 'My Enrolled Courses & Progress'}
                    </h3>
                    {loadingStudentData ? (
                      <p className="text-sm text-slate-500">
                        {isAm ? 'በመጫን ላይ...' : 'Loading your learning progress...'}
                      </p>
                    ) : enrollments.length === 0 ? (
                      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                        <p className="text-sm text-slate-600 dark:text-slate-300">
                          {isAm
                            ? 'እስካሁን በምንም ኮርስ ላይ አልተመዘገቡም።'
                            : 'You have not enrolled in any online courses yet.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setMainTab('catalog')}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F172A] text-amber-300 text-xs font-bold"
                        >
                          <span>{isAm ? 'ኮርሶችን ይመልከቱ' : 'Browse Grades 1–12 Courses'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {enrollments.map((enr) => {
                          const course = allCourses.find((c) => c.id === enr.courseId);
                          if (!course) return null;
                          return (
                            <div
                              key={enr.id}
                              className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[11px] font-extrabold text-amber-600 dark:text-amber-400">
                                    {course.gradeLevel} · {isAm ? course.subjectAm : course.subject}
                                  </span>
                                  <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white mt-0.5">
                                    {isAm ? course.titleAm : course.titleEn}
                                  </h4>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleUnenroll(course.id)}
                                  title={isAm ? 'ከኮርስ ውጣ' : 'Remove course'}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-bold text-[#1E3A8A] dark:text-blue-300">
                                  <span>
                                    {enr.completedLessonIds.length} / {course.lessons.length}{' '}
                                    {isAm ? 'ትምህርቶች' : 'lessons'}
                                  </span>
                                  <span className="font-mono-nums">{enr.progressPercent}%</span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-[#1E3A8A] to-amber-400 transition-all"
                                    style={{ width: `${enr.progressPercent}%` }}
                                  />
                                </div>
                                {enr.quizAttempts > 0 && (
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {isAm ? 'ከፍተኛ የፈተና ውጤት፡' : 'Best quiz:'}{' '}
                                    <strong className="text-amber-600 dark:text-amber-400">
                                      {enr.bestQuizScore}%
                                    </strong>{' '}
                                    ({enr.quizAttempts} {isAm ? 'ሙከራ' : 'attempts'})
                                  </div>
                                )}
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => openCourseWorkspace(course, 'video')}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-white text-xs font-bold"
                                >
                                  <Play className="w-3.5 h-3.5 text-amber-400" />
                                  <span>{isAm ? 'ትምህርት ቀጥል' : 'Continue'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openCourseWorkspace(course, 'quiz')}
                                  className="px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#1E3A8A] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold"
                                >
                                  {isAm ? 'ፈተና' : 'Quiz'}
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
                                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-400 text-[#0F172A] text-xs font-extrabold"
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
                  </div>
                </>
              )}
            </section>
          )}

          {/* ===== PDF NOTES & MATERIALS TAB ===== */}
          {mainTab === 'materials' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
              <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-400 text-[#0F172A] shrink-0">
                    <Library className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-extrabold">
                      {isAm
                        ? 'የኢትዮጵያ 1ኛ–12ኛ ክፍል የተማሪ መጽሐፍት ማውጫ'
                        : 'Looking for full Ethiopian Grade 1–12 Textbooks?'}
                    </h3>
                    <p className="text-xs text-blue-100">
                      {isAm
                        ? 'ከKehulum፣ EthiopiaTemari፣ Ethio Book Review እና MoE በቀጥታ ያግኙ።'
                        : 'Open verified MoE, Kehulum, EthiopiaTemari & Ethio Book Review links.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMainTab('textbooks')}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold shrink-0 transition-colors"
                >
                  <span>{isAm ? 'መጽሐፍት ማውጫ ክፈት' : 'Open Textbooks'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-4">
                <h2 className="font-display text-2xl font-extrabold text-[#0F172A] dark:text-white">
                  {isAm ? 'ሊታተሙ የሚችሉ የPDF ማስታወሻዎች' : 'Printable Course PDF Study Notes (Grades 1–12)'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {allCourses.map((c) => (
                    <div
                      key={c.id}
                      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 text-[11px] font-bold">
                          {c.gradeLevel} · {isAm ? c.subjectAm : c.subject}
                        </span>
                        <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A] dark:text-white">
                          {isAm ? c.titleAm : c.titleEn}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {c.lessons.length} {isAm ? 'ትምህርት ማስታወሻዎች' : 'lessons'} ·{' '}
                          {c.practice.length} {isAm ? 'መፍትሔ ያላቸው ልምምዶች' : 'worked exercises'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => printCourseNotesPdf(c, lang)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E3A8A] text-amber-300 text-xs font-bold"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{isAm ? 'PDF አትም' : 'Save PDF'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadCourseNotesFile(c, lang)}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {materials.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-display text-xl font-extrabold text-[#0F172A] dark:text-white">
                    {isAm ? 'በመምህራን የተጫኑ የመጽሐፍ PDFs' : 'Teacher-Uploaded Textbook Materials'}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {materials.map((mat) => (
                      <div
                        key={mat.id}
                        className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {mat.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {mat.gradeLevel} · {mat.subject}
                          </div>
                        </div>
                        {mat.hasFile && (
                          <button
                            type="button"
                            disabled={downloadingMatId === mat.id}
                            onClick={() => handleDownloadUploadedMaterial(mat)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{downloadingMatId === mat.id ? '...' : 'PDF'}</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ===== ETHIOPIAN TEXTBOOKS DIRECTORY TAB ===== */}
          {mainTab === 'textbooks' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
              <TextbookDirectory
                lang={lang}
                defaultGrade={studentProfile?.gradeLevel || 'Grade 9'}
              />
            </section>
          )}

          {/* ===== EXAM COUNTDOWN & WEEKLY STUDY PLANNER TAB ===== */}
          {mainTab === 'planner' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
              <ExamCountdownPlanner lang={lang} user={user} onSignIn={onSignIn} />
            </section>
          )}

          {/* ===== STUDY HUB & AI TOOLS (EXISTING LearnOnlineSection) ===== */}
          {mainTab === 'studyhub' && (
            <LearnOnlineSection
              t={t}
              lang={lang}
              user={user}
              isAdmin={isAdmin}
              materials={materials}
              loadingMaterials={loadingMaterials}
              savedItems={savedItems}
              studyGoal={studyGoal}
              onSignIn={onSignIn}
              onRefreshMaterials={onRefreshMaterials}
              onRefreshSavedItems={onRefreshSavedItems}
              onRefreshStudyGoal={onRefreshStudyGoal}
              onBack={() => setMainTab('catalog')}
            />
          )}
        </>
      )}

      {/* ===== STUDENT REGISTRATION / PROFILE MODAL ===== */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-3xl overflow-hidden shadow-2xl">
            <div className="bg-gradient-to-r from-[#0F172A] to-[#1E3A8A] px-6 py-4 border-b-2 border-amber-400 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-amber-400" />
                <h3 className="font-display text-base font-extrabold">
                  {studentProfile
                    ? isAm
                      ? 'የተማሪ መገለጫ አስተካክል'
                      : 'Update Student Profile'
                    : isAm
                      ? 'የተማሪ ምዝገባ'
                      : 'Student Registration'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="text-blue-200 hover:text-white"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!user ? (
              <div className="p-6 text-center space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isAm
                    ? 'በኦንላይን ኮርሶች ላይ ለመመዝገብ እና እድገትዎን ለመከታተል መጀመሪያ በGoogle ይግቡ።'
                    : 'Sign in with Google first to create your student account, enroll in courses, and track your learning progress.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setShowRegisterModal(false);
                    onSignIn();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-sm font-extrabold"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{isAm ? 'በGoogle ይግቡ' : 'Continue with Google'}</span>
                </button>
              </div>
            ) : (
              <form onSubmit={handleSaveStudentProfile} className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAm ? 'ሙሉ ስም' : 'Student Full Name'}
                  </label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder={isAm ? 'ለምሳሌ፡ አበበ ከበደ' : 'e.g., Abebe Kebede'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAm ? 'የክፍል ደረጃ (1–12)' : 'Grade Level (1–12)'}
                  </label>
                  <select
                    value={regGrade}
                    onChange={(e) => setRegGrade(e.target.value as GradeLevel)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    {GRADES_1_TO_12.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAm ? 'የትምህርት ቤት ስም (አማራጭ)' : 'School Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={regSchool}
                    onChange={(e) => setRegSchool(e.target.value)}
                    placeholder={isAm ? 'ለምሳሌ፡ ጀሞ አጠቃላይ' : 'e.g., Jemo Secondary School'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAm ? 'ተመራጭ ቋንቋ' : 'Preferred Language'}
                  </label>
                  <select
                    value={regLang}
                    onChange={(e) => setRegLang(e.target.value as Language)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    <option value="en">English</option>
                    <option value="am">አማርኛ (Amharic)</option>
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
                  >
                    {isAm ? 'ተው' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold"
                  >
                    {savingProfile
                      ? isAm
                        ? 'በማስቀመጥ ላይ...'
                        : 'Saving...'
                      : isAm
                        ? 'መገለጫ አስቀምጥ'
                        : 'Save Student Profile'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
