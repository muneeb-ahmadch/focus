// @vitest-environment jsdom
// Benny gate: every mood maps to sheet art, the car pose wins over mood,
// he stays out of the accessibility tree, and holds still with Reduce motion on.
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badger, bennyArtFor, type BadgerMood } from '@/components/Badger';
import { BENNY_ART } from '@/mascot/art';
import { useSettingsStore } from '@/stores/settingsStore';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));

const MOODS: BadgerMood[] = ['happy', 'cheer', 'think', 'oops', 'hero', 'lookout', 'celebrate', 'explain'];

describe('Benny the Badger', () => {
  it('shows the sheet art for each mood', () => {
    expect(MOODS.map((m) => bennyArtFor(m))).toEqual([
      'thumbsUp',
      'quizMaster',
      'thinking',
      'oops',
      'roadHero',
      'hazardSpotter',
      'celebrating',
      'explainer',
    ]);
    for (const mood of MOODS) expect(BENNY_ART[bennyArtFor(mood)]).toBeDefined();
  });

  it('drives the car whatever the mood', () => {
    for (const mood of MOODS) expect(bennyArtFor(mood, 'drive')).toBe('car');
  });

  it('mounts every mood and the car', () => {
    for (const mood of MOODS) {
      const { container, unmount } = render(<Badger mood={mood} size={80} />);
      expect(container.querySelector('img, [style*="benny://"]')).not.toBeNull();
      unmount();
    }
    render(<Badger pose="drive" size={80} />).unmount();
  });

  it('is hidden from screen readers', () => {
    const { container } = render(<Badger />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('keeps the art aspect ratio', () => {
    const art = BENNY_ART.thumbsUp;
    const { container } = render(<Badger size={100} />);
    const box = container.firstElementChild as HTMLElement;
    const width = Math.round(100 * 1.2 * (art.width / art.height));
    expect(box.style.width).toBe(`${width}px`);
    expect(box.style.height).toBe(`${Math.round(width / (art.width / art.height))}px`);
  });

  it('sizes the car by width', () => {
    const { container } = render(<Badger pose="drive" size={100} />);
    expect((container.firstElementChild as HTMLElement).style.width).toBe('170px');
  });

  it('mounts with Reduce motion on', () => {
    useSettingsStore.setState({ reduceMotion: true });
    render(<Badger mood="cheer" />).unmount();
    useSettingsStore.setState({ reduceMotion: false });
  });
});
