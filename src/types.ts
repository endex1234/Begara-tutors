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

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'cancelled';
export type HomeworkStatus = 'completed' | 'partial' | 'pending' | 'none';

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
  attendanceStatus?: AttendanceStatus;
  homeworkStatus?: HomeworkStatus;
  progressNote?: string;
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
  tutoringMethod?: 'home' | 'online';
  subCity?: string;
  expectedDuration?: string;
  preferredDays?: string[];
  preferredTimeSlot?: string;
  childProfileId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isSample?: boolean;
  samplePhotoUrl?: string;
}

export interface ParentChildProfile {
  id: string;
  nickname: string;
  gradeLevel: GradeLevel;
  subjects: string[];
  schoolName?: string;
  learningFocus?: string;
  preferredLanguage?: Language;
  archived?: boolean;
}

export interface ParentHousehold {
  parentUid: string;
  children: ParentChildProfile[];
  defaultCity?: string;
  defaultVillage?: string;
  updatedAt?: unknown;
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

export type AdminRole =
  | 'super_admin'
  | 'operations_admin'
  | 'teacher_admin'
  | 'parent_support_admin'
  | 'finance_admin'
  | 'monitoring_admin'
  | 'admin';

export type AdminPermissionKey =
  | 'manage_admins'
  | 'manage_settings'
  | 'verify_teachers'
  | 'verify_parents'
  | 'assign_tutors'
  | 'verify_payments'
  | 'view_reports'
  | 'manage_complaints'
  | 'manage_courses'
  | 'manage_promos'
  | 'manage_quotas'
  | 'view_audit_logs';

export interface AdminMember {
  uid: string;
  email: string;
  displayName?: string;
  role?: AdminRole;
  active?: boolean;
  permissions?: AdminPermissionKey[];
  notes?: string;
  addedByEmail?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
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
  assignmentRef?: string;
  tutoringMethod?: 'home' | 'online';
  workflowStatus?: AssignmentWorkflowStatus;
  parentCommissionEtb?: number;
  teacherCommissionEtb?: number;
  commissionRefHours?: number;
  commissionPercentParent?: number;
  commissionPercentTeacher?: number;
  commissionExemptReason?: string;
  teacherResponse?: 'pending' | 'accepted' | 'declined_requested';
  teacherResponseNote?: string;
  replacedFromTutorId?: string;
  historyNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssignmentWorkflowStatus =
  | 'request_submitted'
  | 'under_review'
  | 'teacher_matching'
  | 'teacher_selected'
  | 'tutor_assigned'
  | 'payment_pending'
  | 'payment_verification'
  | 'awaiting_final_confirmation'
  | 'active'
  | 'on_hold'
  | 'teacher_replacement_requested'
  | 'completed'
  | 'cancelled';

export type ReceiptStatus =
  | 'payment_required'
  | 'receipt_uploaded'
  | 'pending_verification'
  | 'approved'
  | 'rejected'
  | 'resubmission_required';

export interface AgencySettings {
  id: string;
  telebirrAccountName: string;
  telebirrPhone: string;
  paymentInstructions: string;
  referenceInstructions: string;
  commissionEnabled: boolean;
  parentCommissionPercent: number;
  teacherCommissionPercent: number;
  referenceHours: number;
  homeOnly: boolean;
  firstMonthOnly: boolean;
  officialTelegramUrl?: string;
  officialTelegramHandle?: string;
  subscriptionAmountEtb?: number;
  subscriptionDurationDays?: number;
  freeTrialDays?: number;
  subscriptionInstructions?: string;
  telegramAlertsEnabled?: boolean;
  telegramNotificationPrefs?: Record<string, boolean>;
  updatedByUid: string;
  updatedByEmail: string;
  updatedAt?: unknown;
}

export interface PaymentReceipt {
  id: string;
  matchId: string;
  assignmentRef: string;
  payerUid: string;
  payerRole: 'parent' | 'teacher';
  payerName: string;
  counterpartyName: string;
  expectedAmountEtb: number;
  amountPaidEtb: number;
  agreedHourlyRate: number;
  referenceHours: number;
  commissionPercent: number;
  transactionRef: string;
  transactionRefKey: string;
  transactionDate: string;
  paymentDescription: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptDataUrl: string;
  status: ReceiptStatus;
  adminNote: string;
  rejectionReason: string;
  verifiedByUid: string;
  verifiedByEmail: string;
  verifiedAtIso: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationCategory =
  | 'registration'
  | 'application'
  | 'assignment'
  | 'payment_required'
  | 'receipt'
  | 'schedule'
  | 'replacement'
  | 'complaint'
  | 'system';

export interface AgencyNotification {
  id: string;
  recipientUid: string;
  title: string;
  message: string;
  category: NotificationCategory;
  relatedId: string;
  read: boolean;
  createdByUid: string;
  createdAt?: unknown;
}

export type ComplaintStatus =
  | 'open'
  | 'submitted'
  | 'under_review'
  | 'under_investigation'
  | 'awaiting_response'
  | 'resolved'
  | 'rejected'
  | 'closed';

export type ComplaintCategory =
  | 'tutor_replacement'
  | 'attendance'
  | 'teaching_quality'
  | 'parent_issue'
  | 'assignment_change'
  | 'payment'
  | 'behavior_safety'
  | 'schedule'
  | 'other';

export interface AgencyComplaint {
  id: string;
  ownerId: string;
  reporterName: string;
  reporterRole: 'parent' | 'tutor';
  matchId: string;
  assignmentRef: string;
  category: ComplaintCategory;
  subject: string;
  details: string;
  status: ComplaintStatus;
  adminResponse: string;
  handledByUid: string;
  handledByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
  createdAt?: unknown;
}

export interface TeacherEvaluation {
  id: string;
  tutorId: string;
  cvQualityScore: number;
  adminComment: string;
  recommended: boolean;
  evaluatedByUid: string;
  evaluatedByEmail: string;
  updatedAt?: unknown;
}

export interface ComplaintNote {
  id: string;
  complaintId: string;
  authorUid: string;
  authorEmail: string;
  authorRole: string;
  note: string;
  createdAt?: unknown;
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

export type AiProviderId = 'gemini' | 'openai';
export type AiTutorMode = 'question' | 'explain' | 'practice' | 'feedback';

export interface LearningSettings {
  id: string;
  enabledProviders: AiProviderId[];
  defaultProvider: AiProviderId;
  geminiModel: string;
  openAiModel: string;
  dailyAiLimitPerStudent: number;
  managedGrades: string[];
  managedSubjects: string[];
  retentionDays?: number;
  freeDailyAssessments?: number;
  premiumDailyAssessments?: number;
  premiumPriceEtb?: number;
  tutorRecommendBelowScore?: number;
  updatedByUid: string;
  updatedByEmail: string;
  updatedAt?: unknown;
}

export type ExternalPlatformCategory = 'ai' | 'video' | 'learning';
export type LearningAccessTier = 'free' | 'premium';
export type PerformanceBand =
  | 'none'
  | 'Excellent'
  | 'Very Good'
  | 'Good'
  | 'Needs More Practice';

export interface ExternalPlatform {
  id: string;
  ownerId: string;
  name: string;
  url: string;
  lessonUrl?: string;
  description: string;
  category: ExternalPlatformCategory;
  subjects: string[];
  grades: string[];
  tier: LearningAccessTier;
  logoKey?: string;
  approved: boolean;
  recommended: boolean;
  disabled: boolean;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BrokerSession {
  id: string;
  ownerId: string;
  userEmail: string;
  platformId: string;
  platformName: string;
  gradeLevel: string;
  subject: string;
  topic: string;
  language: Language;
  startedAtIso: string;
  returnedAtIso: string;
  estimatedMinutes: number;
  assessmentScore: number;
  correctCount: number;
  totalQuestions: number;
  performanceBand: PerformanceBand;
  understandingSummary: string;
  weakAreas: string[];
  status: 'in_progress' | 'returned' | 'completed';
  dateKey: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReusableQuestion {
  id: string;
  ownerId: string;
  gradeLevel: string;
  subject: string;
  topic: string;
  language: Language;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  skillTag: string;
  approved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VideoLesson {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  gradeLevel: string;
  subject: string;
  topic: string;
  language: Language;
  youtubeUrl: string;
  youtubeId: string;
  durationLabel?: string;
  channelName?: string;
  thumbnailUrl?: string;
  approved: boolean;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentVideoProgress {
  id: string;
  ownerId: string;
  completedVideoIds: string[];
  lastVideoId: string;
  lastVideoTitle: string;
  totalCompleted: number;
  updatedAt?: unknown;
}

export interface AiUsageLog {
  id: string;
  userId: string;
  userEmail: string;
  provider: AiProviderId;
  model: string;
  mode: AiTutorMode;
  gradeLevel: string;
  subject: string;
  language: Language;
  durationMs: number;
  dateKey: string;
  createdAt?: unknown;
}

// ===== ENGLISH TEACHER ENTRANCE EXAMINATION TYPES =====
export type ExamSectionId = 'A' | 'B' | 'C' | 'D' | 'E';

export type ExamClassification =
  | 'Excellent'
  | 'Very Good'
  | 'Qualified'
  | 'Manual Review'
  | 'Not Qualified';

export type ExamAttemptStatus =
  | 'in_progress'
  | 'submitted'
  | 'expired_submitted'
  | 'pending_review';

export type ExamApprovalStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'retake_authorized';

export interface ExamSettings {
  id: string;
  durationMinutes: number;
  passingScore: number;
  excellentMin: number;
  veryGoodMin: number;
  qualifiedMin: number;
  manualReviewMin: number;
  maxAudioPlays: number;
  requireExamForTeachers: boolean;
  useQuestionBankFirst: boolean;
  updatedByUid: string;
  updatedByEmail: string;
  updatedAt?: unknown;
}

export interface ExamMcqPublic {
  questionNumber: number; // 2..11 (B), 12..21 (C), 23..30 (E)
  section: 'B' | 'C' | 'E';
  marks: number;
  skillTag: string;
  prompt: string;
  options: [string, string, string, string];
}

export interface PublicEntranceExam {
  attemptId: string;
  tutorId: string;
  durationMinutes: number;
  totalQuestions: number; // 30
  totalMarks: number; // 100
  sectionA: {
    questionNumber: 1;
    marks: 10;
    prompt: string;
    checklist: string[];
    minLines: number;
    minWords: number;
  };
  sectionB: ExamMcqPublic[]; // Q2-11, 3 marks each = 30
  sectionC: {
    topic: string;
    passage: string;
    questions: ExamMcqPublic[]; // Q12-21, 2 marks each = 20
  };
  sectionD: {
    questionNumber: 22;
    marks: 10;
    topic: string;
    prompt: string;
    minLines: number;
    minWords: number;
  };
  sectionE: {
    topic: string;
    maxPlays: number;
    audioAvailable: boolean;
    questions: ExamMcqPublic[]; // Q23-28 (4 each), Q29-30 (3 each) = 30
  };
  sourceInfo?: {
    bankGrammarUsed: number;
    bankReadingUsed: boolean;
    bankWritingUsed: boolean;
  };
}

export interface ExaminationRecord {
  id: string; // matches attemptId
  attemptId: string;
  ownerId: string;
  tutorId: string;
  teacherName: string;
  subject: string;
  location: string;
  durationMinutes: number;
  publicExamJson: string; // JSON string of PublicEntranceExam (NO answers, NO transcript)
  sealedVault: string; // AES-256-GCM server-sealed blob holding answerKey + listeningTranscript
  status: 'active' | 'submitted' | 'archived';
  createdAt?: unknown;
}

export interface ExamBankQuestion {
  id: string;
  ownerId: string;
  section: 'B' | 'C' | 'D' | 'E';
  skillTag: string;
  topic: string;
  prompt: string;
  passage: string; // Optional for C/E bank items
  options: [string, string, string, string];
  correctIndex: number; // 0..3 (admin-only collection)
  marks: number;
  approved: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExaminationAttempt {
  id: string; // attemptId
  ownerId: string;
  tutorId: string;
  teacherName: string;
  teacherEmail: string;
  subject: string;
  location: string;
  attemptNumber: number;
  durationMinutes: number;
  startedAtIso: string;
  expiresAtIso: string;
  submittedAtIso: string;
  status: ExamAttemptStatus;
  audioPlaysUsed: number;
  audioUnavailable: boolean;
  retakeAuthorized: boolean;
  retakeAuthorizedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherAnswersDoc {
  id: string; // attemptId
  ownerId: string;
  tutorId: string;
  selfIntro: string;
  writing: string;
  mcqAnswersJson: string; // JSON map { "2": 0..3, ... }
  answeredCount: number;
  lastSavedIso: string;
  updatedAt?: unknown;
}

export interface RubricScores {
  grammar: number; // /3
  vocabulary: number; // /2
  relevance: number; // /2
  clarityOrOrganization: number; // /2 (clarity for A, organization for D)
  spelling: number; // /1
  total: number; // /10
  feedback: string;
}

export interface AiEvaluationRecord {
  id: string; // attemptId
  ownerId: string;
  tutorId: string;
  attemptId: string;
  status: 'completed' | 'pending_review';
  errorReason: string;
  selfIntroRubricJson: string; // JSON of RubricScores
  writingRubricJson: string; // JSON of RubricScores
  grammarAssessment: string;
  vocabularyAssessment: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  overallExplanation: string;
  evaluatedAtIso: string;
  createdAt?: unknown;
}

export interface ExaminationResult {
  id: string; // attemptId
  attemptId: string;
  ownerId: string;
  tutorId: string;
  teacherName: string;
  subject: string;
  location: string;
  examDateIso: string;
  selfIntroScore: number; // 0..10
  grammarScore: number; // 0..30
  readingScore: number; // 0..20
  writingScore: number; // 0..10
  listeningScore: number; // 0..30
  totalScore: number; // 0..100
  autoTotalScore: number; // original calculated total before manual adjustment
  classification: ExamClassification;
  aiRecommendation: string;
  aiEvaluationStatus: 'completed' | 'pending_review';
  listeningStatus: 'graded' | 'pending_review';
  approvalStatus: ExamApprovalStatus;
  manualAdjustmentDelta: number;
  manualAdjustmentReason: string;
  reviewedByUid: string;
  reviewedByEmail: string;
  reviewedAtIso: string;
  retakeAuthorized: boolean;
  submittedVia: 'manual' | 'timer_expired';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminExamNotification {
  id: string;
  type: 'exam_submitted';
  createdByUid: string;
  attemptId: string;
  tutorId: string;
  teacherName: string;
  subject: string;
  location: string;
  examDateIso: string;
  selfIntroScore: number;
  grammarScore: number;
  readingScore: number;
  writingScore: number;
  listeningScore: number;
  totalScore: number;
  classification: ExamClassification;
  aiRecommendation: string;
  read: boolean;
  createdAt?: unknown;
}

// ===== NATIONWIDE PLATFORM UPGRADE TYPES =====
export type FreeResourceCategory =
  | 'textbook'
  | 'website'
  | 'youtube_channel'
  | 'practice_exercise'
  | 'exam_platform'
  | 'video';

export interface FreeEducationalResource {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  url: string;
  gradeLevels: string[]; // e.g. ['Grade 9', 'Grade 10'] or ['All Grades']
  subject: string;
  topic: string;
  category: FreeResourceCategory;
  language: Language;
  ethiopiaFocused: boolean;
  active: boolean;
  orderIndex: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type LearnerFeedbackCategory =
  | 'suggestion'
  | 'technical_issue'
  | 'experience'
  | 'complaint'
  | 'improvement'
  | 'rating';

export interface LearnerFeedback {
  id: string;
  ownerId: string;
  userName: string;
  userEmail: string;
  gradeLevel: string;
  category: LearnerFeedbackCategory;
  rating: number; // 1..5
  message: string;
  status: 'new' | 'reviewed' | 'resolved';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AcademicSubjectScore {
  subject: string;
  score: number; // 0..100
  term: string;
  note: string;
  updatedAtIso: string;
}

export interface AcademicHistoryPoint {
  dateIso: string;
  label: string;
  averageScore: number;
  totalScore: number;
  subjectCount: number;
}

export interface AcademicRecord {
  id: string;
  studentName: string;
  gradeLevel: string;
  ownerUid: string; // learner UID (may be same as parentUid if parent-managed)
  parentUid: string;
  tutorUid: string;
  matchId: string;
  schoolName: string;
  term: string;
  subjects: AcademicSubjectScore[];
  history: AcademicHistoryPoint[];
  totalScore: number;
  averageScore: number;
  updatedByUid: string;
  updatedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralProfile {
  id: string; // user UID
  ownerId: string;
  referralCode: string;
  displayName: string;
  successfulCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReferralEvent {
  id: string; // referredUid (guarantees 1 referral per registered user)
  referrerUid: string;
  referrerCode: string;
  referredUid: string;
  referredName: string;
  status: 'verified' | 'flagged';
  createdAtIso: string;
  createdAt?: unknown;
}

export type OnlineSubscriptionStatus =
  | 'trial_active'
  | 'trial_expired'
  | 'pending_verification'
  | 'active'
  | 'rejected'
  | 'info_requested';

export interface OnlineSubscription {
  id: string; // user UID
  ownerId: string;
  userEmail: string;
  userName: string;
  status: OnlineSubscriptionStatus;
  trialStartedAtIso: string;
  trialEndsAtIso: string;
  subscriptionStartIso: string;
  subscriptionExpiryIso: string;
  trialCompletedNotified: boolean;
  lastPaymentId: string;
  lastVerifiedByUid: string;
  lastVerifiedByEmail: string;
  lastVerifiedAtIso: string;
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SubscriptionPaymentStatus =
  | 'pending_verification'
  | 'approved'
  | 'rejected'
  | 'info_requested';

export interface SubscriptionPayment {
  id: string;
  payerUid: string;
  payerName: string;
  payerPhone: string;
  payerEmail: string;
  transactionRef: string;
  transactionRefKey: string;
  amountPaidEtb: number;
  expectedAmountEtb: number;
  paymentDate: string;
  receiptFileName: string;
  receiptMimeType: string;
  receiptDataUrl: string;
  durationDays: number;
  status: SubscriptionPaymentStatus;
  rejectionReason: string;
  infoRequestNote: string;
  verifiedByUid: string;
  verifiedByEmail: string;
  verifiedAtIso: string;
  submittedAtIso: string;
  duplicateFlagged: boolean;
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
