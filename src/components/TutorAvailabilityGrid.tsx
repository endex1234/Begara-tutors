import React from 'react';
import { TIME_SLOTS, WEEK_DAYS, type TimeSlot } from '../types';
import type { TranslationDict } from '../i18n/translations';

interface TutorAvailabilityGridProps {
  t: TranslationDict;
  selectedSlots: string[];
  onChange?: (nextSlots: string[]) => void;
  readOnly?: boolean;
  compact?: boolean;
}

export function formatSlotLabel(slotKey: string, t: TranslationDict): string {
  const [day, slot] = slotKey.split('_');
  const slotLabel =
    slot === 'morning'
      ? t.availabilityMorning
      : slot === 'afternoon'
        ? t.availabilityAfternoon
        : t.availabilityEvening;
  return `${day} ${slotLabel}`;
}

export const TutorAvailabilityGrid: React.FC<TutorAvailabilityGridProps> = ({
  t,
  selectedSlots,
  onChange,
  readOnly = false,
  compact = false,
}) => {
  const slotName = (slot: TimeSlot) => {
    if (slot === 'morning') return t.availabilityMorning;
    if (slot === 'afternoon') return t.availabilityAfternoon;
    return t.availabilityEvening;
  };

  const toggleSlot = (key: string) => {
    if (readOnly || !onChange) return;
    if (selectedSlots.includes(key)) {
      onChange(selectedSlots.filter((item) => item !== key));
    } else if (selectedSlots.length < 21) {
      onChange([...selectedSlots, key]);
    }
  };

  if (readOnly && selectedSlots.length === 0) {
    return (
      <p className="text-xs text-slate-500 dark:text-slate-400">Flexible schedule — confirm preferred time with coordinator.</p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse ${compact ? 'text-[10px]' : 'text-xs'}`}>
        <thead>
          <tr>
            <th className="py-1.5 pr-2 text-left font-semibold text-slate-500 dark:text-slate-400 w-20" />
            {WEEK_DAYS.map((day) => (
              <th
                key={day}
                className="py-1.5 px-1 text-center font-semibold text-slate-600 dark:text-slate-400"
              >
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {TIME_SLOTS.map((slot) => (
            <tr key={slot}>
              <td className="py-1 pr-2 font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                {slotName(slot)}
              </td>
              {WEEK_DAYS.map((day) => {
                const key = `${day}_${slot}`;
                const active = selectedSlots.includes(key);
                if (readOnly) {
                  return (
                    <td key={key} className="p-0.5 text-center">
                      <div
                        title={`${day} · ${slotName(slot)}`}
                        className={`${compact ? 'h-4' : 'h-6'} rounded-md border flex items-center justify-center ${
                          active
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200/70 dark:border-slate-800/70 text-slate-300'
                        }`}
                      >
                        {active ? '✓' : '·'}
                      </div>
                    </td>
                  );
                }
                return (
                  <td key={key} className="p-0.5 text-center">
                    <button
                      type="button"
                      onClick={() => toggleSlot(key)}
                      aria-pressed={active}
                      title={`${day} · ${slotName(slot)}`}
                      className={`w-full ${compact ? 'h-5' : 'h-7'} rounded-md border font-semibold transition-colors ${
                        active
                          ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                          : 'bg-[#F8FAFC] dark:bg-[#0B1120] border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-[#1D4ED8]/50 dark:hover:border-blue-500/60 hover:text-slate-600 dark:hover:text-slate-300'
                      }`}
                    >
                      {active ? '✓' : '+'}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
