/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Bell, MapPin, MessageSquare, Phone, Send, X } from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import {
  auth,
  db,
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
  type ChatTarget,
  type Language,
  type MatchAgreement,
  type ParentRequest,
  type PromoCode,
  type SavedStudyItem,
  type SessionLog,
  type StudyGoal,
  type StudyMaterial,
  type TutorProfile,
  type TutorReview,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BirhanLogoMark, HeaderNav, type ActiveSection } from './components/HeaderNav';
import { HeroShowcase } from './components/HeroShowcase';
import {
  HomeAboutSection,
  HomeContactSection,
  HomeServicesSection,
} from './components/HomeSections';
import { DirectorySection } from './components/DirectorySection';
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
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [dismissedAlerts, setDismissedAlerts] = useState(false);

  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>([]);
  const [loadingMaterials, setLoadingMaterials] = useState(true);
  const [proposeTutor, setProposeTutor] = useState<TutorProfile | null>(null);
  const [proposeParent, setProposeParent] = useState<ParentRequest | null>(null);
  const [proposeIsTrial, setProposeIsTrial] = useState(false);
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null);

  const t = TRANSLATIONS[lang];

  const [isAdmin, setIsAdmin] = useState(false);
  const isSuperAdmin = Boolean(user?.emailVerified && user.email === 'nbrete2013@gmail.com');

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    localStorage.setItem('birhan_lang', nextLang);
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setIsAdmin(false);
      return;
    }
    if (user.email === 'nbrete2013@gmail.com') {
      setIsAdmin(true);
      return;
    }
    let cancelled = false;
    setIsAdmin(false);
    getDoc(doc(db, 'admins', user.uid))
      .then((snap) => {
        if (!cancelled && auth.currentUser?.uid === user.uid) {
          setIsAdmin(snap.exists());
        }
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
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
      ] = await Promise.all([
        getDocs(query(collection(db, 'parents'), limit(100))),
        getDocs(query(collection(db, 'tutors'), limit(100))),
        getDocs(query(collection(db, 'matchAgreements'), limit(100))),
        getDocs(query(collection(db, 'sessionLogs'), limit(100))),
        getDocs(query(collection(db, 'promoCodes'), limit(100))).catch(() => null),
        getDocs(query(collection(db, 'supportThreads'), limit(100))),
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

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in failed:', err);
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
    setUnreadMessagesCount(0);
    setIsAdmin(false);
    try {
      await signOutUser();
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  };

  const navigateToSection = (section: ActiveSection, scrollToDirectory = false) => {
    setActiveSection(section);
    setTimeout(() => {
      if (section === 'directory' && scrollToDirectory) {
        const el = document.getElementById('directory');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 40);
  };

  const goHomeTop = () => {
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

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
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
        user={user}
        isAdmin={isAdmin || isSuperAdmin}
        unreadMessagesCount={unreadMessagesCount}
        pendingAdminCount={pendingAdminCount}
        approvedMatchCount={approvedMatchCount}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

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
        {activeSection === 'directory' && (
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
            />

            <TuitionPlannerSection
              t={t}
              lang={lang}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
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
              onBack={goHomeTop}
            />
          </div>
        )}

        {activeSection === 'parent-apply' && (
          <div className="animate-view-enter">
            <ParentApplicationForm
              t={t}
              lang={lang}
              user={user}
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
              allParents={adminParents}
              allTutors={adminTutors}
              allMatches={adminMatches}
              allSessionLogs={adminSessionLogs}
              promoCodes={adminPromoCodes}
              savedStudyItems={savedStudyItems}
              unreadSupportCount={unreadMessagesCount}
              onSignIn={handleSignIn}
              onRefresh={refreshAll}
              onOpenChat={openChat}
              onBack={goHomeTop}
            />
          </div>
        )}
      </main>

      <footer className="bg-white dark:bg-[#0F172A] border-t border-slate-200/90 dark:border-slate-800 py-8 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2.5 font-semibold text-slate-900 dark:text-slate-100">
            <BirhanLogoMark className="w-8 h-8 rounded-lg" />
            <span>{t.footerCredit}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-slate-700 dark:text-slate-300 font-medium">
            <a
              href="tel:0948039021"
              className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline font-mono-nums"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>0948039021</span>
            </a>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
            <a
              href="tel:0703144821"
              className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline font-mono-nums"
            >
              0703144821
            </a>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>Jemo, Addis Ababa</span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <a
              href="https://t.me/+251948039021"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-[#1D4ED8] dark:hover:text-blue-400 transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-blue-400" />
              <span>Telegram: +251 948 039 021</span>
            </a>
          </div>

          <div className="leading-relaxed">{t.footerOfflinePolicy}</div>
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
