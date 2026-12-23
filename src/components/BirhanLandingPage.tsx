import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Dna,
  FlaskConical,
  GraduationCap,
  HeadphonesIcon,
  Languages,
  Lightbulb,
  Mail,
  MapPin,
  MessageSquare,
  NotebookPen,
  Phone,
  Quote,
  Search,
  Send,
  ShieldCheck,
  Star,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import {
  SUBJECT_OPTIONS,
  type AgencySettings,
  type Language,
  type TutorProfile,
  type TutorReview,
} from '../types';
import { formatGradeRangeSummary } from '../i18n/translations';
import { TelegramIcon } from './TelegramIcon';
import {
  DEFAULT_TELEGRAM_MESSAGE_URL,
  resolveAgencyTelegramHandle,
  resolveAgencyTelegramUrl,
} from '../utils/platformConfig';
import { sendTelegramAlert } from '../utils/telegramAlert';
import secondWhiteboardImg from '../assets/images/teacher_whiteboard_seamless_1797857305676.jpg';

interface BirhanLandingPageProps {
  lang: Language;
  user: User | null;
  tutors: TutorProfile[];
  reviews: TutorReview[];
  agencySettings: Partial<AgencySettings> | null;
  onSignIn: () => void;
  onFindTutor: (subject?: string) => void;
  onBecomeTutor: () => void;
  onPostRequest: () => void;
  onGoLearnOnline: () => void;
  onRequestTrialWithTutor: (tutor: TutorProfile) => void;
}

const CONTACT_EMAIL = 'nbrete2013@gmail.com';

export const BirhanLandingPage: React.FC<BirhanLandingPageProps> = ({
  lang,
  user,
  tutors,
  reviews,
  agencySettings,
  onSignIn,
  onFindTutor,
  onBecomeTutor,
  onPostRequest,
  onGoLearnOnline,
  onRequestTrialWithTutor,
}) => {
  const isAm = lang === 'am';
  const [heroImgError, setHeroImgError] = useState(false);
  const [brokenTutorPhotos, setBrokenTutorPhotos] = useState<Record<string, boolean>>({});

  // Contact form state
  const [contactName, setContactName] = useState(user?.displayName || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);
  const [guestReadyDraft, setGuestReadyDraft] = useState(false);
  const [submittingContact, setSubmittingContact] = useState(false);

  const telegramUrl = resolveAgencyTelegramUrl(agencySettings);
  const telegramHandle = resolveAgencyTelegramHandle(agencySettings);

  // Strictly real database tutors (zero fake / sample profiles)
  const realTutors = useMemo(
    () => tutors.filter((item) => !item.isSample && item.status === 'approved'),
    [tutors]
  );

  // Strictly genuine reviews from Firestore
  const realReviews = useMemo(
    () =>
      reviews.filter(
        (r) => typeof r.rating === 'number' && r.rating >= 1 && Boolean(r.comment?.trim())
      ),
    [reviews]
  );

  const avgRating = useMemo(() => {
    if (realReviews.length === 0) return null;
    const sum = realReviews.reduce((acc, r) => acc + Math.min(5, Math.max(1, r.rating)), 0);
    return (sum / realReviews.length).toFixed(1);
  }, [realReviews]);

  const subjectCount = useMemo(
    () => SUBJECT_OPTIONS.filter((s) => s !== 'Other').length,
    []
  );

  const featuredTutors = realTutors.slice(0, 6);
  const featuredReviews = realReviews.slice(0, 3);

  const services = [
    {
      title: isAm ? 'KG 1 – 12ኛ ክፍል ትምህርት' : 'KG 1 – Grade 12 Tutoring',
      desc: isAm
        ? 'ከመሠረታዊ ንባብና ጽሑፍ እስከ ከፍተኛ ሁለተኛ ደረጃ የግል ክትትል።'
        : 'Personalized one-to-one support across every grade from early childhood through senior high school.',
      icon: GraduationCap,
      subjectFilter: undefined,
    },
    {
      title: isAm ? 'ሂሳብ (Mathematics)' : 'Mathematics',
      desc: isAm
        ? 'አርቲሜቲክ፣ አልጀብራ፣ ጂኦሜትሪ፣ ትሪጎኖሜትሪ እና ካልኩለስ በግልጽ ማብራሪያ።'
        : 'Step-by-step mastery in arithmetic, algebra, geometry, trigonometry, and calculus.',
      icon: Calculator,
      subjectFilter: 'Mathematics',
    },
    {
      title: isAm ? 'ፊዚክስ (Physics)' : 'Physics',
      desc: isAm
        ? 'ፅንሰ-ሀሳቦችንና ስሌቶችን በተግባራዊ ምሳሌዎችና የፈተና ጥያቄዎች ማጠናከር።'
        : 'Clear problem-solving for mechanics, electricity, waves, and national exam questions.',
      icon: Target,
      subjectFilter: 'Physics',
    },
    {
      title: isAm ? 'ኬሚስትሪ (Chemistry)' : 'Chemistry',
      desc: isAm
        ? 'ቀመሮችን፣ ሪአክሽኖችን እና ኦርጋኒክ ኬሚስትሪን በቀላል መንገድ መረዳት።'
        : 'Structured guidance covering bonding, stoichiometry, equations, and organic chemistry.',
      icon: FlaskConical,
      subjectFilter: 'Chemistry',
    },
    {
      title: isAm ? 'ባዮሎጂ (Biology)' : 'Biology',
      desc: isAm
        ? 'የሕዋስ ሳይንስ፣ ጄኔቲክስ፣ ሥነ-ምህዳር እና የፈተና ዝግጅት።'
        : 'Visual, exam-ready lessons in cell biology, genetics, human systems, and ecology.',
      icon: Dna,
      subjectFilter: 'Biology',
    },
    {
      title: isAm ? 'እንግሊዝኛ (English)' : 'English',
      desc: isAm
        ? 'ንባብ፣ ጽሑፍ፣ ሰዋስው እና በራስ መተማመን ያለው ንግግር።'
        : 'Reading comprehension, grammar, academic writing, and confident spoken English.',
      icon: Languages,
      subjectFilter: 'English',
    },
    {
      title: isAm ? 'የፈተና ዝግጅት (Exam Prep)' : 'Exam Preparation',
      desc: isAm
        ? '6ኛ/8ኛ ሚኒስትሪ፣ 12ኛ ማትሪክ (EUEE)፣ IGCSE እና SAT ዝግጅት።'
        : 'Focused revision for Grade 6 & 8 Ministry exams, Grade 12 Matric / EUEE, IGCSE, and SAT.',
      icon: ClipboardCheck,
      subjectFilter: undefined,
    },
    {
      title: isAm ? 'የቤት ሥራ ድጋፍ (Homework)' : 'Homework Support',
      desc: isAm
        ? 'ዕለታዊ የቤት ሥራዎችን በሥርዓትና በተረጋጋ ሁኔታ መሥራት።'
        : 'Consistent daily guidance so students finish assignments accurately and understand every topic.',
      icon: NotebookPen,
      subjectFilter: 'Homework Support',
    },
    {
      title: isAm ? 'የጥናት ክህሎት (Study Skills)' : 'Study Skills',
      desc: isAm
        ? 'የጊዜ አጠቃቀም፣ ማስታወሻ አያያዝ እና በራስ መተማመንን ማዳበር።'
        : 'Time management, note-taking habits, and effective revision strategies that last.',
      icon: Lightbulb,
      subjectFilter: undefined,
    },
  ];

  const howItWorks = [
    {
      num: '01',
      title: isAm ? 'መምህር ፈልግ' : 'Find a Tutor',
      desc: isAm
        ? 'በክፍል፣ በትምህርት ዓይነት፣ በቦታ እና በበጀት የተረጋገጡ መምህራንን ይመልከቱ።'
        : 'Browse verified tutors by grade level, subject, neighborhood, mode, and hourly rate.',
      icon: Search,
    },
    {
      num: '02',
      title: isAm ? 'መምህርዎን ይምረጡ' : 'Choose Your Tutor',
      desc: isAm
        ? 'የትምህርት ማስረጃ፣ ልምድ እና ግምገማዎችን አነፃፅረው ተስማሚውን ይምረጡ።'
        : 'Compare qualifications, experience, languages, and real parent feedback before deciding.',
      icon: UserCheck,
    },
    {
      num: '03',
      title: isAm ? 'ክፍለ-ጊዜ ያስይዙ' : 'Schedule Lessons',
      desc: isAm
        ? 'ለቤተሰብዎ በሚመች ቀንና ሰዓት ቤት ለቤት ወይም ኦንላይን ይስማሙ።'
        : 'Pick convenient days and times for home-to-home or live online one-to-one lessons.',
      icon: CalendarClock,
    },
    {
      num: '04',
      title: isAm ? 'መማር ይጀምሩ' : 'Start Learning',
      desc: isAm
        ? 'በግል እቅድ ይማሩ፣ ሳምንታዊ እድገትንና ውጤትን ይከታተሉ።'
        : 'Begin personalized lessons with supervised matching and academic progress tracking.',
      icon: BookOpen,
    },
  ];

  const whyChooseUs = [
    {
      title: isAm ? 'ብቁና የተረጋገጡ መምህራን' : 'Qualified Tutors',
      desc: isAm
        ? 'እያንዳንዱ መምህር ፋይዳ መታወቂያ፣ CV እና የእንግሊዝኛ መግቢያ ፈተና ይገመገማል።'
        : 'Every applicant passes Fayda ID checks, academic CV review, and our English entrance exam.',
      icon: Award,
    },
    {
      title: isAm ? 'ለተማሪው የተዘጋጀ ትምህርት' : 'Personalized Lessons',
      desc: isAm
        ? 'የትምህርት ፍጥነት እና ዘዴ እንደ እያንዳንዱ ተማሪ ፍላጎት ይቀየራል።'
        : 'Lesson pace and explanations adapt directly to each learner’s goals and school syllabus.',
      icon: Target,
    },
    {
      title: isAm ? 'ተለዋዋጭ መርሐ-ግብር' : 'Flexible Scheduling',
      desc: isAm
        ? 'ቤት ለቤት ወይም ኦንላይን 1-ለ-1 ትምህርት ለቤተሰብዎ በሚመች ሰዓት።'
        : 'Choose in-person sessions or online one-to-one coaching around school and family routines.',
      icon: CalendarClock,
    },
    {
      title: isAm ? 'አስተማማኝ ድጋፍ' : 'Reliable Support',
      desc: isAm
        ? 'የማስተባበሪያ ድጋፍ እና ካልተስማማ በነፃ የመምህር መተካት ዋስትና።'
        : 'Dedicated coordinator assistance and our Free Replacement Guarantee if a fit changes.',
      icon: HeadphonesIcon,
    },
    {
      title: isAm ? 'ውጤት ላይ ያተኮረ ክትትል' : 'Progress-Focused Learning',
      desc: isAm
        ? 'የትምህርት ውጤቶችን /100፣ አማካይ እና ሂደትን በአንድ ቦታ ይከታተሉ።'
        : 'Track confirmed lessons, subject scores out of 100, and improvement trends over time.',
      icon: TrendingUp,
    },
  ];

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactError(null);
    setContactSuccess(null);
    setGuestReadyDraft(false);

    const name = contactName.trim();
    const email = contactEmail.trim();
    const phone = contactPhone.trim();
    const msg = contactMessage.trim();

    if (name.length < 2) {
      setContactError(isAm ? 'እባክዎ ሙሉ ስምዎን ያስገቡ።' : 'Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setContactError(isAm ? 'እባክዎ ትክክለኛ የኢሜይል አድራሻ ያስገቡ።' : 'Please enter a valid email address.');
      return;
    }
    if (phone && phone.replace(/\D/g, '').length < 9) {
      setContactError(isAm ? 'እባክዎ ትክክለኛ ስልክ ቁጥር ያስገቡ።' : 'Please enter a valid phone number.');
      return;
    }
    if (msg.length < 10) {
      setContactError(
        isAm
          ? 'እባክዎ መልዕክትዎን በጥቂቱ በ10 ፊደላት ያስገቡ።'
          : 'Please write a short message (at least 10 characters).'
      );
      return;
    }

    if (!user) {
      setGuestReadyDraft(true);
      setContactSuccess(
        isAm
          ? 'መልዕክትዎ ተዘጋጅቷል። በቀጥታ ለመላክ ከታች ካሉት አማራጮች አንዱን ይምረጡ ወይም ይግቡ።'
          : 'Your message is validated and ready. Choose an option below to send it directly, or sign in to save it to our coordinator inbox.'
      );
      return;
    }

    setSubmittingContact(true);
    try {
      const formattedMessage = `Contact Inquiry${phone ? ` | Phone: ${phone}` : ''}\n\n${msg}`.slice(
        0,
        1500
      );
      await addDoc(collection(db, 'learnerFeedback'), {
        ownerId: user.uid,
        userName: name.slice(0, 100),
        userEmail: email.slice(0, 120),
        gradeLevel: 'General Inquiry',
        category: 'suggestion',
        rating: 5,
        message: formattedMessage,
        status: 'new',
        adminNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      sendTelegramAlert(user, 'learner_feedback', {
        category: 'contact_inquiry',
        gradeLevel: 'General Inquiry',
        rating: 5,
      });
      setContactMessage('');
      setContactPhone('');
      setContactSuccess(
        isAm
          ? 'እናመሰግናለን! መልዕክትዎ ወደ ብርሃን ቱተርስ አስተባባሪ በተሳካ ሁኔታ ተልኳል።'
          : 'Thank you! Your message has been sent to the Birhan Tutors coordinator inbox.'
      );
    } catch {
      setContactError(
        isAm
          ? 'መልዕክቱን መላክ አልተቻለም። እባክዎ በስልክ 0948039021 ወይም በቴሌግራም ያግኙን።'
          : 'Could not submit right now. Please reach us directly on 0948039021 or Telegram.'
      );
    } finally {
      setSubmittingContact(false);
    }
  };

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `Birhan Tutors Inquiry — ${contactName || 'Parent / Student'}`
  )}&body=${encodeURIComponent(
    `Name: ${contactName}\nEmail: ${contactEmail}\nPhone: ${contactPhone}\n\n${contactMessage}`
  )}`;

  const telegramShareHref = DEFAULT_TELEGRAM_MESSAGE_URL;

  return (
    <div className="bg-[#F7F9FC] dark:bg-[#071529] text-[#0B1F3A] dark:text-[#F7F9FC]">
      {/* 2. HERO SECTION */}
      <section
        id="home"
        className="relative bg-gradient-to-br from-[#0B1F3A] via-[#142C4F] to-[#0B1F3A] text-white overflow-hidden"
      >
        {/* Subtle decorative warm glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-32 -right-20 w-[520px] h-[520px] rounded-full bg-[#F2B93B]/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#F2B93B]/40 to-transparent"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Copy */}
          <div className="lg:col-span-6 space-y-6">
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold tracking-wide text-[#F2B93B]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{isAm ? 'ጥራት ያለው ትምህርት ከትክክለኛው መምህር ይጀምራል።' : 'Quality Education Starts With the Right Tutor.'}</span>
            </p>

            <h1 className="font-display text-[clamp(2.15rem,4.4vw,3.65rem)] font-extrabold tracking-tight leading-[1.08] text-white text-balance">
              {isAm
                ? 'የልጅዎን እምቅ ችሎታ ከትክክለኛው መምህር ጋር ያውጡ።'
                : "Unlock Your Child's Potential With the Right Tutor."}
            </h1>

            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-xl">
              {isAm
                ? 'ከKG 1 እስከ 12ኛ ክፍል በመላው ኢትዮጵያ ለቤት ለቤት እና ለኦንላይን 1-ለ-1 ትምህርት በፋይዳ መታወቂያና CV የተረጋገጡ መምህራንን እናገናኛለን።'
                : 'Birhan Tutors connects students from KG 1 to Grade 12 with screened, qualified home-to-home and online tutors across Ethiopia—focused on clarity, confidence, and real academic progress.'}
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <button
                type="button"
                onClick={() => onFindTutor()}
                className="group inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] rounded-xl shadow-lg shadow-black/25 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span>{isAm ? 'መምህር ፈልግ' : 'Find a Tutor'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <button
                type="button"
                onClick={onBecomeTutor}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/18 border border-white/30 rounded-xl transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <span>{isAm ? 'መምህር ይሁኑ' : 'Become a Tutor'}</span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F2B93B] shrink-0" />
                <span>{isAm ? 'ፋይዳ መታወቂያና CV የተረጋገጠ' : 'Fayda ID & CV verified'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#F2B93B] shrink-0" />
                <span>{isAm ? 'ቤት ለቤትና ኦንላይን 1-ለ-1' : 'Home & online 1-to-1'}</span>
              </span>
              <button
                type="button"
                onClick={onGoLearnOnline}
                className="inline-flex items-center gap-1 text-[#F2B93B] hover:underline font-medium"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isAm ? 'ነፃ የጥናት ግብዓቶች' : 'Free Grades 1–12 Library'}</span>
              </button>
            </div>
          </div>

          {/* Right Hero Visual */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl overflow-hidden shadow-[0_28px_70px_-20px_rgba(0,0,0,0.55)] ring-1 ring-[#F2B93B]/35 bg-[#142C4F]">
              <img
                src={
                  heroImgError
                    ? secondWhiteboardImg
                    : '/assets/aistudio/teacher_whiteboard_hero.jpg'
                }
                alt="Birhan Tutors educator explaining mathematics on a whiteboard while smiling students take notes"
                onError={() => setHeroImgError(true)}
                className="w-full aspect-[16/10] object-cover object-center"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B1F3A]/85 to-transparent"
              />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 text-white text-xs sm:text-sm">
                <span className="font-medium text-slate-100">
                  {isAm ? 'የተግባር እና የግል ትምህርት ድጋፍ' : 'Live, attentive guidance for every learner'}
                </span>
                <span className="font-mono-nums font-semibold text-[#F2B93B] shrink-0">
                  KG 1 – G12
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. TRUST SECTION (Real Database Figures & Verifiable Benefits Only) */}
      <section className="bg-white dark:bg-[#0F2340] border-b border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 lg:divide-x lg:divide-slate-200 dark:lg:divide-white/10">
            <div className="space-y-1">
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#142C4F] dark:text-[#F2B93B] tabular-nums">
                {realTutors.length > 0 ? realTutors.length : 'ID + CV'}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#0B1F3A] dark:text-white">
                {realTutors.length > 0
                  ? isAm ? 'የተረጋገጡ መምህራን' : 'Verified tutors listed'
                  : isAm ? 'ጥብቅ ማረጋገጫ' : 'Verified screening'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {isAm ? 'ፋይዳ መታወቂያና CV የታዩ' : 'Fayda ID, CV & English exam'}
              </p>
            </div>

            <div className="space-y-1 lg:pl-8">
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#142C4F] dark:text-[#F2B93B] tabular-nums">
                {avgRating ? `${avgRating} / 5` : isAm ? 'እውነተኛ' : 'Real Only'}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#0B1F3A] dark:text-white">
                {realReviews.length > 0
                  ? isAm ? `${realReviews.length} የወላጆች ግምገማ` : `${realReviews.length} verified reviews`
                  : isAm ? 'የተረጋገጡ ግምገማዎች' : 'Parent feedback'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {isAm ? 'ምንም የውሸት አስተያየት የለም' : 'No fabricated testimonials'}
              </p>
            </div>

            <div className="space-y-1 lg:pl-8">
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#142C4F] dark:text-[#F2B93B] tabular-nums">
                {subjectCount}
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#0B1F3A] dark:text-white">
                {isAm ? 'የሚሰጡ የትምህርት ዓይነቶች' : 'Subjects offered'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {isAm ? 'ሂሳብ፣ ሳይንስ፣ ቋንቋ እና ሌሎችም' : 'Math, sciences, languages & ICT'}
              </p>
            </div>

            <div className="space-y-1 lg:pl-8">
              <div className="font-display text-2xl sm:text-3xl font-extrabold text-[#142C4F] dark:text-[#F2B93B] tabular-nums">
                KG 1 – 12
              </div>
              <div className="text-xs sm:text-sm font-semibold text-[#0B1F3A] dark:text-white">
                {isAm ? 'ሁሉም የክፍል ደረጃዎች' : 'All school grades'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                {isAm ? 'ነፃ መተካት እና የ3 ቀን ኦንላይን ሙከራ' : 'Free replacement & 3-day online trial'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. ABOUT BIRHAN TUTORS */}
      <section id="about" className="py-16 lg:py-24 bg-[#F7F9FC] dark:bg-[#071529] scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-2xl overflow-hidden shadow-[0_20px_50px_-22px_rgba(11,31,58,0.28)] border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0F2340]">
              <img
                src={secondWhiteboardImg}
                alt="Tutor leading a focused mathematics lesson at a whiteboard"
                className="w-full aspect-[16/10] object-cover object-center"
              />
            </div>
          </div>

          <div className="lg:col-span-6 order-1 lg:order-2 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
              {isAm ? 'ስለ ብርሃን ቱተርስ' : 'About Birhan Tutors'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white leading-tight text-balance">
              {isAm
                ? 'ተማሪዎችን ከብቁ መምህራን ጋር የምናገናኝ አስተማማኝ የትምህርት አጋር'
                : 'Connecting students with qualified tutors for personalized learning'}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {isAm
                ? 'ብርሃን ቱተርስ በአዲስ አበባ ጀሞ ተመስርቶ በመላው ኢትዮጵያ የሚገኙ ቤተሰቦችንና ተማሪዎችን ከተረጋገጡ እና ብቁ መምህራን ጋር ያገናኛል። ዓላማችን እያንዳንዱ ተማሪ በራስ መተማመን እንዲማር፣ የትምህርት ድክመቶችን እንዲያሸንፍ እና ከፍተኛ ውጤት እንዲያመጣ መርዳት ነው።'
                : 'Our mission is to make trustworthy, high-quality tutoring simple for every family across Ethiopia. Rooted in Jemo, Addis Ababa, we carefully screen educators by Fayda ID, academic credentials, and English proficiency before pairing them with students for home-to-home or online one-to-one support.'}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-sm text-[#0B1F3A] dark:text-slate-100">
              {[
                isAm ? 'ፋይዳ መታወቂያና CV ምርመራ' : 'Fayda ID & CV verification',
                isAm ? 'AI የእንግሊዝኛ መግቢያ ፈተና' : 'AI English entrance evaluation',
                isAm ? 'የኢትዮጵያ እና IGCSE/SAT ሥርዓተ-ትምህርት' : 'National & international curricula',
                isAm ? 'አማርኛ፣ እንግሊዝኛ፣ ኦሮምኛ እና ትግርኛ' : 'Multilingual Ethiopian support',
              ].map((point) => (
                <div key={point} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#F2B93B] mt-0.5 shrink-0" />
                  <span className="font-medium">{point}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onFindTutor()}
                className="inline-flex items-center gap-2 text-sm font-bold text-[#142C4F] dark:text-[#F2B93B] hover:text-[#0B1F3A] dark:hover:text-amber-300 transition-colors"
              >
                <span>{isAm ? 'የተረጋገጡ መምህራንን ይመልከቱ' : 'Explore verified tutors'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. OUR SERVICES */}
      <section
        id="services"
        className="py-16 lg:py-24 bg-white dark:bg-[#0F2340] border-y border-slate-200/80 dark:border-white/10 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
                {isAm ? 'አገልግሎቶቻችን' : 'Our Services'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
                {isAm
                  ? 'ከKG 1 እስከ 12ኛ ክፍል የተሟላ የግል ትምህርት ድጋፍ'
                  : 'Focused tutoring across every core subject and milestone'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onGoLearnOnline}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#142C4F] dark:text-[#F2B93B] bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/15 rounded-xl hover:border-[#F2B93B] transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>{isAm ? 'ነፃ የክፍል 1–12 ግብዓቶች' : 'Free Grades 1–12 Resources'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {services.map((service) => {
              const Icon = service.icon;
              return (
                <button
                  key={service.title}
                  type="button"
                  onClick={() => onFindTutor(service.subjectFilter)}
                  className="group text-left p-6 rounded-2xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200/90 dark:border-white/10 hover:border-[#F2B93B] hover:bg-white dark:hover:bg-[#142C4F] hover:shadow-[0_14px_34px_-16px_rgba(11,31,58,0.22)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#142C4F] dark:bg-[#F2B93B]/15 text-[#F2B93B] flex items-center justify-center group-hover:scale-105 transition-transform">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white group-hover:text-[#142C4F] dark:group-hover:text-[#F2B93B] transition-colors">
                      {service.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {service.desc}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#142C4F] dark:text-[#F2B93B]">
                    <span>{isAm ? 'መምህር ፈልግ' : 'Find tutors'}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. HOW IT WORKS */}
      <section id="how-it-works" className="py-16 lg:py-24 bg-[#0B1F3A] text-white scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F2B93B]">
              {isAm ? 'እንዴት ይሰራል' : 'How It Works'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-white text-balance">
              {isAm
                ? 'በ4 ቀላል እርምጃዎች ትምህርት ይጀምሩ'
                : 'Start learning in four simple steps'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {howItWorks.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.num}
                  className="rounded-2xl bg-[#142C4F]/85 border border-white/10 p-6 space-y-4 hover:border-[#F2B93B]/60 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-nums text-xs font-bold px-2.5 py-1 rounded-lg bg-[#F2B93B] text-[#0B1F3A]">
                      {step.num}
                    </span>
                    <Icon className="w-5 h-5 text-[#F2B93B]" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-bold text-white">{step.title}</h3>
                    <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7. WHY CHOOSE US */}
      <section className="py-16 lg:py-24 bg-[#F7F9FC] dark:bg-[#071529] border-b border-slate-200/80 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-2xl space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
              {isAm ? 'ለምን እኛን ይምረጡ' : 'Why Choose Us'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
              {isAm
                ? 'ወላጆችና ተማሪዎች ብርሃን ቱተርስን የሚያምኑባቸው ምክንያቶች'
                : 'Built around trust, flexibility, and measurable progress'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {whyChooseUs.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className={`p-6 rounded-2xl bg-white dark:bg-[#0F2340] border border-slate-200/90 dark:border-white/10 shadow-[0_8px_24px_-18px_rgba(11,31,58,0.18)] space-y-3 ${
                    idx === 0 ? 'lg:col-span-2' : ''
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F2B93B]/18 text-[#B88414] dark:text-[#F2B93B] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. FEATURED TUTORS (REAL DATABASE PROFILES ONLY) */}
      <section
        id="featured-tutors"
        className="py-16 lg:py-24 bg-white dark:bg-[#0F2340] border-b border-slate-200/80 dark:border-white/10 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
                {isAm ? 'ተመራጭ መምህራን' : 'Featured Tutors'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
                {isAm
                  ? 'ከመረጃ ቋታችን የተረጋገጡ መምህራን'
                  : 'Meet verified educators ready to teach'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onFindTutor()}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] rounded-xl transition-colors self-start md:self-auto whitespace-nowrap shrink-0"
            >
              <span>{isAm ? 'ሁሉንም መምህራን እይ' : 'Browse full directory'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {featuredTutors.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredTutors.map((tutor) => {
                const photo = tutor.profilePhotoDataUrl || tutor.samplePhotoUrl;
                return (
                  <article
                    key={tutor.id}
                    className="rounded-2xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/10 p-6 flex flex-col justify-between gap-5 hover:border-[#F2B93B] hover:shadow-[0_14px_34px_-18px_rgba(11,31,58,0.28)] transition-all"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center gap-3.5">
                        {photo && !brokenTutorPhotos[tutor.id] ? (
                          <img
                            src={photo}
                            alt={tutor.fullName}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenTutorPhotos((prev) => ({ ...prev, [tutor.id]: true }))
                            }
                            className="w-14 h-14 rounded-xl object-cover object-top ring-2 ring-[#F2B93B]/40 shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-xl bg-[#142C4F] text-[#F2B93B] font-display font-bold text-base flex items-center justify-center shrink-0">
                            {tutor.fullName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-display text-base font-bold text-[#0B1F3A] dark:text-white truncate">
                            {tutor.fullName}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                            {tutor.educationSummary}
                          </p>
                          <p className="text-xs text-[#142C4F] dark:text-[#F2B93B] font-semibold mt-0.5 tabular-nums">
                            {tutor.experienceYears} yrs exp · {tutor.city}
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        <p className="font-medium text-[#0B1F3A] dark:text-slate-100">
                          {tutor.subjects.slice(0, 4).join(' · ')}
                        </p>
                        <p>{formatGradeRangeSummary(tutor.gradesTaught, lang)}</p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-200/80 dark:border-white/10 flex items-center justify-between gap-3">
                      <div className="text-sm font-bold text-[#142C4F] dark:text-[#F2B93B] tabular-nums">
                        {tutor.hourlyRateMin}–{tutor.hourlyRateMax} ETB/hr
                      </div>
                      <button
                        type="button"
                        onClick={() => onRequestTrialWithTutor(tutor)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#142C4F] hover:bg-[#0B1F3A] dark:bg-[#F2B93B] dark:text-[#0B1F3A] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{isAm ? 'መገለጫ እይ' : 'View Profile'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-dashed border-slate-300 dark:border-white/20 p-10 text-center max-w-2xl mx-auto space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#142C4F] text-[#F2B93B] flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
                  {isAm
                    ? 'የተረጋገጡ መምህራን እዚህ በቀጥታ ይታያሉ'
                    : 'Verified tutor profiles appear here as screening completes'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isAm
                    ? 'የውሸት መገለጫዎችን አናሳይም። ዛሬ ነፃ ጥያቄ ያስገቡ ወይም እንደ መምህር ያመልክቱ።'
                    : 'We display only real, approved educator profiles from our database. Post a free request to get matched, or apply to join our teaching team.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onPostRequest}
                  className="px-5 py-2.5 text-sm font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] rounded-xl transition-colors"
                >
                  {isAm ? 'መምህር ጠይቅ' : 'Post a Tutor Request'}
                </button>
                <button
                  type="button"
                  onClick={onBecomeTutor}
                  className="px-5 py-2.5 text-sm font-semibold text-[#142C4F] dark:text-white bg-white dark:bg-[#142C4F] border border-slate-300 dark:border-white/20 rounded-xl hover:border-[#142C4F] transition-colors"
                >
                  {isAm ? 'መምህር ይሁኑ' : 'Become a Tutor'}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 9. TESTIMONIALS (GENUINE REVIEWS ONLY) */}
      <section
        id="testimonials"
        className="py-16 lg:py-24 bg-[#F7F9FC] dark:bg-[#071529] border-b border-slate-200/80 dark:border-white/10 scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
                {isAm ? 'የወላጆችና የተማሪዎች አስተያየት' : 'Testimonials'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
                {isAm ? 'እውነተኛ ግምገማዎች ከቤተሰቦቻችን' : 'Genuine feedback from our families'}
              </h2>
            </div>
            {avgRating && (
              <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0F2340] border border-slate-200 dark:border-white/10 self-start md:self-auto">
                <Star className="w-4 h-4 fill-[#F2B93B] text-[#F2B93B]" />
                <span className="font-mono-nums text-sm font-bold text-[#0B1F3A] dark:text-white">
                  {avgRating} / 5
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-300">
                  ({realReviews.length})
                </span>
              </div>
            )}
          </div>

          {featuredReviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredReviews.map((rev) => {
                const stars = Math.min(5, Math.max(1, Math.round(rev.rating)));
                return (
                  <article
                    key={rev.id}
                    className="rounded-2xl bg-white dark:bg-[#0F2340] border border-slate-200 dark:border-white/10 p-6 flex flex-col justify-between gap-4 shadow-[0_8px_24px_-18px_rgba(11,31,58,0.16)]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-[#F2B93B]">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className={`w-4 h-4 ${n <= stars ? 'fill-[#F2B93B]' : 'text-slate-300 dark:text-slate-600'}`}
                            />
                          ))}
                        </div>
                        <Quote className="w-4 h-4 text-slate-300 dark:text-slate-600" />
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        &ldquo;{rev.comment.trim()}&rdquo;
                      </p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0B1F3A] dark:text-white">
                        {rev.parentDisplayName || (isAm ? 'የተረጋገጠ ወላጅ' : 'Verified Parent')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAm ? 'የተረጋገጠ' : 'Verified'}</span>
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-[#0F2340] border border-dashed border-slate-300 dark:border-white/20 p-10 text-center max-w-2xl mx-auto space-y-3">
              <ShieldCheck className="w-7 h-7 text-[#142C4F] dark:text-[#F2B93B] mx-auto" />
              <h3 className="font-display text-lg font-bold text-[#0B1F3A] dark:text-white">
                {isAm
                  ? 'እውነተኛ የወላጆች ግምገማዎች ብቻ ይታያሉ'
                  : 'Only genuine reviews from verified families'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {isAm
                  ? 'የውሸት ወይም የተፈጠሩ አስተያየቶችን አንጠቀምም። ከመጀመሪያው የትምህርት ስምምነት በኋላ የወላጆች ግምገማዎች እዚህ በቀጥታ ይታያሉ።'
                  : 'We never publish invented quotes. Verified parent and student reviews appear here automatically once tutoring matches begin.'}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 10. CALL TO ACTION */}
      <section className="py-16 lg:py-20 bg-gradient-to-r from-[#0B1F3A] via-[#142C4F] to-[#0B1F3A] text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#F2B93B]">
            {isAm ? 'ዛሬ ይጀምሩ' : 'Quality Education Starts With the Right Tutor.'}
          </p>
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white text-balance">
            {isAm
              ? 'ለልጅዎ የትምህርት ስኬት ዛሬ የመጀመሪያውን እርምጃ ይውሰዱ'
              : 'Ready to give your learner dedicated one-to-one support?'}
          </h2>
          <p className="text-sm sm:text-base text-slate-200 max-w-2xl mx-auto leading-relaxed">
            {isAm
              ? 'ወላጆችና ተማሪዎች ብቁ መምህር ያግኙ — ብቁ መምህራን ደግሞ ቡድናችንን ይቀላቀሉ።'
              : 'Parents and students can request a screened tutor in minutes. Qualified educators are invited to apply and teach with Birhan Tutors.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => onFindTutor()}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] rounded-xl shadow-lg shadow-black/25 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              <span>{isAm ? 'መምህር ፈልግ' : 'Find a Tutor'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBecomeTutor}
              className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/30 rounded-xl transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              <span>{isAm ? 'መምህር ሆነው ያመልክቱ' : 'Apply as a Tutor'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 11. WORKING CONTACT SECTION */}
      <section
        id="contact"
        className="py-16 lg:py-24 bg-[#F7F9FC] dark:bg-[#071529] scroll-mt-16"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Contact Information */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#B88414] dark:text-[#F2B93B]">
                {isAm ? 'ያግኙን' : 'Contact Us'}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1F3A] dark:text-white text-balance">
                {isAm ? 'ከብርሃን ቱተርስ ጋር በቀጥታ ይነጋገሩ' : 'Talk directly with our coordinator'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAm
                  ? 'ጥያቄ አለዎት? መምህር በፍጥነት ይፈልጋሉ? ከታች ባለው ቅጽ ይላኩልን ወይም በቀጥታ ይደውሉ።'
                  : 'Have questions about subjects, rates, online tutoring, or becoming a tutor? Send us a message or reach our office directly.'}
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-[#0F2340] border border-slate-200/90 dark:border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#142C4F] text-[#F2B93B] flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="text-sm">
                  <div className="font-semibold text-[#0B1F3A] dark:text-white">
                    {isAm ? 'ስልክ' : 'Phone Lines'}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 font-mono-nums text-slate-600 dark:text-slate-300">
                    <a href="tel:0948039021" className="hover:text-[#142C4F] dark:hover:text-[#F2B93B]">
                      0948039021
                    </a>
                    <span aria-hidden="true">/</span>
                    <a href="tel:0703144821" className="hover:text-[#142C4F] dark:hover:text-[#F2B93B]">
                      0703144821
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-[#0F2340] border border-slate-200/90 dark:border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#142C4F] text-[#F2B93B] flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4" />
                </div>
                <div className="text-sm min-w-0">
                  <div className="font-semibold text-[#0B1F3A] dark:text-white">
                    {isAm ? 'ኢሜይል' : 'Email'}
                  </div>
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="text-slate-600 dark:text-slate-300 hover:text-[#142C4F] dark:hover:text-[#F2B93B] break-all"
                  >
                    {CONTACT_EMAIL}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-[#0F2340] border border-slate-200/90 dark:border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#142C4F] text-[#F2B93B] flex items-center justify-center shrink-0">
                  <TelegramIcon className="w-4 h-4" />
                </div>
                <div className="text-sm space-y-1">
                  <div className="font-semibold text-[#0B1F3A] dark:text-white">
                    {isAm ? 'ቴሌግራም' : 'Telegram'}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <a
                      href={telegramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#229ED9] font-medium hover:underline"
                    >
                      {isAm ? 'ዋና የቴሌግራም ግሩፕ' : telegramHandle}
                    </a>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <a
                      href={DEFAULT_TELEGRAM_MESSAGE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-600 dark:text-slate-300 hover:text-[#229ED9] font-medium hover:underline"
                    >
                      {isAm ? 'ቀጥታ መልዕክት' : 'Direct Message'}
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-white dark:bg-[#0F2340] border border-slate-200/90 dark:border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#142C4F] text-[#F2B93B] flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="text-sm">
                  <div className="font-semibold text-[#0B1F3A] dark:text-white">
                    {isAm ? 'አድራሻ' : 'Office Location'}
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    Jemo, Addis Ababa, Ethiopia
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Working Validated Contact Form */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0F2340] border border-slate-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 shadow-[0_14px_40px_-24px_rgba(11,31,58,0.22)]">
            <h3 className="font-display text-xl font-bold text-[#0B1F3A] dark:text-white mb-1">
              {isAm ? 'መልዕክት ይላኩልን' : 'Send us a message'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-300 mb-6">
              {user
                ? isAm
                  ? 'መልዕክትዎ በቀጥታ ወደ ብርሃን ቱተርስ አስተባባሪ ዳሽቦርድ ይላካል።'
                  : 'Submitted directly to the Birhan Tutors coordinator inbox.'
                : isAm
                  ? 'ቅጹን ይሙሉ፤ ወዲያውኑ በኢሜይል፣ በቴሌግራም ወይም በመግባት መላክ ይችላሉ።'
                  : 'Fill in your details—send via email/Telegram instantly, or sign in to deliver directly to our inbox.'}
            </p>

            <form onSubmit={handleContactSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold text-[#0B1F3A] dark:text-slate-200"
                  >
                    {isAm ? 'ሙሉ ስም *' : 'Full Name *'}
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={isAm ? 'ስምዎን ያስገቡ' : 'Your full name'}
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/15 text-[#0B1F3A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F2B93B]/45 focus:border-[#142C4F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold text-[#0B1F3A] dark:text-slate-200"
                  >
                    {isAm ? 'ኢሜይል *' : 'Email Address *'}
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/15 text-[#0B1F3A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F2B93B]/45 focus:border-[#142C4F]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-phone"
                  className="block text-xs font-semibold text-[#0B1F3A] dark:text-slate-200"
                >
                  {isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="09xx xxx xxx"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/15 text-[#0B1F3A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F2B93B]/45 focus:border-[#142C4F] font-mono-nums"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-semibold text-[#0B1F3A] dark:text-slate-200"
                >
                  {isAm ? 'መልዕክት *' : 'Message *'}
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder={
                    isAm
                      ? 'የተማሪውን ክፍል፣ ትምህርት፣ ሰፈር ወይም ጥያቄዎን ይጻፉ...'
                      : 'Tell us the student grade, subject, preferred location or mode, and any questions...'
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] dark:bg-[#0B1F3A] border border-slate-200 dark:border-white/15 text-[#0B1F3A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F2B93B]/45 focus:border-[#142C4F] resize-y"
                />
              </div>

              {contactError && (
                <p role="alert" className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 rounded-lg px-3.5 py-2.5">
                  {contactError}
                </p>
              )}

              {contactSuccess && (
                <div role="status" className="space-y-3 text-xs sm:text-sm font-medium text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 rounded-lg px-4 py-3">
                  <p>{contactSuccess}</p>
                  {guestReadyDraft && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <a
                        href={mailtoHref}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#142C4F] rounded-lg hover:bg-[#0B1F3A]"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>{isAm ? 'በኢሜይል ላክ' : 'Send via Email'}</span>
                      </a>
                      <a
                        href={telegramShareHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#229ED9] rounded-lg hover:bg-[#1b86b8]"
                      >
                        <TelegramIcon className="w-3.5 h-3.5" />
                        <span>{isAm ? 'በቴሌግራም ላክ' : 'Send via Telegram'}</span>
                      </a>
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#0B1F3A] bg-[#F2B93B] rounded-lg hover:bg-[#E0A625]"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{isAm ? 'ግባና በቀጥታ ላክ' : 'Sign In & Submit'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submittingContact}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-[#0B1F3A] bg-[#F2B93B] hover:bg-[#E0A625] disabled:opacity-60 rounded-xl shadow-sm transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>
                  {submittingContact
                    ? isAm ? 'በመላክ ላይ...' : 'Sending...'
                    : isAm ? 'መልዕክት ላክ' : 'Send Message'}
                </span>
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
