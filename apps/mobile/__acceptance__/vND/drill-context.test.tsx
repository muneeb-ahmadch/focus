// @vitest-environment jsdom
// A review drill built from a lesson card keeps what the card showed above its
// question: the sign for sign_meaning ("…under this sign") and the scene for
// scene_decision / hazard_cue ("What should you do?").
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CheckpointQuestion } from '@/components/player/CheckpointQuestion';
import { pickDrillQuestion } from '@/content';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));
vi.mock('@/lib/speech', () => ({ speak: () => {}, stopSpeech: () => {} }));

describe('drill questions keep the lesson card context', () => {
  it('carries the sign of a sign_meaning card', () => {
    const dq = pickDrillQuestion('c.vru.school-flashing-amber');
    expect(dq?.question.prompt).toMatch(/this sign/);
    expect(dq?.sign).toEqual({ shape: 'warning-triangle', label: 'Red triangle, two children', imageRef: 'AB2347d.gif' });
    expect(dq?.scene).toBeUndefined();
  });

  it('carries the scene of a scene_decision card', () => {
    const dq = pickDrillQuestion('c.junction.unmarked-crossroads');
    expect(dq?.question.prompt).toBe('What should you do?');
    expect(dq?.scene).toBeTruthy();
  });

  it('shows the scene above the question', () => {
    const dq = pickDrillQuestion('c.junction.unmarked-crossroads')!;
    render(
      <CheckpointQuestion
        question={{ ...dq.question, scene: dq.scene }}
        heading="Review"
        answered={false}
        onAnswer={() => {}}
      />,
    );
    expect(screen.getByText(dq.scene!)).toBeTruthy();
  });
});
