/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
  type Language,
  type MatchAgreement,
  type ParentRequest,
  type TutorProfile,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderNav, type ActiveSection } from './components/HeaderNav';
import { HeroShowcase } from './components/HeroShowcase';
import { DirectorySection } from './components/DirectorySection';
import { ParentApplicationForm } from './components/ParentApplicationForm';
import { TutorApplicationForm } from './components/TutorApplicationForm';
import { AgreementsSection } from './components/AgreementsSection';
import { AdminPortalSection } from './components/AdminPortalSection';
import { MatchProposalModal } from './components/MatchProposalModal';

function BegaraTutorsApp() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('begara_lang');
    if (saved === 'en' || saved === 'am' || saved === 'om' || saved === 'ti') {
      return saved;
    }
    return 'en';
  });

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

  const [loadingDirectory, setLoadingDirectory] = useState(true);
  const [proposeTutor, setProposeTutor] = useState<TutorProfile | null>(null);
  const [proposeParent, setProposeParent] = useState<ParentRequest | null>(null);

  const t = TRANSLATIONS[lang];

  const [isAdmin, setIsAdmin] = useState(false);

  const handleChangeLang = (nextLang: Language) => {
    setLang(nextLang);
    localStorage.setItem('begara_lang', nextLang);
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
    let cancelled = false;
    getDoc(doc(db, 'admins', user.uid))
      .then(() => {
        if (!cancelled) setIsAdmin(true);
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

      const [tutorsSnap, parentsSnap] = await Promise.all([
        getDocs(tutorsQ),
        getDocs(parentsQ),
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
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'tutors|parents');
    } finally {
      setLoadingDirectory(false);
    }
  }, []);

  const fetchUserRecords = useCallback(async () => {
    if (!authReady || !user || !user.emailVerified) {
      setMyParentRequests([]);
      setMyTutorProfiles([]);
      setMyMatches([]);
      return;
    }

    try {
      const uid = user.uid;
      const [myParentsSnap, myTutorsSnap, matchParentSnap, matchTutorSnap] =
        await Promise.all([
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
        ]);

      setMyParentRequests(
        myParentsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ParentRequest, 'id'>),
        }))
      );
      setMyTutorProfiles(
        myTutorsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TutorProfile, 'id'>),
        }))
      );

      const mergedMap = new Map<string, MatchAgreement>();
      [...matchParentSnap.docs, ...matchTutorSnap.docs].forEach((d) => {
        mergedMap.set(d.id, {
          id: d.id,
          ...(d.data() as Omit<MatchAgreement, 'id'>),
        });
      });
      setMyMatches(Array.from(mergedMap.values()));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'user_records');
    }
  }, [authReady, user]);

  const fetchAdminRecords = useCallback(async () => {
    if (!authReady || !isAdmin) {
      setAdminParents([]);
      setAdminTutors([]);
      setAdminMatches([]);
      return;
    }

    try {
      const [allParentsSnap, allTutorsSnap, allMatchesSnap] = await Promise.all([
        getDocs(query(collection(db, 'parents'), limit(100))),
        getDocs(query(collection(db, 'tutors'), limit(100))),
        getDocs(query(collection(db, 'matchAgreements'), limit(100))),
      ]);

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
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_records');
    }
  }, [authReady, isAdmin]);

  const refreshAll = useCallback(() => {
    fetchPublicDirectory();
    fetchUserRecords();
    fetchAdminRecords();
  }, [fetchPublicDirectory, fetchUserRecords, fetchAdminRecords]);

  useEffect(() => {
    fetchPublicDirectory();
  }, [fetchPublicDirectory]);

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

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900">
      <HeaderNav
        t={t}
        activeSection={activeSection}
        onNavigate={(section) => navigateToSection(section, section === 'directory')}
        onGoHome={goHomeTop}
        user={user}
        isAdmin={isAdmin}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {activeSection === 'directory' && (
          <>
            <HeroShowcase
              lang={lang}
              onChangeLang={handleChangeLang}
              t={t}
              onGoParentForm={() => navigateToSection('parent-apply')}
              onGoTutorForm={() => navigateToSection('tutor-apply')}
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
              loading={loadingDirectory}
              onProposeWithTutor={(tutor) => setProposeTutor(tutor)}
              onProposeWithParent={(req) => setProposeParent(req)}
            />

            {/* Bottom Role Entry CTA Band */}
            <section className="bg-white border-b border-slate-200 py-14 lg:py-16">
              <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
                <div className="space-y-3">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                    {t.ctaBannerTitle}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
                    {t.ctaBannerSubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => navigateToSection('parent-apply')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <span>{t.heroPrimaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateToSection('tutor-apply')}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 shadow-sm"
                  >
                    <span>{t.heroSecondaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        {activeSection === 'parent-apply' && (
          <ParentApplicationForm
            t={t}
            lang={lang}
            user={user}
            onSignIn={handleSignIn}
            onSuccess={refreshAll}
            onBack={goHomeTop}
            onSwitchRole={() => navigateToSection('tutor-apply')}
          />
        )}

        {activeSection === 'tutor-apply' && (
          <TutorApplicationForm
            t={t}
            lang={lang}
            user={user}
            onSignIn={handleSignIn}
            onSuccess={refreshAll}
            onBack={goHomeTop}
            onSwitchRole={() => navigateToSection('parent-apply')}
          />
        )}

        {activeSection === 'agreements' && (
          <AgreementsSection
            t={t}
            lang={lang}
            user={user}
            myParentRequests={myParentRequests}
            myTutorProfiles={myTutorProfiles}
            myMatches={myMatches}
            onSignIn={handleSignIn}
            onBack={goHomeTop}
          />
        )}

        {activeSection === 'admin' && (
          <AdminPortalSection
            t={t}
            lang={lang}
            user={user}
            isAdmin={isAdmin}
            allParents={adminParents}
            allTutors={adminTutors}
            allMatches={adminMatches}
            onSignIn={handleSignIn}
            onRefresh={refreshAll}
            onBack={goHomeTop}
          />
        )}
      </main>

      <footer className="bg-white border-t border-slate-200 py-8 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-600">
          <div className="font-semibold text-slate-900">{t.footerCredit}</div>
          <div>{t.footerOfflinePolicy}</div>
        </div>
      </footer>

      <MatchProposalModal
        t={t}
        lang={lang}
        user={user}
        isAdmin={isAdmin}
        targetTutor={proposeTutor}
        targetParent={proposeParent}
        myParentRequests={myParentRequests}
        myTutorProfiles={myTutorProfiles}
        allLiveParents={adminParents}
        allLiveTutors={adminTutors}
        onClose={() => {
          setProposeTutor(null);
          setProposeParent(null);
        }}
        onSignIn={handleSignIn}
        onSuccess={refreshAll}
        onGoParentForm={() => navigateToSection('parent-apply')}
        onGoTutorForm={() => navigateToSection('tutor-apply')}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BegaraTutorsApp />
    </ErrorBoundary>
  );
}
