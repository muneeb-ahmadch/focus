import { PRACTICE_MIN_POOL, type PracticePoolQuestion } from '@focus/engine';
import type { Db } from '@/db/adapter';
import { getBankQuestionByConcept, getMockPool } from './mockPool';

export interface PracticeTopic {
  topic: string;
  label: string;
  count: number;
}

// DVSA's official theory topic categories, keyed by the topic-map slug (source of truth:
// content/topic-map.json, which is git-excluded so it can't be imported at runtime). The
// label is exactly the canonical topic name each bank question carries. These category names
// are public DVSA labels, not licensed question content.
const TOPIC_LABELS: Record<string, string> = {
  alertness: 'Alertness',
  attitude: 'Attitude',
  signs: 'Road and traffic signs',
  'hazard-awareness': 'Hazard awareness',
  'safety-margins': 'Safety margins',
  'vehicle-handling': 'Vehicle handling',
  'rules-of-the-road': 'Rules of the road',
  'motorway-rules': 'Motorway rules',
  'vulnerable-road-users': 'Vulnerable road users',
  'other-vehicles': 'Other types of vehicle',
  'safety-and-your-vehicle': 'Safety and your vehicle',
  'essential-documents': 'Essential documents',
  incidents: 'Incidents, accidents and emergencies',
  'vehicle-loading': 'Vehicle loading',
};

const SLUG_BY_TOPIC = new Map(Object.entries(TOPIC_LABELS).map(([slug, label]) => [label, slug]));

export function bankTopicLabel(conceptId: string): string | undefined {
  const slug = SLUG_BY_TOPIC.get(getBankQuestionByConcept(conceptId)?.topic ?? '');
  return slug ? TOPIC_LABELS[slug] : undefined;
}

let cache: PracticePoolQuestion[] | null = null;

export function getPracticePool(): PracticePoolQuestion[] {
  if (!cache) {
    // Practice is a learning surface with no video playback until v14 — video (VMC)
    // questions are drawn only into the strict mock, never a practice session.
    cache = [...getMockPool().questionById.values()]
      .filter((q) => !q.video)
      .map((q) => ({
        id: q.id,
        conceptId: q.conceptId,
        routeId: q.routeId,
        // a bank conceptId's family isn't its DVSA topic (an Alertness question can sit
        // in c.vru), so group by the topic itself
        topic: SLUG_BY_TOPIC.get(q.topic) ?? q.topic,
      }));
  }
  return cache;
}

export function getPracticeTopics(): PracticeTopic[] {
  const counts = new Map<string, number>();
  for (const q of getPracticePool()) counts.set(q.topic, (counts.get(q.topic) ?? 0) + 1);
  return [...counts.entries()]
    .flatMap(([topic, count]) => {
      const label = TOPIC_LABELS[topic];
      return label && count >= PRACTICE_MIN_POOL ? [{ topic, label, count }] : [];
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function getWeakConceptIds(db: Db): string[] {
  return db
    .all<{ concept_id: string }>(
      `SELECT DISTINCT concept_id FROM review_item WHERE status IN ('active','snoozed') ORDER BY concept_id`,
    )
    .map((r) => r.concept_id);
}
