/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Bell, ExternalLink, MapPin, MessageSquare, Phone, Send, X } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query, serverTimestamp, setDoc, where } from 'firebase/firestore';
import {
  auth,
  db,
  getAuthErrorCode,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import { TRANSLATIONS } from './i18n/translations';
import {
  SAMPLE_BABY_STUDENT_REQUEST,
  SAMPLE_TUTOR,
  type AdminPermissionKey,
  type AdminRole,
  type AgencyComplaint,
  type AgencyNotification,
  type AgencySettings,
  type AuditLogEntry,
  type ChatTarget,
  type Language,
  type MatchAgreement,
  type ParentRequest,
  type PaymentReceipt,
  type PromoCode,
  type SavedStudyItem,
  type SessionLog,
  type StudyGoal,
  type StudyMaterial,
  type TeacherEvaluation,
  type ComplaintNote,
  type TutorProfile,
  type TutorReview,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BirhanLogoMark, HeaderNav, type ActiveSection } from './components/HeaderNav';
import { HeroShowcase } from './components/HeroShowcase';
import { BirhanLandingPage } from './components/BirhanLandingPage';
import {
  HomeAboutSection,
  HomeContactSection,
  HomeFaqSection,
  HomeServicesSection,
  HomeTelegramSection,
  HomeTestimonialsSection,
} from './components/HomeSections';
import { TelegramIcon } from './components/TelegramIcon';
import {
  DEFAULT_TELEGRAM_MESSAGE_URL,
  resolveAgencyTelegramHandle,
  resolveAgencyTelegramUrl,
} from './utils/platformConfig';
import { sendTelegramAlert } from './utils/telegramAlert';
import { DirectorySection } from './components/DirectorySection';
import {
  AgencyComparisonSection,
  CurriculumTracksSection,
  TutorMatchQuizSection,
  type DirectoryFilterPayload,
} from './components/AgencyBenchmarkSections';
import { TuitionPlannerSection } from './components/TuitionPlannerSection';
import { ParentApplicationForm } from './components/ParentApplicationForm';
import { TutorApplicationForm } from './components/TutorApplicationForm';
import { AgreementsSection } from './components/AgreementsSection';
import { ChatSection } from './components/ChatSection';
import { AdminPortalSection } from './components/AdminPortalSection';
import { MatchProposalModal } from './components/MatchProposalModal';
import { AssistantChatbot } from './components/AssistantChatbot';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineLearningPage } from './components/OnlineLearningPage';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import { PolicyModal, type PolicyTab } from './components/PolicyModal';

function BirhanTutorsApp() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('birhan_lang') || localStorage.getItem('begara_lang');
    if (saved === 'en' || saved === 'am' || saved === 'om' || saved === 'ti') {
      return saved;
    }
    return 'en';
  });

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('birhan_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1120' : '#1D4ED8');
    try {
      localStorage.setItem('birhan_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const [activeSection, setActiveSection] = useState<ActiveSection>('directory');
  const [directoryTab, setDirectoryTab] = useState<'tutors' | 'parents'>('tutors');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [publicTutors, setPublicTutors] = useState<TutorProfile[]>([]);
  const [publicParents, setPublicParents] = useState<ParentRequest[]>([]);
  const [myParentRequests, setMyParentRequests] = useState<ParentRequest[]>([]);
  const [myTutorProfiles, setMyTutorProfiles] = useState<TutorProfile[]>([]);
  const [myMatches, setMyMatches] = useState<MatchAgreement[]>([]);

  const [adminParents, setAdminParents] = useState<ParentRequest[]>([]);
  const [adminTutors, setAdminTutors] = useState<TutorProfile[]>([]);
  const [adminMatches, setAdminMatches] = useState<MatchAgreement[]>([]);
  const [adminSessionLogs, setAdminSessionLogs] = useState<SessionLog[]>([]);

  const [publicReviews, setPublicReviews] = useState<TutorReview[]>([]);
  const [mySessionLogs, setMySessionLogs] = useState<SessionLog[]>([]);
  const [savedStudyItems, setSavedStudyItems] = useState<SavedStudyItem[]>([]);
  const [studyGoal, setStudyGoal] = useState<StudyGoal | null>(null);
  const [activePromoCodes, setActivePromoCodes] = useState<PromoCode[]>([]);
  const [adminPromoCodes, setAdminPromoCodes] = useState<PromoCode[]>([]);
  const [agencySettings, setAgencySettings] = useState<AgencySettings | null>(null);
  const [publicSiteConfig, setPublicSiteConfig] = useState<Partial<AgencySettings> | null>(null);
  const [myReceipts, setMyReceipts] = useState<PaymentReceipt[]>([]);
  const [allReceipts, setAllReceipts] = useState<PaymentReceipt[]>([]);
  const [myNotifications, setMyNotifications] = useState<AgencyNotification[]>([]);
  const [myComplaints, setMyComplaints] = useState<AgencyComplaint[]>([]);
  const [allComplaints, setAllComplaints] = useState<AgencyComplaint[]>([]);
  const [complaintNotes, setComplaintNotes] = useState<ComplaintNote[]>([]);
  const [teacherEvaluations, setTeacherEvaluations] = useState<TeacherEvaluation[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [policyTab, setPolicyTab] = useState<PolicyTab | null>(null);
  const [directoryExternalFilter, setDirectoryExternalFilter] =
    useState<DirectoryFilterPayload | null>(null);
  const [showFullPublicHome, setShowFullPublicHome] = useState(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [dismissedAlerts, setDismissedAlerts] = useState(false);
  const [signInNotice, setSignInNotice] = useState<{
    message: string;
    showOpenInNewTab?: boolean;
  } | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const signInAttemptRef = useRef(0);

  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [proposeTutor, setProposeTutor] = useState<TutorProfile | null>(null);
  const [proposeParent, setProposeParent] = useState<ParentRequest | null>(null);
  const [proposeIsTrial, setProposeIsTrial] = useState(false);
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null);

  const t = TRANSLATIONS[lang];

  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole>('admin');
  const [adminPermissions, setAdminPermissions] = useState<AdminPermissionKey[] | null>(null);
  const normalizedUserEmail = (user?.email || '').trim().toLowerCase();
  const isSuperAdmin = Boolean(
    user?.emailVerified &&
      (normalizedUserEmail === 'nbrete2013@gmail.com' || (isAdmin && adminRole === 'super_admin'))
  );

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    localStorage.setItem('birhan_lang', nextLang);
  };

  useEffect(() => {
    testConnection();
    // Capture ?ref=CODE for anti-duplicate referral tracking
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase() || '';
      if (/^[A-Z0-9]{4,24}$/.test(refParam)) {
        sessionStorage.setItem('birhan_pending_ref', refParam);
      }
    } catch {
      // Ignore storage access errors
    }
    // Load public non-sensitive Telegram URL & headline pricing (works without login)
    getDoc(doc(db, 'publicSiteConfig', 'config'))
      .then((snap) => {
        if (snap.exists()) {
          setPublicSiteConfig(snap.data() as Partial<AgencySettings>);
        }
      })
      .catch(() => {});
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        setSigningIn(false);
        setSignInNotice(null);
      }
    });
    return unsub;
  }, []);

  // Process pending referral code once after verified sign-in (doc ID == referredUid prevents duplicates)
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let pendingCode = '';
    try {
      pendingCode = (sessionStorage.getItem('birhan_pending_ref') || '').trim().toUpperCase();
    } catch {
      return;
    }
    if (!/^[A-Z0-9]{4,24}$/.test(pendingCode)) return;
    try {
      sessionStorage.removeItem('birhan_pending_ref');
    } catch {
      // Ignore
    }
    (async () => {
      try {
        const codeSnap = await getDoc(doc(db, 'referralCodes', pendingCode));
        if (!codeSnap.exists()) return;
        const referrerUid = String(codeSnap.data()?.referrerUid || '');
        if (!referrerUid || referrerUid === user.uid) return; // Block self-referrals
        const existingRef = await getDoc(doc(db, 'referralEvents', user.uid));
        if (existingRef.exists()) return; // Already referred once
        await setDoc(doc(db, 'referralEvents', user.uid), {
          referrerUid,
          referrerCode: pendingCode,
          referredUid: user.uid,
          referredName: (user.displayName || user.email?.split('@')[0] || 'New Member').slice(0, 100),
          status: 'verified',
          createdAtIso: new Date().toISOString(),
          createdAt: serverTimestamp(),
        });
        sendTelegramAlert(user, 'referral_registered', { referralCode: pendingCode }).catch(() => {});
      } catch {
        // Ignore duplicate or offline errors
      }
    })();
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setIsAdmin(false);
      setAdminRole('admin');
      setAdminPermissions(null);
      return;
    }
    if ((user.email || '').trim().toLowerCase() === 'nbrete2013@gmail.com') {
      setIsAdmin(true);
      setAdminRole('super_admin');
      setAdminPermissions(null);
      return;
    }
    let cancelled = false;
    setIsAdmin(false);
    setAdminRole('admin');
    setAdminPermissions(null);
    getDoc(doc(db, 'admins', user.uid))
      .then((snap) => {
        if (!cancelled && auth.currentUser?.uid === user.uid) {
          const data = snap.exists() ? snap.data() : null;
          const isActive = Boolean(data && data.active !== false);
          setIsAdmin(isActive);
          if (isActive && data) {
            const roleVal = data.role as AdminRole | undefined;
            setAdminRole(roleVal || 'admin');
            setAdminPermissions(Array.isArray(data.permissions) ? (data.permissions as AdminPermissionKey[]) : null);
          } else {
            setAdminRole('admin');
            setAdminPermissions(null);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsAdmin(false);
          setAdminRole('admin');
          setAdminPermissions(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const fetchPublicDirectory = useCallback(async () => {
    setLoadingDirectory(true);
    try {
      const tutorsQ = query(
        collection(db, 'tutors'),
        where('status', '==', 'approved'),
        limit(50)
      );
      const parentsQ = query(
        collection(db, 'parents'),
        where('status', 'in', ['open', 'matched']),
        limit(50)
      );

      const [tutorsSnap, parentsSnap, reviewsSnap] = await Promise.all([
        getDocs(tutorsQ),
        getDocs(parentsQ),
        getDocs(query(collection(db, 'tutorReviews'), limit(100))),
      ]);

      setPublicTutors(
        tutorsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TutorProfile, 'id'>),
        }))
      );
      setPublicParents(
        parentsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ParentRequest, 'id'>),
        }))
      );
      setPublicReviews(
        reviewsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TutorReview, 'id'>),
        }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'tutors|parents');
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  const fetchStudyMaterials = useCallback(async () => {
    setLoadingMaterials(true);
    try {
      const useAdminQuery = Boolean(isAdmin && auth.currentUser);
      const q = useAdminQuery
        ? query(collection(db, 'studyMaterials'), limit(60))
        : query(
            collection(db, 'studyMaterials'),
            where('published', '==', true),
            limit(60)
          );
      const snap = await getDocs(q);
      setStudyMaterials(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StudyMaterial, 'id'>),
        }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'studyMaterials');
    } finally {
      setLoadingMaterials(false);
    }
  }, [isAdmin]);

  const fetchUserRecords = useCallback(async () => {
    const activeAuthUser = auth.currentUser;
    if (
      !authReady ||
      !user ||
      !user.emailVerified ||
      !activeAuthUser ||
      activeAuthUser.uid !== user.uid
    ) {
      setMyParentRequests([]);
      setMyTutorProfiles([]);
      setMyMatches([]);
      setMySessionLogs([]);
      setSavedStudyItems([]);
      setStudyGoal(null);
      setActivePromoCodes([]);
      setAgencySettings(null);
      setMyReceipts([]);
      setMyNotifications([]);
      setMyComplaints([]);
      setUnreadMessagesCount(0);
      return;
    }

    const uid = activeAuthUser.uid;

    try {
      // Ensure the client's auth ID token is attached before running protected list queries
      await activeAuthUser.getIdToken();
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;

      const results = await Promise.allSettled([
        getDocs(
          query(
            collection(db, 'parents'),
            where('ownerId', '==', uid),
            limit(25)
          )
        ),
        getDocs(
          query(
            collection(db, 'tutors'),
            where('ownerId', '==', uid),
            limit(25)
          )
        ),
        getDocs(
          query(
            collection(db, 'matchAgreements'),
            where('parentOwnerId', '==', uid),
            limit(30)
          )
        ),
        getDocs(
          query(
            collection(db, 'matchAgreements'),
            where('tutorOwnerId', '==', uid),
            limit(30)
          )
        ),
        getDocs(
          query(
            collection(db, 'sessionLogs'),
            where('parentOwnerId', '==', uid),
            limit(60)
          )
        ),
        getDocs(
          query(
            collection(db, 'sessionLogs'),
            where('tutorOwnerId', '==', uid),
            limit(60)
          )
        ),
        getDocs(
          query(
            collection(db, 'savedStudyItems'),
            where('ownerId', '==', uid),
            limit(40)
          )
        ),
        getDoc(doc(db, 'studyGoals', uid)),
        getDocs(
          query(
            collection(db, 'promoCodes'),
            where('active', '==', true),
            limit(50)
          )
        ),
        getDoc(doc(db, 'supportThreads', uid)),
        getDoc(doc(db, 'agencySettings', 'config')),
        getDocs(
          query(
            collection(db, 'paymentReceipts'),
            where('payerUid', '==', uid),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'notifications'),
            where('recipientUid', '==', uid),
            limit(50)
          )
        ),
        getDocs(
          query(
            collection(db, 'complaints'),
            where('ownerId', '==', uid),
            limit(50)
          )
        ),
      ]);

      // Ignore stale responses if the user signed out or switched accounts mid-request
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;

      const [
        myParentsRes,
        myTutorsRes,
        matchParentRes,
        matchTutorRes,
        logsParentRes,
        logsTutorRes,
        savedRes,
        goalRes,
        promoRes,
        threadRes,
        settingsRes,
        myReceiptsRes,
        myNotificationsRes,
        myComplaintsRes,
      ] = results;

      const labeledFailures: Array<{ path: string; reason: unknown }> = [];
      const checkResult = <T,>(
        res: PromiseSettledResult<T>,
        path: string,
        optional = false
      ): T | null => {
        if (res.status === 'fulfilled') return res.value;
        if (!optional) labeledFailures.push({ path, reason: res.reason });
        return null;
      };

      const myParentsSnap = checkResult(myParentsRes, 'parents');
      const myTutorsSnap = checkResult(myTutorsRes, 'tutors');
      const matchParentSnap = checkResult(matchParentRes, 'matchAgreements');
      const matchTutorSnap = checkResult(matchTutorRes, 'matchAgreements');
      const logsParentSnap = checkResult(logsParentRes, 'sessionLogs');
      const logsTutorSnap = checkResult(logsTutorRes, 'sessionLogs');
      const savedSnap = checkResult(savedRes, 'savedStudyItems');
      const goalSnap = checkResult(goalRes, 'studyGoals', true);
      const promoSnap = checkResult(promoRes, 'promoCodes', true);
      const threadSnap = checkResult(threadRes, 'supportThreads', true);
      const settingsSnap = checkResult(settingsRes, 'agencySettings', true);
      const myReceiptsSnap = checkResult(myReceiptsRes, 'paymentReceipts', true);
      const myNotificationsSnap = checkResult(myNotificationsRes, 'notifications', true);
      const myComplaintsSnap = checkResult(myComplaintsRes, 'complaints', true);

      if (myParentsSnap) {
        setMyParentRequests(
          myParentsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ParentRequest, 'id'>),
          }))
        );
      }
      if (myTutorsSnap) {
        setMyTutorProfiles(
          myTutorsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TutorProfile, 'id'>),
          }))
        );
      }

      if (matchParentSnap || matchTutorSnap) {
        const mergedMap = new Map<string, MatchAgreement>();
        [
          ...(matchParentSnap?.docs || []),
          ...(matchTutorSnap?.docs || []),
        ].forEach((d) => {
          mergedMap.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<MatchAgreement, 'id'>),
          });
        });
        setMyMatches(Array.from(mergedMap.values()));
      }

      if (logsParentSnap || logsTutorSnap) {
        const mergedLogs = new Map<string, SessionLog>();
        [
          ...(logsParentSnap?.docs || []),
          ...(logsTutorSnap?.docs || []),
        ].forEach((d) => {
          mergedLogs.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<SessionLog, 'id'>),
          });
        });
        setMySessionLogs(Array.from(mergedLogs.values()));
      }

      if (savedSnap) {
        setSavedStudyItems(
          savedSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SavedStudyItem, 'id'>),
          }))
        );
      }

      if (goalSnap && goalSnap.exists()) {
        setStudyGoal({
          id: goalSnap.id,
          ...(goalSnap.data() as Omit<StudyGoal, 'id'>),
        });
      } else if (goalRes.status === 'fulfilled') {
        setStudyGoal(null);
      }

      if (promoSnap) {
        setActivePromoCodes(
          promoSnap.docs.map((d) => ({
            ...(d.data() as PromoCode),
          }))
        );
      }

      if (settingsSnap && settingsSnap.exists()) {
        setAgencySettings(settingsSnap.data() as AgencySettings);
      }
      if (myReceiptsSnap) {
        setMyReceipts(
          myReceiptsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentReceipt, 'id'>),
          }))
        );
      }
      if (myNotificationsSnap) {
        const list = myNotificationsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AgencyNotification, 'id'>),
        }));
        list.sort((a, b) => {
          const am = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || 0;
          const bm = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || 0;
          return bm - am;
        });
        setMyNotifications(list);
      }
      if (myComplaintsSnap) {
        setMyComplaints(
          myComplaintsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AgencyComplaint, 'id'>),
          }))
        );
      }

      if (!isAdmin && threadSnap && threadSnap.exists()) {
        const lastRole = threadSnap.data()?.lastSenderRole;
        const lastSeenKey = `birhan_last_msg_seen_${uid}`;
        const updatedMs = threadSnap.data()?.updatedAt?.toMillis?.() || 0;
        const seenMs = Number(localStorage.getItem(lastSeenKey) || '0');
        setUnreadMessagesCount(lastRole === 'admin' && updatedMs > seenMs ? 1 : 0);
      }

      if (labeledFailures.length > 0 && auth.currentUser?.uid === uid) {
        const failedPaths = Array.from(new Set(labeledFailures.map((f) => f.path))).join('|');
        const firstErr = labeledFailures[0].reason;
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        console.warn('Some user records could not be loaded:', failedPaths, msg);
      }
    } catch (err) {
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('Skipping user record refresh after auth/network change:', msg);
    }
  }, [authReady, user, isAdmin]);

  const fetchAdminRecords = useCallback(async () => {
    const activeAuthUser = auth.currentUser;
    if (!authReady || !isAdmin || !activeAuthUser || !user || activeAuthUser.uid !== user.uid) {
      setAdminParents([]);
      setAdminTutors([]);
      setAdminMatches([]);
      setAdminSessionLogs([]);
      setAdminPromoCodes([]);
      setAllReceipts([]);
      setAllComplaints([]);
      setComplaintNotes([]);
      setTeacherEvaluations([]);
      setAuditLogs([]);
      return;
    }

    const uid = activeAuthUser.uid;

    try {
      await activeAuthUser.getIdToken();
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;

      const [
        allParentsSnap,
        allTutorsSnap,
        allMatchesSnap,
        allLogsSnap,
        allPromosSnap,
        threadsSnap,
        allReceiptsSnap,
        allComplaintsSnap,
        complaintNotesSnap,
        teacherEvalsSnap,
        auditLogsSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'parents'), limit(100))),
        getDocs(query(collection(db, 'tutors'), limit(100))),
        getDocs(query(collection(db, 'matchAgreements'), limit(100))),
        getDocs(query(collection(db, 'sessionLogs'), limit(100))),
        getDocs(query(collection(db, 'promoCodes'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'supportThreads'), limit(100))),
        getDocs(query(collection(db, 'paymentReceipts'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'complaints'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'complaintNotes'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'teacherEvaluations'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'auditLogs'), limit(100))).catch(() => null),
      ]);

      if (!auth.currentUser || auth.currentUser.uid !== uid) return;

      setAdminParents(
        allParentsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ParentRequest, 'id'>),
        }))
      );
      setAdminTutors(
        allTutorsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TutorProfile, 'id'>),
        }))
      );
      setAdminMatches(
        allMatchesSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MatchAgreement, 'id'>),
        }))
      );
      setAdminSessionLogs(
        allLogsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SessionLog, 'id'>),
        }))
      );
      if (allPromosSnap) {
        setAdminPromoCodes(
          allPromosSnap.docs.map((d) => ({
            ...(d.data() as PromoCode),
          }))
        );
      }
      if (allReceiptsSnap) {
        setAllReceipts(
          allReceiptsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentReceipt, 'id'>),
          }))
        );
      }
      if (allComplaintsSnap) {
        setAllComplaints(
          allComplaintsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AgencyComplaint, 'id'>),
          }))
        );
      }
      if (complaintNotesSnap) {
        setComplaintNotes(
          complaintNotesSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ComplaintNote, 'id'>),
          }))
        );
      }
      if (teacherEvalsSnap) {
        setTeacherEvaluations(
          teacherEvalsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TeacherEvaluation, 'id'>),
          }))
        );
      }
      if (auditLogsSnap) {
        const list = auditLogsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AuditLogEntry, 'id'>),
        }));
        list.sort((a, b) => {
          const am = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || 0;
          const bm = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || 0;
          return bm - am;
        });
        setAuditLogs(list);
      }

      const unreadForAdmin = threadsSnap.docs.filter(
        (d) => d.data()?.lastSenderRole !== 'admin'
      ).length;
      setUnreadMessagesCount(unreadForAdmin);
    } catch (err) {
      if (!auth.currentUser || auth.currentUser.uid !== uid) return;
      handleFirestoreError(err, OperationType.LIST, 'admin_records');
    }
  }, [authReady, isAdmin, user]);

  const refreshAll = useCallback(() => {
    fetchPublicDirectory();
    fetchUserRecords();
    fetchAdminRecords();
    fetchStudyMaterials();
  }, [fetchPublicDirectory, fetchUserRecords, fetchAdminRecords, fetchStudyMaterials]);

  useEffect(() => {
    fetchPublicDirectory();
  }, [fetchPublicDirectory]);

  useEffect(() => {
    fetchStudyMaterials();
  }, [fetchStudyMaterials]);

  useEffect(() => {
    fetchUserRecords();
  }, [fetchUserRecords]);

  useEffect(() => {
    fetchAdminRecords();
  }, [fetchAdminRecords]);

  const openInNewTabUrl = typeof window !== 'undefined' ? window.location.href : '';

  const handleSignIn = async () => {
    const attemptId = signInAttemptRef.current + 1;
    signInAttemptRef.current = attemptId;
    setSignInNotice(null);
    setSigningIn(true);
    const isInIframe =
      typeof window !== 'undefined' &&
      (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();

    try {
      await signInWithGoogle();
    } catch (err) {
      if (attemptId !== signInAttemptRef.current) {
        return;
      }
      const code = getAuthErrorCode(err);
      if (code === 'auth/cancelled-popup-request') {
        setSignInNotice({
          message: 'The previous sign-in window was cancelled. Please click Sign in again.',
          showOpenInNewTab: isInIframe,
        });
        return;
      }
      if (code === 'auth/popup-closed-by-user') {
        setSignInNotice({
          message: isInIframe
            ? 'The Google sign-in window closed before finishing. Your browser or preview frame may block sign-in popups—try again or open the app in a new tab.'
            : 'The Google sign-in window was closed before finishing. Please click Sign in again.',
          showOpenInNewTab: isInIframe,
        });
        return;
      }
      if (code === 'auth/popup-blocked') {
        setSignInNotice({
          message:
            'Your browser blocked the Google sign-in popup. Allow popups for this site or open the app in a new tab to sign in.',
          showOpenInNewTab: true,
        });
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        setSignInNotice({
          message:
            'This app domain is not yet authorized for Google Sign-In in Firebase Authentication.',
          showOpenInNewTab: false,
        });
        return;
      }
      if (code === 'auth/operation-not-allowed') {
        setSignInNotice({
          message: 'Google Sign-In is currently disabled for this Firebase project.',
          showOpenInNewTab: false,
        });
        return;
      }
      if (code === 'auth/network-request-failed') {
        setSignInNotice({
          message: 'Network error while connecting to Google Sign-In. Check your internet connection and try again.',
          showOpenInNewTab: false,
        });
        return;
      }
      console.error('Sign in failed:', err);
      setSignInNotice({
        message: 'Google sign-in could not be completed. Please try again or open the app in a new tab.',
        showOpenInNewTab: true,
      });
    } finally {
      if (attemptId === signInAttemptRef.current) {
        setSigningIn(false);
      }
    }
  };

  const handleSignOut = async () => {
    setMyParentRequests([]);
    setMyTutorProfiles([]);
    setMyMatches([]);
    setMySessionLogs([]);
    setSavedStudyItems([]);
    setStudyGoal(null);
    setActivePromoCodes([]);
    setAdminParents([]);
    setAdminTutors([]);
    setAdminMatches([]);
    setAdminSessionLogs([]);
    setAdminPromoCodes([]);
    setAgencySettings(null);
    setMyReceipts([]);
    setAllReceipts([]);
    setMyNotifications([]);
    setMyComplaints([]);
    setAllComplaints([]);
    setComplaintNotes([]);
    setTeacherEvaluations([]);
    setAuditLogs([]);
    setShowNotifications(false);
    setUnreadMessagesCount(0);
    setIsAdmin(false);
    setAdminRole('admin');
    setShowFullPublicHome(false);
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  const navigateToSection = (section: ActiveSection, scrollToDirectory = false) => {
    setActiveSection(section);
    if (section === 'directory' && scrollToDirectory) {
      setShowFullPublicHome(true);
    }
    setTimeout(() => {
      if (section === 'directory' && scrollToDirectory) {
        const el = document.getElementById('directory');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 60);
  };

  const goHomeTop = () => {
    setShowFullPublicHome(false);
    setActiveSection('directory');
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 40);
  };

  const openChat = (target: ChatTarget) => {
    setChatTarget(target);
    navigateToSection('messages');
  };

  const pendingAdminCount = isAdmin
    ? adminParents.filter((p) => p.status === 'pending_review').length +
      adminTutors.filter((tut) => tut.status === 'pending_review').length +
      adminMatches.filter((m) => m.status === 'pending_admin_approval').length
    : 0;
  const approvedMatchCount = myMatches.filter((m) => m.status === 'approved').length;

  const markMessagesSeen = () => {
    if (user && !isAdmin) {
      localStorage.setItem(`birhan_last_msg_seen_${user.uid}`, String(Date.now()));
      setUnreadMessagesCount(0);
    }
  };

  const handleAnchorNavigate = (sectionId: string) => {
    setActiveSection('directory');
    setShowFullPublicHome(false);
    setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  };

  const handleFindTutor = (subject?: string) => {
    setActiveSection('directory');
    setDirectoryTab('tutors');
    setShowFullPublicHome(true);
    if (subject) {
      setDirectoryExternalFilter({ subject, nonce: Date.now() });
    }
    setTimeout(() => {
      const el = document.getElementById('directory');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      else window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 80);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] dark:bg-[#071529] text-[#0B1F3A] dark:text-[#F7F9FC]">
      <OfflineIndicator t={t} />
      <HeaderNav
        t={t}
        lang={lang}
        onChangeLang={handleChangeLang}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        activeSection={activeSection}
        onNavigate={(section) => {
          if (section === 'messages') markMessagesSeen();
          navigateToSection(section, section === 'directory');
        }}
        onGoHome={goHomeTop}
        onAnchorNavigate={handleAnchorNavigate}
        onFindTutor={() => handleFindTutor()}
        onRegister={() => navigateToSection('parent-apply')}
        user={user}
        isAdmin={isAdmin || isSuperAdmin}
        unreadMessagesCount={unreadMessagesCount}
        notificationsCount={myNotifications.filter((n) => !n.read).length}
        pendingAdminCount={pendingAdminCount}
        approvedMatchCount={approvedMatchCount}
        onOpenNotifications={() => setShowNotifications(true)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        signingIn={signingIn}
        telegramUrl={resolveAgencyTelegramUrl(agencySettings || publicSiteConfig)}
      />

      {signInNotice && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800/70 px-4 py-2 text-xs text-amber-950 dark:text-amber-100 no-print">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{signInNotice.message}</span>
              {signInNotice.showOpenInNewTab && openInNewTabUrl && (
                <a
                  href={openInNewTabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline text-[#1D4ED8] dark:text-blue-300 hover:text-[#1E40AF]"
                >
                  <span>Open in new tab</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSignInNotice(null)}
              className="p-0.5 text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white"
              aria-label="Dismiss sign-in notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {user &&
        !dismissedAlerts &&
        (unreadMessagesCount > 0 || pendingAdminCount > 0 || approvedMatchCount > 0) && (
          <div className="bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-800/70 px-4 py-2 text-xs text-blue-950 dark:text-blue-100 no-print">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <Bell className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                {unreadMessagesCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      markMessagesSeen();
                      navigateToSection('messages');
                    }}
                    className="font-semibold underline hover:text-[#1D4ED8] dark:hover:text-blue-300"
                  >
                    {unreadMessagesCount} {t.unreadMessagesAlert}
                  </button>
                )}
                {isAdmin && pendingAdminCount > 0 && (
                  <button
                    type="button"
                    onClick={() => navigateToSection('admin')}
                    className="font-semibold underline hover:text-[#1D4ED8] dark:hover:text-blue-300"
                  >
                    {pendingAdminCount} {t.pendingAdminAlert}
                  </button>
                )}
                {!isAdmin && approvedMatchCount > 0 && (
                  <button
                    type="button"
                    onClick={() => navigateToSection('agreements')}
                    className="font-semibold underline hover:text-[#1D4ED8] dark:hover:text-blue-300"
                  >
                    {t.approvedMatchAlert}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDismissedAlerts(true)}
                className="p-0.5 text-emerald-700 dark:text-blue-300 hover:text-blue-950 dark:hover:text-white"
                aria-label="Dismiss alert"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      <main className="flex-1">
        {activeSection === 'directory' && !user && !showFullPublicHome && (
          <div className="animate-view-enter">
            <BirhanLandingPage
              lang={lang}
              user={user}
              tutors={publicTutors}
              reviews={publicReviews}
              agencySettings={agencySettings || publicSiteConfig}
              onSignIn={handleSignIn}
              onFindTutor={(subject) => handleFindTutor(subject)}
              onBecomeTutor={() => navigateToSection('tutor-apply')}
              onPostRequest={() => navigateToSection('parent-apply')}
              onGoLearnOnline={() => navigateToSection('learn')}
              onRequestTrialWithTutor={(tutor) => {
                setProposeIsTrial(true);
                setProposeTutor(tutor);
              }}
            />
          </div>
        )}

        {activeSection === 'directory' && (user || showFullPublicHome) && (
          <div className="animate-view-enter">
            <HeroShowcase
              lang={lang}
              onChangeLang={handleChangeLang}
              t={t}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
              onGoMessages={() => navigateToSection('messages')}
              onOpenSampleTutor={() => {
                setDirectoryTab('tutors');
                navigateToSection('directory', true);
              }}
              onOpenSampleStudent={() => {
                setDirectoryTab('parents');
                navigateToSection('directory', true);
              }}
            />

            <TutorMatchQuizSection
              lang={lang}
              tutors={publicTutors}
              reviews={publicReviews}
              onApplyFilter={(filter) => {
                setDirectoryTab('tutors');
                setDirectoryExternalFilter({ ...filter, nonce: Date.now() });
                const el = document.getElementById('directory');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              onRequestTrialWithTutor={(tutor) => {
                setProposeIsTrial(true);
                setProposeTutor(tutor);
              }}
              onProposeWithTutor={(tutor) => {
                setProposeIsTrial(false);
                setProposeTutor(tutor);
              }}
              onGoParentForm={() => navigateToSection('parent-apply')}
            />

            <DirectorySection
              t={t}
              lang={lang}
              activeTab={directoryTab}
              onChangeTab={setDirectoryTab}
              tutors={publicTutors}
              parentRequests={publicParents}
              myParentRequests={myParentRequests}
              sessionLogs={isAdmin ? adminSessionLogs : mySessionLogs}
              matches={isAdmin ? adminMatches : myMatches}
              reviews={publicReviews}
              loading={loadingDirectory}
              externalFilter={directoryExternalFilter}
              onProposeWithTutor={(tutor) => {
                setProposeIsTrial(false);
                setProposeTutor(tutor);
              }}
              onRequestTrialWithTutor={(tutor) => {
                setProposeIsTrial(true);
                setProposeTutor(tutor);
              }}
              onProposeWithParent={(req) => {
                setProposeIsTrial(false);
                setProposeParent(req);
              }}
              onOpenSafetyChat={(prefill) => {
                try {
                  sessionStorage.setItem('birhan_chat_prefill', prefill);
                } catch {
                  // Ignore storage errors
                }
                if (user) {
                  openChat({
                    kind: 'support',
                    threadId: user.uid,
                    userDisplayName: user.displayName || user.email?.split('@')[0] || 'Member',
                    userRole:
                      myTutorProfiles.length > 0 && myParentRequests.length === 0
                        ? 'tutor'
                        : 'parent',
                  });
                } else {
                  navigateToSection('messages');
                }
              }}
            />

            <HomeAboutSection
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
            />

            <HomeServicesSection
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
              onGoLearnOnline={() => navigateToSection('learn')}
              onSelectSubject={(subject) => {
                setDirectoryExternalFilter({ subject, nonce: Date.now() });
                const el = document.getElementById('directory');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              onSelectCity={(city) => {
                setDirectoryExternalFilter({ city, nonce: Date.now() });
                const el = document.getElementById('directory');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <CurriculumTracksSection
              lang={lang}
              onSelectTrackFilter={(filter) => {
                setDirectoryTab('tutors');
                setDirectoryExternalFilter({ ...filter, nonce: Date.now() });
                const el = document.getElementById('directory');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              onGoLearnOnline={() => navigateToSection('learn')}
              onGoParentForm={() => navigateToSection('parent-apply')}
            />

            <TuitionPlannerSection
              t={t}
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
            />

            <AgencyComparisonSection
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
              onGoLearnOnline={() => navigateToSection('learn')}
            />

            <HomeTestimonialsSection
              lang={lang}
              reviews={publicReviews}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onBrowseTutors={() => {
                const el = document.getElementById('directory');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <HomeFaqSection lang={lang} />

            <HomeTelegramSection
              lang={lang}
              agencySettings={agencySettings || publicSiteConfig}
            />

            <HomeContactSection
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
              onGoLearnOnline={() => navigateToSection('learn')}
              onGoMessages={() => navigateToSection('messages')}
            />

            {/* Bottom Role Entry CTA Band */}
            <section className="bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 py-12 lg:py-14">
              <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
                <div className="space-y-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight text-balance">
                    {t.ctaBannerTitle}{' '}
                    <span className="text-[#1D4ED8] dark:text-blue-400">
                      · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].ctaBannerTitle}
                    </span>
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                    {t.ctaBannerSubtitle} · {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].ctaBannerSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3.5 pt-1">
                  <button
                    type="button"
                    onClick={() => navigateToSection('parent-apply')}
                    className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] dark:bg-blue-600 dark:hover:bg-blue-500 transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                  >
                    <span className="flex flex-col items-start text-left leading-tight">
                      <span>{t.heroPrimaryCta}</span>
                      <span className="text-[11px] font-medium text-blue-100 mt-0.5">
                        {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].heroPrimaryCta}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection('tutor-apply')}
                    className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-700 transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                  >
                    <span className="flex flex-col items-start text-left leading-tight">
                      <span>{t.heroSecondaryCta}</span>
                      <span className="text-[11px] font-medium text-slate-300 mt-0.5">
                        {TRANSLATIONS[lang === 'en' ? 'am' : 'en'].heroSecondaryCta}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection('messages')}
                    className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-[#1D4ED8] dark:text-blue-300 bg-white dark:bg-slate-900 border border-[#1D4ED8]/40 dark:border-blue-500/40 rounded-xl hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:border-[#1D4ED8] dark:hover:border-blue-400 transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-4 h-4 text-[#1D4ED8] dark:text-blue-400 shrink-0" />
                    <span className="flex flex-col items-start text-left leading-tight">
                      <span>MESSAGE ME</span>
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                        {lang === 'en' ? TRANSLATIONS.am.navMessages : t.navMessages}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection('learn')}
                    className="group inline-flex items-center gap-3 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-[#F8FAFC] dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600 transition-all duration-200 shadow-sm hover:-translate-y-0.5 hover:shadow-md whitespace-nowrap shrink-0"
                  >
                    <span className="flex flex-col items-start text-left leading-tight">
                      <span>{t.navLearnOnline}</span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        {lang === 'en' ? TRANSLATIONS.am.navLearnOnline : t.navLearnOnline}
                      </span>
                    </span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {activeSection === 'learn' && (
          <div className="animate-view-enter">
            <OnlineLearningPage
              t={t}
              lang={lang}
              onChangeLang={handleChangeLang}
              user={user}
              isAdmin={isAdmin}
              materials={studyMaterials}
              loadingMaterials={loadingMaterials}
              savedItems={savedStudyItems}
              studyGoal={studyGoal}
              onSignIn={handleSignIn}
              onRefreshMaterials={fetchStudyMaterials}
              onRefreshSavedItems={fetchUserRecords}
              onRefreshStudyGoal={fetchUserRecords}
              onOpenAdmin={() => navigateToSection('admin')}
              onBookTutor={() => navigateToSection('parent-apply')}
              onBack={goHomeTop}
              agencySettings={agencySettings || publicSiteConfig}
            />
          </div>
        )}

        {activeSection === 'parent-apply' && (
          <div className="animate-view-enter">
            <ParentApplicationForm
              t={t}
              lang={lang}
              user={user}
              existingTutors={publicTutors}
              onSignIn={handleSignIn}
              onSuccess={refreshAll}
              onBack={goHomeTop}
              onSwitchRole={() => navigateToSection('tutor-apply')}
            />
          </div>
        )}

        {activeSection === 'tutor-apply' && (
          <div className="animate-view-enter">
            <TutorApplicationForm
              t={t}
              lang={lang}
              user={user}
              existingParents={publicParents}
              onSignIn={handleSignIn}
              onSuccess={refreshAll}
              onBack={goHomeTop}
              onSwitchRole={() => navigateToSection('parent-apply')}
            />
          </div>
        )}

        {activeSection === 'agreements' && (
          <div className="animate-view-enter">
            <AgreementsSection
              t={t}
              lang={lang}
              user={user}
              myParentRequests={myParentRequests}
              myTutorProfiles={myTutorProfiles}
              myMatches={myMatches}
              sessionLogs={mySessionLogs}
              reviews={publicReviews}
              savedStudyItems={savedStudyItems}
              agencySettings={agencySettings}
              myReceipts={myReceipts}
              myComplaints={myComplaints}
              isAdmin={isAdmin}
              onSignIn={handleSignIn}
              onRefresh={refreshAll}
              onOpenChat={openChat}
              onBack={goHomeTop}
            />
          </div>
        )}

        {activeSection === 'messages' && (
          <div className="animate-view-enter">
            <ChatSection
              t={t}
              lang={lang}
              user={user}
              isAdmin={isAdmin}
              myParentRequests={myParentRequests}
              myTutorProfiles={myTutorProfiles}
              allParents={adminParents}
              allTutors={adminTutors}
              initialTarget={chatTarget}
              onSignIn={handleSignIn}
              onBack={goHomeTop}
            />
          </div>
        )}

        {activeSection === 'admin' && (
          <div className="animate-view-enter">
            <AdminPortalSection
              t={t}
              lang={lang}
              user={user}
              isAdmin={isAdmin || isSuperAdmin}
              isSuperAdmin={isSuperAdmin}
              adminRole={adminRole}
              adminPermissions={adminPermissions}
              allParents={adminParents}
              allTutors={adminTutors}
              allMatches={adminMatches}
              allSessionLogs={adminSessionLogs}
              promoCodes={adminPromoCodes}
              savedStudyItems={savedStudyItems}
              agencySettings={agencySettings}
              allReceipts={allReceipts}
              allComplaints={allComplaints}
              complaintNotes={complaintNotes}
              teacherEvaluations={teacherEvaluations}
              auditLogs={auditLogs}
              unreadSupportCount={unreadMessagesCount}
              onSettingsSaved={(next) => setAgencySettings(next)}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              signingIn={signingIn}
              signInNotice={signInNotice?.message || null}
              showOpenInNewTab={Boolean(signInNotice?.showOpenInNewTab)}
              openInNewTabUrl={openInNewTabUrl}
              onDismissSignInNotice={() => setSignInNotice(null)}
              onRefresh={refreshAll}
              onOpenChat={openChat}
              onBack={goHomeTop}
            />
          </div>
        )}
      </main>

      <footer className="bg-[#0B1F3A] text-slate-200 border-t border-white/10 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
            {/* Brand Column */}
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <BirhanLogoMark className="w-10 h-10 rounded-xl" />
                <div>
                  <div className="font-display text-lg font-bold text-white leading-tight">
                    Birhan Tutors
                  </div>
                  <div className="text-xs font-medium text-[#F2B93B]">ብርሃን ቱተርስ</div>
                </div>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed">
                Quality Education Starts With the Right Tutor.
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">{t.footerOfflinePolicy}</p>
            </div>

            {/* Navigation Column */}
            <div className="space-y-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F2B93B]">
                {lang === 'am' ? 'ገጾች' : 'Navigation'}
              </h3>
              <ul className="space-y-2 text-sm">
                <li>
                  <button
                    type="button"
                    onClick={goHomeTop}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'መነሻ' : 'Home'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchorNavigate('about')}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'ስለ እኛ' : 'About Us'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchorNavigate('services')}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'አገልግሎቶች' : 'Services'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleFindTutor()}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'መምህር ፈልግ' : 'Find a Tutor'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleAnchorNavigate('how-it-works')}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'እንዴት ይሰራል' : 'How It Works'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection('learn')}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'ነፃ ግብዓቶች' : 'Free Study Library'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateToSection('tutor-apply')}
                    className="text-slate-300 hover:text-[#F2B93B] transition-colors"
                  >
                    {lang === 'am' ? 'መምህር ይሁኑ' : 'Become a Tutor'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Services Column */}
            <div className="space-y-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F2B93B]">
                {lang === 'am' ? 'አገልግሎቶች' : 'Services'}
              </h3>
              <ul className="space-y-2 text-sm">
                {[
                  { label: 'KG 1 – Grade 12 Tutoring', subject: undefined },
                  { label: 'Mathematics', subject: 'Mathematics' },
                  { label: 'Physics & Chemistry', subject: 'Physics' },
                  { label: 'Biology', subject: 'Biology' },
                  { label: 'English', subject: 'English' },
                  { label: 'Exam Preparation', subject: undefined },
                  { label: 'Homework & Study Skills', subject: 'Homework Support' },
                ].map((item) => (
                  <li key={item.label}>
                    <button
                      type="button"
                      onClick={() => handleFindTutor(item.subject)}
                      className="text-slate-300 hover:text-[#F2B93B] transition-colors text-left"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact & Social Column */}
            <div className="space-y-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#F2B93B]">
                {lang === 'am' ? 'ያግኙን' : 'Contact & Social'}
              </h3>
              <div className="space-y-2.5 text-sm text-slate-300">
                <div className="flex items-center gap-2 font-mono-nums">
                  <Phone className="w-4 h-4 text-[#F2B93B] shrink-0" />
                  <a href="tel:0948039021" className="hover:text-[#F2B93B] transition-colors">
                    0948039021
                  </a>
                  <span aria-hidden="true">/</span>
                  <a href="tel:0703144821" className="hover:text-[#F2B93B] transition-colors">
                    0703144821
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#F2B93B] shrink-0" />
                  <span>Jemo, Addis Ababa, Ethiopia</span>
                </div>
                <div className="flex items-center gap-2">
                  <TelegramIcon className="w-4 h-4 text-[#229ED9] shrink-0" />
                  <a
                    href={resolveAgencyTelegramUrl(agencySettings || publicSiteConfig)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#F2B93B] transition-colors"
                  >
                    {resolveAgencyTelegramHandle(agencySettings || publicSiteConfig)}
                  </a>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <a
                  href={resolveAgencyTelegramUrl(agencySettings || publicSiteConfig)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#229ED9] hover:bg-[#1b86b8] rounded-lg transition-colors"
                >
                  <TelegramIcon className="w-3.5 h-3.5" />
                  <span>{lang === 'am' ? 'ቴሌግራም ግሩፕ' : 'Telegram Group'}</span>
                </a>
                <a
                  href={DEFAULT_TELEGRAM_MESSAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg transition-colors"
                >
                  <TelegramIcon className="w-3.5 h-3.5 text-[#229ED9]" />
                  <span>{lang === 'am' ? 'መልዕክት ላክ' : 'Message Us'}</span>
                </a>
                <a
                  href="mailto:nbrete2013@gmail.com"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/15 rounded-lg transition-colors"
                >
                  <span>Email</span>
                </a>
              </div>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
            <span>{t.footerCredit}</span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <button
                type="button"
                onClick={() => setPolicyTab('privacy')}
                className="text-slate-300 hover:text-[#F2B93B] transition-colors"
              >
                {lang === 'am' ? 'የግላዊነት ፖሊሲ' : lang === 'om' ? 'Imaammata Dhuunfaa' : lang === 'ti' ? 'ፖሊሲ ግላዊነት' : 'Privacy Policy'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setPolicyTab('terms')}
                className="text-slate-300 hover:text-[#F2B93B] transition-colors"
              >
                {lang === 'am' ? 'ደንቦችና ዋስትና' : lang === 'om' ? 'Waliigaltee fi Wabii' : lang === 'ti' ? 'ውዕልን ውሕስናን' : 'Terms & Guarantee'}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setPolicyTab('commission')}
                className="text-slate-300 hover:text-[#F2B93B] transition-colors"
              >
                {lang === 'am' ? 'ኮሚሽንና ቴሌብር' : lang === 'om' ? 'Koomishinii fi Telebirr' : lang === 'ti' ? 'ኮሚሽንን ቴሌብርን' : 'Commission & Telebirr'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      <MatchProposalModal
        t={t}
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        targetTutor={proposeTutor}
        targetParent={proposeParent}
        initialIsTrial={proposeIsTrial}
        myParentRequests={myParentRequests}
        myTutorProfiles={myTutorProfiles}
        allLiveParents={adminParents}
        allLiveTutors={adminTutors}
        promoCodes={isAdmin ? adminPromoCodes : activePromoCodes}
        onClose={() => {
          setProposeTutor(null);
          setProposeParent(null);
          setProposeIsTrial(false);
        }}
        onSignIn={handleSignIn}
        onSuccess={refreshAll}
        onGoParentForm={() => navigateToSection('parent-apply')}
        onGoTutorForm={() => navigateToSection('tutor-apply')}
      />

      <AssistantChatbot
        t={t}
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        onSignIn={handleSignIn}
        tutors={
          isAdmin && adminTutors.length > 0
            ? adminTutors
            : publicTutors.some((item) => item.id === SAMPLE_TUTOR.id)
              ? publicTutors
              : [SAMPLE_TUTOR, ...publicTutors]
        }
        parentRequests={
          isAdmin && adminParents.length > 0
            ? adminParents
            : publicParents.some((item) => item.id === SAMPLE_BABY_STUDENT_REQUEST.id)
              ? publicParents
              : [SAMPLE_BABY_STUDENT_REQUEST, ...publicParents]
        }
      />
      {showNotifications && user && (
        <NotificationsDrawer
          notifications={myNotifications}
          onClose={() => setShowNotifications(false)}
          onRefresh={fetchUserRecords}
          onNavigate={(notif) => {
            if (isAdmin && (notif.category === 'application' || notif.category === 'registration')) {
              navigateToSection('admin');
              return;
            }
            if (notif.category === 'system') {
              navigateToSection('messages');
              return;
            }
            navigateToSection('agreements');
          }}
        />
      )}
      {policyTab && (
        <PolicyModal initialTab={policyTab} lang={lang} onClose={() => setPolicyTab(null)} />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BirhanTutorsApp />
    </ErrorBoundary>
  );
}
