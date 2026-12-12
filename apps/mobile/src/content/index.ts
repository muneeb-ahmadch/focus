import type { RouteContentInfo } from '@/db/repo/routes';
import { getBankQuestionByConcept } from '@/lib/mockPool';
import {
  checkpointConceptId,
  ContentPackSchema,
  type Mission,
  type MisconceptionEntry,
  type Question,
  type SignShape,
} from '@focus/shared';
import rawPack from './generated/pack.json';

const parsedPack = ContentPackSchema.safeParse(rawPack);
if (!parsedPack.success) {
  throw new Error('bundled content pack failed validation — rebuild with pnpm content build');
}
const pack = parsedPack.data;

export interface RouteDef {
  routeId: string;
  title: string;
  missions: Mission[];
}

export const ROUTES: RouteDef[] = pack.routes;
export const MISSIONS: Mission[] = ROUTES.flatMap((r) => r.missions);
export const MISCONCEPTIONS: MisconceptionEntry[] = pack.misconceptions;

export function getMission(id: string): Mission | undefined {
  return MISSIONS.find((m) => m.missionId === id);
}

export function getRouteMissions(routeId: string): Mission[] {
  return ROUTES.find((r) => r.routeId === routeId)?.missions ?? [];
}

export interface ConceptQuestionRef {
  missionId: string;
  stepId: string;
  checkpointIndex?: number;
}

export interface ConceptInfo {
  routeId: string;
  teachingStepIds: string[];
  questions: ConceptQuestionRef[];
}

function buildConceptIndex(): Map<string, ConceptInfo> {
  const index = new Map<string, ConceptInfo>();
  const entry = (conceptId: string, routeId: string): ConceptInfo => {
    let info = index.get(conceptId);
    if (!info) {
      info = { routeId, teachingStepIds: [], questions: [] };
      index.set(conceptId, info);
    }
    return info;
  };
  for (const mission of MISSIONS) {
    for (const step of mission.steps) {
      if (step.type === 'checkpoint') {
        step.questions.forEach((q, i) => {
          entry(checkpointConceptId(q), mission.routeId).questions.push({
            missionId: mission.missionId,
            stepId: step.id,
            checkpointIndex: i,
          });
        });
        continue;
      }
      const info = entry(step.conceptId, mission.routeId);
      info.teachingStepIds.push(step.id);
      if (step.type !== 'sequence') {
        info.questions.push({ missionId: mission.missionId, stepId: step.id });
      }
    }
  }
  return index;
}

export const conceptIndex = buildConceptIndex();

export interface DrillQuestion {
  conceptId: string;
  missionId: string;
  stepId: string;
  question: Question;
  // What the lesson card showed above its question, so a drill built from the
  // card still makes sense ("…under this sign", "Who has priority here?").
  sign?: { shape: SignShape; glyph?: string; label?: string };
  scene?: string;
}

export function pickDrillQuestion(conceptId: string): DrillQuestion | undefined {
  for (const mission of MISSIONS) {
    for (const step of mission.steps) {
      if (step.type !== 'checkpoint') continue;
      for (const q of step.questions) {
        // bankRef checkpoint questions carry no authored content — a bank concept resolves via
        // the bank fallback in the store, never here (this stays pack-pure).
        if ('bankRef' in q || q.conceptId !== conceptId) continue;
        return {
          conceptId,
          missionId: mission.missionId,
          stepId: step.id,
          question: { prompt: q.prompt, options: q.options, explanation: q.explanation },
        };
      }
    }
  }
  for (const mission of MISSIONS) {
    for (const step of mission.steps) {
      if (step.type === 'checkpoint' || step.type === 'sequence') continue;
      if (step.conceptId === conceptId) {
        return {
          conceptId,
          missionId: mission.missionId,
          stepId: step.id,
          question: step.question,
          ...(step.type === 'sign_meaning' ? { sign: step.sign } : {}),
          ...(step.type === 'scene_decision' || step.type === 'hazard_cue' ? { scene: step.scene } : {}),
        };
      }
    }
  }
  return undefined;
}

export function pickScenarioQuestion(conceptId: string): DrillQuestion | undefined {
  for (const mission of MISSIONS) {
    for (const step of mission.steps) {
      if (step.type !== 'scene_decision' && step.type !== 'hazard_cue') continue;
      if (step.conceptId === conceptId) {
        return {
          conceptId,
          missionId: mission.missionId,
          stepId: step.id,
          question: step.question,
        };
      }
    }
  }
  return undefined;
}

// Review items carry lesson concepts and bank concepts (from mock/practice misses); the learner
// must always see words, never the concept id.
export function conceptLabel(conceptId: string): string {
  let prompt: string | undefined;
  for (const mission of MISSIONS) {
    for (const step of mission.steps) {
      if (step.type === 'checkpoint') {
        for (const q of step.questions) {
          if (!('bankRef' in q) && q.conceptId === conceptId) prompt ??= q.prompt;
        }
        continue;
      }
      if (step.conceptId !== conceptId) continue;
      if ('title' in step && step.title) return step.title;
      prompt ??= step.type === 'sequence' ? step.prompt : step.question.prompt;
    }
  }
  return prompt ?? getBankQuestionByConcept(conceptId)?.prompt ?? 'Review this concept';
}

export function getRouteManifest(): RouteContentInfo[] {
  return ROUTES.map((route) => {
    const conceptIds = new Set<string>();
    for (const [conceptId, info] of conceptIndex) {
      if (info.routeId === route.routeId) conceptIds.add(conceptId);
    }
    return { routeId: route.routeId, totalMissions: route.missions.length, conceptIds };
  });
}

export type { Mission, Step, Question, MisconceptionEntry } from '@focus/shared';
export { checkpointConceptId } from '@focus/shared';
