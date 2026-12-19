import React from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { formatGradeRangeSummary, type TranslationDict } from '../i18n/translations';
import type { Language, TutorProfile, TutorReview } from '../types';
import { formatSlotLabel } from './TutorAvailabilityGrid';

interface TutorCompareModalProps {
  t: TranslationDict;
  lang: Language;
  tutors: TutorProfile[];
  reviews: TutorReview[];
  onRemove: (id: string) => void;
  onPropose: (tutor: TutorProfile) => void;
  onClose: () => void;
}

export const TutorCompareModal: React.FC<TutorCompareModalProps> = ({
  t,
  lang,
  tutors,
  reviews,
  onRemove,
  onPropose,
  onClose,
}) => {
  if (tutors.length === 0) return null;

  const getTutorRating = (tutorId: string) => {
    const list = reviews.filter((r) => r.tutorProfileId === tutorId);
    if (list.length === 0) return null;
    const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
    return { avg: avg.toFixed(1), count: list.length };
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-auto p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="font-display text-xl font-bold text-slate-900">
              {t.compareTutorsTitle}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare up to 3 tutors side by side before proposing a coordinator-approved match.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-3 px-3 text-left font-semibold text-slate-500 w-36 align-top">
                  Criteria
                </th>
                {tutors.map((tut) => (
                  <th key={tut.id} className="py-3 px-3 text-left align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {tut.profilePhotoDataUrl || tut.samplePhotoUrl ? (
                          <img
                            src={tut.profilePhotoDataUrl || tut.samplePhotoUrl}
                            alt={tut.fullName}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-xl object-cover object-top ring-1 ring-slate-200 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-100 ring-1 ring-slate-200 flex items-center justify-center font-bold text-slate-700 shrink-0">
                            {tut.fullName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-slate-900 truncate">
                            {tut.fullName}
                          </div>
                          <div className="text-[11px] text-[#0F766E] font-medium">
                            {tut.nationalIdVerified && tut.cvVerified
                              ? `${t.verifiedId} · ${t.verifiedCv}`
                              : tut.status}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemove(tut.id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded"
                        title="Remove from comparison"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Hourly Rate</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 font-mono-nums font-bold text-[#0F766E]">
                    {tut.hourlyRateMin}–{tut.hourlyRateMax} {t.perHour}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Experience</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-800">
                    <span className="font-mono-nums font-semibold">{tut.experienceYears} yrs</span>
                    <div className="text-[11px] text-slate-500 mt-0.5">{tut.educationSummary}</div>
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Parent Rating</td>
                {tutors.map((tut) => {
                  const rating = getTutorRating(tut.id);
                  return (
                    <td key={tut.id} className="py-3 px-3">
                      {rating ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{rating.avg}</span>
                          <span className="text-slate-500 font-normal">({rating.count})</span>
                        </span>
                      ) : (
                        <span className="text-slate-400">{t.noReviewsYet}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Grades</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-700">
                    {formatGradeRangeSummary(tut.gradesTaught, lang)}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Subjects</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-700">
                    {tut.subjects.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Villages</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-700">
                    {tut.villagesCovered.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Languages</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-700">
                    {tut.languagesSpoken.join(', ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-600">Open Weekly Slots</td>
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3 text-slate-700">
                    {tut.weeklyAvailability && tut.weeklyAvailability.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {tut.weeklyAvailability.slice(0, 6).map((slot) => (
                          <span
                            key={slot}
                            className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#0F766E] border border-emerald-200 text-[10px] font-medium"
                          >
                            {formatSlotLabel(slot, t)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-400">Flexible / Ask coordinator</span>
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3 px-3" />
                {tutors.map((tut) => (
                  <td key={tut.id} className="py-3 px-3">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onPropose(tut);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-xl hover:bg-[#115E59]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t.proposeMatch}</span>
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
