// @vitest-environment jsdom
// The order question must not start in the right order, must mark each step right or wrong
// once answered, and every picture in a lesson must be warmed before its question shows.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Step } from '@focus/shared';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scrambled, Sequence } from '@/components/player/Sequence';
import { cardImageRefs } from '@/lib/cardImages';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));
vi.mock('expo-speech', () => ({ speak: vi.fn(), stop: vi.fn(), isSpeakingAsync: async () => false }));

afterEach(cleanup);

const step = {
  id: 's',
  type: 'sequence',
  conceptId: 'c',
  sourceRef: 'x',
  prompt: 'Put these in order',
  items: [
    { id: 'i1', text: 'First thing' },
    { id: 'i2', text: 'Second thing' },
    { id: 'i3', text: 'Third thing' },
  ],
  correctOrder: ['i1', 'i2', 'i3'],
} as unknown as Extract<Step, { type: 'sequence' }>;

function Harness() {
  const [answered, setAnswered] = useState(false);
  return <Sequence step={step} answered={answered} onAnswer={() => setAnswered(true)} />;
}

describe('order question', () => {
  it('never starts in the correct order', () => {
    for (let i = 0; i < 200; i++) {
      const ids = scrambled(step.items, step.correctOrder).map((x) => x.id);
      expect(ids).not.toEqual(step.correctOrder);
      expect([...ids].sort()).toEqual(step.correctOrder);
    }
  });

  it('marks each step right or wrong after answering', () => {
    render(<Harness />);
    fireEvent.click(screen.getByLabelText('Second thing'));
    fireEvent.click(screen.getByLabelText('First thing'));
    fireEvent.click(screen.getByLabelText('Third thing'));
    expect(screen.getByLabelText('Second thing. You put it 1, it should be 2')).toBeTruthy();
    expect(screen.getByLabelText('First thing. You put it 2, it should be 1')).toBeTruthy();
    expect(screen.getByText('Should be 2')).toBeTruthy();
    expect(screen.queryByLabelText(/Third thing\. You put it/)).toBeNull();
  });
});

describe('picture preloading', () => {
  it('collects sign, stem and answer pictures from every kind of card', () => {
    const refs = [
      cardImageRefs({
        kind: 'checkpoint-q',
        stepId: 'a',
        conceptId: 'c',
        question: {
          prompt: 'Which signal?',
          explanation: '',
          stemImage: 'STEM.gif',
          options: [
            { id: 'a', imageRef: 'A.gif', altText: 'a', correct: true },
            { id: 'b', imageRef: 'B.gif', altText: 'b', correct: false },
          ],
        },
      }),
      cardImageRefs({
        kind: 'step',
        stepId: 's',
        conceptId: 'c',
        step: {
          id: 's',
          type: 'sign_meaning',
          conceptId: 'c',
          sourceRef: 'x',
          sign: { shape: 'warning-triangle', label: 'x', imageRef: 'SIGN.gif' },
          question: { prompt: 'p', explanation: '', options: [] },
        } as never,
      }),
    ].flat();
    expect(refs).toEqual(expect.arrayContaining(['STEM.gif', 'A.gif', 'B.gif', 'SIGN.gif']));
  });
});
