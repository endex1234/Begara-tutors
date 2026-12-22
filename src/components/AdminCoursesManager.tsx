import React, { useCallback, useEffect, useState } from 'react';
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
} from 'firebase/firestore';
import {
  AlertCircle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  GradeLevel,
  Language,
  LearningSettings,
  OnlineCourse,
  OnlineSubjectCategory,
} from '../types';
import { ONLINE_SUBJECT_CATEGORIES } from '../data/onlineCourses';
import { generateSafeId } from '../utils/fileUpload';
import { isSafeHttpsUrl } from '../utils/tutorMatcher';
import {
  mapFirestoreCourse,
  parseGradeNum,
  type RawFirestoreCourse,
} from '../utils/onlineCourseMapper';
import {
  DEFAULT_LEARNING_SETTINGS,
  normalizeLearningSettings,
  type ServerProviderAvailability,
} from '../utils/learningConfig';
import {
  AdminAiProvidersPanel,
  AdminLearningAnalyticsPanel,
  AdminLessonNotesPanel,
  AdminSubjectsGradesPanel,
  AdminVideoLessonsPanel,
} from './AdminOnlineLearningPanels';
import {
  AdminBrokerSessionsPanel,
  AdminExternalPlatformsPanel,
  AdminQuestionBankPanel,
} from './AdminBrokerPanels';

type AdminLearningTab =
  | 'courses'
  | 'platforms'
  | 'questions'
  | 'broker'
  | 'videos'
  | 'notes'
  | 'taxonomy'
  | 'ai'
  | 'analytics';

interface AdminCoursesManagerProps {
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  onRefresh?: () => void;
}

interface LessonDraft {
  id: string;
  titleEn: string;
  titleAm: string;
  durationMin: number;
  summaryEn: string;
  summaryAm: string;
  videoUrl: string;
}

interface QuizDraft {
  questionEn: string;
  questionAm: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanationEn: string;
  explanationAm: string;
}

interface PracticeDraft {
  problemEn: string;
  problemAm: string;
  solutionEn: string;
  solutionAm: string;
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

const emptyLesson = (idx: number): LessonDraft => ({
  id: `lesson_${idx + 1}_${Math.random().toString(36).slice(2, 6)}`,
  titleEn: '',
  titleAm: '',
  durationMin: 15,
  summaryEn: '',
  summaryAm: '',
  videoUrl: '',
});

const emptyQuiz = (): QuizDraft => ({
  questionEn: '',
  questionAm: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanationEn: '',
  explanationAm: '',
});

const emptyPractice = (): PracticeDraft => ({
  problemEn: '',
  problemAm: '',
  solutionEn: '',
  solutionAm: '',
});

const inputCls =
  'w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]';

export const AdminCoursesManager: React.FC<AdminCoursesManagerProps> = ({
  lang,
  user,
  isAdmin,
  onRefresh,
}) => {
  const isAm = lang === 'am';
  const [subTab, setSubTab] = useState<AdminLearningTab>('platforms');
  const [learningSettings, setLearningSettings] = useState<LearningSettings>(
    DEFAULT_LEARNING_SETTINGS
  );
  const [serverProviders, setServerProviders] =
    useState<ServerProviderAvailability | null>(null);

  const [courses, setCourses] = useState<OnlineCourse[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadLearningConfig = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'learningSettings', 'config'));
      if (snap.exists()) {
        setLearningSettings(normalizeLearningSettings(snap.data() as Partial<LearningSettings>));
      }
    } catch {
      // Fallback to defaults if config doc doesn't exist yet
    }
  }, []);

  const loadServerProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/learning/providers');
      if (res.ok) {
        const data = (await res.json()) as ServerProviderAvailability;
        setServerProviders(data);
      }
    } catch {
      setServerProviders(null);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      loadLearningConfig();
      loadServerProviders();
    }
  }, [isAdmin, loadLearningConfig, loadServerProviders]);

  // Editor visibility & active editing id
  const [showEditor, setShowEditor] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Core course fields
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('Grade 9');
  const [category, setCategory] = useState<OnlineSubjectCategory>('Mathematics');
  const [subject, setSubject] = useState('Mathematics');
  const [subjectAm, setSubjectAm] = useState('ሒሳብ');
  const [titleEn, setTitleEn] = useState('');
  const [titleAm, setTitleAm] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [descriptionAm, setDescriptionAm] = useState('');
  const [instructor, setInstructor] = useState('Birhan Tutors Academic Team');
  const [totalMinutes, setTotalMinutes] = useState(45);
  const [published, setPublished] = useState(true);
  const [summaryPointsEnText, setSummaryPointsEnText] = useState('');
  const [summaryPointsAmText, setSummaryPointsAmText] = useState('');
  const [formulasText, setFormulasText] = useState('');
  const [lessons, setLessons] = useState<LessonDraft[]>([emptyLesson(0)]);
  const [quiz, setQuiz] = useState<QuizDraft[]>([]);
  const [practice, setPractice] = useState<PracticeDraft[]>([]);

  const fetchCourses = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'onlineCourses'), limit(60)));
      const list = snap.docs
        .map((d) => mapFirestoreCourse(d.id, d.data() as RawFirestoreCourse))
        .sort((a, b) => a.gradeNum - b.gradeNum || a.titleEn.localeCompare(b.titleEn));
      setCourses(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'onlineCourses');
      setBanner({
        type: 'err',
        text: isAm ? 'ኮርሶችን መጫን አልተቻለም።' : 'Could not load custom courses.',
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isAm]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const resetForm = () => {
    setEditingId(null);
    setGradeLevel('Grade 9');
    setCategory('Mathematics');
    setSubject('Mathematics');
    setSubjectAm('ሒሳብ');
    setTitleEn('');
    setTitleAm('');
    setDescriptionEn('');
    setDescriptionAm('');
    setInstructor('Birhan Tutors Academic Team');
    setTotalMinutes(45);
    setPublished(true);
    setSummaryPointsEnText('');
    setSummaryPointsAmText('');
    setFormulasText('');
    setLessons([emptyLesson(0)]);
    setQuiz([]);
    setPractice([]);
  };

  const openCreate = () => {
    resetForm();
    setBanner(null);
    setShowEditor(true);
  };

  const openEdit = (course: OnlineCourse) => {
    setEditingId(course.id);
    setGradeLevel(course.gradeLevel);
    setCategory(course.category);
    setSubject(course.subject);
    setSubjectAm(course.subjectAm);
    setTitleEn(course.titleEn);
    setTitleAm(course.titleAm === course.titleEn ? '' : course.titleAm);
    setDescriptionEn(course.descriptionEn);
    setDescriptionAm(course.descriptionAm === course.descriptionEn ? '' : course.descriptionAm);
    setInstructor(course.instructor);
    setTotalMinutes(course.totalMinutes);
    setPublished(course.published ?? true);
    setSummaryPointsEnText(course.pdfSummaryPointsEn.join('\n'));
    setSummaryPointsAmText(
      course.pdfSummaryPointsAm.join('\n') === course.pdfSummaryPointsEn.join('\n')
        ? ''
        : course.pdfSummaryPointsAm.join('\n')
    );
    setFormulasText(course.keyFormulas.join('\n'));
    setLessons(
      course.lessons.length > 0
        ? course.lessons.map((l) => ({
            id: l.id,
            titleEn: l.titleEn,
            titleAm: l.titleAm === l.titleEn ? '' : l.titleAm,
            durationMin: l.durationMin,
            summaryEn: l.summaryEn,
            summaryAm: l.summaryAm === l.summaryEn ? '' : l.summaryAm,
            videoUrl: l.videoUrl || '',
          }))
        : [emptyLesson(0)]
    );
    setQuiz(
      course.quiz.map((q) => ({
        questionEn: q.questionEn,
        questionAm: q.questionAm === q.questionEn ? '' : q.questionAm,
        options: [
          q.optionsEn[0] || '',
          q.optionsEn[1] || '',
          q.optionsEn[2] || '',
          q.optionsEn[3] || '',
        ],
        correctIndex: q.correctIndex,
        explanationEn: q.explanationEn,
        explanationAm: q.explanationAm === q.explanationEn ? '' : q.explanationAm,
      }))
    );
    setPractice(
      course.practice.map((p) => ({
        problemEn: p.problemEn,
        problemAm: p.problemAm === p.problemEn ? '' : p.problemAm,
        solutionEn: p.solutionEn,
        solutionAm: p.solutionAm === p.solutionEn ? '' : p.solutionAm,
      }))
    );
    setBanner(null);
    setShowEditor(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setBanner(null);

    const cleanTitleEn = titleEn.trim().slice(0, 160);
    const cleanDescEn = descriptionEn.trim().slice(0, 600);
    const cleanSubject = subject.trim().slice(0, 60) || category;
    const cleanInstructor = instructor.trim().slice(0, 100) || 'Birhan Tutors Academic Team';

    if (cleanTitleEn.length < 2) {
      setBanner({ type: 'err', text: 'Course title (English) must be at least 2 characters.' });
      return;
    }
    if (cleanDescEn.length < 4) {
      setBanner({ type: 'err', text: 'Course description (English) must be at least 4 characters.' });
      return;
    }

    // Validate optional video URLs
    const cleanLessons = lessons
      .filter((l) => l.titleEn.trim().length > 0 || l.videoUrl.trim().length > 0)
      .slice(0, 15);
    for (const l of cleanLessons) {
      const url = l.videoUrl.trim();
      if (url && !isSafeHttpsUrl(url)) {
        setBanner({
          type: 'err',
          text: `Invalid video link for "${l.titleEn || 'Lesson'}". Please use an https:// YouTube, Vimeo, or MP4 link.`,
        });
        return;
      }
    }

    const mappedLessons = cleanLessons.map((l, idx) => {
      const ltEn = l.titleEn.trim().slice(0, 120) || `Lesson ${idx + 1}`;
      const ltAm = l.titleAm.trim().slice(0, 120) || ltEn;
      const lsEn = l.summaryEn.trim().slice(0, 400) || cleanDescEn.slice(0, 400);
      const lsAm = l.summaryAm.trim().slice(0, 400) || lsEn;
      const cleanUrl = l.videoUrl.trim().slice(0, 300);
      return {
        id: (l.id || `lesson_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40),
        titleEn: ltEn,
        titleAm: ltAm,
        durationMin: Math.max(1, Math.min(240, Math.round(Number(l.durationMin) || 15))),
        summaryEn: lsEn,
        summaryAm: lsAm,
        ...(cleanUrl ? { videoUrl: cleanUrl } : {}),
        slides: [
          {
            headingEn: ltEn,
            headingAm: ltAm,
            bodyEn: lsEn,
            bodyAm: lsAm,
          },
        ],
      };
    });

    const mappedQuiz = quiz
      .filter((q) => q.questionEn.trim().length > 0 && q.options.some((o) => o.trim().length > 0))
      .slice(0, 20)
      .map((q) => {
        const qEn = q.questionEn.trim().slice(0, 260);
        const qAm = q.questionAm.trim().slice(0, 260) || qEn;
        const optsEn = q.options.map((o, i) => o.trim().slice(0, 120) || `Option ${i + 1}`);
        const expEn = q.explanationEn.trim().slice(0, 300) || 'Review the lesson notes to confirm this answer.';
        const expAm = q.explanationAm.trim().slice(0, 300) || expEn;
        return {
          questionEn: qEn,
          questionAm: qAm,
          optionsEn: optsEn,
          optionsAm: [...optsEn],
          correctIndex: Math.max(0, Math.min(3, Math.round(Number(q.correctIndex) || 0))),
          explanationEn: expEn,
          explanationAm: expAm,
        };
      });

    const mappedPractice = practice
      .filter((p) => p.problemEn.trim().length > 0)
      .slice(0, 15)
      .map((p) => {
        const probEn = p.problemEn.trim().slice(0, 320);
        const probAm = p.problemAm.trim().slice(0, 320) || probEn;
        const solEn = p.solutionEn.trim().slice(0, 420) || 'Review the lesson video for the worked solution.';
        const solAm = p.solutionAm.trim().slice(0, 420) || solEn;
        return {
          problemEn: probEn,
          problemAm: probAm,
          solutionEn: solEn,
          solutionAm: solAm,
        };
      });

    const pdfEn = summaryPointsEnText
      .split('\n')
      .map((s) => s.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 12);
    const pdfAm = summaryPointsAmText
      .split('\n')
      .map((s) => s.trim().slice(0, 300))
      .filter(Boolean)
      .slice(0, 12);
    const keyFormulas = formulasText
      .split('\n')
      .map((s) => s.trim().slice(0, 160))
      .filter(Boolean)
      .slice(0, 12);

    const computedMinutes = Math.max(
      1,
      Math.min(
        1200,
        Math.round(
          Number(totalMinutes) ||
            mappedLessons.reduce((sum, l) => sum + l.durationMin, 0) ||
            30
        )
      )
    );

    const courseId = editingId || generateSafeId('course');
    const existing = editingId ? courses.find((c) => c.id === editingId) : null;

    setSaving(true);
    try {
      const payload = {
        ownerId: existing?.ownerId || user.uid,
        gradeLevel,
        gradeNum: parseGradeNum(gradeLevel),
        category,
        subject: cleanSubject,
        subjectAm: subjectAm.trim().slice(0, 60),
        titleEn: cleanTitleEn,
        titleAm: titleAm.trim().slice(0, 160),
        descriptionEn: cleanDescEn,
        descriptionAm: descriptionAm.trim().slice(0, 600),
        instructor: cleanInstructor,
        totalMinutes: computedMinutes,
        published,
        pdfSummaryPointsEn: pdfEn,
        pdfSummaryPointsAm: pdfAm,
        keyFormulas,
        lessons: mappedLessons,
        quiz: mappedQuiz,
        practice: mappedPractice,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, 'onlineCourses', courseId), payload);
      } else {
        await setDoc(doc(db, 'onlineCourses', courseId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      setBanner({
        type: 'ok',
        text: editingId
          ? `Course "${cleanTitleEn}" updated and synced to Online Learning.`
          : `Course "${cleanTitleEn}" created! It is ${published ? 'now live' : 'saved as a draft'} in Online Learning.`,
      });
      setShowEditor(false);
      resetForm();
      await fetchCourses();
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(
        err,
        editingId ? OperationType.UPDATE : OperationType.CREATE,
        `onlineCourses/${courseId}`
      );
      setBanner({
        type: 'err',
        text: 'Could not save the course. Please check your inputs and try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (course: OnlineCourse) => {
    setBusyId(course.id);
    setBanner(null);
    try {
      await updateDoc(doc(db, 'onlineCourses', course.id), {
        published: !(course.published ?? false),
        updatedAt: serverTimestamp(),
      });
      setBanner({
        type: 'ok',
        text: !(course.published ?? false)
          ? `"${course.titleEn}" is now published on the Online Learning page.`
          : `"${course.titleEn}" is now hidden as a draft.`,
      });
      await fetchCourses();
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `onlineCourses/${course.id}`);
      setBanner({ type: 'err', text: 'Could not update course visibility.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (courseId: string) => {
    setBusyId(courseId);
    setBanner(null);
    try {
      await deleteDoc(doc(db, 'onlineCourses', courseId));
      setConfirmDeleteId(null);
      setBanner({ type: 'ok', text: 'Course deleted permanently.' });
      await fetchCourses();
      onRefresh?.();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `onlineCourses/${courseId}`);
      setBanner({ type: 'err', text: 'Could not delete course.' });
    } finally {
      setBusyId(null);
    }
  };

  const tabGroups: Array<{
    groupLabel: string;
    tabs: Array<{ id: AdminLearningTab; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      groupLabel: isAm ? 'መድረክ' : 'Broker',
      tabs: [
        { id: 'platforms', label: isAm ? 'ውጫዊ መድረኮች' : 'Platforms', icon: Globe },
        { id: 'questions', label: isAm ? 'የጥያቄ ባንክ' : 'Question Bank', icon: HelpCircle },
        { id: 'broker', label: isAm ? 'ክፍለ-ጊዜ እና ዕቅዶች' : 'Sessions & Plans', icon: BarChart3 },
      ],
    },
    {
      groupLabel: isAm ? 'ይዘት' : 'Content',
      tabs: [
        { id: 'courses', label: isAm ? 'ኮርሶች' : 'Courses', icon: BookOpen },
        { id: 'videos', label: isAm ? 'ቪዲዮዎች' : 'Videos', icon: Youtube },
        { id: 'notes', label: isAm ? 'ማስታወሻዎች' : 'Notes', icon: FileText },
      ],
    },
    {
      groupLabel: isAm ? 'ቅንብሮች' : 'Config & AI',
      tabs: [
        { id: 'taxonomy', label: isAm ? 'ክፍሎች' : 'Grades & Subjects', icon: Layers },
        { id: 'ai', label: isAm ? 'AI አቅራቢዎች' : 'AI Providers', icon: Cpu },
        { id: 'analytics', label: isAm ? 'AI አጠቃቀም' : 'AI Usage', icon: BarChart3 },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8] text-white rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/45 text-[11px] font-bold text-amber-300">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>{isAm ? 'የኦንላይን ትምህርት አስተዳዳሪ ማዕከል' : 'Online Learning Admin Hub'}</span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold">
            {isAm
              ? 'ኮርሶችን፣ የዩቲዩብ ቪዲዮዎችን፣ ማስታወሻዎችን፣ AI እና እድገትን ያስተዳድሩ'
              : 'Manage Courses, YouTube Videos, Notes, AI Providers & Student Progress'}
          </h3>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl leading-relaxed">
            {isAm
              ? 'እዚህ የሚጨምሯቸው ትምህርቶች፣ ቪዲዮዎች እና AI ቅንብሮች በኦንላይን ትምህርት ገጽ ላይ ወዲያውኑ ይተገበራሉ።'
              : 'Updates publish directly to the Online Learning section for Grades KG 1–12 across English, Amharic, Afaan Oromo, and Tigrigna.'}
          </p>
        </div>
        {subTab === 'courses' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F172A] text-xs sm:text-sm font-extrabold shadow-sm shrink-0 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{isAm ? 'አዲስ ኮርስ ጨምር' : 'New Course'}</span>
          </button>
        )}
      </div>

      {/* Grouped Admin Navigation: Broker | Content | Config & AI */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap gap-x-5 gap-y-3 items-center">
        {tabGroups.map((grp, gIdx) => (
          <div
            key={grp.groupLabel}
            className={`flex flex-wrap items-center gap-1.5 ${
              gIdx > 0 ? 'sm:border-l sm:border-slate-200 sm:dark:border-slate-800 sm:pl-5' : ''
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
              {grp.groupLabel}
            </span>
            {grp.tabs.map((tab) => {
              const Icon = tab.icon;
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {subTab === 'videos' && (
        <AdminVideoLessonsPanel
          user={user}
          isAdmin={isAdmin}
          settings={learningSettings}
          serverProviders={serverProviders}
          onChanged={onRefresh}
        />
      )}

      {subTab === 'notes' && (
        <AdminLessonNotesPanel
          user={user}
          isAdmin={isAdmin}
          settings={learningSettings}
        />
      )}

      {subTab === 'taxonomy' && (
        <AdminSubjectsGradesPanel
          user={user}
          settings={learningSettings}
          onSaved={setLearningSettings}
        />
      )}

      {subTab === 'ai' && (
        <AdminAiProvidersPanel
          user={user}
          settings={learningSettings}
          serverProviders={serverProviders}
          onRefreshStatus={loadServerProviders}
          onSaved={setLearningSettings}
        />
      )}

      {subTab === 'platforms' && (
        <AdminExternalPlatformsPanel
          user={user}
          isAdmin={isAdmin}
          settings={learningSettings}
        />
      )}

      {subTab === 'questions' && (
        <AdminQuestionBankPanel
          user={user}
          isAdmin={isAdmin}
          settings={learningSettings}
        />
      )}

      {subTab === 'broker' && (
        <AdminBrokerSessionsPanel
          user={user}
          isAdmin={isAdmin}
          settings={learningSettings}
          onSavedSettings={setLearningSettings}
        />
      )}

      {subTab === 'analytics' && <AdminLearningAnalyticsPanel isAdmin={isAdmin} />}

      {subTab === 'courses' && (
      <div className="space-y-6">

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs sm:text-sm flex items-start gap-2.5 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
          }`}
        >
          {banner.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          )}
          <span className="flex-1">{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-current opacity-60 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Course Editor Form */}
      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#111827] border-2 border-[#1D4ED8]/30 dark:border-blue-800/70 rounded-2xl p-5 sm:p-6 shadow-sm space-y-6"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <h4 className="font-display text-base font-extrabold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Video className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
              <span>{editingId ? 'Edit Course' : 'Create New Online Course'}</span>
            </h4>
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close editor"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Basic Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Grade Level *
              </label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className={inputCls}
              >
                {GRADES_1_TO_12.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Category *
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const val = e.target.value as OnlineSubjectCategory;
                  setCategory(val);
                  if (!editingId && val !== 'Other') setSubject(val);
                }}
                className={inputCls}
              >
                {ONLINE_SUBJECT_CATEGORIES.filter((cat) => cat.id !== 'ALL').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Label (English) *
              </label>
              <input
                type="text"
                required
                maxLength={60}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Mathematics or ICT"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject Label (Amharic)
              </label>
              <input
                type="text"
                maxLength={60}
                value={subjectAm}
                onChange={(e) => setSubjectAm(e.target.value)}
                placeholder="e.g., ሒሳብ"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course Title (English) *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g., Quadratic Equations & Graphing Mastery"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Course Title (Amharic, optional)
              </label>
              <input
                type="text"
                maxLength={160}
                value={titleAm}
                onChange={(e) => setTitleAm(e.target.value)}
                placeholder="e.g., ኳድራቲክ እኩልታዎች እና ግራፎች"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description (English) *
              </label>
              <textarea
                required
                rows={2}
                maxLength={600}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder="Summarize what students will learn and achieve in this course."
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Description (Amharic, optional)
              </label>
              <textarea
                rows={2}
                maxLength={600}
                value={descriptionAm}
                onChange={(e) => setDescriptionAm(e.target.value)}
                placeholder="ተማሪዎች ከዚህ ኮርስ የሚያገኙትን ዋና እውቀት ይግለጹ።"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Instructor Name *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={instructor}
                onChange={(e) => setInstructor(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Total Minutes (1–1200)
              </label>
              <input
                type="number"
                min={1}
                max={1200}
                value={totalMinutes}
                onChange={(e) => setTotalMinutes(Number(e.target.value))}
                className={`${inputCls} font-mono-nums`}
              />
            </div>
            <label className="inline-flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 rounded text-[#1D4ED8]"
              />
              <span>Publish immediately on Online Learning</span>
            </label>
          </div>

          {/* PDF Summary Notes & Key Formulas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                PDF Summary Points (EN, 1 per line, max 12)
              </label>
              <textarea
                rows={4}
                value={summaryPointsEnText}
                onChange={(e) => setSummaryPointsEnText(e.target.value)}
                placeholder={'Standard form: ax^2 + bx + c = 0\nUse discriminant to count real roots'}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                PDF Summary Points (AM, optional)
              </label>
              <textarea
                rows={4}
                value={summaryPointsAmText}
                onChange={(e) => setSummaryPointsAmText(e.target.value)}
                placeholder={'አንድ ነጥብ በአንድ መስመር ያስገቡ'}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Key Formulas / Terms (1 per line, max 12)
              </label>
              <textarea
                rows={4}
                value={formulasText}
                onChange={(e) => setFormulasText(e.target.value)}
                placeholder={'x = (-b ± √(b² - 4ac)) / 2a\nF = m · a'}
                className={`${inputCls} font-mono-nums`}
              />
            </div>
          </div>

          {/* Video Lessons Builder */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
                <span>Video &amp; Slide Lessons ({lessons.length}/15)</span>
              </h5>
              {lessons.length < 15 && (
                <button
                  type="button"
                  onClick={() => setLessons((prev) => [...prev, emptyLesson(prev.length)])}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-900/60"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Lesson</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {lessons.map((lesson, idx) => (
                <div
                  key={lesson.id}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E3A8A] dark:text-blue-300">
                      Lesson {idx + 1}
                    </span>
                    {lessons.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLessons((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <input
                      type="text"
                      maxLength={120}
                      value={lesson.titleEn}
                      onChange={(e) =>
                        setLessons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, titleEn: e.target.value } : item))
                        )
                      }
                      placeholder="Lesson Title (English)"
                      className={`${inputCls} sm:col-span-5`}
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={lesson.titleAm}
                      onChange={(e) =>
                        setLessons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, titleAm: e.target.value } : item))
                        )
                      }
                      placeholder="Title (Amharic, optional)"
                      className={`${inputCls} sm:col-span-5`}
                    />
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={lesson.durationMin}
                      onChange={(e) =>
                        setLessons((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, durationMin: Number(e.target.value) } : item
                          )
                        )
                      }
                      placeholder="Min"
                      title="Duration in minutes"
                      className={`${inputCls} sm:col-span-2 font-mono-nums`}
                    />
                  </div>
                  <input
                    type="url"
                    maxLength={300}
                    value={lesson.videoUrl}
                    onChange={(e) =>
                      setLessons((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, videoUrl: e.target.value } : item))
                      )
                    }
                    placeholder="Optional HTTPS Video URL (YouTube, Vimeo, or direct .mp4)"
                    className={inputCls}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={lesson.summaryEn}
                      onChange={(e) =>
                        setLessons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, summaryEn: e.target.value } : item))
                        )
                      }
                      placeholder="Lesson summary / slide explanation (English)"
                      className={inputCls}
                    />
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={lesson.summaryAm}
                      onChange={(e) =>
                        setLessons((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, summaryAm: e.target.value } : item))
                        )
                      }
                      placeholder="Lesson summary (Amharic, optional)"
                      className={inputCls}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quiz Builder */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4 text-amber-500" />
                <span>Quiz Questions ({quiz.length}/20)</span>
              </h5>
              {quiz.length < 20 && (
                <button
                  type="button"
                  onClick={() => setQuiz((prev) => [...prev, emptyQuiz()])}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold hover:bg-amber-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Question</span>
                </button>
              )}
            </div>

            {quiz.map((q, qIdx) => (
              <div
                key={qIdx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Question {qIdx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuiz((prev) => prev.filter((_, i) => i !== qIdx))}
                    className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
                <input
                  type="text"
                  maxLength={260}
                  value={q.questionEn}
                  onChange={(e) =>
                    setQuiz((prev) =>
                      prev.map((item, i) => (i === qIdx ? { ...item, questionEn: e.target.value } : item))
                    )
                  }
                  placeholder="Question prompt (English)"
                  className={inputCls}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {([0, 1, 2, 3] as const).map((optIdx) => (
                    <div key={optIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`quiz_correct_${qIdx}`}
                        checked={q.correctIndex === optIdx}
                        onChange={() =>
                          setQuiz((prev) =>
                            prev.map((item, i) => (i === qIdx ? { ...item, correctIndex: optIdx } : item))
                          )
                        }
                        title={`Mark Option ${String.fromCharCode(65 + optIdx)} as correct`}
                        className="text-[#1D4ED8]"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        value={q.options[optIdx]}
                        onChange={(e) =>
                          setQuiz((prev) =>
                            prev.map((item, i) => {
                              if (i !== qIdx) return item;
                              const nextOpts: [string, string, string, string] = [...item.options];
                              nextOpts[optIdx] = e.target.value;
                              return { ...item, options: nextOpts };
                            })
                          )
                        }
                        placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>
                <input
                  type="text"
                  maxLength={300}
                  value={q.explanationEn}
                  onChange={(e) =>
                    setQuiz((prev) =>
                      prev.map((item, i) =>
                        i === qIdx ? { ...item, explanationEn: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Brief explanation for the correct answer"
                  className={inputCls}
                />
              </div>
            ))}
          </div>

          {/* Practice Exercises Builder */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <h5 className="text-xs sm:text-sm font-extrabold text-[#0F172A] dark:text-white flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Practice Exercises ({practice.length}/15)</span>
              </h5>
              {practice.length < 15 && (
                <button
                  type="button"
                  onClick={() => setPractice((prev) => [...prev, emptyPractice()])}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold hover:bg-emerald-100"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Exercise</span>
                </button>
              )}
            </div>

            {practice.map((p, pIdx) => (
              <div
                key={pIdx}
                className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Exercise {pIdx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPractice((prev) => prev.filter((_, i) => i !== pIdx))}
                    className="text-xs text-red-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={p.problemEn}
                  onChange={(e) =>
                    setPractice((prev) =>
                      prev.map((item, i) => (i === pIdx ? { ...item, problemEn: e.target.value } : item))
                    )
                  }
                  placeholder="Practice problem (English)"
                  className={inputCls}
                />
                <textarea
                  rows={2}
                  maxLength={420}
                  value={p.solutionEn}
                  onChange={(e) =>
                    setPractice((prev) =>
                      prev.map((item, i) => (i === pIdx ? { ...item, solutionEn: e.target.value } : item))
                    )
                  }
                  placeholder="Worked step-by-step solution (English)"
                  className={inputCls}
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setShowEditor(false);
                resetForm();
              }}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{saving ? 'Saving…' : editingId ? 'Save Course Changes' : 'Create Course'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Custom Courses List */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400" />
            <span>Custom Online Courses ({courses.length})</span>
          </h4>
          {loading && <span className="text-xs text-slate-500">Loading…</span>}
        </div>

        {!loading && courses.length === 0 ? (
          <div className="p-8 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
            <Video className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No custom courses created yet
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Built-in Grades 1–12 courses are already live. Click <strong>New Course</strong> above to publish your own YouTube/Vimeo/MP4 video lessons, PDF summary points, and quizzes.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {courses.map((course) => {
              const videoCount = course.lessons.filter((l) => Boolean(l.videoUrl)).length;
              return (
                <div
                  key={course.id}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-[#1E3A8A] dark:bg-blue-950/70 dark:text-blue-300">
                        {course.gradeLevel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                        {course.subject}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          course.published
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {course.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <h5 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                      {course.titleEn}
                    </h5>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span>{course.lessons.length} lessons ({videoCount} video links)</span>
                      <span>·</span>
                      <span>{course.quiz.length} quiz questions</span>
                      <span>·</span>
                      <span>{course.practice.length} exercises</span>
                      <span>·</span>
                      <span>{course.totalMinutes} min</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === course.id}
                      onClick={() => handleTogglePublished(course)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      {course.published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Unpublish</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Publish</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(course)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-[#1D4ED8] dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    {confirmDeleteId === course.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === course.id}
                          onClick={() => handleDelete(course.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(course.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 hover:bg-red-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </div>
      )}
    </div>
  );
};
