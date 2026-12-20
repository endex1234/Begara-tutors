import React, { useMemo, useState } from 'react';
import { MapPin, ShieldCheck, X } from 'lucide-react';
import type { TranslationDict } from '../i18n/translations';
import type { ParentRequest, TutorProfile } from '../types';

interface ZoneCoord {
  label: string;
  matchKeys: string[];
  x: number;
  y: number;
  region: 'addis' | 'regional';
}

// Approximate neighborhood coordinates on a stylized Addis Ababa + Ethiopia map canvas (zero private addresses)
const VILLAGE_ZONES: ZoneCoord[] = [
  { label: 'Jemo', matchKeys: ['jemo'], x: 24, y: 66, region: 'addis' },
  { label: 'Ayertena', matchKeys: ['ayertena', 'ayer tena'], x: 20, y: 55, region: 'addis' },
  { label: 'Betel', matchKeys: ['betel'], x: 16, y: 47, region: 'addis' },
  { label: 'Alem Bank', matchKeys: ['alem bank'], x: 15, y: 60, region: 'addis' },
  { label: 'Kara', matchKeys: ['kara'], x: 29, y: 74, region: 'addis' },
  { label: 'Garment', matchKeys: ['garment'], x: 35, y: 68, region: 'addis' },
  { label: 'Furi', matchKeys: ['furi'], x: 18, y: 78, region: 'addis' },
  { label: 'Lebu', matchKeys: ['lebu'], x: 30, y: 79, region: 'addis' },
  { label: 'Lafto', matchKeys: ['lafto'], x: 37, y: 61, region: 'addis' },
  { label: 'Mekanisa', matchKeys: ['mekanisa'], x: 32, y: 53, region: 'addis' },
  { label: 'Sarbet', matchKeys: ['sarbet'], x: 36, y: 45, region: 'addis' },
  { label: 'Lideta', matchKeys: ['lideta'], x: 39, y: 34, region: 'addis' },
  { label: 'Piassa', matchKeys: ['piassa'], x: 46, y: 22, region: 'addis' },
  { label: 'Kirkos', matchKeys: ['kirkos'], x: 46, y: 41, region: 'addis' },
  { label: 'Kazanchis', matchKeys: ['kazanchis'], x: 52, y: 32, region: 'addis' },
  { label: 'Gerji', matchKeys: ['gerji'], x: 64, y: 46, region: 'addis' },
  { label: 'Bole Bulbula', matchKeys: ['bole'], x: 56, y: 64, region: 'addis' },
  { label: 'CMC', matchKeys: ['cmc'], x: 70, y: 28, region: 'addis' },
  { label: 'Ayat', matchKeys: ['ayat'], x: 79, y: 24, region: 'addis' },
  { label: 'Yeka Abado', matchKeys: ['yeka'], x: 76, y: 15, region: 'addis' },
  { label: 'Hawassa', matchKeys: ['hawassa'], x: 86, y: 76, region: 'regional' },
  { label: 'Adama', matchKeys: ['adama'], x: 89, y: 56, region: 'regional' },
  { label: 'Bahir Dar', matchKeys: ['bahir dar'], x: 86, y: 36, region: 'regional' },
  { label: 'Mekelle', matchKeys: ['mekelle'], x: 88, y: 16, region: 'regional' },
];

interface VillageCoverageMapProps {
  t: TranslationDict;
  tutors: TutorProfile[];
  parents: ParentRequest[];
  activeVillageFilter: string;
  onSelectVillage: (village: string) => void;
  onClose?: () => void;
}

export const VillageCoverageMap: React.FC<VillageCoverageMapProps> = ({
  t,
  tutors,
  parents,
  activeVillageFilter,
  onSelectVillage,
  onClose,
}) => {
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);

  const zoneStats = useMemo(() => {
    return VILLAGE_ZONES.map((zone) => {
      const matchedTutors = tutors.filter((tutor) =>
        tutor.villagesCovered.some((v) =>
          zone.matchKeys.some((k) => v.toLowerCase().includes(k))
        ) || zone.matchKeys.some((k) => tutor.city.toLowerCase().includes(k))
      );
      const matchedParents = parents.filter((parent) =>
        zone.matchKeys.some(
          (k) =>
            parent.village.toLowerCase().includes(k) ||
            parent.city.toLowerCase().includes(k)
        )
      );
      const verifiedCount = matchedTutors.filter(
        (tu) => tu.nationalIdVerified && tu.cvVerified
      ).length;
      const avgMinRate =
        matchedTutors.length > 0
          ? Math.round(
              matchedTutors.reduce((acc, tu) => acc + tu.hourlyRateMin, 0) /
                matchedTutors.length
            )
          : 0;
      return {
        ...zone,
        tutorCount: matchedTutors.length,
        parentCount: matchedParents.length,
        verifiedCount,
        avgMinRate,
      };
    });
  }, [tutors, parents]);

  const focusedZone =
    zoneStats.find((z) => z.label === hoveredZone) ||
    zoneStats.find(
      (z) =>
        activeVillageFilter.trim() &&
        z.matchKeys.some((k) => activeVillageFilter.toLowerCase().includes(k))
    ) ||
    null;

  return (
    <div className="mb-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.villageMapTitle}</h3>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 ml-2">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            {t.villageMapPrivacy}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {activeVillageFilter.trim() && (
            <button
              type="button"
              onClick={() => onSelectVillage('')}
              className="text-xs font-semibold text-blue-700 dark:text-blue-300 hover:text-blue-800 dark:hover:text-blue-200 px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900"
            >
              Clear Filter
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md"
              aria-label="Close map"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 relative bg-gradient-to-br from-blue-50/60 via-slate-50 to-amber-50/40 dark:from-blue-950/35 dark:via-[#0B1120] dark:to-amber-950/20 min-h-[300px] sm:min-h-[340px] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 overflow-hidden">
          {/* Stylized subtle grid & zone ring backdrop */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <pattern id="mapGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path
                  d="M 10 0 L 0 0 0 10"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="0.25"
                  strokeOpacity="0.28"
                />
              </pattern>
            </defs>
            <rect width="100" height="100" fill="url(#mapGrid)" />
            {/* Stylized Addis Ababa ring zone */}
            <ellipse
              cx="45"
              cy="46"
              rx="38"
              ry="37"
              fill="#3B82F6"
              fillOpacity="0.06"
              stroke="#3B82F6"
              strokeOpacity="0.32"
              strokeDasharray="1.5 1.5"
              strokeWidth="0.4"
            />
            <line
              x1="82"
              y1="6"
              x2="82"
              y2="94"
              stroke="#94A3B8"
              strokeOpacity="0.4"
              strokeDasharray="1.2 1.2"
              strokeWidth="0.35"
            />
          </svg>

          <div className="absolute top-2.5 left-3 text-[10px] font-bold uppercase tracking-wider text-blue-800/70 dark:text-blue-300/80">
            Addis Ababa Zones
          </div>
          <div className="absolute top-2.5 right-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Regional
          </div>

          {zoneStats.map((zone) => {
            const isSelected =
              activeVillageFilter.trim().toLowerCase() === zone.label.toLowerCase();
            const hasActivity = zone.tutorCount > 0 || zone.parentCount > 0;
            const bubbleSize =
              zone.tutorCount >= 3 ? 'h-9 w-9' : zone.tutorCount >= 1 ? 'h-7 w-7' : 'h-5 w-5';
            return (
              <button
                key={zone.label}
                type="button"
                onClick={() => onSelectVillage(isSelected ? '' : zone.label)}
                onMouseEnter={() => setHoveredZone(zone.label)}
                onMouseLeave={() => setHoveredZone(null)}
                onFocus={() => setHoveredZone(zone.label)}
                style={{ left: `${zone.x}%`, top: `${zone.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group flex flex-col items-center focus:outline-none z-10 hover:z-20"
                title={`${zone.label}: ${zone.tutorCount} tutor(s), ${zone.parentCount} request(s)`}
              >
                <span
                  className={`${bubbleSize} rounded-full flex items-center justify-center text-[11px] font-bold transition-transform group-hover:scale-110 shadow-sm border ${
                    isSelected
                      ? 'bg-amber-600 text-white border-amber-700 ring-4 ring-amber-200 dark:ring-amber-500/40'
                      : zone.tutorCount > 0
                      ? 'bg-blue-700 dark:bg-blue-500 text-white dark:text-slate-950 border-blue-800 dark:border-blue-300'
                      : zone.parentCount > 0
                      ? 'bg-sky-600 dark:bg-sky-500 text-white border-sky-700 dark:border-sky-300'
                      : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                  }`}
                >
                  {zone.tutorCount > 0 ? zone.tutorCount : zone.parentCount > 0 ? zone.parentCount : '·'}
                </span>
                <span
                  className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
                    isSelected
                      ? 'bg-amber-700 text-white'
                      : hasActivity
                      ? 'bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs'
                      : 'bg-white/75 dark:bg-slate-900/75 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {zone.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-4 p-5 flex flex-col justify-between gap-4 bg-white dark:bg-[#111827]">
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {focusedZone ? focusedZone.label : 'Coverage Summary'}
            </p>
            {focusedZone ? (
              <div className="space-y-2.5 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-800 p-3">
                    <div className="text-xl font-bold text-blue-800 dark:text-blue-300 tabular-nums">
                      {focusedZone.tutorCount}
                    </div>
                    <div className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                      Available Tutors
                    </div>
                  </div>
                  <div className="rounded-lg bg-sky-50 dark:bg-sky-950/50 border border-sky-100 dark:border-sky-800 p-3">
                    <div className="text-xl font-bold text-sky-800 dark:text-sky-300 tabular-nums">
                      {focusedZone.parentCount}
                    </div>
                    <div className="text-[11px] font-medium text-sky-700 dark:text-sky-400">
                      Open Requests
                    </div>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <div className="flex justify-between">
                    <span>Verified ID & CV:</span>
                    <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                      {focusedZone.verifiedCount}
                    </strong>
                  </div>
                  {focusedZone.avgMinRate > 0 && (
                    <div className="flex justify-between">
                      <span>Avg Starting Rate:</span>
                      <strong className="text-slate-900 dark:text-slate-100 tabular-nums">
                        {focusedZone.avgMinRate} {t.perHour}
                      </strong>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectVillage(focusedZone.label)}
                  className="w-full py-2 px-3 rounded-lg bg-blue-700 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-blue-800 dark:hover:bg-blue-500 transition-colors"
                >
                  Filter Directory by {focusedZone.label}
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  Click any neighborhood pin on the map to filter verified tutors and open parent requests covering that zone.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {zoneStats
                    .filter((z) => z.tutorCount > 0)
                    .sort((a, b) => b.tutorCount - a.tutorCount)
                    .slice(0, 8)
                    .map((z) => (
                      <button
                        key={z.label}
                        type="button"
                        onClick={() => onSelectVillage(z.label)}
                        className="px-2.5 py-1 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60"
                      >
                        {z.label} ({z.tutorCount})
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-700 dark:bg-blue-400" /> Tutors
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-600 dark:bg-sky-400" /> Requests only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-600 dark:bg-amber-400" /> Selected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
