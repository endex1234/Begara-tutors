import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Tag, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { formatGradeLabel, type TranslationDict } from '../i18n/translations';
import type { Language, ParentRequest, PromoCode, TutorProfile } from '../types';
import { generateSafeId } from '../utils/fileUpload';
import { sendTelegramAlert } from '../utils/telegramAlert';
import { formatSlotLabel } from './TutorAvailabilityGrid';

interface MatchProposalModalProps {
  t: TranslationDict;
  lang: Language;
  user: User | null;
  isAdmin: boolean;
  targetTutor: TutorProfile | null;
  targetParent: ParentRequest | null;
  initialIsTrial?: boolean;
  myParentRequests: ParentRequest[];
  myTutorProfiles: TutorProfile[];
  allLiveParents: ParentRequest[];
  allLiveTutors: TutorProfile[];
  promoCodes?: PromoCode[];
  onClose: () => void;
  onSignIn: () => void;
  onSuccess: () => void;
  onGoParentForm?: () => void;
  onGoTutorForm?: () => void;
}

export const MatchProposalModal: React.FC<MatchProposalModalProps> = ({
  t,
  lang,
  user,
  isAdmin,
  targetTutor,
  targetParent,
  initialIsTrial = false,
  myParentRequests,
  myTutorProfiles,
  allLiveParents,
  allLiveTutors,
  promoCodes = [],
  onClose,
  onSignIn,
  onSuccess,
  onGoParentForm,
  onGoTutorForm,
}) => {
  const isSample = Boolean(targetTutor?.isSample || targetParent?.isSample);
  const candidateParents = isAdmin ? allLiveParents : myParentRequests;
  const candidateTutors = isAdmin ? allLiveTutors : myTutorProfiles;

  const [selectedParentId, setSelectedParentId] = useState<string>(
    targetParent?.id || candidateParents[0]?.id || ''
  );
  const [selectedTutorId, setSelectedTutorId] = useState<string>(
    targetTutor?.id || candidateTutors[0]?.id || ''
  );
  const [agreedHourlyRate, setAgreedHourlyRate] = useState<number>(
    targetTutor?.hourlyRateMin || targetParent?.budgetMin || 250
  );
  const [isTrial, setIsTrial] = useState<boolean>(initialIsTrial);
  const [trialSlot, setTrialSlot] = useState<string>(
    targetTutor?.weeklyAvailability?.[0] || ''
  );
  const [promoInput, setPromoInput] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  React.useEffect(() => {
    setIsTrial(initialIsTrial);
    setTrialSlot(targetTutor?.weeklyAvailability?.[0] || '');
    setAgreedHourlyRate(targetTutor?.hourlyRateMin || targetParent?.budgetMin || 250);
    setPromoInput('');
  }, [initialIsTrial, targetTutor, targetParent]);

  const normalizedPromo = promoInput.trim().toUpperCase();
  const matchedPromo = normalizedPromo
    ? promoCodes.find((p) => p.active && p.code.toUpperCase() === normalizedPromo) || null
    : null;
  const computedDiscountEtb = matchedPromo
    ? matchedPromo.discountType === 'percent'
      ? Math.max(
          0,
          Math.min(50000, Math.round((Math.max(50, Number(agreedHourlyRate) || 250) * matchedPromo.discountValue) / 100))
        )
      : Math.max(0, Math.min(50000, Math.round(matchedPromo.discountValue)))
    : 0;

  if (!targetTutor && !targetParent) return null;

  const chosenParent = targetParent || candidateParents.find((p) => p.id === selectedParentId) || null;
  const chosenTutor = targetTutor || candidateTutors.find((tut) => tut.id === selectedTutorId) || null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (isSample || chosenParent?.isSample || chosenTutor?.isSample) {
      setErrorMsg('Featured sample profiles cannot be matched directly. Please select or submit a live application first.');
      return;
    }
    if (!chosenParent || !chosenTutor) {
      setErrorMsg('Please select both a Parent Request and a Tutor Profile.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const matchId = generateSafeId('match');

    try {
      await setDoc(doc(db, 'matchAgreements', matchId), {
        parentRequestId: chosenParent.id,
        tutorProfileId: chosenTutor.id,
        parentOwnerId: chosenParent.ownerId,
        tutorOwnerId: chosenTutor.ownerId,
        proposedByUid: user.uid,
        proposedByRole: isAdmin ? 'admin' : targetTutor ? 'parent' : 'tutor',
        parentDisplayName: chosenParent.parentFirstName,
        tutorDisplayName: chosenTutor.fullName,
        studentName: chosenParent.studentName,
        gradeLevel: chosenParent.gradeLevel,
        village: chosenParent.village,
        agreedHourlyRate: Math.max(50, Math.min(20000, Number(agreedHourlyRate) || 250)),
        parentHasId: Boolean(chosenParent.hasNationalId),
        tutorHasId: Boolean(chosenTutor.hasNationalId),
        tutorHasCv: Boolean(chosenTutor.hasCv),
        status: 'pending_admin_approval',
        adminNote: '',
        parentOfflineFeeEtb: 0,
        tutorOfflineFeeEtb: 0,
        parentOfflineFeePaid: false,
        tutorOfflineFeePaid: false,
        offlineFeeReceiptNote: '',
        isTrial,
        trialSlot: isTrial ? trialSlot.slice(0, 40) : '',
        promoCode: matchedPromo ? matchedPromo.code : '',
        discountEtb: matchedPromo ? computedDiscountEtb : 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      void sendTelegramAlert(user, 'match_proposed', {
        gradeLevel: chosenParent.gradeLevel,
        agreedHourlyRate: Math.max(50, Math.min(20000, Number(agreedHourlyRate) || 250)),
        proposedByRole: isAdmin ? 'admin' : targetTutor ? 'parent' : 'tutor',
        isTrial,
      });
      onSuccess();
      onClose();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `matchAgreements/${matchId}`);
      } catch (wrapped) {
        setErrorMsg(wrapped instanceof Error ? wrapped.message : 'Failed to propose match.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-5 animate-view-enter">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800/80">
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              {isTrial ? t.trialRequestTitle : t.proposeMatch}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              {targetTutor
                ? `Tutor: ${targetTutor.fullName}`
                : `Student: ${targetParent?.studentName} (${formatGradeLabel(targetParent?.gradeLevel || 'KG 1', lang)})`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!user ? (
          <div className="p-4 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800/80 rounded-xl space-y-3">
            <p className="text-sm text-slate-700 dark:text-slate-300">{t.signInRequiredBanner}</p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
            >
              {t.signIn}
            </button>
          </div>
        ) : isSample ? (
          <div className="p-4 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-xl text-sm text-amber-900 dark:text-amber-200 space-y-3">
            <p className="font-semibold">Featured Community Spotlight</p>
            <p className="text-xs leading-relaxed">
              This is a sample showcase profile demonstrating how verified tutors and KG 1 baby students appear on Birhan Tutors. Submit a live Parent Need or Tutor Application to propose a coordinator-approved match.
            </p>
            {(onGoParentForm || onGoTutorForm) && (
              <div className="flex flex-wrap gap-2 pt-1">
                {onGoParentForm && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoParentForm();
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
                  >
                    {t.heroPrimaryCta}
                  </button>
                )}
                {onGoTutorForm && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onGoTutorForm();
                    }}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-700 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors"
                  >
                    {t.heroSecondaryCta}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {targetTutor && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Your Parent Request
                </label>
                {candidateParents.length === 0 ? (
                  <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3.5 space-y-2.5">
                    <p>
                      You have not submitted a Parent Request with your National ID yet. Please fill out the Parent Need form first.
                    </p>
                    {onGoParentForm && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoParentForm();
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] transition-colors"
                      >
                        {t.heroPrimaryCta}
                      </button>
                    )}
                  </div>
                ) : (
                  <select
                    value={selectedParentId}
                    onChange={(e) => setSelectedParentId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    {candidateParents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.studentName} · {formatGradeLabel(p.gradeLevel, lang)} · {p.village}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {targetParent && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Select Your Tutor Profile
                </label>
                {candidateTutors.length === 0 ? (
                  <div className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3.5 space-y-2.5">
                    <p>
                      You have not submitted a Tutor Application with your CV and National ID yet. Please complete the Tutor Apply form first.
                    </p>
                    {onGoTutorForm && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onGoTutorForm();
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-700 rounded-xl hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors"
                      >
                        {t.heroSecondaryCta}
                      </button>
                    )}
                  </div>
                ) : (
                  <select
                    value={selectedTutorId}
                    onChange={(e) => setSelectedTutorId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                  >
                    {candidateTutors.map((tut) => (
                      <option key={tut.id} value={tut.id}>
                        {tut.fullName} · {tut.hourlyRateMin}–{tut.hourlyRateMax} ETB/hr
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="p-3 bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTrial}
                  onChange={(e) => setIsTrial(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-[#1D4ED8] dark:text-blue-400 focus:ring-[#1D4ED8]"
                />
                <span>{t.trialRequestTitle}</span>
              </label>
              {isTrial && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {t.trialSlotLabel}
                  </label>
                  {chosenTutor?.weeklyAvailability && chosenTutor.weeklyAvailability.length > 0 ? (
                    <select
                      value={trialSlot}
                      onChange={(e) => setTrialSlot(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    >
                      {chosenTutor.weeklyAvailability.map((slot) => (
                        <option key={slot} value={slot}>
                          {formatSlotLabel(slot, t)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      maxLength={40}
                      value={trialSlot}
                      onChange={(e) => setTrialSlot(e.target.value)}
                      placeholder="e.g. Sat morning"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-[#1D4ED8]"
                    />
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Proposed Hourly Rate (ETB / hr)
              </label>
              <input
                type="number"
                required
                min={50}
                max={20000}
                value={agreedHourlyRate}
                onChange={(e) => setAgreedHourlyRate(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 text-sm bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-mono-nums focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t.promoCodeLabel}
              </label>
              <div className="relative">
                <Tag className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  maxLength={32}
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                  placeholder="e.g. BIRHAN10"
                  className="w-full pl-9 pr-3.5 py-2 text-xs bg-[#F8FAFC] dark:bg-[#0B1120] focus:bg-white dark:focus:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-mono-nums uppercase focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                />
              </div>
              {normalizedPromo && matchedPromo && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {t.promoAppliedLabel}: {matchedPromo.code} (
                    {matchedPromo.discountType === 'percent'
                      ? `${matchedPromo.discountValue}% off · ${computedDiscountEtb} ETB`
                      : `${computedDiscountEtb} ETB off`}
                    )
                  </span>
                </p>
              )}
              {normalizedPromo && !matchedPromo && (
                <p className="mt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">{t.promoInvalidLabel}</p>
              )}
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 dark:bg-red-950/45 border border-red-200 dark:border-red-900/70 rounded-xl flex items-start gap-2 text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <p>{errorMsg}</p>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              All matches require coordinator approval by Endalamaw Yemataw after confirming National IDs on both sides. No online payment occurs here.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !chosenParent || !chosenTutor}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-xl hover:bg-[#1E40AF] disabled:opacity-50 transition-colors"
              >
                {submitting ? t.submitting : t.proposeMatch}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
