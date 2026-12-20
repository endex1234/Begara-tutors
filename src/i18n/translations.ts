import { GRADE_LEVELS, type Language } from '../types';

export const LANGUAGE_LABELS: Record<Language, { native: string; code: string }> = {
  en: { native: 'English', code: 'EN' },
  am: { native: 'አማርኛ', code: 'AM' },
  om: { native: 'Afaan Oromoo', code: 'OM' },
  ti: { native: 'ትግርኛ', code: 'TI' },
};

export interface TranslationDict {
  brandName: string;
  navBrowse: string;
  navParentApply: string;
  navTutorApply: string;
  navAgreements: string;
  navMessages: string;
  navLearnOnline: string;
  navAdmin: string;
  signIn: string;
  signOut: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  backToHome: string;
  ctaBannerTitle: string;
  ctaBannerSubtitle: string;
  heroPolicyNote: string;
  featuredShowcaseTitle: string;
  sampleTutorLabel: string;
  sampleStudentLabel: string;
  babyStudentTag: string;
  howItWorksTitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  step4Title: string;
  step4Desc: string;
  directoryTitle: string;
  directorySubtitle: string;
  tabTutors: string;
  tabParents: string;
  filterAllGrades: string;
  filterVillagePlaceholder: string;
  filterSubjectAll: string;
  filterMaxRate: string;
  perHour: string;
  etb: string;
  verifiedId: string;
  verifiedCv: string;
  pendingVerification: string;
  proposeMatch: string;
  viewDetails: string;
  parentFormTitle: string;
  parentFormSubtitle: string;
  tutorFormTitle: string;
  tutorFormSubtitle: string;
  parentFirstNameLabel: string;
  studentNameLabel: string;
  isBabyLabel: string;
  gradeLevelLabel: string;
  gradesTaughtLabel: string;
  subjectsLabel: string;
  villageLabel: string;
  villagesCoveredLabel: string;
  cityLabel: string;
  hourlyMinLabel: string;
  hourlyMaxLabel: string;
  scheduleLabel: string;
  notesLabel: string;
  tutorFullNameLabel: string;
  tutorBioLabel: string;
  experienceYearsLabel: string;
  educationLabel: string;
  languagesSpokenLabel: string;
  phoneLabel: string;
  emailLabel: string;
  exactAddressLabel: string;
  nationalIdNumberLabel: string;
  nationalIdUploadLabel: string;
  nationalIdRequiredHint: string;
  cvUploadLabel: string;
  cvRequiredHint: string;
  studentPhotoLabel: string;
  submitParentBtn: string;
  submitTutorBtn: string;
  submitting: string;
  signInRequiredBanner: string;
  noPaymentNote: string;
  agreementsTitle: string;
  agreementsSubtitle: string;
  adminTitle: string;
  adminSubtitle: string;
  adminOnlyNotice: string;
  approveBtn: string;
  rejectBtn: string;
  inspectDocsBtn: string;
  bothIdsRequiredWarning: string;
  parentFeeLabel: string;
  tutorFeeLabel: string;
  markPaidOffline: string;
  paidOffline: string;
  unpaidOffline: string;
  receiptNoteLabel: string;
  saveLedgerBtn: string;
  printAgreementBtn: string;
  footerCredit: string;
  footerOfflinePolicy: string;
  emptyStateTutors: string;
  emptyStateParents: string;
  emptyStateMatches: string;
  statusPendingReview: string;
  statusOpen: string;
  statusApproved: string;
  statusMatched: string;
  statusPendingAdmin: string;
  statusRejected: string;
  statusCompleted: string;
  chatTitle: string;
  chatSubtitle: string;
  chatOpenBtn: string;
  chatCoordinatorSupportTitle: string;
  chatCoordinatorSupportSub: string;
  chatDirectSupportBadge: string;
  chatPolicyBanner: string;
  chatDeleteMsgBtn: string;
  chatConfirmDeleteBtn: string;
  chatCancelBtn: string;
  chatInputPlaceholder: string;
  chatSendBtn: string;
  chatEmptyMessages: string;
  chatNoRooms: string;
  chatRoleAdmin: string;
  chatRoleParent: string;
  chatRoleTutor: string;
  savedShortlistBtn: string;
  saveItemTooltip: string;
  sortRecommended: string;
  sortLowestRate: string;
  sortMostExperience: string;
  bandAll: string;
  plannerBadge: string;
  plannerTitle: string;
  plannerSubtitle: string;
  plannerGradeBandLabel: string;
  plannerHourlyRateLabel: string;
  plannerDaysLabel: string;
  plannerHoursLabel: string;
  plannerMonthlySessions: string;
  plannerWeeklyHours: string;
  plannerEstimatedMonthly: string;
  plannerOfflineNote: string;
  downloadIdBtn: string;
  downloadCvBtn: string;
  maxFileSizeBadge: string;
  tutorPhotoLabel: string;
  tutorPhotoHint: string;
  removePhotoBtn: string;
  assistantTriggerBtn: string;
  assistantTitle: string;
  assistantWelcome: string;
  assistantPlaceholder: string;
  assistantThinking: string;
  assistantPrompt1: string;
  assistantPrompt2: string;
  assistantPrompt3: string;
  assistantSignInRequired: string;
  assistantSignInBtn: string;
  assistantQuestionsUsedLabel: string;
  assistantLimitReached: string;
  installAppBtn: string;
  installModalTitle: string;
  installIosStep1: string;
  installIosStep2: string;
  installIosStep3: string;
  installBrowserHint: string;
  installGotItBtn: string;
  offlineBanner: string;
  editBioBtn: string;
  saveBioBtn: string;
  bioUpdatedMsg: string;
  bioLengthError: string;
  learnTitle: string;
  learnSubtitle: string;
  learnUploadBtn: string;
  learnChapterTitleLabel: string;
  learnUnitLabel: string;
  learnTextbookFileLabel: string;
  learnSummaryNotesLabel: string;
  learnSaveChapterBtn: string;
  learnUploadSuccess: string;
  learnLibraryTitle: string;
  learnSearchPlaceholder: string;
  learnEmptyLibrary: string;
  learnEmptyHint: string;
  learnStudyWithBotBtn: string;
  learnSelectedBadge: string;
  learnBotTitle: string;
  learnBotSubtitle: string;
  learnTopicLabel: string;
  learnLocalFileLabel: string;
  learnPasteExcerptLabel: string;
  learnTabNotes: string;
  learnTabQuestions: string;
  learnTabAnswers: string;
  learnTabQa: string;
  learnQaPlaceholder: string;
  learnAnswersPlaceholder: string;
  learnOptionalFocusPlaceholder: string;
  learnGenerateNotesBtn: string;
  learnGenerateQuestionsBtn: string;
  learnGenerateAnswersBtn: string;
  learnAskBtn: string;
  learnGenerating: string;
  learnShowAnswersForQuizBtn: string;
  learnReadyTitle: string;
  learnReadyHint: string;
  learnPromptRequired: string;
  learnSignInToUpload: string;
  learnSignInUploadBtn: string;
  learnUploadsUsedLabel: string;
  learnUploadLimitReached: string;
  learnTabQuiz: string;
  learnGenerateQuizBtn: string;
  learnSaveBookmarkBtn: string;
  learnSavedBadge: string;
  learnSavedHistoryTitle: string;
  learnNoSavedHistory: string;
  learnSignInToSave: string;
  availabilityLabel: string;
  availabilityMorning: string;
  availabilityAfternoon: string;
  availabilityEvening: string;
  requestTrialBtn: string;
  trialRequestTitle: string;
  trialBadge: string;
  trialSlotLabel: string;
  reviewsTitle: string;
  leaveReviewTitle: string;
  submitReviewBtn: string;
  reviewSubmittedLabel: string;
  noReviewsYet: string;
  attendanceTitle: string;
  logSessionBtn: string;
  confirmSessionBtn: string;
  sessionConfirmedLabel: string;
  awaitingParentConfirm: string;
  totalHoursLabel: string;
  estimatedTuitionLabel: string;
  printReceiptBtn: string;
  receiptTitle: string;
  adminQuotasTab: string;
  resetInfoBotBtn: string;
  resetUploadQuotaBtn: string;
  quotaResetSuccess: string;
  unreadMessagesAlert: string;
  pendingAdminAlert: string;
  approvedMatchAlert: string;
  examHubTab: string;
  examHubTitle: string;
  homeworkHintTab: string;
  homeworkHintBtn: string;
  readAloudBtn: string;
  stopReadingBtn: string;
  weeklyReportBtn: string;
  weeklyReportTitle: string;
  paymentRefTitle: string;
  paymentMethodLabel: string;
  paymentRefCodeLabel: string;
  submitPaymentRefBtn: string;
  verifyPaymentBtn: string;
  paymentVerifiedLabel: string;
  paymentSubmittedLabel: string;
  promoCodeLabel: string;
  promoApplyBtn: string;
  promoAppliedLabel: string;
  promoInvalidLabel: string;
  adminAnalyticsTab: string;
  adminPromosTab: string;
  villageMapToggle: string;
  villageMapTitle: string;
  villageMapPrivacy: string;
  exportCsvBtn: string;
  studyStreakLabel: string;
  weeklyGoalLabel: string;
  flashcardsTab: string;
  flashcardsBtn: string;
  lessonPlanTab: string;
  lessonPlanBtn: string;
  glossaryHubTab: string;
  masteryHeatmapTitle: string;
  timerWidgetTitle: string;
  useInSessionLogBtn: string;
  compareTutorsBtn: string;
  compareTutorsTitle: string;
  compareClearBtn: string;
  digitalBadgeBtn: string;
  digitalBadgeTitle: string;
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en: {
    brandName: 'Birhan Tutors',
    navBrowse: 'Directory',
    navParentApply: 'Parent Need',
    navTutorApply: 'Tutor Apply',
    navAgreements: 'Agreements',
    navMessages: 'MESSAGE ME',
    navLearnOnline: 'Online Learning',
    navAdmin: 'Admin Review',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    heroTitle: 'Verified home tutors in your village.',
    heroSubtitle: 'KG 1–G12 · National ID & CV checked · Coordinator approved',
    heroPrimaryCta: 'Apply as Parent',
    heroSecondaryCta: 'Apply as Tutor',
    backToHome: 'Back to Home',
    ctaBannerTitle: 'Ready to get matched?',
    ctaBannerSubtitle: 'Verified home tutoring from KG 1–G12.',
    heroPolicyNote: 'Offline placement fees only — settled directly after coordinator approval.',
    featuredShowcaseTitle: 'Community Spotlight',
    sampleTutorLabel: 'Verified Tutor',
    sampleStudentLabel: 'KG 1 Student',
    babyStudentTag: 'Early Learner · KG 1',
    howItWorksTitle: 'How It Works',
    step1Title: 'Post Need',
    step1Desc: 'Share grade, village, and National ID.',
    step2Title: 'Tutor Applies',
    step2Desc: 'Submit subjects, CV, and National ID.',
    step3Title: 'ID Check',
    step3Desc: 'Coordinator verifies both sides.',
    step4Title: 'Match & Learn',
    step4Desc: 'Fees settled directly offline.',
    directoryTitle: 'Directory',
    directorySubtitle: 'Browse verified tutors and parent requests across KG 1–G12.',
    tabTutors: 'Available Tutors',
    tabParents: 'Parent Requests',
    filterAllGrades: 'All Grades (KG 1–G12)',
    filterVillagePlaceholder: 'Filter by village (e.g. Jemo, Ayertena, Kara, Garment, Furi)',
    filterSubjectAll: 'All Subjects',
    filterMaxRate: 'Max ETB/hr',
    perHour: 'ETB / hr',
    etb: 'ETB',
    verifiedId: 'National ID Submitted',
    verifiedCv: 'CV Submitted',
    pendingVerification: 'Pending Admin ID Check',
    proposeMatch: 'Propose Match',
    viewDetails: 'View Details',
    parentFormTitle: 'Post a Parent Tutoring Need',
    parentFormSubtitle: 'Mandatory National ID upload required. Supports early learners (baby / KG 1) up to G12.',
    tutorFormTitle: 'Tutor Application Form',
    tutorFormSubtitle: 'Select grades (KG 1–G12), villages, and hourly ETB range. Both National ID and CV are mandatory.',
    parentFirstNameLabel: 'Parent / Guardian Name',
    studentNameLabel: 'Student Name (or Baby / Child Name)',
    isBabyLabel: 'Baby / Early Childhood Learner (KG 1 starter)',
    gradeLevelLabel: 'Student Grade Level (KG 1–G12)',
    gradesTaughtLabel: 'Grades You Will Tutor (KG 1–G12)',
    subjectsLabel: 'Subjects',
    villageLabel: 'Village / Neighborhood You Live In',
    villagesCoveredLabel: 'Villages / Neighborhoods You Will Travel To',
    cityLabel: 'City / Town',
    hourlyMinLabel: 'Minimum Hourly Rate (ETB)',
    hourlyMaxLabel: 'Maximum Hourly Rate (ETB)',
    scheduleLabel: 'Preferred Days & Time',
    notesLabel: 'Learning Goals & Notes',
    tutorFullNameLabel: 'Tutor Full Name',
    tutorBioLabel: 'Teaching Experience & Bio',
    experienceYearsLabel: 'Years of Experience',
    educationLabel: 'Highest Qualification / Degree',
    languagesSpokenLabel: 'Languages You Can Speak (max 6)',
    phoneLabel: 'Phone Number (Private — Admin & Matched Party Only)',
    emailLabel: 'Email Address (Private)',
    exactAddressLabel: 'House / Kebele Direction (Private)',
    nationalIdNumberLabel: 'National ID / Kebele ID Number (Private)',
    nationalIdUploadLabel: 'Upload National ID Card (Required)',
    nationalIdRequiredHint: 'Clear photo or PDF of your Fayda / National / Kebele ID (up to 3 MB). Stored privately for coordinator approval.',
    cvUploadLabel: 'Upload Tutor CV / Resume (Required for Tutors)',
    cvRequiredHint: 'PDF, DOC, DOCX, or clear image of your CV (up to 3 MB).',
    studentPhotoLabel: 'Optional Student Photo (e.g., Baby / Young Learner)',
    submitParentBtn: 'Submit Parent Need & National ID',
    submitTutorBtn: 'Submit Tutor Application, CV & ID',
    submitting: 'Uploading & Saving...',
    signInRequiredBanner: 'Please sign in with Google to submit your application, upload National ID/CV, or propose a match.',
    noPaymentNote: 'Offline Settlement Policy: Birhan Tutors has no in-app payment integration. Service fees from parent and tutor are settled directly offline after Endalamaw approves the match.',
    agreementsTitle: 'My Applications & Match Agreements',
    agreementsSubtitle: 'Track National ID verification, proposed tutor-parent matches, and approved agreements.',
    adminTitle: 'Coordinator Approval Console',
    adminSubtitle: 'Managed by Endalamaw Yemataw. Agreements can ONLY be approved when both Parent and Tutor have submitted National IDs.',
    adminOnlyNotice: 'Restricted to the verified coordinator account. Sign in with the authorized administrator Google account to inspect National IDs, verify CVs, approve agreements, and log offline fee receipts.',
    approveBtn: 'Approve Agreement',
    rejectBtn: 'Decline',
    inspectDocsBtn: 'Inspect ID & CV',
    bothIdsRequiredWarning: 'Approval locked: Both Parent National ID and Tutor National ID (+ CV) must be submitted and verified.',
    parentFeeLabel: 'Parent Offline Fee (ETB)',
    tutorFeeLabel: 'Tutor Offline Fee (ETB)',
    markPaidOffline: 'Mark Received Offline',
    paidOffline: 'Received Offline',
    unpaidOffline: 'Awaiting Offline Settlement',
    receiptNoteLabel: 'Offline Settlement Note / Reference',
    saveLedgerBtn: 'Save Fee Record',
    printAgreementBtn: 'Print Agreement',
    footerCredit: 'Birhan Tutors · Developed by Endalamaw Yemataw · 2026',
    footerOfflinePolicy: 'Languages: English · አማርኛ · Afaan Oromoo · ትግርኛ · Offline fee settlement only',
    emptyStateTutors: 'No tutors match your current grade or village filter.',
    emptyStateParents: 'No parent tutoring needs match your current filter.',
    emptyStateMatches: 'No match agreements yet. Browse the directory to propose a match.',
    statusPendingReview: 'Pending ID Review',
    statusOpen: 'Open Need',
    statusApproved: 'Approved',
    statusMatched: 'Matched',
    statusPendingAdmin: 'Pending Coordinator Approval',
    statusRejected: 'Declined',
    statusCompleted: 'Completed',
    chatTitle: 'Messages with Coordinator',
    chatSubtitle: 'Private 1-on-1 chat with Coordinator Admin Endalamaw. Parents and tutors cannot message each other directly.',
    chatOpenBtn: 'Message Coordinator',
    chatCoordinatorSupportTitle: 'Coordinator Support (Admin)',
    chatCoordinatorSupportSub: 'Direct chat with Endalamaw Yemataw',
    chatDirectSupportBadge: 'Direct Admin Support',
    chatPolicyBanner: 'Coordinator-only chat: Parents and tutors cannot message each other directly. You may delete any message you sent to the coordinator.',
    chatDeleteMsgBtn: 'Delete',
    chatConfirmDeleteBtn: 'Confirm',
    chatCancelBtn: 'Cancel',
    chatInputPlaceholder: 'Write a message to Coordinator Admin... (Enter to send, Shift+Enter for new line)',
    chatSendBtn: 'Send',
    chatEmptyMessages: 'No messages yet. Say hello to Coordinator Endalamaw to start.',
    chatNoRooms: 'Sign in with Google to message Coordinator Endalamaw.',
    chatRoleAdmin: 'Coordinator Admin',
    chatRoleParent: 'Parent',
    chatRoleTutor: 'Tutor',
    savedShortlistBtn: 'Saved',
    saveItemTooltip: 'Save to shortlist',
    sortRecommended: 'Sort: Featured',
    sortLowestRate: 'Sort: Lowest ETB/hr',
    sortMostExperience: 'Sort: Most Experienced',
    bandAll: 'All Bands',
    plannerBadge: 'Trust & Budget Planner',
    plannerTitle: 'Plan Your Home Tutoring Budget',
    plannerSubtitle: 'Estimate monthly tuition transparently before matching. Rates and offline coordinator fees are confirmed only after ID review.',
    plannerGradeBandLabel: 'Student Grade Band',
    plannerHourlyRateLabel: 'Estimated Hourly Rate (ETB/hr)',
    plannerDaysLabel: 'Sessions per Week',
    plannerHoursLabel: 'Hours per Session',
    plannerMonthlySessions: 'Sessions / Month',
    plannerWeeklyHours: 'Weekly Hours',
    plannerEstimatedMonthly: 'Estimated Monthly Tuition',
    plannerOfflineNote: 'No online payment needed — settle fees directly offline after Endalamaw approves your match.',
    downloadIdBtn: 'Download ID',
    downloadCvBtn: 'Download CV',
    maxFileSizeBadge: 'Max download: 3 MB',
    tutorPhotoLabel: 'Teacher Profile Photo (Optional)',
    tutorPhotoHint: 'Upload a clear portrait photo (JPG, PNG, or WEBP, up to 3 MB) displayed on your directory card.',
    removePhotoBtn: 'Remove Photo',
    assistantTriggerBtn: 'Ask Birhan',
    assistantTitle: 'Ask Birhan',
    assistantWelcome: 'Ask Birhan about available tutors, subjects, grades (KG 1–G12), hourly ETB rates, cities, or parent requests.',
    assistantPlaceholder: 'Ask Birhan about tutors or courses...',
    assistantThinking: 'Ask Birhan is checking...',
    assistantPrompt1: 'Which tutors are available in Jemo or Bole?',
    assistantPrompt2: 'What parent tutoring requests and budgets are open right now?',
    assistantPrompt3: 'Which tutors teach Mathematics or KG 1–3?',
    assistantSignInRequired: 'Sign in with Google to use Ask Birhan (1 question allowed per account).',
    assistantSignInBtn: 'Sign In to Ask',
    assistantQuestionsUsedLabel: 'question used',
    assistantLimitReached: 'You have used your 1 allowed question with Ask Birhan. Call or Telegram 0948039021 for more help.',
    installAppBtn: 'Install App',
    installModalTitle: 'Install Birhan Tutors App',
    installIosStep1: 'Tap the Share icon at the bottom of Safari',
    installIosStep2: 'Scroll down and tap "Add to Home Screen"',
    installIosStep3: 'Tap "Add" to launch Birhan Tutors like a native app',
    installBrowserHint: 'Open this page directly in Chrome, Edge, or Android browser and click the Install icon in the address bar or browser menu ("Install app" / "Add to Home screen").',
    installGotItBtn: 'Got it',
    offlineBanner: 'You are offline — showing cached content',
    editBioBtn: 'Edit Bio',
    saveBioBtn: 'Save Bio',
    bioUpdatedMsg: 'Tutor bio updated successfully.',
    bioLengthError: 'Bio must be between 10 and 800 characters.',
    learnTitle: 'Learn Online — Ethiopian Textbooks & AI Study Bot',
    learnSubtitle: 'Browse uploaded Ethiopian curriculum chapters (KG 1–G12) or attach any textbook page/PDF to generate Study Notes, Practice Questions, and Step-by-Step Answers.',
    learnUploadBtn: 'Upload Textbook Chapter',
    learnChapterTitleLabel: 'Chapter / Lesson Title',
    learnUnitLabel: 'Unit / Chapter',
    learnTextbookFileLabel: 'Textbook Chapter PDF or Page Image (Optional, up to 3 MB)',
    learnSummaryNotesLabel: 'Chapter Text / Summary Notes',
    learnSaveChapterBtn: 'Publish Chapter',
    learnUploadSuccess: 'Textbook chapter published to Learn Online.',
    learnLibraryTitle: 'Ethiopian Textbook Library',
    learnSearchPlaceholder: 'Search chapter, subject, or grade...',
    learnEmptyLibrary: 'No uploaded textbook chapters match this filter yet.',
    learnEmptyHint: 'You can still choose any Grade & Subject on the right, paste notes, or attach a textbook PDF/page image (up to 3 MB) to study with the AI Bot.',
    learnStudyWithBotBtn: 'Study with AI Bot',
    learnSelectedBadge: 'Selected for Study',
    learnBotTitle: 'AI Study Bot — Notes, Questions & Answers',
    learnBotSubtitle: 'Choose a mode below to generate notes, test yourself with practice questions, or inspect step-by-step answers.',
    learnTopicLabel: 'Topic / Chapter Name',
    learnLocalFileLabel: 'Quick Study PDF / Page Photo (Session Only)',
    learnPasteExcerptLabel: 'Paste Textbook Notes / Problem',
    learnTabNotes: 'Notes',
    learnTabQuestions: 'Questions',
    learnTabAnswers: 'Answers',
    learnTabQa: 'Ask Bot',
    learnQaPlaceholder: 'Ask any question about this chapter or homework problem...',
    learnAnswersPlaceholder: 'Paste a specific question to solve (or leave blank to answer the quiz)...',
    learnOptionalFocusPlaceholder: 'Optional focus (e.g. Focus on word problems or Amharic examples)...',
    learnGenerateNotesBtn: 'Generate Notes',
    learnGenerateQuestionsBtn: 'Generate Questions',
    learnGenerateAnswersBtn: 'Get Answers',
    learnAskBtn: 'Ask AI Bot',
    learnGenerating: 'Preparing study guide...',
    learnShowAnswersForQuizBtn: 'Show Step-by-Step Answers',
    learnReadyTitle: 'Ready to study any Ethiopian curriculum topic',
    learnReadyHint: 'Select an uploaded chapter on the left or pick a grade & topic above, then click Notes, Questions, Answers, or Ask Bot.',
    learnPromptRequired: 'Please enter a question for the AI Study Bot.',
    learnSignInToUpload: 'Sign in with Google to upload a textbook PDF or photo for the AI Study Bot.',
    learnSignInUploadBtn: 'Sign In to Upload',
    learnUploadsUsedLabel: 'uploads used',
    learnUploadLimitReached: 'Upload limit reached (2 / 2 used). Maximum 2 file uploads allowed per account.',
    learnTabQuiz: 'Quiz',
    learnGenerateQuizBtn: 'Start Quiz',
    learnSaveBookmarkBtn: 'Save Note',
    learnSavedBadge: 'Saved',
    learnSavedHistoryTitle: 'Saved Notes & Quiz History',
    learnNoSavedHistory: 'Sign in and save study notes or quiz results to track your progress.',
    learnSignInToSave: 'Sign in with Google to save notes & quiz scores.',
    availabilityLabel: 'Weekly Availability',
    availabilityMorning: 'Morning',
    availabilityAfternoon: 'Afternoon',
    availabilityEvening: 'Evening',
    requestTrialBtn: 'Request Trial',
    trialRequestTitle: 'Request a Trial Lesson',
    trialBadge: 'Trial Lesson',
    trialSlotLabel: 'Preferred Trial Slot',
    reviewsTitle: 'Parent Reviews',
    leaveReviewTitle: 'Rate & Review Tutor',
    submitReviewBtn: 'Submit Review',
    reviewSubmittedLabel: 'Review submitted',
    noReviewsYet: 'No parent reviews yet.',
    attendanceTitle: 'Attendance & Progress Log',
    logSessionBtn: 'Log Session',
    confirmSessionBtn: 'Confirm',
    sessionConfirmedLabel: 'Parent confirmed',
    awaitingParentConfirm: 'Pending parent confirm',
    totalHoursLabel: 'Total Logged Hours',
    estimatedTuitionLabel: 'Estimated Tuition',
    printReceiptBtn: 'Receipt & Summary',
    receiptTitle: 'Offline Fee Receipt & Tuition Summary',
    adminQuotasTab: 'Quotas & Alerts',
    resetInfoBotBtn: 'Reset Ask Birhan (1/1)',
    resetUploadQuotaBtn: 'Reset Uploads (2/2)',
    quotaResetSuccess: 'User quota reset successfully.',
    unreadMessagesAlert: 'unread message(s) waiting in MESSAGE ME.',
    pendingAdminAlert: 'application(s) or match(es) waiting for Admin Review.',
    approvedMatchAlert: 'Your approved tutoring match(es) are ready in Agreements.',
    examHubTab: 'Exam Prep',
    examHubTitle: 'Grade 8 & 12 National Exam Prep Hub',
    homeworkHintTab: 'Hints',
    homeworkHintBtn: 'Get Step-by-Step Hints',
    readAloudBtn: 'Read Aloud',
    stopReadingBtn: 'Stop Audio',
    weeklyReportBtn: 'Weekly Report',
    weeklyReportTitle: 'Weekly Parent Progress Report Card',
    paymentRefTitle: 'Offline Payment Reference',
    paymentMethodLabel: 'Payment Method',
    paymentRefCodeLabel: 'Transaction / Ref Code',
    submitPaymentRefBtn: 'Submit Reference',
    verifyPaymentBtn: 'Verify Payment',
    paymentVerifiedLabel: 'Payment Verified',
    paymentSubmittedLabel: 'Ref Submitted',
    promoCodeLabel: 'Referral / Promo Code (Optional)',
    promoApplyBtn: 'Apply',
    promoAppliedLabel: 'Discount applied',
    promoInvalidLabel: 'Code not active or max uses reached',
    adminAnalyticsTab: 'Analytics & CSV',
    adminPromosTab: 'Promo Codes',
    villageMapToggle: 'Village Map',
    villageMapTitle: 'Tutor Coverage Map by Village',
    villageMapPrivacy: 'Approximate neighborhood zones only — private home addresses are never shown.',
    exportCsvBtn: 'Export CSV',
    studyStreakLabel: 'Day Streak',
    weeklyGoalLabel: 'Weekly Quiz Goal',
    flashcardsTab: 'Flashcards',
    flashcardsBtn: 'Generate Flashcards',
    lessonPlanTab: 'Lesson Plan',
    lessonPlanBtn: 'Build Lesson Plan',
    glossaryHubTab: 'Key Terms',
    masteryHeatmapTitle: 'Subject Mastery Heatmap',
    timerWidgetTitle: 'Study & Session Timer',
    useInSessionLogBtn: 'Use in Session Log',
    compareTutorsBtn: 'Compare',
    compareTutorsTitle: 'Side-by-Side Tutor Comparison',
    compareClearBtn: 'Clear selection',
    digitalBadgeBtn: 'ID Badge',
    digitalBadgeTitle: 'Verified Tutor Card',
  },

  am: {
    brandName: 'ብርሃን ቲውተርስ',
    navBrowse: 'ማውጫ',
    navParentApply: 'የወላጅ ጥያቄ',
    navTutorApply: 'የመምህር ማመልከቻ',
    navAgreements: 'ስምምነቶች',
    navMessages: 'መልዕክቶች',
    navLearnOnline: 'የኦንላይን ትምህርት',
    navAdmin: 'የአስተዳዳሪ ማጽደቂያ',
    signIn: 'ይግቡ',
    signOut: 'ይውጡ',
    heroTitle: 'በመታወቂያ የተረጋገጡ የቤት አስጠኚዎች በሰፈርዎ።',
    heroSubtitle: 'KG 1–12ኛ · ብሔራዊ መታወቂያ እና ሲቪ የተረጋገጠ · በአስተዳዳሪ የጸደቀ',
    heroPrimaryCta: 'እንደ ወላጅ ያመልክቱ',
    heroSecondaryCta: 'እንደ አስጠኚ ያመልክቱ',
    backToHome: 'ወደ መነሻ ገጽ ተመለስ',
    ctaBannerTitle: 'ለመገናኘት ዝግጁ ነዎት?',
    ctaBannerSubtitle: 'ከKG 1 እስከ 12ኛ ክፍል የተረጋገጠ የቤት ውስጥ ትምህርት።',
    heroPolicyNote: 'ክፍያ ከሲስተም ውጭ ብቻ — ስምምነት ከጸደቀ በኋላ።',
    featuredShowcaseTitle: 'የማህበረሰብ ናሙናዎች',
    sampleTutorLabel: 'የተረጋገጠ መምህር',
    sampleStudentLabel: 'KG 1 ተማሪ',
    babyStudentTag: 'ህፃን · KG 1',
    howItWorksTitle: 'እንዴት ይሰራል',
    step1Title: 'ጥያቄ ያስገቡ',
    step1Desc: 'ክፍል፣ ሰፈር እና መታወቂያ ያስገቡ።',
    step2Title: 'መምህር ያመለክታል',
    step2Desc: 'ትምህርት፣ CV እና መታወቂያ ይላኩ።',
    step3Title: 'መታወቂያ ማረጋገጫ',
    step3Desc: 'አስተዳዳሪው ሁለቱንም ወገን ያረጋግጣል።',
    step4Title: 'ትምህርት ይጀምሩ',
    step4Desc: 'ክፍያ ከሲስተም ውጭ ይፈጸማል።',
    directoryTitle: 'ማውጫ',
    directorySubtitle: 'ከKG 1 እስከ 12ኛ ክፍል መምህራንን እና የወላጅ ጥያቄዎችን ይመልከቱ።',
    tabTutors: 'ዝግጁ አስጠኚዎች',
    tabParents: 'የወላጅ ጥያቄዎች',
    filterAllGrades: 'ሁሉም ክፍሎች (KG 1–12ኛ)',
    filterVillagePlaceholder: 'በመንደር/ሰፈር ይፈልጉ (ለምሳሌ ጀሞ፣ አየር ጤና፣ ካራ፣ ጋርመንት፣ ፉሪ)',
    filterSubjectAll: 'ሁሉም ትምህርቶች',
    filterMaxRate: 'ከፍተኛ ብር/ሰዓት',
    perHour: 'ብር / ሰዓት',
    etb: 'ብር',
    verifiedId: 'ብሔራዊ መታወቂያ ገብቷል',
    verifiedCv: 'CV ገብቷል',
    pendingVerification: 'የመታወቂያ ማረጋገጫ በመጠባበቅ ላይ',
    proposeMatch: 'ግንኙነት ጠይቅ',
    viewDetails: 'ዝርዝር ይመልከቱ',
    parentFormTitle: 'የወላጅ የአስጠኚ ጥያቄ ማስገቢያ',
    parentFormSubtitle: 'ብሔራዊ መታወቂያ ማያያዝ ግዴታ ነው። ከህፃን (KG 1) እስከ 12ኛ ይደግፋል።',
    tutorFormTitle: 'የአስጠኚ መምህር ማመልከቻ ቅጽ',
    tutorFormSubtitle: 'የሚያስተምሩትን ክፍል፣ ሰፈርና የሰዓት ክፍያ ይምረጡ። CV እና ብሔራዊ መታወቂያ ግዴታ ናቸው።',
    parentFirstNameLabel: 'የወላጅ / አሳዳጊ ስም',
    studentNameLabel: 'የተማሪው (ወይም የህፃኑ) ስም',
    isBabyLabel: 'ህፃን / ቅድመ-ትምህርት ተማሪ (KG 1)',
    gradeLevelLabel: 'የተማሪው ክፍል (KG 1–12ኛ)',
    gradesTaughtLabel: 'የሚያስተምሯቸው ክፍሎች (KG 1–12ኛ)',
    subjectsLabel: 'የትምህርት ዓይነቶች',
    villageLabel: 'የሚኖሩበት መንደር / ሰፈር',
    villagesCoveredLabel: 'መሄድ የሚችሉባቸው መንደሮች / ሰፈሮች',
    cityLabel: 'ከተማ',
    hourlyMinLabel: 'ዝቅተኛ የሰዓት ክፍያ (ብር)',
    hourlyMaxLabel: 'ከፍተኛ የሰዓት ክፍያ (ብር)',
    scheduleLabel: 'ተመራጭ ቀናትና ሰዓት',
    notesLabel: 'ተጨማሪ ማስታወሻ እና ግብ',
    tutorFullNameLabel: 'የመምህሩ ሙሉ ስም',
    tutorBioLabel: 'የማስተማር ልምድ እና መግለጫ',
    experienceYearsLabel: 'የልምድ ዓመታት',
    educationLabel: 'የትምህርት ደረጃ',
    languagesSpokenLabel: 'መናገር የሚችሏቸው ቋንቋዎች (ቢበዛ 6)',
    phoneLabel: 'ስልክ ቁጥር (ሚስጥራዊ — ለአስተዳዳሪው ብቻ)',
    emailLabel: 'ኢሜይል (ሚስጥራዊ)',
    exactAddressLabel: 'የቤት / ቀበሌ አድራሻ (ሚስጥራዊ)',
    nationalIdNumberLabel: 'የብሔራዊ / ቀበሌ መታወቂያ ቁጥር',
    nationalIdUploadLabel: 'ብሔራዊ መታወቂያ ይጫኑ (ግዴታ)',
    nationalIdRequiredHint: 'የፋይዳ / ብሔራዊ / ቀበሌ መታወቂያ ፎቶ ወይም PDF (እስከ 3 MB)።',
    cvUploadLabel: 'CV ይጫኑ (ለመምህራን ግዴታ)',
    cvRequiredHint: 'የCVዎን PDF, DOC ወይም ፎቶ ይምረጡ (እስከ 3 MB)።',
    studentPhotoLabel: 'የተማሪው ፎቶ (አማራጭ — ለምሳሌ ህፃን)',
    submitParentBtn: 'የወላጅ ጥያቄ እና መታወቂያ ላክ',
    submitTutorBtn: 'ማመልከቻ፣ CV እና መታወቂያ ላክ',
    submitting: 'በመጫን ላይ...',
    signInRequiredBanner: 'ማመልከቻ ለማስገባት፣ መታወቂያ/CV ለመጫን ወይም ግንኙነት ለመጠየቅ እባክዎ በGoogle ይግቡ።',
    noPaymentNote: 'ከሲስተም ውጭ ክፍያ መመሪያ፡ ብርሃን ቲውተርስ የመስመር ላይ ክፍያ የለውም። አስተዳዳሪው ስምምነቱን ካጸደቀ በኋላ ከሁለቱም ወገን ክፍያው በቀጥታ ከሲስተም ውጭ ይፈጸማል።',
    agreementsTitle: 'ማመልከቻዎቼ እና ስምምነቶች',
    agreementsSubtitle: 'የብሔራዊ መታወቂያ ማረጋገጫ እና የስምምነት ሁኔታ ይከታተሉ።',
    adminTitle: 'የአስተዳዳሪ ማጽደቂያ ማዕከል',
    adminSubtitle: 'በእንዳላማው የማታው የሚመራ። ሁለቱም ወገኖች ብሔራዊ መታወቂያ ካላስገቡ ስምምነት አይጸድቅም።',
    adminOnlyNotice: 'ለተፈቀደለት የአስተዳዳሪ አካውንት ብቻ የተፈቀደ። መታወቂያዎችን ለመመርመርና ስምምነቶችን ለማጽደቅ በአስተዳዳሪው Google ይግቡ።',
    approveBtn: 'ስምምነቱን አጽድቅ',
    rejectBtn: 'አትቀበል',
    inspectDocsBtn: 'መታወቂያ እና CV እይ',
    bothIdsRequiredWarning: 'ማጽደቅ ታግዷል፡ የወላጅም የመምህርም ብሔራዊ መታወቂያ (+ CV) መግባት አለበት።',
    parentFeeLabel: 'የወላጅ ክፍያ (ከሲስተም ውጭ - ብር)',
    tutorFeeLabel: 'የመምህር ክፍያ (ከሲስተም ውጭ - ብር)',
    markPaidOffline: 'በአካል ተከፍሏል በል',
    paidOffline: 'ከሲስተም ውጭ ተከፍሏል',
    unpaidOffline: 'ክፍያ በመጠባበቅ ላይ',
    receiptNoteLabel: 'የክፍያ ማስታወሻ / ደረሰኝ',
    saveLedgerBtn: 'የክፍያ መዝገብ አስቀምጥ',
    printAgreementBtn: 'ስምምነቱን አትም',
    footerCredit: 'ብርሃን ቲውተርስ · በእንዳላማው የማታው የለማ · 2026',
    footerOfflinePolicy: 'ቋንቋዎች፡ English · አማርኛ · Afaan Oromoo · ትግርኛ · ክፍያ ከሲስተም ውጭ ብቻ',
    emptyStateTutors: 'በመረጡት ክፍል ወይም ሰፈር የተገኘ መምህር የለም።',
    emptyStateParents: 'በመረጡት ማጣሪያ የተገኘ የወላጅ ጥያቄ የለም።',
    emptyStateMatches: 'ገና የተጠየቀ ስምምነት የለም።',
    statusPendingReview: 'መታወቂያ በመታየት ላይ',
    statusOpen: 'ክፍት ጥያቄ',
    statusApproved: 'ጸድቋል',
    statusMatched: 'ተገናኝቷል',
    statusPendingAdmin: 'የአስተዳዳሪ ማጽደቂያ በመጠባበቅ ላይ',
    statusRejected: 'ውድቅ ተደርጓል',
    statusCompleted: 'ተጠናቋል',
    chatTitle: 'ከአስተዳዳሪ ጋር መልዕክቶች',
    chatSubtitle: 'ከአስተዳዳሪ እንዳላማው ጋር ቀጥታ የ1-ለ-1 ውይይት። ወላጆች እና አስጠኚዎች እርስ በርስ መልዕክት መላላክ አይችሉም።',
    chatOpenBtn: 'አስተዳዳሪን አናግር',
    chatCoordinatorSupportTitle: 'የአስተዳዳሪ ድጋፍ (Admin)',
    chatCoordinatorSupportSub: 'ከእንዳላማው የማታው ጋር ቀጥታ ውይይት',
    chatDirectSupportBadge: 'ቀጥታ ከአስተዳዳሪ ጋር',
    chatPolicyBanner: 'ከአስተዳዳሪ ጋር ብቻ፡ ወላጆች እና አስጠኚዎች እርስ በርስ መልዕክት መላላክ አይችሉም። ለአስተዳዳሪ የላኩትን መልዕክት ማጥፋት ይችላሉ።',
    chatDeleteMsgBtn: 'አጥፋ',
    chatConfirmDeleteBtn: 'አረጋግጥ',
    chatCancelBtn: 'ተው',
    chatInputPlaceholder: 'ለአስተዳዳሪው መልዕክት ይጻፉ...',
    chatSendBtn: 'ላክ',
    chatEmptyMessages: 'ገና መልዕክት የለም። ለአስተዳዳሪው ሰላም ይበሉ።',
    chatNoRooms: 'ለአስተዳዳሪው መልዕክት ለመላክ በGoogle ይግቡ።',
    chatRoleAdmin: 'አስተዳዳሪ',
    chatRoleParent: 'ወላጅ',
    chatRoleTutor: 'መምህር',
    savedShortlistBtn: 'የተመረጡ',
    saveItemTooltip: 'ለማነጻጸር አስቀምጥ',
    sortRecommended: 'ቅደም ተከተል፡ ተመራጭ',
    sortLowestRate: 'ቅደም ተከተል፡ ዝቅተኛ ክፍያ',
    sortMostExperience: 'ቅደም ተከተል፡ ከፍተኛ ልምድ',
    bandAll: 'ሁሉም ክፍሎች',
    plannerBadge: 'የበጀት እና የሰዓት ማስያ',
    plannerTitle: 'የቤት ውስጥ ትምህርት በጀትዎን ያቅዱ',
    plannerSubtitle: 'ከመገናኘትዎ በፊት ወርሃዊ የትምህርት ክፍያ ግምት ይመልከቱ። ክፍያ የሚፈጸመው መታወቂያ ከጸደቀ በኋላ ከሲስተም ውጭ ነው።',
    plannerGradeBandLabel: 'የተማሪው የክፍል ደረጃ',
    plannerHourlyRateLabel: 'ግምታዊ የሰዓት ክፍያ (ብር/ሰዓት)',
    plannerDaysLabel: 'በሳምንት ስንት ቀን',
    plannerHoursLabel: 'የአንድ ክፍለ ጊዜ ሰዓት',
    plannerMonthlySessions: 'በወር ክፍለ ጊዜያት',
    plannerWeeklyHours: 'ሳምንታዊ ሰዓት',
    plannerEstimatedMonthly: 'ግምታዊ ወርሃዊ ክፍያ',
    plannerOfflineNote: 'የመስመር ላይ ክፍያ አያስፈልግም — አስተዳዳሪው ካጸደቀ በኋላ ከሲስተም ውጭ ይፈጸማል።',
    downloadIdBtn: 'መታወቂያ አውርድ',
    downloadCvBtn: 'CV አውርድ',
    maxFileSizeBadge: 'ከፍተኛ የማውረጃ መጠን፡ 3 MB',
    tutorPhotoLabel: 'የመምህር ፕሮፋይል ፎቶ (አማራጭ)',
    tutorPhotoHint: 'በማውጫው ላይ የሚታይ ግልጽ የፕሮፋይል ፎቶ ይምረጡ (JPG, PNG, WEBP እስከ 3 MB)።',
    removePhotoBtn: 'ፎቶ አጥፋ',
    assistantTriggerBtn: 'ብርሃንን ይጠይቁ',
    assistantTitle: 'Ask Birhan · ብርሃንን ይጠይቁ',
    assistantWelcome: 'ስለ ዝግጁ መምህራን፣ ትምህርቶች፣ ክፍሎች (KG 1–12ኛ)፣ የሰዓት ክፍያ፣ ከተሞች ወይም የወላጅ ጥያቄዎች ብርሃንን ይጠይቁ።',
    assistantPlaceholder: 'ብርሃንን ስለ መምህራን ወይም ወላጆች ይጠይቁ...',
    assistantThinking: 'ብርሃን መረጃ በመፈለግ ላይ ነው...',
    assistantPrompt1: 'በጀሞ ወይም በቦሌ የሚገኙ መምህራን እነማን ናቸው?',
    assistantPrompt2: 'አሁን ክፍት የሆኑ የወላጅ ጥያቄዎች እና በጀቶች ምንድን ናቸው?',
    assistantPrompt3: 'ሒሳብ ወይም KG 1–3 የሚያስተምሩ መምህራን እነማን ናቸው?',
    assistantSignInRequired: 'ብርሃንን ለመጠየቅ እባክዎ በGoogle ይግቡ (በአንድ አካውንት 1 ጥያቄ ብቻ ይፈቀዳል)።',
    assistantSignInBtn: 'ለመጠየቅ ይግቡ',
    assistantQuestionsUsedLabel: 'ጥያቄ ጥቅም ላይ ውሏል',
    assistantLimitReached: 'ለAsk Birhan የተፈቀደልዎትን 1 ጥያቄ ተጠቅመዋል። ለተጨማሪ መረጃ በ0948039021 ይደውሉ ወይም በቴሌግራም ያነጋግሩ።',
    installAppBtn: 'አፑን ጫን',
    installModalTitle: 'ብርሃን ቲውተርስን እንደ መተግበሪያ ይጫኑ',
    installIosStep1: 'በSafari ታችኛው ክፍል ያለውን የShare አዝራር ይንኩ',
    installIosStep2: 'ወደ ታች ይውረዱ እና "Add to Home Screen" የሚለውን ይንኩ',
    installIosStep3: '"Add" የሚለውን ነክተው በስልክዎ ላይ ይጫኑ',
    installBrowserHint: 'ይህን ገጽ በChrome፣ Edge ወይም Android ብራውዘር ከፍተው በአድራሻ መስመሩ ወይም በሜኑው ውስጥ "Install app" / "Add to Home screen" የሚለውን ይጫኑ።',
    installGotItBtn: 'ገባኝ',
    offlineBanner: 'ኢንተርኔት የለም — የተቀመጠ መረጃ እያሳየ ነው',
    editBioBtn: 'መግለጫ አስተካክል',
    saveBioBtn: 'መግለጫ አስቀምጥ',
    bioUpdatedMsg: 'የመምህሩ መግለጫ በተሳካ ሁኔታ ተቀይሯል።',
    bioLengthError: 'መግለጫው ከ10 እስከ 800 ፊደላት መሆን አለበት።',
    learnTitle: 'በመስመር ላይ ይማሩ — የኢትዮጵያ መማሪያ መጻሕፍት እና የAI ጥናት ቦት',
    learnSubtitle: 'የተጫኑ የኢትዮጵያ ሥርዓተ ትምህርት ምዕራፎችን (KG 1–12ኛ) ይመልከቱ ወይም PDF/ገጽ በመጫን ማስታወሻ፣ ጥያቄ እና መልስ ያግኙ።',
    learnUploadBtn: 'የመጽሐፍ ምዕራፍ ጫን',
    learnChapterTitleLabel: 'የምዕራፍ / የትምህርት ርዕስ',
    learnUnitLabel: 'ምዕራፍ / ክፍል',
    learnTextbookFileLabel: 'የመጽሐፍ PDF ወይም ፎቶ (አማራጭ፣ እስከ 3 MB)',
    learnSummaryNotesLabel: 'የምዕራፉ ጽሑፍ / ማስታወሻ',
    learnSaveChapterBtn: 'ምዕራፉን አትም',
    learnUploadSuccess: 'የመጽሐፍ ምዕራፍ በተሳካ ሁኔታ ተጭኗል።',
    learnLibraryTitle: 'የመማሪያ መጻሕፍት ማውጫ',
    learnSearchPlaceholder: 'በምዕራፍ፣ ትምህርት ወይም ክፍል ይፈልጉ...',
    learnEmptyLibrary: 'በዚህ ማጣሪያ የተገኘ የተጫነ ምዕራፍ የለም።',
    learnEmptyHint: 'በቀኝ በኩል ክፍል እና ትምህርት በመምረጥ ወይም የመጽሐፍ ገጽ (እስከ 3 MB) በማያያዝ ከAI ቦቱ ጋር መማር ይችላሉ።',
    learnStudyWithBotBtn: 'ከAI ቦት ጋር አጥና',
    learnSelectedBadge: 'ለጥናት ተመርጧል',
    learnBotTitle: 'የAI ጥናት ቦት — ማስታወሻ፣ ጥያቄ እና መልስ',
    learnBotSubtitle: 'ማስታወሻ ለማውጣት፣ የልምምድ ጥያቄዎችን ለመስራት ወይም ዝርዝር መልስ ለማየት ከታች ይምረጡ።',
    learnTopicLabel: 'ርዕስ / የምዕራፍ ስም',
    learnLocalFileLabel: 'ፈጣን ጥናት PDF / የገጽ ፎቶ',
    learnPasteExcerptLabel: 'ጽሑፍ ወይም ጥያቄ ይለጥፉ',
    learnTabNotes: 'ማስታወሻ',
    learnTabQuestions: 'ጥያቄዎች',
    learnTabAnswers: 'መልሶች',
    learnTabQa: 'ጥያቄ ጠይቅ',
    learnQaPlaceholder: 'ስለ ምዕራፉ ወይም ስለ የቤት ሥራ ማንኛውንም ጥያቄ ይጠይቁ...',
    learnAnswersPlaceholder: 'የሚፈታ ጥያቄ ይለጥፉ (ወይም የጥያቄዎቹን መልስ ለማየት ባዶ ይተዉት)...',
    learnOptionalFocusPlaceholder: 'አማራጭ ትኩረት (ለምሳሌ ቃላዊ ሒሳብ ወይም ምሳሌዎች)...',
    learnGenerateNotesBtn: 'ማስታወሻ አዘጋጅ',
    learnGenerateQuestionsBtn: 'ጥያቄ አዘጋጅ',
    learnGenerateAnswersBtn: 'መልስ አሳይ',
    learnAskBtn: 'ቦቱን ጠይቅ',
    learnGenerating: 'የጥናት መመሪያ በማዘጋጀት ላይ...',
    learnShowAnswersForQuizBtn: 'ዝርዝር መልሶችን አሳይ',
    learnReadyTitle: 'ማንኛውንም የኢትዮጵያ ትምህርት ርዕስ ለማጥናት ዝግጁ',
    learnReadyHint: 'በግራ የተጫነ ምዕራፍ ይምረጡ ወይም ከላይ ክፍልና ርዕስ ጽፈው ማስታወሻ፣ ጥያቄ ወይም መልስ ይጫኑ።',
    learnPromptRequired: 'እባክዎ ለAI ጥናት ቦቱ ጥያቄ ያስገቡ።',
    learnSignInToUpload: 'ለAI ጥናት ቦት የመጽሐፍ PDF ወይም ፎቶ ለመጫን እባክዎ በGoogle ይግቡ።',
    learnSignInUploadBtn: 'ለመጫን ይግቡ',
    learnUploadsUsedLabel: 'ጭነቶች ጥቅም ላይ ውለዋል',
    learnUploadLimitReached: 'የመጫኛ ገደብ ተደርሷል (2 / 2 ጥቅም ላይ ውለዋል)። በአንድ አካውንት ከፍተኛው 2 ፋይሎች ብቻ ይፈቀዳሉ።',
    learnTabQuiz: 'ፈተና (Quiz)',
    learnGenerateQuizBtn: 'ፈተና ጀምር',
    learnSaveBookmarkBtn: 'ማስታወሻ አስቀምጥ',
    learnSavedBadge: 'ተቀምጧል',
    learnSavedHistoryTitle: 'የተቀመጡ ማስታወሻዎች እና ውጤቶች',
    learnNoSavedHistory: 'ማስታወሻዎችን እና የፈተና ውጤቶችን ለማስቀመጥ በGoogle ይግቡ።',
    learnSignInToSave: 'ማስታወሻ እና ውጤት ለማስቀመጥ በGoogle ይግቡ።',
    availabilityLabel: 'ሳምንታዊ ዝግጁነት',
    availabilityMorning: 'ጠዋት',
    availabilityAfternoon: 'ከሰዓት',
    availabilityEvening: 'ምሽት',
    requestTrialBtn: 'የሙከራ ትምህርት',
    trialRequestTitle: 'የሙከራ ክፍለ ጊዜ ጠይቅ',
    trialBadge: 'የሙከራ ክፍለ ጊዜ',
    trialSlotLabel: 'ተመራጭ የሙከራ ሰዓት',
    reviewsTitle: 'የወላጆች ግምገማ',
    leaveReviewTitle: 'መምህሩን ይገምግሙ',
    submitReviewBtn: 'ግምገማ ላክ',
    reviewSubmittedLabel: 'ግምገማ ተልኳል',
    noReviewsYet: 'ገና የወላጅ ግምገማ የለም።',
    attendanceTitle: 'የክፍለ ጊዜ መገኘትና እድገት መዝገብ',
    logSessionBtn: 'ክፍለ ጊዜ መዝግብ',
    confirmSessionBtn: 'አረጋግጥ',
    sessionConfirmedLabel: 'በወላጅ የተረጋገጠ',
    awaitingParentConfirm: 'የወላጅ ማረጋገጫ በመጠባበቅ ላይ',
    totalHoursLabel: 'ጠቅላላ የተመዘገቡ ሰዓታት',
    estimatedTuitionLabel: 'ግምታዊ ክፍያ',
    printReceiptBtn: 'ደረሰኝ እና ማጠቃለያ',
    receiptTitle: 'የክፍያ ደረሰኝ እና ወርሃዊ ማጠቃለያ',
    adminQuotasTab: 'ገደቦች እና ማንቂያዎች',
    resetInfoBotBtn: 'የመረጃ ቦት ዳግም አስጀምር',
    resetUploadQuotaBtn: 'የፋይል መጫኛ ዳግም አስጀምር',
    quotaResetSuccess: 'የተጠቃሚው ገደብ በተሳካ ሁኔታ ተነስቷል።',
    unreadMessagesAlert: 'ያልተነበቡ መልዕክቶች አሉ።',
    pendingAdminAlert: 'ማጽደቅ የሚጠብቁ ጥያቄዎች አሉ።',
    approvedMatchAlert: 'የጸደቁ ስምምነቶችዎ በስምምነቶች ገጽ ላይ ዝግጁ ናቸው።',
    examHubTab: 'ብሔራዊ ፈተና',
    examHubTitle: 'የ8ኛ እና 12ኛ ክፍል ብሔራዊ ፈተና ዝግጅት',
    homeworkHintTab: 'ፍንጮች',
    homeworkHintBtn: 'በደረጃ ፍንጭ አግኝ',
    readAloudBtn: 'በድምጽ አንብብ',
    stopReadingBtn: 'ድምጽ አቁም',
    weeklyReportBtn: 'ሳምንታዊ ሪፖርት',
    weeklyReportTitle: 'ሳምንታዊ የወላጅ እድገት ሪፖርት ካርድ',
    paymentRefTitle: 'የከሲስተም ውጭ ክፍያ ማረጋገጫ ቁጥር',
    paymentMethodLabel: 'የክፍያ መንገድ',
    paymentRefCodeLabel: 'የትራንዛክሽን / ማጣቀሻ ቁጥር',
    submitPaymentRefBtn: 'ማጣቀሻ ላክ',
    verifyPaymentBtn: 'ክፍያ አረጋግጥ',
    paymentVerifiedLabel: 'ክፍያ ተረጋግጧል',
    paymentSubmittedLabel: 'ማጣቀሻ ቀርቧል',
    promoCodeLabel: 'የሪፈራል / ቅናሽ ኮድ (አማራጭ)',
    promoApplyBtn: 'ተግብር',
    promoAppliedLabel: 'ቅናሽ ተተግብሯል',
    promoInvalidLabel: 'ኮዱ አይሰራም ወይም አልቋል',
    adminAnalyticsTab: 'ትንታኔ እና CSV',
    adminPromosTab: 'የቅናሽ ኮዶች',
    villageMapToggle: 'የሰፈር ካርታ',
    villageMapTitle: 'የመምህራን ስርጭት ካርታ በሰፈር',
    villageMapPrivacy: 'አጠቃላይ ሰፈር ብቻ ይታያል — የግል ቤት አድራሻ በፍጹም አይታይም።',
    exportCsvBtn: 'CSV አውርድ',
    studyStreakLabel: 'ተከታታይ ቀናት',
    weeklyGoalLabel: 'ሳምንታዊ የጥናት ግብ',
    flashcardsTab: 'ፍላሽ ካርዶች',
    flashcardsBtn: 'ፍላሽ ካርድ ፍጠር',
    lessonPlanTab: 'የትምህርት እቅድ',
    lessonPlanBtn: 'የትምህርት እቅድ ፍጠር',
    glossaryHubTab: 'ቁልፍ ቃላት',
    masteryHeatmapTitle: 'የትምህርት ብቃት ካርታ',
    timerWidgetTitle: 'የጥናት ሰዓት መቁጠሪያ',
    useInSessionLogBtn: 'ወደ ክፍለ-ጊዜ መዝገብ አስገባ',
    compareTutorsBtn: 'አወዳድር',
    compareTutorsTitle: 'አስጠኚዎችን ጎን ለጎን አወዳድር',
    compareClearBtn: 'ምርጫ አጽዳ',
    digitalBadgeBtn: 'የተረጋገጠ ካርድ',
    digitalBadgeTitle: 'የተረጋገጠ አስጠኚ ካርድ',
  },

  om: {
    brandName: 'Birhan Tutors',
    navBrowse: 'Galmee',
    navParentApply: 'Gaaffii Maatii',
    navTutorApply: 'Iyyannoo Barsiisaa',
    navAgreements: 'Waliigaltee',
    navMessages: 'Ergaa',
    navLearnOnline: 'Online Baradhu',
    navAdmin: 'Mirkaneessa Hoggansaa',
    signIn: 'Seeni',
    signOut: 'Bahi',
    heroTitle: 'Barsiisota manaa mirkanaa’oo ganda keessanii.',
    heroSubtitle: 'KG 1–G12 · Waraqaa Eenyummaa fi CV mirkanaa’e · Hoggansaan kan mirkanaa’u',
    heroPrimaryCta: 'Akka Maatiitti Iyyadhu',
    heroSecondaryCta: 'Akka Barsiisaatti Iyyadhu',
    backToHome: 'Gara Fuula Duraatti Deebi’i',
    ctaBannerTitle: 'Wal qunnamuuf qophiidhaa?',
    ctaBannerSubtitle: 'Barnoota manaa mirkanaa’aa KG 1–G12.',
    heroPolicyNote: 'Kaffaltiin sirnaan alaa qofa — erga waliigalteen mirkanaa’ee booda.',
    featuredShowcaseTitle: 'Fakkeenya Hawaasaa',
    sampleTutorLabel: 'Barsiisaa Mirkanaa’e',
    sampleStudentLabel: 'Barataa KG 1',
    babyStudentTag: 'Daa’ima · KG 1',
    howItWorksTitle: 'Akkaataa Hojii',
    step1Title: 'Fedhii Galchi',
    step1Desc: 'Kutaa, ganda fi Waraqaa Eenyummaa galchi.',
    step2Title: 'Barsiisaan Iyyata',
    step2Desc: 'Gosa barumsaa, CV fi ID ergi.',
    step3Title: 'Mirkaneessa ID',
    step3Desc: 'Hoggansi gama lamaan mirkaneessa.',
    step4Title: 'Barnoota Jalqabi',
    step4Desc: 'Kaffaltiin sirnaan alatti raawwatama.',
    directoryTitle: 'Galmee',
    directorySubtitle: 'Barsiisotaa fi gaaffii maatii KG 1–G12 ilaali.',
    tabTutors: 'Barsiisota Qophaa’oo',
    tabParents: 'Gaaffiiwwan Maatii',
    filterAllGrades: 'Kutaalee Hunda (KG 1–G12)',
    filterVillagePlaceholder: 'Gandaan barbaadi (fkn. Jemo, Ayertena, Kara, Garment, Furi)',
    filterSubjectAll: 'Gosa Barumsaa Hunda',
    filterMaxRate: 'Guddaa ETB/sa’aatii',
    perHour: 'ETB / sa’aatii',
    etb: 'ETB',
    verifiedId: 'Waraqaan Eenyummaa Galmeeffameera',
    verifiedCv: 'CV Galmeeffameera',
    pendingVerification: 'Mirkaneessa Hoggansaa Eegaa Jira',
    proposeMatch: 'Walitti Dhufeenya Gaafadhu',
    viewDetails: 'Bal’ina Ilaali',
    parentFormTitle: 'Fedhii Barsiisaa Maatii Galchi',
    parentFormSubtitle: 'Waraqaa Eenyummaa Biyyaalessaa ol kaa’uun dirqama. Daa’ima (KG 1) hanga G12tti ni deeggara.',
    tutorFormTitle: 'Unka Iyyannoo Barsiisaa',
    tutorFormSubtitle: 'Kutaalee, gandoota fi kaffaltii sa’aatii filadhu. CV fi Waraqaa Eenyummaa ol kaa’uun dirqama.',
    parentFirstNameLabel: 'Maqaa Maatii / Guddistuu',
    studentNameLabel: 'Maqaa Barataa (ykn Daa’imaa)',
    isBabyLabel: 'Daa’ima / Barataa Jalqabaa (KG 1)',
    gradeLevelLabel: 'Sadarkaa Kutaa Barataa (KG 1–G12)',
    gradesTaughtLabel: 'Kutaalee Barsiistu (KG 1–G12)',
    subjectsLabel: 'Gosoota Barumsaa',
    villageLabel: 'Ganda / Naannoo Jireenyaa',
    villagesCoveredLabel: 'Gandoota Deemtee Barsiisuu Dandeessu',
    cityLabel: 'Magaalaa',
    hourlyMinLabel: 'Kaffaltii Sa’aatii Xiqqaa (ETB)',
    hourlyMaxLabel: 'Kaffaltii Sa’aatii Guddaa (ETB)',
    scheduleLabel: 'Guyyaa fi Sa’aatii Filatamaa',
    notesLabel: 'Kaayyoo Barumsaa fi Yaada',
    tutorFullNameLabel: 'Maqaa Guutuu Barsiisaa',
    tutorBioLabel: 'Muuxannoo Barsiisummaa',
    experienceYearsLabel: 'Waggaa Muuxannoo',
    educationLabel: 'Sadarkaa Barnootaa',
    languagesSpokenLabel: 'Afaanota Dubbachuu Dandeessu (hanga 6)',
    phoneLabel: 'Lakkoofsa Bilbilaa (Icciitii — Hoggansaaf Qofa)',
    emailLabel: 'Imeelii (Icciitii)',
    exactAddressLabel: 'Teessoo Manaa / Qabalee (Icciitii)',
    nationalIdNumberLabel: 'Lakkoofsa Waraqaa Eenyummaa Biyyaalessaa',
    nationalIdUploadLabel: 'Waraqaa Eenyummaa Ol Kaa’i (Dirqama)',
    nationalIdRequiredHint: 'Suuraa qulqulluu ykn PDF Waraqaa Eenyummaa Fayda/Qabalee (hanga 3 MB).',
    cvUploadLabel: 'CV Barsiisaa Ol Kaa’i (Dirqama)',
    cvRequiredHint: 'PDF, DOC, DOCX ykn suuraa CV keetii (hanga 3 MB).',
    studentPhotoLabel: 'Suuraa Barataa (Filannoo — fkn. Daa’ima)',
    submitParentBtn: 'Gaaffii Maatii fi Waraqaa Eenyummaa Ergi',
    submitTutorBtn: 'Iyyannoo Barsiisaa, CV fi ID Ergi',
    submitting: 'Ol kaa’aa jira...',
    signInRequiredBanner: 'Iyyannoo galchuuf, Waraqaa Eenyummaa/CV ol kaa’uuf ykn walitti dhufeenya gaafachuuf Google’n seeni.',
    noPaymentNote: 'Qajeelfama Kaffaltii: Birhan Tutors kaffaltii marsariitii hin qabu. Erga Endalamaw waliigaltee mirkaneessee booda kaffaltiin gama lamaanii sirnaan alatti raawwatama.',
    agreementsTitle: 'Iyyannoowwanii fi Waliigalteewwan Koo',
    agreementsSubtitle: 'Haala mirkaneessa Waraqaa Eenyummaa fi waliigalteewwanii hordofi.',
    adminTitle: 'Wiirtuu Mirkaneessa Hoggansaa',
    adminSubtitle: 'Endalamaw Yemataw tiin kan hogganamu. Gama lamaanuu Waraqaa Eenyummaa yoo hin galchin waliigalteen hin mirkanaa’u.',
    adminOnlyNotice: 'Akkaawuntii hoggansaa mirkanaa’eef qofa. Ragaa ilaaluu fi waliigaltee mirkaneessuuf akkaawuntii hoggansaan seeni.',
    approveBtn: 'Waliigaltee Mirkaneessi',
    rejectBtn: 'Kuffisi',
    inspectDocsBtn: 'ID fi CV Ilaali',
    bothIdsRequiredWarning: 'Mirkaneessi cufameera: Waraqaan Eenyummaa Maatii fi Barsiisaa (+ CV) galuu qabu.',
    parentFeeLabel: 'Kaffaltii Maatii (Sirnaan Ala - ETB)',
    tutorFeeLabel: 'Kaffaltii Barsiisaa (Sirnaan Ala - ETB)',
    markPaidOffline: 'Sirnaan Ala Kaffalameera',
    paidOffline: 'Sirnaan Ala Kaffalame',
    unpaidOffline: 'Kaffaltii Eegaa Jira',
    receiptNoteLabel: 'Yaada Nagahee Sirnaan Alaa',
    saveLedgerBtn: 'Galmee Kaffaltii Olkaa’i',
    printAgreementBtn: 'Waliigaltee Maxxansi',
    footerCredit: 'Birhan Tutors · Endalamaw Yemataw tiin kan qophaa’e · 2026',
    footerOfflinePolicy: 'Afaanota: English · አማርኛ · Afaan Oromoo · ትግርኛ · Kaffaltii sirnaan alaa qofa',
    emptyStateTutors: 'Barsiisaan ulaagaa kanaan walsimu hin argamne.',
    emptyStateParents: 'Gaaffiin maatii ulaagaa kanaan walsimu hin argamne.',
    emptyStateMatches: 'Waliigalteen ammaaf hin jiru.',
    statusPendingReview: 'Sakatta’iinsa ID Eegaa Jira',
    statusOpen: 'Banaa',
    statusApproved: 'Mirkanaa’eera',
    statusMatched: 'Walitti Qabameera',
    statusPendingAdmin: 'Mirkaneessa Hoggansaa Eegaa Jira',
    statusRejected: 'Haqameera',
    statusCompleted: 'Xumurameera',
    chatTitle: 'Ergaalee Hoggansaa Waliin',
    chatSubtitle: 'Marii kallattii Endalamaw (Admin) waliin. Maatii fi barsiisaan kallattiin walitti ergaa erguu hin danda’an.',
    chatOpenBtn: 'Hoggansa Qunnami',
    chatCoordinatorSupportTitle: 'Deeggarsa Hoggansaa (Admin)',
    chatCoordinatorSupportSub: 'Endalamaw Yemataw waliin kallattiin haasa’i',
    chatDirectSupportBadge: 'Deeggarsa Hoggansaa Kallattii',
    chatPolicyBanner: 'Hoggansa waliin qofa: Maatii fi barsiisaan walitti ergaa erguu hin danda’an. Ergaa gara hoggansaatti ergite haquu dandeessa.',
    chatDeleteMsgBtn: 'Haqi',
    chatConfirmDeleteBtn: 'Mirkaneessi',
    chatCancelBtn: 'Dhiisi',
    chatInputPlaceholder: 'Gara hoggansaatti ergaa barreessi...',
    chatSendBtn: 'Ergi',
    chatEmptyMessages: 'Ergaan ammaaf hin jiru. Jalqabuuf nagaa gaafadhu.',
    chatNoRooms: 'Hoggansaaf ergaa erguuf Google’n seeni.',
    chatRoleAdmin: 'Hoggansa Admin',
    chatRoleParent: 'Maatii',
    chatRoleTutor: 'Barsiisaa',
    savedShortlistBtn: 'Kan Filataman',
    saveItemTooltip: 'Ol kaa’i',
    sortRecommended: 'Tartiiba: Filatamaa',
    sortLowestRate: 'Tartiiba: Gatii Xiqqaa',
    sortMostExperience: 'Tartiiba: Muuxannoo Guddaa',
    bandAll: 'Kutaalee Hunda',
    plannerBadge: 'Karoora Bajataa',
    plannerTitle: 'Bajata Barnoota Manaa Karoorsi',
    plannerSubtitle: 'Wal qunnamuun dura tilmaama baasii ji’aa ilaali. Kaffaltiin mirkaneessa ID booda sirnaan alatti raawwatama.',
    plannerGradeBandLabel: 'Sadarkaa Kutaa Barataa',
    plannerHourlyRateLabel: 'Gatii Sa’aatii Tilmaamame (ETB/sa’aatii)',
    plannerDaysLabel: 'Torbanitti Guyyoota',
    plannerHoursLabel: 'Sa’aatii Tokkoo',
    plannerMonthlySessions: 'Ji’atti Yeroo',
    plannerWeeklyHours: 'Sa’aatii Torbanii',
    plannerEstimatedMonthly: 'Tilmaama Baasii Ji’aa',
    plannerOfflineNote: 'Kaffaltiin marsariitii hin jiru — erga Endalamaw mirkaneessee booda sirnaan alatti raawwatama.',
    downloadIdBtn: 'ID Buusi',
    downloadCvBtn: 'CV Buusi',
    maxFileSizeBadge: 'Daangaa buufannaa: 3 MB',
    tutorPhotoLabel: 'Suuraa Piroofaayilii Barsiisaa (Filannoo)',
    tutorPhotoHint: 'Suuraa ifaa kaardii galmee keessan irratti mul’atu ol kaa’aa (JPG, PNG, WEBP hanga 3 MB).',
    removePhotoBtn: 'Suuraa Haqi',
    assistantTriggerBtn: 'Birhan Gaafadhu',
    assistantTitle: 'Ask Birhan · Birhan Gaafadhu',
    assistantWelcome: 'Waa’ee barsiisota jiranii, gosa barumsaa, kutaa (KG 1–G12), gatii sa’aatii fi gaaffii maatii Birhan gaafadhaa.',
    assistantPlaceholder: 'Waa’ee barsiisotaa ykn maatii Birhan gaafadhu...',
    assistantThinking: 'Birhan sakatta’aa jira...',
    assistantPrompt1: 'Barsiisonni Jemo ykn Bole keessa jiran eenyufa’i?',
    assistantPrompt2: 'Gaaffiin maatii fi bajanni amma banaa ta’e maali?',
    assistantPrompt3: 'Barsiisonni Herrega ykn KG 1–3 barsiisan eenyufa’i?',
    assistantSignInRequired: 'Ask Birhan fayyadamuuf Google’n seenaa (akkaawuntii tokkotti gaaffii 1 qofa).',
    assistantSignInBtn: 'Gaafachuuf Seeni',
    assistantQuestionsUsedLabel: 'gaaffiin fayyadamameera',
    assistantLimitReached: 'Gaaffii 1 Ask Birhan waliin siif eeyyamame fayyadamteetta. Deeggarsa dabalataaf 0948039021 irratti bilbilaa ykn Telegram qunnamaa.',
    installAppBtn: 'Appii Buufadhu',
    installModalTitle: 'Birhan Tutors Akka Appiitti Fe’i',
    installIosStep1: 'Mallattoo Share jala Safari irra jiru tuqi',
    installIosStep2: 'Gadi bu’iitii "Add to Home Screen" tuqi',
    installIosStep3: 'Meeshaa kee irratti fe’uuf "Add" tuqi',
    installBrowserHint: 'Fuula kana kallattiin Chrome, Edge ykn Android browser keessatti banii menu irraa "Install app" / "Add to Home screen" filadhu.',
    installGotItBtn: 'Hubadheera',
    offlineBanner: 'Intarneetiin hin jiru — odeeffannoo kuufame agarsiisaa jira',
    editBioBtn: 'Ibsa Gulaali',
    saveBioBtn: 'Ibsa Olkaa’i',
    bioUpdatedMsg: 'Ibsi barsiisaa milkaa’inaan haaromfameera.',
    bioLengthError: 'Ibsi qubeewwan 10 hanga 800 gidduu ta’uu qaba.',
    learnTitle: 'Online Baradhu — Kitaabota Itoophiyaa & Bootii Qo’annoo AI',
    learnSubtitle: 'Boqonnaalee kitaaba barnootaa Itoophiyaa (KG 1–G12) ilaali ykn PDF/suuraa ol kaa’uun Yaadannoo, Gaaffilee fi Deebii argadhu.',
    learnUploadBtn: 'Boqonnaa Kitaabaa Ol Kaa’i',
    learnChapterTitleLabel: 'Mata Duree Boqonnaa',
    learnUnitLabel: 'Boqonnaa / Kutaa',
    learnTextbookFileLabel: 'PDF ykn Suuraa Fuula Kitaabaa (Filannoo, hanga 3 MB)',
    learnSummaryNotesLabel: 'Barreeffama Boqonnaa / Yaadannoo',
    learnSaveChapterBtn: 'Boqonnaa Maxxansi',
    learnUploadSuccess: 'Boqonnaan kitaabaa Online Baradhu irratti maxxanfameera.',
    learnLibraryTitle: 'Kuusaa Kitaabota Itoophiyaa',
    learnSearchPlaceholder: 'Boqonnaa, gosa barumsaa ykn kutaa barbaadi...',
    learnEmptyLibrary: 'Boqonnaan ulaagaa kanaan walsimu ammaaf hin jiru.',
    learnEmptyHint: 'Gama mirgaatiin Kutaa fi Gosa barumsaa filadhu ykn fuula kitaabaa (hanga 3 MB) itti hidhiitii AI Bootii waliin qo’adhu.',
    learnStudyWithBotBtn: 'AI Bootiin Qo’adhu',
    learnSelectedBadge: 'Qo’annoof Filatame',
    learnBotTitle: 'AI Bootii Qo’annoo — Yaadannoo, Gaaffilee & Deebii',
    learnBotSubtitle: 'Yaadannoo qopheessuuf, gaaffilee shaakaluuf ykn deebii tarkaanfii-tarkaanfiin ilaaluuf filadhu.',
    learnTopicLabel: 'Mata Duree',
    learnLocalFileLabel: 'PDF / Suuraa Fuula Kitaabaa Yeroodhaaf',
    learnPasteExcerptLabel: 'Yaadannoo ykn Gaaffii Galchi',
    learnTabNotes: 'Yaadannoo',
    learnTabQuestions: 'Gaaffilee',
    learnTabAnswers: 'Deebii',
    learnTabQa: 'Bootii Gaafadhu',
    learnQaPlaceholder: 'Waa’ee boqonnaa kanaa gaaffii barbaadde gaafadhu...',
    learnAnswersPlaceholder: 'Gaaffii furamu galchi (ykn deebii gaaffilee argachuuf duwwaa dhiisi)...',
    learnOptionalFocusPlaceholder: 'Xiyyeeffannoo dabalataa (filannoo)...',
    learnGenerateNotesBtn: 'Yaadannoo Uumi',
    learnGenerateQuestionsBtn: 'Gaaffilee Uumi',
    learnGenerateAnswersBtn: 'Deebii Argadhu',
    learnAskBtn: 'AI Bootii Gaafadhu',
    learnGenerating: 'Qajeelfama qo’annoo qopheessaa jira...',
    learnShowAnswersForQuizBtn: 'Deebii Guutuu Agarsiisi',
    learnReadyTitle: 'Mata duree sirna barnootaa Itoophiyaa kamuu qo’achuuf qophii',
    learnReadyHint: 'Gama bitaatiin boqonnaa filadhu ykn olitti kutaa fi mata duree barreessiitii Yaadannoo, Gaaffilee ykn Deebii tuqi.',
    learnPromptRequired: 'Mee AI Bootii Qo’annoof gaaffii galchi.',
    learnSignInToUpload: 'PDF ykn suuraa kitaabaa gara AI Bootii Qo’annootti ol kaa’uuf Google’n seenaa.',
    learnSignInUploadBtn: 'Ol Kaa’uuf Seeni',
    learnUploadsUsedLabel: 'ol kaa’ameera',
    learnUploadLimitReached: 'Daangaan ol kaa’uu guutameera (2 / 2 fayyadamameera). Akkaawuntii tokkotti faayiloota 2 qofatu eeyyamama.',
    learnTabQuiz: 'Quiz',
    learnGenerateQuizBtn: 'Quiz Jalqabi',
    learnSaveBookmarkBtn: 'Yaadannoo Olkaa’i',
    learnSavedBadge: 'Olkaa’ameera',
    learnSavedHistoryTitle: 'Yaadannoo fi Bu’aa Quiz',
    learnNoSavedHistory: 'Yaadannoo fi qabxii quiz olkaa’uuf Google’n seeni.',
    learnSignInToSave: 'Olkaa’uuf Google’n seeni.',
    availabilityLabel: 'Yeroo Torbanii Qophaa’aa',
    availabilityMorning: 'Ganama',
    availabilityAfternoon: 'Waaree booda',
    availabilityEvening: 'Galgala',
    requestTrialBtn: 'Yaalii Gaafadhu',
    trialRequestTitle: 'Barnoota Yaalii Gaafadhu',
    trialBadge: 'Yaalii',
    trialSlotLabel: 'Yeroo Yaalii Filatamaa',
    reviewsTitle: 'Yaada Maatii',
    leaveReviewTitle: 'Barsiisaa Madaali',
    submitReviewBtn: 'Yaada Ergi',
    reviewSubmittedLabel: 'Yaadni ergameera',
    noReviewsYet: 'Yaadni maatii ammaaf hin jiru.',
    attendanceTitle: 'Galmee Argamaa fi Guddinaa',
    logSessionBtn: 'Sa’aatii Galmeessi',
    confirmSessionBtn: 'Mirkaneessi',
    sessionConfirmedLabel: 'Maatiin mirkaneesseera',
    awaitingParentConfirm: 'Mirkaneessa maatii eegaa jira',
    totalHoursLabel: 'Sa’aatii Waliigalaa',
    estimatedTuitionLabel: 'Kaffaltii Tilmaamame',
    printReceiptBtn: 'Nagahee fi Cuunfaa',
    receiptTitle: 'Nagahee Kaffaltii fi Cuunfaa Ji’aa',
    adminQuotasTab: 'Daangaa fi Akeekkachiisa',
    resetInfoBotBtn: 'Ask Birhan Haaresi',
    resetUploadQuotaBtn: 'Olkaa’uu Haaresi',
    quotaResetSuccess: 'Daangaan fayyadamaa haareffameera.',
    unreadMessagesAlert: 'ergaan hin dubbifamne jira.',
    pendingAdminAlert: 'gaaffiin mirkaneessa eegu jira.',
    approvedMatchAlert: 'Waliigalteen kee mirkanaa’eera.',
    examHubTab: 'Qormaata',
    examHubTitle: 'Qophii Qormaata Biyyaalessaa Kutaa 8 fi 12',
    homeworkHintTab: 'Qajeelfama',
    homeworkHintBtn: 'Qajeelfama Tartiibaa Argadhu',
    readAloudBtn: 'Sagaleedhaan Dubbisi',
    stopReadingBtn: 'Sagalee Dhaabi',
    weeklyReportBtn: 'Gabaasa Torbanii',
    weeklyReportTitle: 'Kaardii Gabaasa Guddina Maatii Torbanii',
    paymentRefTitle: 'Lakkoofsa Mirkaneessa Kaffaltii',
    paymentMethodLabel: 'Mala Kaffaltii',
    paymentRefCodeLabel: 'Lakkoofsa Baankii / Ref',
    submitPaymentRefBtn: 'Lakkoofsa Ergi',
    verifyPaymentBtn: 'Kaffaltii Mirkaneessi',
    paymentVerifiedLabel: 'Kaffaltiin Mirkanaa’eera',
    paymentSubmittedLabel: 'Lakkoofsi Ergameera',
    promoCodeLabel: 'Koodii Hir’inaa (Dirqama Miti)',
    promoApplyBtn: 'Hojiirra Oolchi',
    promoAppliedLabel: 'Hir’inni godhameera',
    promoInvalidLabel: 'Koodiin hin hojjetu',
    adminAnalyticsTab: 'Xiinxala fi CSV',
    adminPromosTab: 'Koodii Hir’inaa',
    villageMapToggle: 'Kaartaa Gandaa',
    villageMapTitle: 'Kaartaa Barsiisotaa Gandaan',
    villageMapPrivacy: 'Naannoo ganda qofa — teessoon manaa dhuunfaa hin mul’atu.',
    exportCsvBtn: 'CSV Buusi',
    studyStreakLabel: 'Guyyoota Walitti Fufan',
    weeklyGoalLabel: 'Galma Torbanii',
    flashcardsTab: 'Flashcards',
    flashcardsBtn: 'Flashcards Uumi',
    lessonPlanTab: 'Karoora Barnootaa',
    lessonPlanBtn: 'Karoora Barnootaa Qopheessi',
    glossaryHubTab: 'Jechoota Ijoo',
    masteryHeatmapTitle: 'Kaartaa Dandeettii',
    timerWidgetTitle: 'Sa’aatii Qorannoo',
    useInSessionLogBtn: 'Galmee Keessatti Fayyadami',
    compareTutorsBtn: 'Walbira Qabi',
    compareTutorsTitle: 'Barsiisota Walbira Qabi',
    compareClearBtn: 'Filannoo Haqi',
    digitalBadgeBtn: 'Kaardii Mirkaneeffame',
    digitalBadgeTitle: 'Kaardii Barsiisaa Mirkaneeffame',
  },

  ti: {
    brandName: 'ብርሃን ቲውተርስ',
    navBrowse: 'ዝርዝር',
    navParentApply: 'ጠለብ ወላዲ',
    navTutorApply: 'ምምልካት መምህር',
    navAgreements: 'ስምምዓት',
    navMessages: 'መልእኽቲ',
    navLearnOnline: 'ብኦንላይን ተምሃር',
    navAdmin: 'ምጽዳቕ ኣመሓዳሪ',
    signIn: 'እቶ',
    signOut: 'ውጻእ',
    heroTitle: 'ብመንነት ዝተረጋገጹ መምህራን ገዛ ኣብ ከባቢኹም።',
    heroSubtitle: 'KG 1–G12 · ሃገራዊ መንነትን ሲቪን ዝተረጋገጸ · ብኣመሓዳሪ ዝጸደቐ',
    heroPrimaryCta: 'ከም ወላዲ ኣመልክት',
    heroSecondaryCta: 'ከም መምህር ኣመልክት',
    backToHome: 'ናብ መበገሲ ገጽ ተመለስ',
    ctaBannerTitle: 'ንምርኻብ ድሉዋት ዲኹም?',
    ctaBannerSubtitle: 'ካብ KG 1–G12 ዝተረጋገጸ ትምህርቲ ገዛ።',
    heroPolicyNote: 'ክፍሊት ካብ ሲስተም ወጻኢ ጥራይ — ስምምዕ ምስ ጸደቐ።',
    featuredShowcaseTitle: 'ናሙና ማሕበረሰብ',
    sampleTutorLabel: 'ዝተረጋገጸ መምህር',
    sampleStudentLabel: 'ተምሃራይ KG 1',
    babyStudentTag: 'ህጻን · KG 1',
    howItWorksTitle: 'ከመይ ይሰርሕ',
    step1Title: 'ጠለብ ኣእቱ',
    step1Desc: 'ክፍሊ፣ ሰፈርን መንነትን ኣእቱ።',
    step2Title: 'መምህር የመልክት',
    step2Desc: 'ትምህርቲ፣ CVን መንነትን ስደድ።',
    step3Title: 'ምርግጋጽ መንነት',
    step3Desc: 'ኣመሓዳሪ ንክልቲኦም የረጋግጽ።',
    step4Title: 'ትምህርቲ ጀምር',
    step4Desc: 'ክፍሊት ካብ ሲስተም ወጻኢ ይፍጸም።',
    directoryTitle: 'ዝርዝር',
    directorySubtitle: 'ዝተረጋገጹ መምህራንን ጠለባት ወለድን KG 1–G12 ርአ።',
    tabTutors: 'ድሉዋት መምህራን',
    tabParents: 'ጠለባት ወለዲ',
    filterAllGrades: 'ኩሎም ክፍልታት (KG 1–G12)',
    filterVillagePlaceholder: 'ብሰፈር ድለይ (ንኣብነት ጀሞ፣ ኣየር ጤና፣ ካራ፣ ጋርመንት፣ ፉሪ)',
    filterSubjectAll: 'ኩሎም ትምህርታት',
    filterMaxRate: 'ዝለዓለ ETB/ሰዓት',
    perHour: 'ETB / ሰዓት',
    etb: 'ETB',
    verifiedId: 'ሃገራዊ መንነት ቀሪቡ',
    verifiedCv: 'CV ቀሪቡ',
    pendingVerification: 'ምጽዳቕ መንነት ይጽበ ኣሎ',
    proposeMatch: 'ምትእስሳር ሕተት',
    viewDetails: 'ዝርዝር ርአ',
    parentFormTitle: 'ጠለብ መምህር ወላዲ ኣእቱ',
    parentFormSubtitle: 'ሃገራዊ መንነት ምጽዓን ግዴታ እዩ። ካብ ህጻን (KG 1) ክሳብ G12 ይድግፍ።',
    tutorFormTitle: 'ቅጥዒ ምምልካት መምህር',
    tutorFormSubtitle: 'ክፍልታት፣ ሰፈራትን ክፍሊት ሰዓትን ምረጹ። CVን ሃገራዊ መንነትን ግዴታ እዮም።',
    parentFirstNameLabel: 'ስም ወላዲ / ኣላዪ',
    studentNameLabel: 'ስም ተምሃራይ (ወይ ህጻን)',
    isBabyLabel: 'ህጻን / ቅድመ-ትምህርቲ ተምሃራይ (KG 1)',
    gradeLevelLabel: 'ክፍሊ ተምሃራይ (KG 1–G12)',
    gradesTaughtLabel: 'ዝምህሩሎም ክፍልታት (KG 1–G12)',
    subjectsLabel: 'ዓይነታት ትምህርቲ',
    villageLabel: 'ዝነብሩሉ ሰፈር / ገዛውቲ',
    villagesCoveredLabel: 'ክትከዱሎም እትኽእሉ ሰፈራት',
    cityLabel: 'ከተማ',
    hourlyMinLabel: 'ዝተሓተ ክፍሊት ሰዓት (ETB)',
    hourlyMaxLabel: 'ዝለዓለ ክፍሊት ሰዓት (ETB)',
    scheduleLabel: 'ዝድለ መዓልታትን ሰዓትን',
    notesLabel: 'ዕላማ ትምህርትን ተወሳኺ ሓሳብን',
    tutorFullNameLabel: 'ምሉእ ስም መምህር',
    tutorBioLabel: 'ልምዲ ምምሃርን መግለጽን',
    experienceYearsLabel: 'ዓመታት ልምዲ',
    educationLabel: 'ደረጃ ትምህርቲ',
    languagesSpokenLabel: 'ክትዛረብሎም እትኽእል ቋንቋታት (ክሳብ 6)',
    phoneLabel: 'ቁጽሪ ስልኪ (ምስጢራዊ — ንኣመሓዳሪ ጥራይ)',
    emailLabel: 'ኢሜይል (ምስጢራዊ)',
    exactAddressLabel: 'ኣድራሻ ገዛ / ቀበሌ (ምስጢራዊ)',
    nationalIdNumberLabel: 'ቁጽሪ ሃገራዊ / ቀበሌ መንነት',
    nationalIdUploadLabel: 'ሃገራዊ መንነት ጽዓን (ግዴታ)',
    nationalIdRequiredHint: 'ንጹር ስእሊ ወይ PDF ሃገራዊ/ፋይዳ/ቀበሌ መንነት (ክሳብ 3 MB)።',
    cvUploadLabel: 'CV መምህር ጽዓን (ግዴታ)',
    cvRequiredHint: 'PDF, DOC, DOCX ወይ ስእሊ CVኹም (ክሳብ 3 MB)።',
    studentPhotoLabel: 'ስእሊ ተምሃራይ (ኣማራጺ — ንኣብነት ህጻን)',
    submitParentBtn: 'ጠለብ ወላድን ሃገራዊ መንነትን ስደድ',
    submitTutorBtn: 'ምምልካት፣ CVን መንነትን ስደድ',
    submitting: 'ይጽዓን ኣሎ...',
    signInRequiredBanner: 'ምምልካት ንምእታው፣ መንነት/CV ንምጽዓን ወይ ምትእስሳር ንምሕታት በጃኹም ብGoogle እተዉ።',
    noPaymentNote: 'መምርሒ ክፍሊት: ብርሃን ቲውተርስ ናይ ኦንላይን ክፍሊት የብሉን። እንዳላማው ስምምዕ ምስ ኣጽደቐ ክፍሊት ክልቲኦም ወገናት ካብ ሲስተም ወጻኢ ይፍጸም።',
    agreementsTitle: 'ምምልካታተይን ስምምዓትን',
    agreementsSubtitle: 'ምርግጋጽ ሃገራዊ መንነትን ኩነታት ስምምዓትን ተኸታተሉ።',
    adminTitle: 'ማእከል ምጽዳቕ ኣመሓዳሪ',
    adminSubtitle: 'ብእንዳላማው የማታው ዝመሓደር። ክልቲኦም ወገናት ሃገራዊ መንነት እንተዘይኣእትዮም ስምምዕ ኣይጸድቕን።',
    adminOnlyNotice: 'ንዝተፈቐደ ናይ ኣመሓዳሪ ኣካውንት ጥራይ። ሰነዳት ንምርኣይን ስምምዓት ንምጽዳቕን ብናይ ኣመሓዳሪ Google እተዉ።',
    approveBtn: 'ስምምዕ ኣጽድቕ',
    rejectBtn: 'ንጸግ',
    inspectDocsBtn: 'መንነትን CVን ርአ',
    bothIdsRequiredWarning: 'ምጽዳቕ ተዓጽዩ: ናይ ወላድን መምህርን ሃገራዊ መንነት (+ CV) ክኣቱ ኣለዎ።',
    parentFeeLabel: 'ክፍሊት ወላዲ (ካብ ሲስተም ወጻኢ - ETB)',
    tutorFeeLabel: 'ክፍሊት መምህር (ካብ ሲስተም ወጻኢ - ETB)',
    markPaidOffline: 'ካብ ሲስተም ወጻኢ ተኸፊሉ',
    paidOffline: 'ካብ ሲስተም ወጻኢ ተኸፊሉ',
    unpaidOffline: 'ክፍሊት ይጽበ ኣሎ',
    receiptNoteLabel: 'መዘከርታ ክፍሊት / ቅብሊት',
    saveLedgerBtn: 'መዝገብ ክፍሊት ዓቅብ',
    printAgreementBtn: 'ስምምዕ ሕተም',
    footerCredit: 'ብርሃን ቲውተርስ · ብእንዳላማው የማታው ዝተዳለወ · 2026',
    footerOfflinePolicy: 'ቋንቋታት: English · አማርኛ · Afaan Oromoo · ትግርኛ · ክፍሊት ካብ ሲስተም ወጻኢ ጥራይ',
    emptyStateTutors: 'ብዝተመርጸ መመዘኒ ዝተረኽበ መምህር የለን።',
    emptyStateParents: 'ብዝተመርጸ መመዘኒ ዝተረኽበ ጠለብ ወላዲ የለን።',
    emptyStateMatches: 'ገና ዝተሓተተ ስምምዕ የለን።',
    statusPendingReview: 'ምርመራ መንነት ይጽበ',
    statusOpen: 'ክፉት ጠለብ',
    statusApproved: 'ጸዲቑ',
    statusMatched: 'ተኣሳሲሩ',
    statusPendingAdmin: 'ምጽዳቕ ኣመሓዳሪ ይጽበ',
    statusRejected: 'ተነጺጉ',
    statusCompleted: 'ተዛዚሙ',
    chatTitle: 'መልእኽቲ ምስ ኣመሓዳሪ',
    chatSubtitle: 'ቀጥታዊ 1-ን-1 ዝርርብ ምስ ኣመሓዳሪ እንዳላማው። ወለድን መምህራንን ንሓድሕዶም መልእኽቲ ክለኣኣኹ ኣይክእሉን።',
    chatOpenBtn: 'ንኣመሓዳሪ ጸሓፍ',
    chatCoordinatorSupportTitle: 'ደገፍ ኣመሓዳሪ (Admin)',
    chatCoordinatorSupportSub: 'ምስ እንዳላማው የማታው ቀጥታዊ ዝርርብ',
    chatDirectSupportBadge: 'ቀጥታዊ ደገፍ ኣመሓዳሪ',
    chatPolicyBanner: 'ምስ ኣመሓዳሪ ጥራይ፡ ወለድን መምህራንን ንሓድሕዶም መልእኽቲ ክለኣኣኹ ኣይክእሉን። ንኣመሓዳሪ ዝሰደድኩሞ መልእኽቲ ክትስርዙ ትኽእሉ ኢኹም።',
    chatDeleteMsgBtn: 'ሰርዝ',
    chatConfirmDeleteBtn: 'ኣረጋግጽ',
    chatCancelBtn: 'ተው',
    chatInputPlaceholder: 'ንኣመሓዳሪ መልእኽቲ ጽሓፍ...',
    chatSendBtn: 'ስደድ',
    chatEmptyMessages: 'ገና መልእኽቲ የለን። ንምጅማር ሰላም በል።',
    chatNoRooms: 'ንኣመሓዳሪ መልእኽቲ ንምስዳድ ብGoogle እተው።',
    chatRoleAdmin: 'ኣመሓዳሪ',
    chatRoleParent: 'ወላዲ',
    chatRoleTutor: 'መምህር',
    savedShortlistBtn: 'ዝተዓቀቡ',
    saveItemTooltip: 'ዓቅብ',
    sortRecommended: 'ኣቀማምጣ፡ ምሩጽ',
    sortLowestRate: 'ኣቀማምጣ፡ ዝተሓተ ክፍሊት',
    sortMostExperience: 'ኣቀማምጣ፡ ዝለዓለ ልምዲ',
    bandAll: 'ኩሎም ክፍልታት',
    plannerBadge: 'መደብ ባጀት',
    plannerTitle: 'ባጀት ትምህርቲ ገዛኹም መድቡ',
    plannerSubtitle: 'ቅድሚ ምርኻብኩም ወርሓዊ ግምት ክፍሊት ርኣዩ። ክፍሊት መንነት ምስ ጸደቐ ካብ ሲስተም ወጻኢ ይፍጸም።',
    plannerGradeBandLabel: 'ደረጃ ክፍሊ ተምሃራይ',
    plannerHourlyRateLabel: 'ግምታዊ ክፍሊት ሰዓት (ETB/ሰዓት)',
    plannerDaysLabel: 'ኣብ ሰሙን መዓልታት',
    plannerHoursLabel: 'ሰዓታት ኣብ ሓደ ክፍለ ግዜ',
    plannerMonthlySessions: 'ክፍለ ግዜ ኣብ ወርሒ',
    plannerWeeklyHours: 'ሰሙናዊ ሰዓታት',
    plannerEstimatedMonthly: 'ግምታዊ ወርሓዊ ክፍሊት',
    plannerOfflineNote: 'የመስመር ላይ ክፍሊት ኣየድልን — እንዳላማው ምስ ኣጽደቐ ካብ ሲስተም ወጻኢ ይፍጸም።',
    downloadIdBtn: 'መንነት ኣውርድ',
    downloadCvBtn: 'CV ኣውርድ',
    maxFileSizeBadge: 'ዝለዓለ ምውራድ፡ 3 MB',
    tutorPhotoLabel: 'ስእሊ ፕሮፋይል መምህር (ኣማራጺ)',
    tutorPhotoHint: 'ኣብ ዝርዝር መምህራን ዝርአ ንጹር ስእሊ ጽዓኑ (JPG, PNG, WEBP ክሳብ 3 MB)።',
    removePhotoBtn: 'ስእሊ ኣወግድ',
    assistantTriggerBtn: 'ብርሃን ሕተት',
    assistantTitle: 'Ask Birhan · ብርሃን ሕተት',
    assistantWelcome: 'ብዛዕባ ድሉዋት መምህራን፣ ትምህርታት፣ ክፍልታት (KG 1–G12)፣ ክፍሊት ሰዓትን ጠለባት ወለድን ንብርሃን ሕተቱ።',
    assistantPlaceholder: 'ብዛዕባ መምህራን ወይ ወለዲ ንብርሃን ሕተት...',
    assistantThinking: 'ብርሃን የናዲ ኣሎ...',
    assistantPrompt1: 'ኣብ ጀሞ ወይ ቦሌ ዝርከቡ መምህራን መን እዮም?',
    assistantPrompt2: 'ሕጂ ክፉታት ዝኾኑ ጠለባት ወለድን ባጀትን እንታይ እዮም?',
    assistantPrompt3: 'ሒሳብ ወይ KG 1–3 ዝምህሩ መምህራን መን እዮም?',
    assistantSignInRequired: 'Ask Birhan ንምሕታት በጃኹም ብGoogle እተዉ (ንሓደ ኣካውንት 1 ሕቶ ጥራይ ይፍቀድ)።',
    assistantSignInBtn: 'ንምሕታት እተው',
    assistantQuestionsUsedLabel: 'ሕቶ ተጠቒሙ',
    assistantLimitReached: 'ንAsk Birhan ዝተፈቐደልኩም 1 ሕቶ ተጠቒምኩም ኣለኹም። ንተወሳኺ ሓገዝ ብ0948039021 ደውሉ ወይ ብቴሌግራም ተዛረቡ።',
    installAppBtn: 'ኣፕ ጽዓን',
    installModalTitle: 'ብርሃን ቲውተርስ ከም ኣፕ ጽዓን',
    installIosStep1: 'ኣብ ታሕቲ Safari ዘሎ ምልክት Share ጠውቕ',
    installIosStep2: 'ንታሕቲ ወሪድካ "Add to Home Screen" ምረጽ',
    installIosStep3: 'ኣብ መሳርሒኻ ንምጽዓን "Add" ጠውቕ',
    installBrowserHint: 'ነዚ ገጽ ብChrome፣ Edge ወይ Android ብራውዘር ከፊትኩም ካብ ሜኑ "Install app" / "Add to Home screen" ምረጹ።',
    installGotItBtn: 'ተረዲኡኒ',
    offlineBanner: 'ኢንተርኔት የለን — ዝተዓቀበ ትሕዝቶ የርኢ ኣሎ',
    editBioBtn: 'መግለጺ ኣስተኻኽል',
    saveBioBtn: 'መግለጺ ዓቅብ',
    bioUpdatedMsg: 'መግለጺ መምህር ብዓወት ተሓዲሱ ኣሎ።',
    bioLengthError: 'መግለጺ ካብ 10 ክሳብ 800 ፊደላት ክኸውን ኣለዎ።',
    learnTitle: 'ብኦንላይን ተምሃር — መጻሕፍቲ ኢትዮጵያን AI ቦት መጽናዕትን',
    learnSubtitle: 'ዝተጻዕኑ ምዕራፋት ሥርዓተ ትምህርቲ ኢትዮጵያ (KG 1–G12) ርአ ወይ PDF/ስእሊ ብምጽዓን መዘከርታ፣ ሕቶታትን መልስታትን ርኸብ።',
    learnUploadBtn: 'ምዕራፍ መጽሓፍ ጽዓን',
    learnChapterTitleLabel: 'ኣርእስቲ ምዕራፍ',
    learnUnitLabel: 'ምዕራፍ / ክፋል',
    learnTextbookFileLabel: 'PDF ወይ ስእሊ ገጽ መጽሓፍ (ኣማራጺ፣ ክሳብ 3 MB)',
    learnSummaryNotesLabel: 'ጽሑፍ ምዕራፍ / መዘከርታ',
    learnSaveChapterBtn: 'ምዕራፍ ኣሕትም',
    learnUploadSuccess: 'ምዕራፍ መጽሓፍ ብዓወት ተጻዒኑ ኣሎ።',
    learnLibraryTitle: 'ቤተ መጻሕፍቲ ኢትዮጵያ',
    learnSearchPlaceholder: 'ብምዕራፍ፣ ትምህርቲ ወይ ክፍሊ ድለይ...',
    learnEmptyLibrary: 'ብዝተመርጸ መመዘኒ ዝተጻዕነ ምዕራፍ የለን።',
    learnEmptyHint: 'ብየማን ክፍልን ትምህርትን ምረጽ ወይ ገጽ መጽሓፍ (ክሳብ 3 MB) ኣላጊብካ ምስ AI ቦት ኣጽንዕ።',
    learnStudyWithBotBtn: 'ብAI ቦት ኣጽንዕ',
    learnSelectedBadge: 'ንመጽናዕቲ ተመሪጹ',
    learnBotTitle: 'AI ቦት መጽናዕቲ — መዘከርታ፣ ሕቶን መልስን',
    learnBotSubtitle: 'መዘከርታ ንምድላው፣ ልምምድ ሕቶታት ንምስራሕ ወይ ዝርዝር መልሲ ንምርኣይ ምረጽ።',
    learnTopicLabel: 'ኣርእስቲ',
    learnLocalFileLabel: 'ቅልጡፍ PDF / ስእሊ ገጽ',
    learnPasteExcerptLabel: 'ጽሑፍ ወይ ሕቶ ኣእቱ',
    learnTabNotes: 'መዘከርታ',
    learnTabQuestions: 'ሕቶታት',
    learnTabAnswers: 'መልስታት',
    learnTabQa: 'ቦት ሕተት',
    learnQaPlaceholder: 'ብዛዕባ እዚ ምዕራፍ ዝኾነ ሕቶ ሕተት...',
    learnAnswersPlaceholder: 'ዝፍታሕ ሕቶ ኣእቱ (ወይ መልሲ ናይቶም ሕቶታት ንምርኣይ ባዶ ሕደጎ)...',
    learnOptionalFocusPlaceholder: 'ተወሳኺ ትኹረት (ኣማራጺ)...',
    learnGenerateNotesBtn: 'መዘከርታ ኣዳሉ',
    learnGenerateQuestionsBtn: 'ሕቶታት ኣዳሉ',
    learnGenerateAnswersBtn: 'መልሲ ርኸብ',
    learnAskBtn: 'AI ቦት ሕተት',
    learnGenerating: 'መምርሒ መጽናዕቲ ይዳሎ ኣሎ...',
    learnShowAnswersForQuizBtn: 'ዝርዝር መልስታት ኣርኢ',
    learnReadyTitle: 'ዝኾነ ኣርእስቲ ትምህርቲ ኢትዮጵያ ንምጽናዕ ድሉው',
    learnReadyHint: 'ብጸጋም ምዕራፍ ምረጽ ወይ ኣብ ላዕሊ ክፍልን ኣርእስትን ጽሒፍካ መዘከርታ፣ ሕቶ ወይ መልሲ ጠውቕ።',
    learnPromptRequired: 'በጃኻ ንAI ቦት መጽናዕቲ ሕቶ ኣእቱ።',
    learnSignInToUpload: 'ናብ AI ቦት መጽናዕቲ PDF ወይ ስእሊ መጽሓፍ ንምጽዓን በጃኹም ብGoogle እተዉ።',
    learnSignInUploadBtn: 'ንምጽዓን እተው',
    learnUploadsUsedLabel: 'ጽዕነታት ተጠቒሞም',
    learnUploadLimitReached: 'ገደብ ምጽዓን በጺሑ (2 / 2 ተጠቒሞም)። ንሓደ ኣካውንት ዝለዓለ 2 ፋይላት ጥራይ ይፍቀዱ።',
    learnTabQuiz: 'ፈተና (Quiz)',
    learnGenerateQuizBtn: 'ፈተና ጀምር',
    learnSaveBookmarkBtn: 'መዘከርታ ዓቅብ',
    learnSavedBadge: 'ተዓቂቡ',
    learnSavedHistoryTitle: 'ዝተዓቀቡ መዘከርታታትን ውጽኢትን',
    learnNoSavedHistory: 'ንምዕቃብ ብGoogle እተው።',
    learnSignInToSave: 'ንምዕቃብ ብGoogle እተው።',
    availabilityLabel: 'ሰሙናዊ ድሉውነት',
    availabilityMorning: 'ንግሆ',
    availabilityAfternoon: 'ድሕሪ ቐትሪ',
    availabilityEvening: 'ምሸት',
    requestTrialBtn: 'ፈተነ ሕተት',
    trialRequestTitle: 'ናይ ፈተነ ትምህርቲ ሕተት',
    trialBadge: 'ፈተነ',
    trialSlotLabel: 'ዝተመርጸ ግዜ ፈተነ',
    reviewsTitle: 'ርኢቶ ወለዲ',
    leaveReviewTitle: 'መምህር ገምግም',
    submitReviewBtn: 'ርኢቶ ስደድ',
    reviewSubmittedLabel: 'ርኢቶ ተሰዲዱ',
    noReviewsYet: 'ገና ርኢቶ ወለዲ የለን።',
    attendanceTitle: 'መዝገብ ምርካብን ምዕባለን',
    logSessionBtn: 'ሰዓት መዝግብ',
    confirmSessionBtn: 'ኣረጋግጽ',
    sessionConfirmedLabel: 'ወላዲ ኣረጋጊጹ',
    awaitingParentConfirm: 'ምርግጋጽ ወላዲ ይጽበ ኣሎ',
    totalHoursLabel: 'ጠቕላላ ሰዓታት',
    estimatedTuitionLabel: 'ግምታዊ ክፍሊት',
    printReceiptBtn: 'ቅብሊትን ጽማቕን',
    receiptTitle: 'ቅብሊት ክፍሊትን ወርሓዊ ጽማቕን',
    adminQuotasTab: 'ገደባትን መጠንቀቕታን',
    resetInfoBotBtn: 'Ask Birhan ዳግም ጀምር',
    resetUploadQuotaBtn: 'ጽዕነት ዳግም ጀምር',
    quotaResetSuccess: 'ገደብ ተጠቃሚ ብዓወት ተጀሚሩ።',
    unreadMessagesAlert: 'ዘይተነበቡ መልእኽትታት ኣለዉ።',
    pendingAdminAlert: 'ምጽዳቕ ዝጽበዩ ሕቶታት ኣለዉ።',
    approvedMatchAlert: 'ዝጸደቑ ስምምዓትካ ድሉዋት እዮም።',
    examHubTab: 'ሃገራዊ ፈተና',
    examHubTitle: 'ምድላው ሃገራዊ ፈተና 8ይን 12ይን ክፍሊ',
    homeworkHintTab: 'ሓጋዚ ሓበሬታ',
    homeworkHintBtn: 'ብደረጃ ሓበሬታ ርኸብ',
    readAloudBtn: 'ብድምጺ ኣንብብ',
    stopReadingBtn: 'ድምጺ ኣቋርጽ',
    weeklyReportBtn: 'ሰሙናዊ ጸብጻብ',
    weeklyReportTitle: 'ሰሙናዊ ካርድ ጸብጻብ ምዕባለ ወላዲ',
    paymentRefTitle: 'መወከሲ ቁጽሪ ክፍሊት',
    paymentMethodLabel: 'መገዲ ክፍሊት',
    paymentRefCodeLabel: 'ቁጽሪ መወከሲ / Ref',
    submitPaymentRefBtn: 'መወከሲ ስደድ',
    verifyPaymentBtn: 'ክፍሊት ኣረጋግጽ',
    paymentVerifiedLabel: 'ክፍሊት ተረጋጊጹ',
    paymentSubmittedLabel: 'መወከሲ ቀሪቡ',
    promoCodeLabel: 'ኮድ ቅናሽ (ኣማራጺ)',
    promoApplyBtn: 'ተግብር',
    promoAppliedLabel: 'ቅናሽ ተተግቢሩ',
    promoInvalidLabel: 'ኮድ ኣይሰርሕን',
    adminAnalyticsTab: 'ትንታነን CSVን',
    adminPromosTab: 'ኮዳት ቅናሽ',
    villageMapToggle: 'ካርታ ሰፈር',
    villageMapTitle: 'ካርታ መምህራን ብሰፈር',
    villageMapPrivacy: 'ኣጠቓላሊ ሰፈር ጥራይ — ኣድራሻ ገዛ ኣይርአን።',
    exportCsvBtn: 'CSV ኣውርድ',
    studyStreakLabel: 'ተኸታተልቲ መዓልታት',
    weeklyGoalLabel: 'ሰሙናዊ ዕላማ',
    flashcardsTab: 'ፍላሽ ካርድ',
    flashcardsBtn: 'ፍላሽ ካርድ ፍጠር',
    lessonPlanTab: 'መደብ ትምህርቲ',
    lessonPlanBtn: 'መደብ ትምህርቲ ኣዳሉ',
    glossaryHubTab: 'ቀንዲ ቃላት',
    masteryHeatmapTitle: 'ካርታ ብቕዓት ትምህርቲ',
    timerWidgetTitle: 'መቝጸሪ ግዜ መጽናዕቲ',
    useInSessionLogBtn: 'ኣብ መዝገብ ተጠቐም',
    compareTutorsBtn: 'ኣወዳድር',
    compareTutorsTitle: 'መምህራን ጎኒ ንጎኒ ኣወዳድር',
    compareClearBtn: 'ምርጫ ኣጽሪ',
    digitalBadgeBtn: 'ዝተረጋገጸ ካርድ',
    digitalBadgeTitle: 'ዝተረጋገጸ ካርድ መምህር',
  },
};

export function formatGradeLabel(grade: string, lang: Language): string {
  if (grade.startsWith('KG')) return grade;
  if (!grade.startsWith('Grade ')) return grade;
  const num = grade.replace('Grade ', '');
  if (lang === 'am') return `${num}ኛ`;
  return `G${num}`;
}

export function formatGradeRangeSummary(grades: string[], lang: Language): string {
  if (!grades || grades.length === 0) return '';
  const orderedIndices = Array.from(
    new Set(
      grades
        .map((g) => GRADE_LEVELS.indexOf(g as (typeof GRADE_LEVELS)[number]))
        .filter((idx) => idx >= 0)
    )
  ).sort((a, b) => a - b);

  if (orderedIndices.length === 0) {
    return grades.map((g) => formatGradeLabel(g, lang)).join(' · ');
  }

  const ranges: [number, number][] = [];
  let start = orderedIndices[0];
  let end = orderedIndices[0];

  for (let i = 1; i < orderedIndices.length; i++) {
    if (orderedIndices[i] === end + 1) {
      end = orderedIndices[i];
    } else {
      ranges.push([start, end]);
      start = orderedIndices[i];
      end = orderedIndices[i];
    }
  }
  ranges.push([start, end]);

  return ranges
    .map(([s, e]) => {
      const startLabel = formatGradeLabel(GRADE_LEVELS[s], lang);
      if (s === e) return startLabel;
      const endLabel = formatGradeLabel(GRADE_LEVELS[e], lang);
      return `${startLabel}–${endLabel}`;
    })
    .join(' · ');
}
