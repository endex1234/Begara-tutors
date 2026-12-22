import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Library,
  ListChecks,
  LogIn,
  Play,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Tv,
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
  type LearningSettings,
  type OnlineCourse,
  type OnlineSubjectCategory,
  type SavedStudyItem,
  type StudentProfile,
  type StudentVideoProgress,
  type StudyGoal,
  type StudyMaterial,
  type VideoLesson,
} from '../types';
import { ONLINE_COURSES, ONLINE_SUBJECT_CATEGORIES } from '../data/onlineCourses';
import { VideoLessonPlayer } from './VideoLessonPlayer';
import { LearnOnlineSection } from './LearnOnlineSection';
import { AiTutorPanel, type AiTutorContextPreset } from './AiTutorPanel';
import { YouTubeVideoLibrary } from './YouTubeVideoLibrary';
import { ExternalLearningBroker } from './ExternalLearningBroker';
import {
  downloadCourseNotesFile,
  printCompletionCertificate,
  printCourseNotesPdf,
} from '../utils/pdfNotes';
import { downloadDocumentDataUrl, reassembleStudyMaterialDataUrl } from '../utils/fileUpload';
import { mapFirestoreCourse, type RawFirestoreCourse } from '../utils/onlineCourseMapper';
import { DEFAULT_LEARNING_SETTINGS, type ServerProviderAvailability } from '../utils/learningConfig';
import { NationalExamLinks } from './NationalExamLinks';
import { TextbookDirectory } from './TextbookDirectory';
import { ExamCountdownPlanner } from './ExamCountdownPlanner';
import onlineLearningHeroImg from '../assets/images/online_learning_hero_1797892422047.jpg';
import aiTutorSpotlightImg from '../assets/images/online_ai_tutor_spotlight_1797892421891.jpg';
import coursePlateMathImg from '../assets/images/course_plate_math_1797892422155.jpg';
import coursePlateScienceImg from '../assets/images/course_plate_science_1797892423683.jpg';
import coursePlateLanguageImg from '../assets/images/course_plate_language_1797892421944.jpg';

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
  onBookTutor?: () => void;
  onBack: () => void;
}

const KG1_TO_12_GRADES: GradeLevel[] = [
  'KG 1',
  'KG 2',
  'KG 3',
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

type GradeStage = 'ALL' | 'LOWER' | 'MIDDLE' | 'HIGH' | 'PREP';

const GRADE_STAGE_OPTIONS: Array<{ id: GradeStage; labelEn: string; labelAm: string; min: number; max: number }> = [
  { id: 'ALL', labelEn: 'All Grades', labelAm: 'ሁሉም ክፍሎች', min: 1, max: 12 },
  { id: 'LOWER', labelEn: 'G1–G4', labelAm: '1–4ኛ', min: 1, max: 4 },
  { id: 'MIDDLE', labelEn: 'G5–G8', labelAm: '5–8ኛ', min: 5, max: 8 },
  { id: 'HIGH', labelEn: 'G9–G10', labelAm: '9–10ኛ', min: 9, max: 10 },
  { id: 'PREP', labelEn: 'G11–G12', labelAm: '11–12ኛ', min: 11, max: 12 },
];

function getCourseCoverImage(category: OnlineSubjectCategory): string {
  if (category === 'Mathematics') return coursePlateMathImg;
  if (category === 'Physics' || category === 'Chemistry' || category === 'Biology') {
    return coursePlateScienceImg;
  }
  return coursePlateLanguageImg;
}

function getCourseFallbackTone(category: OnlineSubjectCategory): string {
  if (category === 'Mathematics') return 'from-[#0F172A] to-[#1E3A8A]';
  if (category === 'Physics' || category === 'Chemistry' || category === 'Biology') {
    return 'from-slate-800 to-slate-700';
  }
  return 'from-stone-800 to-slate-800';
}

type MainTab = 'platforms' | 'catalog' | 'videos' | 'aitutor' | 'resources' | 'dashboard';
type ResourcesSubTab = 'materials' | 'textbooks' | 'planner' | 'studyhub';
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
  onBookTutor,
  onBack,
}) => {
  const isAm = lang === 'am';

  const [mainTab, setMainTab] = useState<MainTab>('platforms');
  const [resourcesSubTab, setResourcesSubTab] = useState<ResourcesSubTab>('materials');
  const [selectedGrade, setSelectedGrade] = useState<string>('ALL');
  const [selectedStage, setSelectedStage] = useState<GradeStage>('ALL');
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
  const [learningSettings, setLearningSettings] = useState<LearningSettings | null>(null);
  const [serverProviders, setServerProviders] = useState<ServerProviderAvailability | null>(null);
  const [videoLessons, setVideoLessons] = useState<VideoLesson[]>([]);
  const [loadingVideos, setLoadingVideos] = useState(false);
  const [videoProgress, setVideoProgress] = useState<StudentVideoProgress | null>(null);
  const [aiPreset, setAiPreset] = useState<AiTutorContextPreset | null>(null);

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

  // Load learning settings, server AI availability, and approved YouTube video lessons
  useEffect(() => {
    let active = true;
    const loadLearningResources = async () => {
      setLoadingVideos(true);
      try {
        const [settingsSnap, videosSnap, provRes] = await Promise.all([
          getDoc(doc(db, 'learningSettings', 'config')).catch(() => null),
          getDocs(
            query(
              collection(db, 'videoLessons'),
              where('approved', '==', true),
              limit(100)
            )
          ).catch(() => null),
          fetch('/api/learning/providers').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        if (!active) return;
        if (settingsSnap && settingsSnap.exists()) {
          setLearningSettings({
            id: settingsSnap.id,
            ...(settingsSnap.data() as Omit<LearningSettings, 'id'>),
          });
        }
        if (videosSnap) {
          setVideoLessons(
            videosSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<VideoLesson, 'id'>),
            }))
          );
        }
        if (provRes) {
          setServerProviders(provRes as ServerProviderAvailability);
        }
      } finally {
        if (active) setLoadingVideos(false);
      }
    };
    loadLearningResources();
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
      const [profSnap, enrollSnap, vidProgSnap] = await Promise.all([
        getDoc(doc(db, 'studentProfiles', user.uid)),
        getDocs(
          query(
            collection(db, 'courseEnrollments'),
            where('ownerId', '==', user.uid),
            limit(50)
          )
        ),
        getDoc(doc(db, 'studentVideoProgress', user.uid)).catch(() => null),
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
      if (vidProgSnap && vidProgSnap.exists()) {
        setVideoProgress({
          id: vidProgSnap.id,
          ...(vidProgSnap.data() as Omit<StudentVideoProgress, 'id'>),
        });
      } else {
        setVideoProgress(null);
      }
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
    const stageDef = GRADE_STAGE_OPTIONS.find((s) => s.id === selectedStage);
    return allCourses.filter((c) => {
      if (selectedGrade !== 'ALL' && c.gradeLevel !== selectedGrade) return false;
      if (selectedGrade === 'ALL' && stageDef && stageDef.id !== 'ALL') {
        if (c.gradeNum < stageDef.min || c.gradeNum > stageDef.max) return false;
      }
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) return false;
      if (q) {
        const hay = `${c.titleEn} ${c.titleAm} ${c.subject} ${c.subjectAm} ${c.gradeLevel} ${c.descriptionEn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allCourses, selectedGrade, selectedStage, selectedCategory, searchQuery]);

  const dashboardStats = useMemo(() => {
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

  const handleToggleVideoComplete = async (video: VideoLesson) => {
    if (!user || !user.emailVerified) {
      setShowRegisterModal(true);
      return;
    }
    const currentIds = videoProgress?.completedVideoIds || [];
    const exists = currentIds.includes(video.id);
    const nextIds = exists
      ? currentIds.filter((id) => id !== video.id)
      : [...currentIds, video.id].slice(0, 200);
    try {
      await setDoc(doc(db, 'studentVideoProgress', user.uid), {
        ownerId: user.uid,
        completedVideoIds: nextIds,
        lastVideoId: video.id,
        lastVideoTitle: video.title.slice(0, 160),
        totalCompleted: nextIds.length,
        updatedAt: serverTimestamp(),
      });
      setVideoProgress({
        id: user.uid,
        ownerId: user.uid,
        completedVideoIds: nextIds,
        lastVideoId: video.id,
        lastVideoTitle: video.title,
        totalCompleted: nextIds.length,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `studentVideoProgress/${user.uid}`);
    }
  };

  const handleRecordVideoView = async (video: VideoLesson) => {
    if (!user || !user.emailVerified) return;
    if (videoProgress?.lastVideoId === video.id) return;
    const currentIds = videoProgress?.completedVideoIds || [];
    try {
      await setDoc(doc(db, 'studentVideoProgress', user.uid), {
        ownerId: user.uid,
        completedVideoIds: currentIds,
        lastVideoId: video.id,
        lastVideoTitle: video.title.slice(0, 160),
        totalCompleted: currentIds.length,
        updatedAt: serverTimestamp(),
      });
      setVideoProgress({
        id: user.uid,
        ownerId: user.uid,
        completedVideoIds: currentIds,
        lastVideoId: video.id,
        lastVideoTitle: video.title,
        totalCompleted: currentIds.length,
      });
    } catch {
      // non-blocking progress resume update
    }
  };

  const openAiTutorWithPreset = (preset: AiTutorContextPreset) => {
    setAiPreset({ ...preset });
    setActiveCourse(null);
    setMainTab('aitutor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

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
      {/* ===== EDITORIAL SPLIT HERO ===== */}
      <section className="bg-white dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8 lg:pt-8 lg:pb-10 space-y-8">
          {/* Quiet Utility Row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => (activeCourse ? setActiveCourse(null) : onBack())}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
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

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChangeLang(isAm ? 'en' : 'am')}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {isAm ? 'English' : 'አማርኛ'}
              </button>
              <span className="h-3.5 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />
              {user ? (
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F172A] dark:bg-amber-400 text-white dark:text-[#0F172A] text-xs font-bold hover:bg-[#1E3A8A] dark:hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isAm ? 'ተማሪ ምዝገባ' : 'Student Sign In'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 2-Column Editorial Hero Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
              <div className="text-xs font-semibold text-[#1D4ED8] dark:text-amber-300 tracking-wide">
                {isAm
                  ? 'ብርሃን ቱተርስ · የትምህርት አገናኝ · KG 1–12ኛ ክፍል'
                  : 'Birhan Tutors · Learning Broker · KG 1–Grade 12'}
              </div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[46px] font-bold text-[#0F172A] dark:text-white tracking-tight leading-[1.12] text-balance">
                {isAm
                  ? 'በምርጥ መድረኮች ይማሩ፣ ግንዛቤዎን ይገምግሙ'
                  : 'Learn on trusted platforms. Measure real mastery.'}
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                {isAm
                  ? 'ከChatGPT፣ Gemini፣ YouTube፣ Khan Academy፣ CK-12፣ BBC እና Wayground ጋር በቀጥታ ይገናኙ፤ ፈጣን ፈተናዎችን ይውሰዱ እና እድገትዎን ይከታተሉ።'
                  : 'Connect directly to ChatGPT, Gemini, YouTube, Khan Academy, CK-12, BBC Learning English & Wayground—then test understanding with short topic evaluations.'}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourse(null);
                    setMainTab('platforms');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isAm ? 'መድረኮችን ይጀምሩ' : 'Start on Platforms'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCourse(null);
                    setMainTab('aitutor');
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F172A] dark:text-slate-200 hover:text-[#1D4ED8] dark:hover:text-amber-300 underline underline-offset-4 decoration-slate-300 dark:decoration-slate-600 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{isAm ? 'AI ቱተርን ክፈት' : 'Open AI Tutor'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] min-h-[260px] lg:h-full lg:min-h-[340px]">
                <img
                  src={onlineLearningHeroImg}
                  alt="Ethiopian high school students studying mathematics together on a laptop in a sunlit library"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white">
                  <p className="text-xs sm:text-sm font-medium text-white/95">
                    {isAm
                      ? 'ከ1ኛ እስከ 12ኛ ክፍል · በእንግሊዝኛ፣ አማርኛ፣ ኦሮምኛ እና ትግርኛ'
                      : 'Self-paced courses & homework guidance in English, Amharic, Afaan Oromo & Tigrigna'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width Hairline Metrics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
                1–12
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAm ? 'የትምህርት ክፍሎች' : 'Grade levels covered'}
              </div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
                {allCourses.length}+
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAm ? 'የተሟሉ ኮርሶች' : 'Structured courses'}
              </div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
                4
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAm ? 'የመማሪያ ቋንቋዎች' : 'Languages (EN · አማ · OM · TI)'}
              </div>
            </div>
            <div>
              <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
                {enrollments.length}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isAm ? 'የተመዘገቡ ኮርሶች' : 'Your enrolled courses'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== SINGLE-LINE UNDERLINE NAVIGATION RAIL ===== */}
      {!activeCourse && (
        <nav
          aria-label="Online learning sections"
          className="bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 sticky top-0 z-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
            <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar">
              {[
                {
                  id: 'platforms' as MainTab,
                  label: isAm ? 'መድረኮች' : 'Platforms',
                },
                {
                  id: 'catalog' as MainTab,
                  label: isAm ? 'ኮርሶች' : 'Courses',
                },
                {
                  id: 'videos' as MainTab,
                  label: isAm ? 'ቪዲዮዎች' : 'Video Lessons',
                  count: videoLessons.length > 0 ? videoLessons.length : undefined,
                },
                {
                  id: 'aitutor' as MainTab,
                  label: isAm ? 'AI ቱተር' : 'AI Tutor',
                },
                {
                  id: 'resources' as MainTab,
                  label: isAm ? 'ማስታወሻና መጽሐፍት' : 'Resources',
                },
                {
                  id: 'dashboard' as MainTab,
                  label: isAm ? 'ዳሽቦርድ' : 'Dashboard',
                  count: enrollments.length > 0 ? enrollments.length : undefined,
                },
              ].map((tab) => {
                const active = mainTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMainTab(tab.id)}
                    className={`relative py-3.5 px-3 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                      active
                        ? 'border-[#1D4ED8] dark:border-amber-400 text-[#0F172A] dark:text-white'
                        : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== undefined && (
                      <span className="ml-1.5 font-mono-nums text-[11px] text-slate-400 dark:text-slate-500">
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#1D4ED8] dark:text-amber-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{isAm ? 'አስተዳድር' : 'Manage'}</span>
              </button>
            )}
          </div>
        </nav>
      )}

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
                      <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-sm text-slate-900 dark:text-amber-100 leading-relaxed">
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
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 space-y-10">
              {/* Filter Bar */}
              <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                      {isAm ? 'የትምህርት ኮርሶች' : 'Course Catalog'}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                      {filteredCourses.length}{' '}
                      {isAm ? 'ኮርሶች ይገኛሉ' : 'courses available across Grades 1–12'}
                    </p>
                  </div>

                  {/* Segmented Grade Stage Selector */}
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto">
                    {GRADE_STAGE_OPTIONS.map((st) => {
                      const active = selectedStage === st.id && selectedGrade === 'ALL';
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStage(st.id);
                            setSelectedGrade('ALL');
                          }}
                          className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            active
                              ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                          }`}
                        >
                          {isAm ? st.labelAm : st.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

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
                          : 'Search courses, topics, or grade...'
                      }
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/25 focus:border-[#1D4ED8]"
                    />
                  </div>
                  <select
                    value={selectedGrade}
                    onChange={(e) => {
                      setSelectedGrade(e.target.value);
                      if (e.target.value !== 'ALL') setSelectedStage('ALL');
                    }}
                    aria-label="Filter by grade"
                    className="px-4 py-2.5 text-sm font-medium rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-[#0F172A] dark:text-white focus:outline-none focus:border-[#1D4ED8]"
                  >
                    <option value="ALL">
                      {isAm ? 'ሁሉም ክፍሎች (1–12)' : 'Specific Grade (All)'}
                    </option>
                    {KG1_TO_12_GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subject Filter Controls */}
                <div className="flex flex-wrap gap-2">
                  {ONLINE_SUBJECT_CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-[#0F172A] text-white dark:bg-amber-400 dark:text-[#0F172A]'
                            : 'bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                        }`}
                      >
                        {isAm ? cat.labelAm : cat.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editorial Photographic Course Grid */}
              {filteredCourses.length === 0 ? (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {isAm
                      ? 'በዚህ ማጣሪያ ምንም ኮርስ አልተገኘም።'
                      : 'No courses match your selected grade or subject filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGrade('ALL');
                      setSelectedStage('ALL');
                      setSelectedCategory('ALL');
                      setSearchQuery('');
                    }}
                    className="text-xs font-semibold text-[#1D4ED8] dark:text-amber-300 underline"
                  >
                    {isAm ? 'ማጣሪያ አጽዳ' : 'Reset filters'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredCourses.map((course) => {
                    const enrollment = enrollmentMap.get(course.id);
                    const coverImg = getCourseCoverImage(course.category);
                    const fallbackTone = getCourseFallbackTone(course.category);
                    return (
                      <article
                        key={course.id}
                        className="group bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5 hover:border-slate-300 dark:hover:border-slate-700"
                      >
                        <div>
                          <div className={`relative aspect-[16/9] overflow-hidden bg-gradient-to-br ${fallbackTone}`}>
                            <img
                              src={coverImg}
                              alt={`${course.subject} — ${course.titleEn}`}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/65 to-transparent px-4 py-3">
                              <span className="text-xs font-semibold text-white/95">
                                {course.gradeLevel}
                              </span>
                            </div>
                          </div>

                          <div className="p-5 space-y-2.5">
                            {/* Unboxed Metadata Line */}
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-[#1D4ED8] dark:text-amber-300">
                                {isAm ? course.subjectAm : course.subject}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums">{course.lessons.length} {isAm ? 'ትምህርት' : 'lessons'}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-nums">{course.quiz.length} Qs</span>
                              <span aria-hidden="true">·</span>
                              <span>PDF</span>
                            </div>

                            <h3 className="font-display text-lg font-bold text-[#0F172A] dark:text-white leading-snug group-hover:text-[#1D4ED8] dark:group-hover:text-amber-300 transition-colors">
                              {isAm ? course.titleAm : course.titleEn}
                            </h3>
                            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                              {isAm ? course.descriptionAm : course.descriptionEn}
                            </p>

                            {enrollment && (
                              <div className="pt-2 space-y-1.5">
                                <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                                  <span>{isAm ? 'እድገት' : 'Progress'}</span>
                                  <span className="font-mono-nums">{enrollment.progressPercent}%</span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                  <div
                                    className="h-full bg-[#1D4ED8] dark:bg-amber-400"
                                    style={{ width: `${enrollment.progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => openCourseWorkspace(course, 'video')}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-white text-white dark:text-[#0F172A] hover:bg-[#1D4ED8] dark:hover:bg-amber-300 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {enrollment
                                ? isAm
                                  ? 'ቀጥል'
                                  : 'Continue'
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
                              className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-amber-300 underline underline-offset-4 whitespace-nowrap"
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

              {/* Featured AI Tutor & Video Spotlight */}
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                <div className="lg:col-span-5 bg-gradient-to-br from-slate-800 to-slate-900 min-h-[220px]">
                  <img
                    src={aiTutorSpotlightImg}
                    alt="Minimalist study desk with geometry notes and a tablet displaying mathematical diagrams"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
                  <div className="text-xs font-semibold text-[#1D4ED8] dark:text-amber-300">
                    {isAm ? 'AI ቱተር · 24/7 የጥናት እገዛ' : 'AI Tutor · Gemini & ChatGPT'}
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white leading-tight text-balance">
                    {isAm
                      ? 'ከባድ ጥያቄዎችን በደረጃ በደረጃ በሚፈልጉት ቋንቋ ይረዱ'
                      : 'Stuck on homework? Get step-by-step guidance in your language'}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {isAm
                      ? 'የሒሳብ፣ ፊዚክስ ወይም የእንግሊዝኛ ጥያቄዎችን ይጠይቁ፣ የልምምድ ጥያቄዎችን ያመንጩ እና ለመልሶችዎ ፈጣን አስተያየት በእንግሊዝኛ፣ አማርኛ፣ ኦሮምኛ እና ትግርኛ ይቀበሉ።'
                      : 'Ask any school question, request custom practice drills, or submit your solution for detailed feedback in English, Amharic, Afaan Oromo, or Tigrigna.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => openAiTutorWithPreset({ mode: 'explain', gradeLevel: studentProfile?.gradeLevel })}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                    >
                      <span>{isAm ? 'AI ቱተርን ጠይቅ' : 'Open AI Tutor'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    {onBookTutor && (
                      <button
                        type="button"
                        onClick={onBookTutor}
                        className="text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1D4ED8] dark:hover:text-amber-300 underline underline-offset-4"
                      >
                        {isAm ? 'የግል ቱተር ይዘዙ' : 'Book a 1-on-1 Tutor'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <NationalExamLinks lang={lang} variant="section" />
              </div>
            </section>
          )}

          {/* ===== EXTERNAL LEARNING BROKER TAB ===== */}
          {mainTab === 'platforms' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
              <ExternalLearningBroker
                lang={lang}
                user={user}
                isAdmin={isAdmin}
                learningSettings={learningSettings || DEFAULT_LEARNING_SETTINGS}
                providerStatus={serverProviders}
                defaultGrade={studentProfile?.gradeLevel}
                onRequestSignIn={onSignIn}
                onBookTutor={() => (onBookTutor ? onBookTutor() : onBack())}
              />
            </section>
          )}

          {/* ===== YOUTUBE VIDEO LESSONS TAB ===== */}
          {mainTab === 'videos' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
              <YouTubeVideoLibrary
                videos={videoLessons}
                loading={loadingVideos}
                completedVideoIds={videoProgress?.completedVideoIds || []}
                learningSettings={learningSettings}
                lang={lang}
                defaultGrade={studentProfile?.gradeLevel || 'ALL'}
                onToggleComplete={handleToggleVideoComplete}
                onSelectVideo={handleRecordVideoView}
                onAskAiAboutVideo={(video) =>
                  openAiTutorWithPreset({
                    gradeLevel: video.gradeLevel,
                    subject: video.subject,
                    topic: video.topic,
                    language: video.language,
                    mode: 'explain',
                    prompt: `Explain the key concepts of "${video.title}" (${video.topic}) step by step.`,
                  })
                }
                isAdmin={isAdmin}
                onOpenAdmin={onOpenAdmin}
              />
            </section>
          )}

          {/* ===== AI TUTOR TAB (GEMINI + OPENAI) ===== */}
          {mainTab === 'aitutor' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
              <AiTutorPanel
                user={user}
                lang={lang}
                learningSettings={learningSettings}
                serverProviders={serverProviders}
                initialPreset={aiPreset}
                studentGrade={studentProfile?.gradeLevel}
                onSignIn={onSignIn}
                onBookTutor={onBookTutor}
              />
            </section>
          )}

          {/* ===== STUDENT DASHBOARD TAB ===== */}
          {mainTab === 'dashboard' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
              {/* 8-Module Student Learning Hub Grid (Hairline Open Bento) */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                    {isAm ? 'የተማሪ መማሪያ ማዕከል' : 'Student Learning Hub'}
                  </h3>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {videoProgress?.lastVideoTitle
                      ? `Last video: ${videoProgress.lastVideoTitle}`
                      : 'Eight learning tools in one workspace'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-[#111827] divide-y sm:divide-y-0 divide-slate-200 dark:divide-slate-800">
                  {[
                    {
                      label: 'Continue Learning',
                      sub: enrollments.length > 0 ? `${enrollments.length} enrolled course(s)` : videoProgress?.lastVideoTitle || 'Start a course',
                      icon: Play,
                      action: () => {
                        if (enrollments.length > 0) {
                          const c = allCourses.find((x) => x.id === enrollments[0].courseId);
                          if (c) {
                            openCourseWorkspace(c, 'video');
                            return;
                          }
                        }
                        if (videoProgress?.lastVideoId) {
                          setMainTab('videos');
                        } else {
                          setMainTab('catalog');
                        }
                      },
                    },
                    {
                      label: 'Video Lessons',
                      sub: `${videoLessons.length} YouTube lessons`,
                      icon: Tv,
                      action: () => setMainTab('videos'),
                    },
                    {
                      label: 'AI Tutor',
                      sub: 'Gemini & ChatGPT · 4 langs',
                      icon: Bot,
                      action: () => setMainTab('aitutor'),
                    },
                    {
                      label: 'Practice Questions',
                      sub: 'Custom drills & hints',
                      icon: ListChecks,
                      action: () => openAiTutorWithPreset({ mode: 'practice', gradeLevel: studentProfile?.gradeLevel }),
                    },
                    {
                      label: 'Online Exams',
                      sub: 'National exam prep & planner',
                      icon: ClipboardCheck,
                      action: () => {
                        setResourcesSubTab('planner');
                        setMainTab('resources');
                      },
                    },
                    {
                      label: 'Downloadable Notes',
                      sub: `${allCourses.length + materials.length} PDF notes & books`,
                      icon: FileText,
                      action: () => {
                        setResourcesSubTab('materials');
                        setMainTab('resources');
                      },
                    },
                    {
                      label: 'Learning Progress',
                      sub: `${dashboardStats.completedLessons + dashboardStats.completedVideos} completed`,
                      icon: Award,
                      action: () => document.getElementById('student-progress-section')?.scrollIntoView({ behavior: 'smooth' }),
                    },
                    {
                      label: 'Book a Tutor',
                      sub: '1-on-1 home or online teacher',
                      icon: UserCheck,
                      action: () => (onBookTutor ? onBookTutor() : onBack()),
                    },
                  ].map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={item.action}
                        className={`text-left p-5 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex flex-col gap-3 sm:border-slate-200 sm:dark:border-slate-800 ${
                          idx >= 4 ? 'sm:border-t' : ''
                        } ${idx % 4 !== 0 ? 'lg:border-l' : ''} ${idx % 2 === 1 ? 'sm:border-l' : ''}`}
                      >
                        <Icon className="w-4 h-4 text-[#1D4ED8] dark:text-amber-300" />
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                            {item.label}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {item.sub}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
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

                  {/* 5 KPI Cards */}
                  <div id="student-progress-section" className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                    {[
                      { label: isAm ? 'የተመዘገቡ ኮርሶች' : 'Enrolled Courses', value: dashboardStats.enrolledCount, accent: 'text-[#1E3A8A] dark:text-blue-400' },
                      { label: isAm ? 'የተጠናቀቁ ትምህርቶች' : 'Course Lessons Done', value: dashboardStats.completedLessons, accent: 'text-emerald-600 dark:text-emerald-400' },
                      { label: isAm ? 'የተጠናቀቁ ቪዲዮዎች' : 'Videos Watched', value: dashboardStats.completedVideos, accent: 'text-red-600 dark:text-red-400' },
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

          {/* ===== UNIFIED RESOURCES TAB (Notes · Textbooks · Exam Planner · Extra AI Tools) ===== */}
          {mainTab === 'resources' && (
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                {[
                  { id: 'materials' as ResourcesSubTab, label: isAm ? 'ማስታወሻዎች' : 'Study Notes', icon: FileText },
                  { id: 'textbooks' as ResourcesSubTab, label: isAm ? 'መጽሐፍት' : 'Textbooks', icon: Library },
                  { id: 'planner' as ResourcesSubTab, label: isAm ? 'የፈተና እቅድ' : 'Exam Planner', icon: CalendarClock },
                  { id: 'studyhub' as ResourcesSubTab, label: isAm ? 'ተጨማሪ መሣሪያዎች' : 'More Study Tools', icon: Sparkles },
                ].map((sub) => {
                  const Icon = sub.icon;
                  const active = resourcesSubTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setResourcesSubTab(sub.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>

              {resourcesSubTab === 'materials' && (
                <div className="space-y-8">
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
                      onClick={() => setResourcesSubTab('textbooks')}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs font-extrabold shrink-0 transition-colors cursor-pointer"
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
                </div>
              )}

              {resourcesSubTab === 'textbooks' && (
                <TextbookDirectory
                  lang={lang}
                  defaultGrade={studentProfile?.gradeLevel || 'Grade 9'}
                />
              )}

              {resourcesSubTab === 'planner' && (
                <ExamCountdownPlanner lang={lang} user={user} onSignIn={onSignIn} />
              )}

              {resourcesSubTab === 'studyhub' && (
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
                  onBack={() => setMainTab('platforms')}
                />
              )}
            </section>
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
                    {isAm ? 'የክፍል ደረጃ (KG 1–12)' : 'Grade Level (KG 1–Grade 12)'}
                  </label>
                  <select
                    value={regGrade}
                    onChange={(e) => setRegGrade(e.target.value as GradeLevel)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-[#1E3A8A]"
                  >
                    {KG1_TO_12_GRADES.map((g) => (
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
                    <option value="om">Afaan Oromoo (Afaan Oromo)</option>
                    <option value="ti">ትግርኛ (Tigrigna)</option>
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
