import type { MatchAgreement, ParentRequest, TutorProfile } from '../types';

export interface SameLocationPair {
  key: string;
  parent: ParentRequest;
  tutor: TutorProfile;
  city: string;
  matchedLocation: string;
  sharedSubjects: string[];
  score: number;
}

function normalizeToken(raw: string | undefined | null): string {
  return (raw || '')
    .toLowerCase()
    .replace(/[()[\]{},.;:/\\_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function citiesCompatible(cityA: string | undefined, cityB: string | undefined): boolean {
  const a = normalizeToken(cityA);
  const b = normalizeToken(cityB);
  if (!a || !b) return false;
  if (a === b) return true;
  const firstA = a.split(' ')[0];
  const firstB = b.split(' ')[0];
  if (firstA.length >= 4 && firstA === firstB) return true;
  return (a.length >= 4 && b.includes(a)) || (b.length >= 4 && a.includes(b));
}

function locationsOverlap(rawA: string | undefined, rawB: string | undefined): string | null {
  const a = normalizeToken(rawA);
  const b = normalizeToken(rawB);
  if (a.length < 3 || b.length < 3) return null;
  if (a === b) return (rawA || rawB || '').trim();
  if (a.includes(b) || b.includes(a)) {
    const cleanA = (rawA || '').trim();
    const cleanB = (rawB || '').trim();
    return cleanA.length >= cleanB.length ? cleanA : cleanB;
  }
  return null;
}

function getParentLocations(parent: Pick<ParentRequest, 'village' | 'subCity'>): string[] {
  const list = [parent.village, parent.subCity]
    .map((v) => (v || '').trim())
    .filter((v) => v.length >= 3);
  return Array.from(new Set(list));
}

function findMatchingLocationLabel(
  parent: Pick<ParentRequest, 'city' | 'village' | 'subCity'>,
  tutor: Pick<TutorProfile, 'city' | 'villagesCovered'>
): string | null {
  if (!citiesCompatible(parent.city, tutor.city)) return null;
  const pLocs = getParentLocations(parent);
  const tLocs = (tutor.villagesCovered || []).map((v) => v.trim()).filter((v) => v.length >= 3);

  for (const pLoc of pLocs) {
    for (const tLoc of tLocs) {
      const hit = locationsOverlap(pLoc, tLoc);
      if (hit) return hit;
    }
  }
  return null;
}

function computeSharedSubjects(parentSubjects: string[], tutorSubjects: string[]): string[] {
  const tutorSet = new Set(tutorSubjects.map((s) => normalizeToken(s)));
  return parentSubjects.filter((s) => tutorSet.has(normalizeToken(s)));
}

/**
 * Finds live Parent <-> Tutor pairs located in the same city and village/sub-city
 * that are not already actively matched.
 */
export function findSameLocationPairs(
  parents: ParentRequest[],
  tutors: TutorProfile[],
  existingMatches: MatchAgreement[] = []
): SameLocationPair[] {
  const activePairKeys = new Set<string>();
  for (const m of existingMatches) {
    if (m.status === 'rejected') continue;
    activePairKeys.add(`${m.parentRequestId}__${m.tutorProfileId}`);
  }

  const eligibleParents = parents.filter(
    (p) =>
      p.id &&
      !p.id.startsWith('sample_') &&
      p.status !== 'closed' &&
      p.status !== 'matched'
  );
  const eligibleTutors = tutors.filter(
    (t) =>
      t.id &&
      !t.id.startsWith('sample_') &&
      t.status !== 'rejected'
  );

  const pairs: SameLocationPair[] = [];
  for (const parent of eligibleParents) {
    for (const tutor of eligibleTutors) {
      if (parent.ownerId && tutor.ownerId && parent.ownerId === tutor.ownerId) continue;
      const key = `${parent.id}__${tutor.id}`;
      if (activePairKeys.has(key)) continue;

      const matchedLocation = findMatchingLocationLabel(parent, tutor);
      if (!matchedLocation) continue;

      const sharedSubjects = computeSharedSubjects(parent.subjects || [], tutor.subjects || []);
      const gradeMatch = (tutor.gradesTaught || []).includes(parent.gradeLevel) ? 1 : 0;
      const score = sharedSubjects.length * 3 + gradeMatch * 2 + (tutor.nationalIdVerified ? 1 : 0);

      pairs.push({
        key,
        parent,
        tutor,
        city: parent.city || tutor.city,
        matchedLocation,
        sharedSubjects,
        score,
      });
    }
  }

  return pairs.sort((a, b) => b.score - a.score);
}

/**
 * Checks whether a newly submitted Parent Request matches existing Tutors in the same village/sub-city.
 */
export function matchNewParentAgainstTutors(
  candidate: {
    ownerId: string;
    city: string;
    village: string;
    subCity: string;
    subjects: string[];
    gradeLevel: string;
  },
  existingTutors: TutorProfile[]
): { count: number; matchedLocation: string; sharedSubjects: string[] } {
  let count = 0;
  let matchedLocation = '';
  const sharedSet = new Set<string>();

  for (const tutor of existingTutors) {
    if (!tutor.id || tutor.id.startsWith('sample_') || tutor.status === 'rejected') continue;
    if (tutor.ownerId && tutor.ownerId === candidate.ownerId) continue;
    const hit = findMatchingLocationLabel(candidate, tutor);
    if (!hit) continue;
    count += 1;
    if (!matchedLocation) matchedLocation = hit;
    for (const subj of computeSharedSubjects(candidate.subjects, tutor.subjects || [])) {
      sharedSet.add(subj);
    }
  }

  return {
    count,
    matchedLocation,
    sharedSubjects: Array.from(sharedSet).slice(0, 6),
  };
}

/**
 * Checks whether a newly submitted Tutor Application matches existing Parent Requests in the same village/sub-city.
 */
export function matchNewTutorAgainstParents(
  candidate: {
    ownerId: string;
    city: string;
    villagesCovered: string[];
    subjects: string[];
  },
  existingParents: ParentRequest[]
): { count: number; matchedLocation: string; sharedSubjects: string[]; sampleGrade: string } {
  let count = 0;
  let matchedLocation = '';
  let sampleGrade = '';
  const sharedSet = new Set<string>();

  for (const parent of existingParents) {
    if (!parent.id || parent.id.startsWith('sample_') || parent.status === 'closed' || parent.status === 'matched') continue;
    if (parent.ownerId && parent.ownerId === candidate.ownerId) continue;
    const hit = findMatchingLocationLabel(parent, candidate);
    if (!hit) continue;
    count += 1;
    if (!matchedLocation) matchedLocation = hit;
    if (!sampleGrade) sampleGrade = parent.gradeLevel;
    for (const subj of computeSharedSubjects(parent.subjects || [], candidate.subjects)) {
      sharedSet.add(subj);
    }
  }

  return {
    count,
    matchedLocation,
    sharedSubjects: Array.from(sharedSet).slice(0, 6),
    sampleGrade,
  };
}
