import {
  type GradeLevel,
  type OnlineCourse,
  type OnlineLesson,
  type OnlinePracticeItem,
  type OnlineQuizItem,
  type OnlineSubjectCategory,
} from '../types';

export interface RawFirestoreCourse {
  ownerId?: string;
  gradeLevel?: string;
  gradeNum?: number;
  category?: string;
  subject?: string;
  subjectAm?: string;
  titleEn?: string;
  titleAm?: string;
  descriptionEn?: string;
  descriptionAm?: string;
  instructor?: string;
  totalMinutes?: number;
  published?: boolean;
  pdfSummaryPointsEn?: string[];
  pdfSummaryPointsAm?: string[];
  keyFormulas?: string[];
  lessons?: Array<Partial<OnlineLesson>>;
  quiz?: Array<Partial<OnlineQuizItem>>;
  practice?: Array<Partial<OnlinePracticeItem>>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function getLevelLabel(gradeNum: number): { en: string; am: string } {
  if (gradeNum <= 4) return { en: 'Lower Primary (G1–4)', am: 'መጀመሪያ ደረጃ (1–4)' };
  if (gradeNum <= 6) return { en: 'Upper Primary (G5–6)', am: 'መካከለኛ 1ኛ ደረጃ (5–6)' };
  if (gradeNum <= 8) return { en: 'Middle School (G7–8)', am: 'መካከለኛ ደረጃ (7–8)' };
  if (gradeNum <= 10) return { en: 'High School (G9–10)', am: 'ሁለተኛ ደረጃ (9–10)' };
  return { en: 'Preparatory (G11–12)', am: 'መሰናዶ (11–12)' };
}

export function parseGradeNum(gradeLevel: string): number {
  const m = gradeLevel.match(/\d+/);
  const n = m ? Number(m[0]) : 1;
  if (!Number.isFinite(n) || n < 1) return 1;
  if (n > 12) return 12;
  return Math.round(n);
}

export function mapFirestoreCourse(id: string, raw: RawFirestoreCourse): OnlineCourse {
  const gradeLevel = (raw.gradeLevel || 'Grade 1') as GradeLevel;
  const gradeNum = typeof raw.gradeNum === 'number' && raw.gradeNum >= 1 && raw.gradeNum <= 12
    ? Math.round(raw.gradeNum)
    : parseGradeNum(gradeLevel);
  const level = getLevelLabel(gradeNum);
  const validCategories: OnlineSubjectCategory[] = [
    'Mathematics',
    'Physics',
    'Chemistry',
    'Biology',
    'English',
    'Other',
  ];
  const category: OnlineSubjectCategory = validCategories.includes(raw.category as OnlineSubjectCategory)
    ? (raw.category as OnlineSubjectCategory)
    : 'Other';

  const titleEn = (raw.titleEn || 'Untitled Course').trim();
  const titleAm = (raw.titleAm || '').trim() || titleEn;
  const subject = (raw.subject || category).trim();
  const subjectAm = (raw.subjectAm || '').trim() || subject;
  const descriptionEn = (raw.descriptionEn || '').trim();
  const descriptionAm = (raw.descriptionAm || '').trim() || descriptionEn;
  const pdfEn = Array.isArray(raw.pdfSummaryPointsEn)
    ? raw.pdfSummaryPointsEn.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];
  const pdfAm = Array.isArray(raw.pdfSummaryPointsAm)
    ? raw.pdfSummaryPointsAm.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  const lessons: OnlineLesson[] = Array.isArray(raw.lessons)
    ? raw.lessons.map((l, idx) => {
        const lTitleEn = (l.titleEn || `Lesson ${idx + 1}`).trim();
        const lTitleAm = (l.titleAm || '').trim() || lTitleEn;
        const lSumEn = (l.summaryEn || '').trim() || descriptionEn;
        const lSumAm = (l.summaryAm || '').trim() || lSumEn;
        const existingSlides = Array.isArray(l.slides) && l.slides.length > 0
          ? l.slides
          : [
              {
                headingEn: lTitleEn,
                headingAm: lTitleAm,
                bodyEn: lSumEn,
                bodyAm: lSumAm,
              },
            ];
        return {
          id: (l.id || `${id}_l${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_'),
          titleEn: lTitleEn,
          titleAm: lTitleAm,
          durationMin: typeof l.durationMin === 'number' && l.durationMin > 0 ? Math.round(l.durationMin) : 15,
          summaryEn: lSumEn,
          summaryAm: lSumAm,
          videoUrl: (l.videoUrl || '').trim() || undefined,
          slides: existingSlides,
        };
      })
    : [];

  const quiz: OnlineQuizItem[] = Array.isArray(raw.quiz)
    ? raw.quiz
        .filter((q) => typeof q.questionEn === 'string' && q.questionEn.trim().length > 0)
        .map((q) => {
          const optsEn = Array.isArray(q.optionsEn) && q.optionsEn.length >= 2
            ? q.optionsEn.map((o) => String(o).trim())
            : ['Option A', 'Option B', 'Option C', 'Option D'];
          const optsAm = Array.isArray(q.optionsAm) && q.optionsAm.length === optsEn.length
            ? q.optionsAm.map((o, i) => String(o).trim() || optsEn[i])
            : [...optsEn];
          const correctIndex = typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < optsEn.length
            ? Math.round(q.correctIndex)
            : 0;
          return {
            questionEn: String(q.questionEn).trim(),
            questionAm: (q.questionAm || '').trim() || String(q.questionEn).trim(),
            optionsEn: optsEn,
            optionsAm: optsAm,
            correctIndex,
            explanationEn: (q.explanationEn || '').trim() || 'Review the lesson notes to confirm this answer.',
            explanationAm: (q.explanationAm || '').trim() || (q.explanationEn || '').trim() || 'መልሱን ለማረጋገጥ የትምህርቱን ማስታወሻ ይመልከቱ።',
          };
        })
    : [];

  const practice: OnlinePracticeItem[] = Array.isArray(raw.practice)
    ? raw.practice
        .filter((p) => typeof p.problemEn === 'string' && p.problemEn.trim().length > 0)
        .map((p) => ({
          problemEn: String(p.problemEn).trim(),
          problemAm: (p.problemAm || '').trim() || String(p.problemEn).trim(),
          solutionEn: (p.solutionEn || '').trim() || 'See the worked solution in class.',
          solutionAm: (p.solutionAm || '').trim() || (p.solutionEn || '').trim() || 'መፍትሔውን ከመምህርዎ ጋር ይመልከቱ።',
        }))
    : [];

  return {
    id,
    gradeLevel,
    gradeNum,
    category,
    subject,
    subjectAm,
    titleEn,
    titleAm,
    descriptionEn,
    descriptionAm,
    instructor: (raw.instructor || 'Birhan Tutors Academic Team').trim(),
    totalMinutes: typeof raw.totalMinutes === 'number' && raw.totalMinutes > 0
      ? Math.round(raw.totalMinutes)
      : Math.max(15, lessons.reduce((acc, l) => acc + l.durationMin, 0)),
    levelLabelEn: level.en,
    levelLabelAm: level.am,
    pdfSummaryPointsEn: pdfEn,
    pdfSummaryPointsAm: pdfAm.length > 0 ? pdfAm : pdfEn,
    keyFormulas: Array.isArray(raw.keyFormulas)
      ? raw.keyFormulas.filter((f) => typeof f === 'string' && f.trim().length > 0)
      : [],
    lessons,
    quiz,
    practice,
    ownerId: raw.ownerId,
    published: Boolean(raw.published),
    isCustom: true,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
