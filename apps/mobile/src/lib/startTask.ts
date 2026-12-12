import { router } from 'expo-router';
import type { StudyTask } from '@focus/engine';
import { getDb } from '@/db';
import { getDue } from '@/db/repo/reviews';
import { todayLocal } from '@/lib/clock';
import { canOpenMission } from '@/lib/premium';
import { quickDrillAvailable } from '@/lib/quickDrill';
import { missionInfo, mockMistakesDue } from '@/lib/studyPlan';
import { usePlayerStore } from '@/stores/playerStore';

// Opens whatever a plan task needs, so the learner never has to go looking for it.
// `replace`: leaving a finished screen (mission complete, results) so Back skips it.
export function startTask(task: StudyTask, isPremium: boolean, opts: { replace?: boolean } = {}): void {
  const go = (href: Parameters<typeof router.push>[0]) => (opts.replace ? router.replace(href) : router.push(href));
  switch (task.kind) {
    case 'mission': {
      const m = missionInfo(task.missionId);
      if (m && !canOpenMission(isPremium, m.routeId, m.index)) {
        go({ pathname: '/premium', params: { trigger: 'locked_mission' } });
        return;
      }
      go({ pathname: '/player', params: { mode: 'mission', missionId: task.missionId } });
      return;
    }
    case 'reviews':
      usePlayerStore.getState().startDrill();
      go('/player');
      return;
    case 'drill':
      usePlayerStore.getState().startQuickDrill();
      go('/player');
      return;
    case 'mock_fix':
      usePlayerStore.getState().startDrill(mockMistakesDue(getDb(), todayLocal()));
      go('/player');
      return;
    case 'mock':
      go('/mock');
      return;
    case 'final': {
      const db = getDb();
      if (getDue(db, todayLocal()).length > 0) usePlayerStore.getState().startDrill();
      else if (quickDrillAvailable(db)) usePlayerStore.getState().startQuickDrill();
      else return;
      go('/player');
      return;
    }
  }
}
