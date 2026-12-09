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
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en: {
    brandName: 'Begara Tutors',
    navBrowse: 'Directory',
    navParentApply: 'Parent Need',
    navTutorApply: 'Tutor Apply',
    navAgreements: 'Agreements',
    navAdmin: 'Admin Review',
    signIn: 'Sign In',
    signOut: 'Sign Out',
    heroTitle: 'Trusted village home tutors, verified by National ID before every match.',
    heroSubtitle:
      'Begara Tutors connects families and qualified teachers from KG 1–G12 across local neighborhoods. Parents post student needs and hourly budgets, tutors apply with CV and National ID, and every agreement is personally reviewed and approved by the coordinator.',
    heroPrimaryCta: 'Apply as Parent',
    heroSecondaryCta: 'Apply as Tutor',
    backToHome: 'Back to Home',
    ctaBannerTitle: 'Ready to connect in your village?',
    ctaBannerSubtitle: 'Choose your role to submit your National ID and get matched from KG 1–G12.',
    heroPolicyNote:
      'Coordinator-approved agreements only. No online payment integration — placement fees from both sides are settled offline after a verified match.',
    featuredShowcaseTitle: 'Verified Community Spotlight',
    sampleTutorLabel: 'Sample Verified Tutor',
    sampleStudentLabel: 'Sample KG 1 Baby Student Request',
    babyStudentTag: 'Baby / Early Learner (KG 1)',
    howItWorksTitle: 'How Begara Tutors Works',
    step1Title: '01. Parents Post Needs',
    step1Desc: 'Select grade (KG 1–G12), village location, subjects, hourly budget, and upload National ID.',
    step2Title: '02. Tutors Apply',
    step2Desc: 'Choose grades, covered villages, hourly min–max rate (ETB), and upload both CV and National ID.',
    step3Title: '03. Dual-ID Coordinator Review',
    step3Desc: 'Endalamaw Yemataw verifies National IDs on both sides and approves the formal tutoring agreement.',
    step4Title: '04. Offline Placement Settlement',
    step4Desc: 'No online checkout. Once matched and approved, both parent and tutor settle placement fees directly offline.',
    directoryTitle: 'Tutor & Parent Directory',
    directorySubtitle: 'Filter across grades KG 1–G12, local villages, subjects, and hourly ETB ranges.',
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
    nationalIdRequiredHint: 'Clear photo or PDF of your Fayda / National / Kebele ID. Stored privately for coordinator approval.',
    cvUploadLabel: 'Upload Tutor CV / Resume (Required for Tutors)',
    cvRequiredHint: 'PDF, DOC, or clear image of your CV.',
    studentPhotoLabel: 'Optional Student Photo (e.g., Baby / Young Learner)',
    submitParentBtn: 'Submit Parent Need & National ID',
    submitTutorBtn: 'Submit Tutor Application, CV & ID',
    submitting: 'Uploading & Saving...',
    signInRequiredBanner: 'Please sign in with Google to submit your application, upload National ID/CV, or propose a match.',
    noPaymentNote: 'Offline Settlement Policy: Begara Tutors has no in-app payment integration. Service fees from parent and tutor are settled directly offline after Endalamaw approves the match.',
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
    footerCredit: 'Begara Tutors · Developed by Endalamaw Yemataw · 2026',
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
  },

  am: {
    brandName: 'በጋራ ቲውተርስ',
    navBrowse: 'ማውጫ',
    navParentApply: 'የወላጅ ጥያቄ',
    navTutorApply: 'የመምህር ማመልከቻ',
    navAgreements: 'ስምምነቶች',
    navAdmin: 'የአስተዳዳሪ ማጽደቂያ',
    signIn: 'ይግቡ',
    signOut: 'ይውጡ',
    heroTitle: 'በብሔራዊ መታወቂያ የተረጋገጡ የቤት ውስጥ አስጠኚ መምህራን በአካባቢዎ መንደር።',
    heroSubtitle:
      'በጋራ ቲውተርስ ወላጆችን እና ብቁ አስጠኚ መምህራንን ከKG 1 እስከ 12ኛ ክፍል ያገናኛል። ወላጆች የተማሪውን ክፍል፣ ሰፈርና በጀት ያስገባሉ፤ መምህራን CV እና ብሔራዊ መታወቂያ በማያያዝ ያመለክታሉ፤ ሁሉም ስምምነት በአስተዳዳሪው ፈቃድ ይጸድቃል።',
    heroPrimaryCta: 'እንደ ወላጅ ያመልክቱ',
    heroSecondaryCta: 'እንደ አስጠኚ ያመልክቱ',
    backToHome: 'ወደ መነሻ ገጽ ተመለስ',
    ctaBannerTitle: 'በአካባቢዎ መንደር ለመገናኘት ዝግጁ ነዎት?',
    ctaBannerSubtitle: 'ከKG 1 እስከ 12ኛ ክፍል ለመገናኘት ሚናዎን ይምረጡ እና ብሔራዊ መታወቂያዎን ያስገቡ።',
    heroPolicyNote:
      'ስምምነቶች በአስተዳዳሪው ብቻ ይጸድቃሉ። በሲስተም ውስጥ የመስመር ላይ ክፍያ የለም — የሁለቱም ወገን ክፍያ ከተገናኙ በኋላ በአካል/ከሲስተም ውጭ ይከፈላል።',
    featuredShowcaseTitle: 'የተረጋገጡ የማህበረሰብ ናሙናዎች',
    sampleTutorLabel: 'የናሙና የተረጋገጠ መምህር',
    sampleStudentLabel: 'የናሙና ህፃን (KG 1) ተማሪ ጥያቄ',
    babyStudentTag: 'ህፃን / ቅድመ-ትምህርት (KG 1)',
    howItWorksTitle: 'በጋራ ቲውተርስ እንዴት ይሰራል',
    step1Title: '01. ወላጆች ፍላጎታቸውን ያስገባሉ',
    step1Desc: 'ከKG 1 እስከ 12ኛ ክፍል፣ የሚኖሩበትን መንደር፣ የትምህርት ዓይነትና የሰዓት በጀት ይመርጣሉ፤ ብሔራዊ መታወቂያ ያያይዛሉ።',
    step2Title: '02. መምህራን ያመለክታሉ',
    step2Desc: 'የሚያስተምሩበትን ክፍል፣ መንደር እና ዝቅተኛ/ከፍተኛ የሰዓት ክፍያ (ብር) በመምረጥ CV እና ብሔራዊ መታወቂያ ያያይዛሉ።',
    step3Title: '03. የሁለቱም መታወቂያ ማረጋገጫ',
    step3Desc: 'እንዳላማው የማታው የሁለቱንም ብሔራዊ መታወቂያ ካረጋገጡ በኋላ ብቻ የጥናት ስምምነቱን ያጸድቃሉ።',
    step4Title: '04. ከሲስተም ውጭ ክፍያ',
    step4Desc: 'በሲስተሙ ክፍያ የለም። ስምምነቱ ሲጸድቅ ወላጅም መምህሩም አስፈላጊውን ክፍያ በቀጥታ ከሲስተም ውጭ ይከፍላሉ።',
    directoryTitle: 'የመምህራን እና የወላጆች ማውጫ',
    directorySubtitle: 'ከKG 1 እስከ 12ኛ ክፍል፣ በመንደር፣ በትምህርት ዓይነት እና በሰዓት ክፍያ (ብር) ይፈልጉ።',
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
    nationalIdRequiredHint: 'የፋይዳ / ብሔራዊ / ቀበሌ መታወቂያ ፎቶ ወይም PDF።',
    cvUploadLabel: 'CV ይጫኑ (ለመምህራን ግዴታ)',
    cvRequiredHint: 'የCVዎን PDF ወይም ፎቶ ይምረጡ።',
    studentPhotoLabel: 'የተማሪው ፎቶ (አማራጭ — ለምሳሌ ህፃን)',
    submitParentBtn: 'የወላጅ ጥያቄ እና መታወቂያ ላክ',
    submitTutorBtn: 'ማመልከቻ፣ CV እና መታወቂያ ላክ',
    submitting: 'በመጫን ላይ...',
    signInRequiredBanner: 'ማመልከቻ ለማስገባት፣ መታወቂያ/CV ለመጫን ወይም ግንኙነት ለመጠየቅ እባክዎ በGoogle ይግቡ።',
    noPaymentNote: 'ከሲስተም ውጭ ክፍያ መመሪያ፡ በጋራ ቲውተርስ የመስመር ላይ ክፍያ የለውም። አስተዳዳሪው ስምምነቱን ካጸደቀ በኋላ ከሁለቱም ወገን ክፍያው በቀጥታ ከሲስተም ውጭ ይፈጸማል።',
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
    footerCredit: 'በጋራ ቲውተርስ · በእንዳላማው የማታው የለማ · 2026',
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
  },

  om: {
    brandName: 'Begara Tutors',
    navBrowse: 'Galmee',
    navParentApply: 'Gaaffii Maatii',
    navTutorApply: 'Iyyannoo Barsiisaa',
    navAgreements: 'Waliigaltee',
    navAdmin: 'Mirkaneessa Hoggansaa',
    signIn: 'Seeni',
    signOut: 'Bahi',
    heroTitle: 'Barsiisota manaa ganda keessanii kan Waraqaa Eenyummaa Biyyaalessaatiin mirkanaa’an.',
    heroSubtitle:
      'Begara Tutors maatii fi barsiisota ga’umsa qaban KG 1 hanga Kutaa 12tti wal qunnamsiisa. Maatiin fedhii barataa fi naannoo isaanii galchu; barsiisonni CV fi Waraqaa Eenyummaa waliin iyyatu; waliigalteen hundi hoggansaatiin mirkanaa’a.',
    heroPrimaryCta: 'Akka Maatiitti Iyyadhu',
    heroSecondaryCta: 'Akka Barsiisaatti Iyyadhu',
    backToHome: 'Gara Fuula Duraatti Deebi’i',
    ctaBannerTitle: 'Ganda keessan keessatti wal qunnamuuf qophiidhaa?',
    ctaBannerSubtitle: 'KG 1 hanga Kutaa 12tti wal qunnamuuf gahee keessan filachuun Waraqaa Eenyummaa galchaa.',
    heroPolicyNote:
      'Waliigalteen hoggansa qofaan mirkanaa’a. Kaffaltiin toora interneetii irratti hin jiru — kaffaltiin gama lamaanii walqunnamtii mirkanaa’e booda qaamaan kaffalama.',
    featuredShowcaseTitle: 'Fakkeenya Hawaasa Mirkanaa’e',
    sampleTutorLabel: 'Fakkeenya Barsiisaa Mirkanaa’e',
    sampleStudentLabel: 'Fakkeenya Gaaffii Daa’imaa (KG 1)',
    babyStudentTag: 'Daa’ima / Jalqabbii (KG 1)',
    howItWorksTitle: 'Akkaataa Begara Tutors Itti Hojjetu',
    step1Title: '01. Maatiin Fedhii Galchu',
    step1Desc: 'Kutaa (KG 1–12), ganda jireenyaa, gosa barumsaa fi baajata sa’aatii filachuun Waraqaa Eenyummaa ol kaa’u.',
    step2Title: '02. Barsiisonni Iyyatu',
    step2Desc: 'Kutaa barsiisan, gandoota dhaqan, kaffaltii sa’aatii xiqqaa–guddaa (ETB) filachuun CV fi Waraqaa Eenyummaa ol kaa’u.',
    step3Title: '03. Mirkaneessa Waraqaa Eenyummaa Lamaa',
    step3Desc: 'Endalamaw Yemataw Waraqaa Eenyummaa gama lamaanii erga mirkaneessee booda waliigaltee qo’annoo ni mirkaneessa.',
    step4Title: '04. Kaffaltii Sirnaan Alaa',
    step4Desc: 'Kaffaltiin marsariitii irratti hin jiru. Waliigalteen yoo mirkanaa’e maatiinis barsiisaanis sirnaan alatti kaffalu.',
    directoryTitle: 'Galmee Barsiisotaa fi Maatii',
    directorySubtitle: 'KG 1 hanga Kutaa 12tti, gandoota, gosa barumsaa fi kaffaltii sa’aatii (ETB) tiin calali.',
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
    nationalIdRequiredHint: 'Suuraa qulqulluu ykn PDF Waraqaa Eenyummaa Fayda/Qabalee.',
    cvUploadLabel: 'CV Barsiisaa Ol Kaa’i (Dirqama)',
    cvRequiredHint: 'PDF, DOC ykn suuraa CV keetii.',
    studentPhotoLabel: 'Suuraa Barataa (Filannoo — fkn. Daa’ima)',
    submitParentBtn: 'Gaaffii Maatii fi Waraqaa Eenyummaa Ergi',
    submitTutorBtn: 'Iyyannoo Barsiisaa, CV fi ID Ergi',
    submitting: 'Ol kaa’aa jira...',
    signInRequiredBanner: 'Iyyannoo galchuuf, Waraqaa Eenyummaa/CV ol kaa’uuf ykn walitti dhufeenya gaafachuuf Google’n seeni.',
    noPaymentNote: 'Qajeelfama Kaffaltii: Begara Tutors kaffaltii marsariitii hin qabu. Erga Endalamaw waliigaltee mirkaneessee booda kaffaltiin gama lamaanii sirnaan alatti raawwatama.',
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
    footerCredit: 'Begara Tutors · Endalamaw Yemataw tiin kan qophaa’e · 2026',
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
  },

  ti: {
    brandName: 'በጋራ ቲውተርስ',
    navBrowse: 'ዝርዝር',
    navParentApply: 'ጠለብ ወላዲ',
    navTutorApply: 'ምምልካት መምህር',
    navAgreements: 'ስምምዓት',
    navAdmin: 'ምጽዳቕ ኣመሓዳሪ',
    signIn: 'እቶ',
    signOut: 'ውጻእ',
    heroTitle: 'ብሃገራዊ መንነት ዝተረጋገጹ መምህራን ገዛ ኣብ ከባቢኹም።',
    heroSubtitle:
      'በጋራ ቲውተርስ ንወለድን ብቑዓት መምህራንን ካብ KG 1 ክሳብ 12 ክፍሊ የራኽብ። ወለዲ ድሌት ተምሃራይን ሰፈርን የእትዉ፤ መምህራን CVን ሃገራዊ መንነትን የቕርቡ፤ ኩሉ ስምምዕ ብኣመሓዳሪ ይጸድቕ።',
    heroPrimaryCta: 'ከም ወላዲ ኣመልክት',
    heroSecondaryCta: 'ከም መምህር ኣመልክት',
    backToHome: 'ናብ መበገሲ ገጽ ተመለስ',
    ctaBannerTitle: 'ኣብ ሰፈርኩም ንምርኻብ ድሉዋት ዲኹም?',
    ctaBannerSubtitle: 'ካብ KG 1 ክሳብ 12 ክፍሊ ንምርኻብ ተራኹም መሪጽኩም ሃገራዊ መንነትኩም ኣእትዉ።',
    heroPolicyNote:
      'ስምምዓት ብኣመሓዳሪ ጥራይ ይጸድቁ። ኣብ ውሽጢ እዚ ሲስተም ክፍሊት የለን — ክፍሊት ክልቲኦም ወገናት ምስተረኸቡ ካብ ሲስተም ወጻኢ ይፍጸም።',
    featuredShowcaseTitle: 'ዝተረጋገጹ ናሙናታት ማሕበረሰብ',
    sampleTutorLabel: 'ናሙና ዝተረጋገጸ መምህር',
    sampleStudentLabel: 'ናሙና ህጻን (KG 1) ተምሃራይ ጠለብ',
    babyStudentTag: 'ህጻን / ቅድመ-ትምህርቲ (KG 1)',
    howItWorksTitle: 'በጋራ ቲውተርስ ከመይ ይሰርሕ',
    step1Title: '01. ወለዲ ድሌቶም የእትዉ',
    step1Desc: 'ካብ KG 1 ክሳብ 12 ክፍሊ፣ ዝነብርሉ ሰፈር፣ ዓይነት ትምህርትን ባጀት ሰዓትን መሪጾም ሃገራዊ መንነት የእትዉ።',
    step2Title: '02. መምህራን የመልክቱ',
    step2Desc: 'ዝምህሩሉ ክፍሊ፣ ሰፈርን ዝተሓተ/ዝለዓለ ክፍሊት ሰዓትን (ETB) ብምምራጽ CVን ሃገራዊ መንነትን የእትዉ።',
    step3Title: '03. ምርግጋጽ ሃገራዊ መንነት ክልቲኦም',
    step3Desc: 'እንዳላማው የማታው ናይ ክልቲኦም ሃገራዊ መንነት ምስ ኣረጋገጸ ጥራይ ስምምዕ የጽድቕ።',
    step4Title: '04. ካብ ሲስተም ወጻኢ ክፍሊት',
    step4Desc: 'ናይ ኦንላይን ክፍሊት የለን። ስምምዕ ምስ ጸደቐ ወላድን መምህርን ክፍሊቶም ካብ ሲስተም ወጻኢ ይኸፍሉ።',
    directoryTitle: 'ዝርዝር መምህራንን ወለድን',
    directorySubtitle: 'ካብ KG 1 ክሳብ 12 ክፍሊ፣ ብሰፈር፣ ዓይነት ትምህርትን ክፍሊት ሰዓትን (ETB) ድለዩ።',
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
    nationalIdRequiredHint: 'ንጹር ስእሊ ወይ PDF ሃገራዊ/ፋይዳ/ቀበሌ መንነት።',
    cvUploadLabel: 'CV መምህር ጽዓን (ግዴታ)',
    cvRequiredHint: 'PDF, DOC ወይ ስእሊ CVኹም።',
    studentPhotoLabel: 'ስእሊ ተምሃራይ (ኣማራጺ — ንኣብነት ህጻን)',
    submitParentBtn: 'ጠለብ ወላድን ሃገራዊ መንነትን ስደድ',
    submitTutorBtn: 'ምምልካት፣ CVን መንነትን ስደድ',
    submitting: 'ይጽዓን ኣሎ...',
    signInRequiredBanner: 'ምምልካት ንምእታው፣ መንነት/CV ንምጽዓን ወይ ምትእስሳር ንምሕታት በጃኹም ብGoogle እተዉ።',
    noPaymentNote: 'መምርሒ ክፍሊት: በጋራ ቲውተርስ ናይ ኦንላይን ክፍሊት የብሉን። እንዳላማው ስምምዕ ምስ ኣጽደቐ ክፍሊት ክልቲኦም ወገናት ካብ ሲስተም ወጻኢ ይፍጸም።',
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
    footerCredit: 'በጋራ ቲውተርስ · ብእንዳላማው የማታው ዝተዳለወ · 2026',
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
