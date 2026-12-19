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
  'Homework Support',
] as const;

export const VILLAGE_SUGGESTIONS = [
  'Jemo',
  'Ayertena',
  'Kara',
  'Garment',
  'Furi',
  'Lebu',
  'Lafto',
  'Mekanisa',
  'Betel',
  'Alem Bank',
  'Sarbet',
  'Bole Bulbula',
  'CMC',
  'Ayat',
  'Yeka Abado',
  'Kazanchis',
  'Piassa',
  'Gerji',
  'Kirkos',
  'Lideta',
  'Bahir Dar — Kebele 14',
  'Hawassa — Tabor',
  'Mekelle — Hawelti',
  'Adama — Franko',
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
  | 'qa'
  | 'exam';

export interface FlashcardItem {
  front: string;
  back: string;
  hint: string;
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
