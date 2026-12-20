export type Language = 'en' | 'am' | 'om' | 'ti';

export const GRADE_LEVELS = [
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
] as const;

export type GradeLevel = (typeof GRADE_LEVELS)[number];

export const SUBJECT_OPTIONS = [
  'Early Childhood & Phonics',
  'Mathematics',
  'English',
  'Amharic',
  'Afaan Oromoo',
  'Tigrigna',
  'General Science',
  'Physics',
  'Chemistry',
  'Biology',
  'ICT & Coding',
  'Social Studies & History',
  'Geography',
  'Civics & Ethical Education',
  'Economics',
  'Business & Accounting',
  'Homework Support',
  'Drawing & Art',
  'Music',
  'Physical Education',
  'Special Needs Support',
  'Other',
] as const;

export type TutoringMode = 'home' | 'online' | 'both';

export const ETHIOPIAN_CITIES = [
  'Addis Ababa',
  'Sheger City',
  'Adama (Nazret)',
  'Bahir Dar',
  'Hawassa',
  'Mekelle',
  'Dire Dawa',
  'Gondar',
  'Jimma',
  'Dessie',
  'Bishoftu (Debre Zeit)',
  'Shashamane',
  'Harar',
  'Arba Minch',
  'Hosaena',
  'Wolaita Sodo',
  'Dilla',
  'Assosa',
  'Gambela',
  'Jigjiga',
  'Semera',
  'Logia',
  'Nekemte',
  'Debre Birhan',
  'Debre Markos',
  'Axum',
  'Adigrat',
  'Shire (Endaselassie)',
  'Adwa',
  'Wukro',
  'Alamata',
  'Kombolcha',
  'Woldia',
  'Lalibela',
  'Debre Tabor',
  'Injibara',
  'Finote Selam',
  'Dangila',
  'Ambo',
  'Sebeta',
  'Burayu',
  'Gelan',
  'Dukem',
  'Sululta',
  'Legetafo',
  'Sendafa',
  'Mojo',
  'Batu (Ziway)',
  'Meki',
  'Asella',
  'Bale Robe',
  'Goba',
  'Dodola',
  'Chiro',
  'Gelemso',
  'Awash',
  'Fiche',
  'Waliso',
  'Wolkite',
  'Butajira',
  'Worabe',
  'Durame',
  'Halaba Kulito',
  'Yirgalem',
  'Bule Hora',
  'Yabello',
  'Moyale',
  'Negele Borana',
  'Metu',
  'Bedele',
  'Ghimbi',
  'Dembi Dolo',
  'Shambu',
  'Bonga',
  'Mizan Aman',
  'Tepi',
  'Jinka',
  'Sawla',
  'Gode',
  'Kebri Dehar',
  'Degehabur',
  'Other',
] as const;

export const QUALIFICATION_OPTIONS = [
  'B.Sc. Degree',
  'B.Ed. Degree',
  'B.A. Degree',
  'M.Sc. / M.Ed. / M.A.',
  'Ph.D.',
  'Diploma / TVET',
  'University Student',
  'Certified KG Specialist',
] as const;

export const VILLAGE_SUGGESTIONS = [
  // Addis Ababa — Nifas Silk-Lafto & Jemo Area
  'Jemo',
  'Jemo 1',
  'Jemo 2',
  'Jemo 3',
  'Jemo Michael',
  'Lebu',
  'Lafto',
  'Mekanisa',
  'Bisrate Gebriel',
  'Sarbet',
  'Gofa',
  'Gofa Gabriel',
  'Gofa Mebrat Hayl',
  'Kera',
  'Gotera',
  'Saris',
  'Saris Abo',
  'Garment',
  'Kality',
  'Akaki Kality',
  'Tulu Dimtu',
  'Koye Feche',
  'Gelan Condominium',
  'Furi',
  'Hana Mariam',
  // Addis Ababa — Bole & Lemi Kura
  'Bole',
  'Bole Medhanialem',
  'Bole Michael',
  'Bole Bulbula',
  'Bole Arabsa',
  'Bole Rwanda',
  'Bole Atlas',
  'Gerji',
  'Gerji Mebrat Hayl',
  'Imperial',
  'Jackros',
  'Goro',
  'CMC',
  'Summit',
  'Summit Safari',
  'Figa',
  'Ayat',
  'Ayat Condominium',
  'Tafo',
  'Kara',
  'Yeka Abado',
  'Hayat',
  'Salite Mihret',
  'Gurd Shola',
  'Megenagna',
  'Kotebe',
  'Signal',
  'Shola',
  'Lamberet',
  'Wesen',
  'Ferensay Legasion',
  // Addis Ababa — Kirkos, Arada, Lideta, Kolfe, Gulele
  'Kazanchis',
  'Bambis',
  'Urael',
  'Olympia',
  'Meskel Square',
  'Mexico',
  'Stadium',
  'Lideta',
  'Torhailoch',
  'Balcha Hospital',
  'Piassa',
  'Arada',
  'Arat Kilo',
  'Amist Kilo',
  'Sidist Kilo',
  'Shiro Meda',
  'Gulele',
  'Addisu Gebeya',
  'Kechene',
  'Entoto',
  'Semen Mazegaja',
  'Tekle Haimanot',
  'Merkato',
  'Autobus Tera',
  'Atena Tera',
  'Kolfe',
  'Betel',
  'Alem Bank',
  'Ayertena',
  'Zenebework',
  '18 Mazoria',
  'Wingate',
  'Asko',
  'Lomi Meda',
  'Weyira',
  'Kara Kore',
  // Sheger City & Surrounding Towns
  'Sebeta — Alem Gena',
  'Burayu — Ashewa Meda',
  'Burayu — Gefersa',
  'Sululta Town',
  'Lega Tafo',
  'Sendafa',
  'Dukem',
  'Gelan',
  // Regional Cities — Major Areas
  'Adama — Franko',
  'Adama — Bole',
  'Adama — Posta Bet',
  'Adama — Geda',
  'Bahir Dar — Kebele 14',
  'Bahir Dar — Poly',
  'Bahir Dar — Belay Zeleke',
  'Hawassa — Tabor',
  'Hawassa — Piassa',
  'Hawassa — Dato',
  'Hawassa — Atote',
  'Mekelle — Hawelti',
  'Mekelle — Adi Haki',
  'Mekelle — Ayder',
  'Dire Dawa — Kezira',
  'Dire Dawa — Sabian',
  'Dire Dawa — Gende Kore',
  'Gondar — Piassa',
  'Gondar — Maraki',
  'Gondar — Azezo',
  'Jimma — Merkato',
  'Jimma — Kochi',
  'Jimma — Bosa',
  'Dessie — Piassa',
  'Dessie — Buanbua Wuha',
  'Bishoftu — Kuriftu',
  'Bishoftu — Babogaya',
  'Shashamane — Arada',
  'Harar — Jugol',
  'Arba Minch — Sikela',
  'Arba Minch — Secha',
  'Wolaita Sodo — Merkato',
  'Hosaena — Sech Duna',
  'Dilla — Stadium',
  'Nekemte — Bake Jama',
  'Debre Birhan — Tebasie',
  'Debre Markos — Menkorer',
  'Axum — Hawelti',
  'Adigrat — Center',
  'Jigjiga — Kebele 04',
  'Assosa — Center',
  'Gambela — Baro',
  'Semera — University Area',
] as const;

export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export const TIME_SLOTS = ['morning', 'afternoon', 'evening'] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export interface SessionLog {
  id: string;
  matchId: string;
  parentOwnerId: string;
  tutorOwnerId: string;
  studentName: string;
  tutorDisplayName: string;
  date: string;
  hours: number;
  topicNote: string;
  parentConfirmed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TutorReview {
  id: string;
  tutorProfileId: string;
  matchId: string;
  parentOwnerId: string;
  parentDisplayName: string;
  rating: number;
  comment: string;
  createdAt?: unknown;
}

export interface SavedStudyItem {
  id: string;
  ownerId: string;
  kind: 'bookmark' | 'quiz' | 'exam' | 'hint';
  title: string;
  gradeLevel: GradeLevel;
  subject: string;
  content: string;
  score: number;
  totalQuestions: number;
  createdAt?: unknown;
}

export type PaymentMethod = 'none' | 'telebirr' | 'cbe_birr' | 'bank_transfer' | 'cash';
export type PaymentStatus = 'none' | 'submitted' | 'verified';

export interface PromoCode {
  id: string;
  code: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  referrerName: string;
  maxUses: number;
  active: boolean;
  createdByUid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyGoal {
  id: string;
  ownerId: string;
  weeklyQuizTarget: number;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string;
  totalQuizzesCompleted: number;
  totalExamsCompleted: number;
  totalHintsUsed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface ParentRequest {
  id: string;
  ownerId: string;
  parentFirstName: string;
  studentName: string;
  isBabyOrToddler: boolean;
  gradeLevel: GradeLevel;
  subjects: string[];
  village: string;
  city: string;
  budgetMin: number;
  budgetMax: number;
  scheduleNote: string;
  notes: string;
  preferredLanguage: Language;
  hasNationalId: boolean;
  nationalIdVerified: boolean;
  status: 'pending_review' | 'open' | 'matched' | 'closed';
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
  samplePhotoUrl?: string;
}

export interface TutorProfile {
  id: string;
  ownerId: string;
  fullName: string;
  bio: string;
  gradesTaught: string[];
  subjects: string[];
  villagesCovered: string[];
  city: string;
  hourlyRateMin: number;
  hourlyRateMax: number;
  experienceYears: number;
  educationSummary: string;
  languagesSpoken: string[];
  hasNationalId: boolean;
  hasCv: boolean;
  nationalIdVerified: boolean;
  cvVerified: boolean;
  status: 'pending_review' | 'approved' | 'paused' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
  samplePhotoUrl?: string;
  profilePhotoDataUrl?: string;
  weeklyAvailability?: string[];
  demoVideoUrl?: string;
  handwritingSampleDataUrl?: string;
  tutoringMode?: TutoringMode;
  university?: string;
  qualification?: string;
}

export interface AdminMember {
  uid: string;
  email: string;
  displayName?: string;
  role?: 'super_admin' | 'admin';
  addedByEmail?: string;
  createdAt?: unknown;
}

export interface PrivateDocument {
  id: string;
  ownerId: string;
  role: 'parent' | 'tutor';
  targetId: string;
  phone: string;
  email: string;
  exactAddress: string;
  nationalIdNumber: string;
  nationalIdFileName: string;
  nationalIdMimeType: string;
  nationalIdDataUrl: string;
  cvFileName: string;
  cvMimeType: string;
  cvDataUrl: string;
  studentPhotoDataUrl: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MatchAgreement {
  id: string;
  parentRequestId: string;
  tutorProfileId: string;
  parentOwnerId: string;
  tutorOwnerId: string;
  proposedByUid: string;
  proposedByRole: 'parent' | 'tutor' | 'admin';
  parentDisplayName: string;
  tutorDisplayName: string;
  studentName: string;
  gradeLevel: string;
  village: string;
  agreedHourlyRate: number;
  parentHasId: boolean;
  tutorHasId: boolean;
  tutorHasCv: boolean;
  status: 'pending_admin_approval' | 'approved' | 'rejected' | 'completed';
  adminNote: string;
  parentOfflineFeeEtb: number;
  tutorOfflineFeeEtb: number;
  parentOfflineFeePaid: boolean;
  tutorOfflineFeePaid: boolean;
  offlineFeeReceiptNote: string;
  isTrial?: boolean;
  trialSlot?: string;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paymentAmountEtb?: number;
  paymentNote?: string;
  paymentStatus?: PaymentStatus;
  promoCode?: string;
  discountEtb?: number;
  classMeetingUrl?: string;
  classDays?: string[];
  classTime?: string;
  classScheduleNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ChatSenderRole = 'parent' | 'tutor' | 'admin';

export interface SupportThread {
  id: string;
  ownerId: string;
  userDisplayName: string;
  userRole: 'parent' | 'tutor' | 'user';
  lastMessageText: string;
  lastSenderRole: ChatSenderRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: ChatSenderRole;
  text: string;
  createdAt?: unknown;
}

export type ChatTarget = {
  kind: 'support';
  threadId: string;
  userDisplayName?: string;
  userRole?: 'parent' | 'tutor' | 'user';
};

export type StudyMode =
  | 'notes'
  | 'questions'
  | 'quiz'
  | 'answers'
  | 'hint'
  | 'flashcards'
  | 'lesson_plan'
  | 'diagnostic'
  | 'qa'
  | 'exam';

export interface FlashcardItem {
  front: string;
  back: string;
  hint: string;
}

export interface RoadmapWeek {
  week: number;
  focus: string;
  goal: string;
  practice: string;
}

export interface BudgetDraft {
  hourlyMin: number;
  hourlyMax: number;
  daysPerWeek: number;
  hoursPerLesson: number;
  childrenCount: number;
  monthlyTotalEtb: number;
  scheduleSummary: string;
  note: string;
}

export interface StudyMaterial {
  id: string;
  ownerId: string;
  title: string;
  gradeLevel: GradeLevel;
  subject: string;
  chapterLabel: string;
  language: Language;
  summaryNotes: string;
  fileName: string;
  mimeType: string;
  fileDataUrl: string;
  hasFile: boolean;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type OnlineSubjectCategory =
  | 'Mathematics'
  | 'Physics'
  | 'Chemistry'
  | 'Biology'
  | 'English'
  | 'Other';

export interface StudentProfile {
  id: string;
  ownerId: string;
  fullName: string;
  gradeLevel: GradeLevel;
  schoolName: string;
  preferredLanguage: Language;
  email: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseEnrollment {
  id: string;
  ownerId: string;
  courseId: string;
  gradeLevel: GradeLevel;
  subject: string;
  completedLessonIds: string[];
  bestQuizScore: number;
  quizAttempts: number;
  progressPercent: number;
  enrolledAt?: unknown;
  updatedAt?: unknown;
}

export interface OnlineLessonSlide {
  headingEn: string;
  headingAm: string;
  bodyEn: string;
  bodyAm: string;
  formula?: string;
}

export interface OnlineLesson {
  id: string;
  titleEn: string;
  titleAm: string;
  durationMin: number;
  summaryEn: string;
  summaryAm: string;
  videoUrl?: string;
  slides: OnlineLessonSlide[];
}

export interface OnlineQuizItem {
  questionEn: string;
  questionAm: string;
  optionsEn: string[];
  optionsAm: string[];
  correctIndex: number;
  explanationEn: string;
  explanationAm: string;
}

export interface OnlinePracticeItem {
  problemEn: string;
  problemAm: string;
  solutionEn: string;
  solutionAm: string;
}

export interface OnlineCourse {
  id: string;
  gradeLevel: GradeLevel;
  gradeNum: number;
  category: OnlineSubjectCategory;
  subject: string;
  subjectAm: string;
  titleEn: string;
  titleAm: string;
  descriptionEn: string;
  descriptionAm: string;
  instructor: string;
  totalMinutes: number;
  levelLabelEn: string;
  levelLabelAm: string;
  pdfSummaryPointsEn: string[];
  pdfSummaryPointsAm: string[];
  keyFormulas: string[];
  lessons: OnlineLesson[];
  quiz: OnlineQuizItem[];
  practice: OnlinePracticeItem[];
  ownerId?: string;
  published?: boolean;
  isCustom?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExamTrack = 'G6_MINISTRY' | 'G8_MINISTRY' | 'G12_NATURAL' | 'G12_SOCIAL';

export interface ExamStudyTask {
  id: string;
  day: WeekDay;
  subject: string;
  topic: string;
  done: boolean;
}

export interface ExamPlan {
  id: string;
  ownerId: string;
  track: ExamTrack;
  targetDate: string;
  dailyHours: number;
  tasks: ExamStudyTask[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const SAMPLE_TUTOR: TutorProfile = {
  id: 'sample_tutor_endalamaw',
  ownerId: 'sample_owner_tutor',
  fullName: 'Endalamaw Yemataw',
  bio: 'Patient, multilingual home tutor with a B.Sc. in Computer Science from Hawassa University, specializing in early childhood foundations (KG 1–3), Mathematics, ICT & Coding, and high-school STEM.',
  gradesTaught: ['KG 1', 'KG 2', 'KG 3', 'Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6', 'Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
  subjects: ['Early Childhood & Phonics', 'Mathematics', 'ICT & Coding', 'English', 'Amharic'],
  villagesCovered: ['Jemo', 'Ayertena', 'Kara', 'Garment', 'Furi'],
  city: 'Addis Ababa',
  hourlyRateMin: 450,
  hourlyRateMax: 600,
  experienceYears: 6,
  educationSummary: 'B.Sc. in Computer Science, Hawassa University',
  languagesSpoken: ['Amharic', 'English', 'Afaan Oromoo', 'Tigrigna'],
  hasNationalId: true,
  hasCv: true,
  nationalIdVerified: true,
  cvVerified: true,
  status: 'approved',
  isSample: true,
  samplePhotoUrl: '/assets/aistudio/image_ef19fdb2.jpg',
  tutoringMode: 'both',
  university: 'Hawassa University',
  qualification: 'B.Sc. Degree',
  weeklyAvailability: [
    'Mon_afternoon',
    'Tue_afternoon',
    'Wed_afternoon',
    'Thu_evening',
    'Fri_afternoon',
    'Sat_morning',
    'Sat_afternoon',
  ],
};

export const SAMPLE_BABY_STUDENT_REQUEST: ParentRequest = {
  id: 'sample_request_baby_kg1',
  ownerId: 'sample_owner_parent',
  parentFirstName: 'Selamawit T.',
  studentName: 'Lidia (Baby / Early Learner)',
  isBabyOrToddler: true,
  gradeLevel: 'KG 1',
  subjects: ['Early Childhood & Phonics', 'Amharic', 'English'],
  village: 'Jemo',
  city: 'Addis Ababa',
  budgetMin: 400,
  budgetMax: 500,
  scheduleNote: 'Mon, Wed, Fri · 3:30 PM – 4:30 PM at home',
  notes: 'Looking for a gentle, ID-verified tutor for our little daughter (KG 1 starter) in Jemo to practice letter sounds, songs, counting, and bilingual Amharic-English readiness.',
  preferredLanguage: 'am',
  hasNationalId: true,
  nationalIdVerified: true,
  status: 'open',
  isSample: true,
  samplePhotoUrl: '/assets/aistudio/image_30b48915.png',
};
