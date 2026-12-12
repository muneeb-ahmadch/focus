// @vitest-environment jsdom
// Slice vCU gate: no native date picker or native alert anywhere in the app.
// The test date uses an in-app calendar; pop-ups use the in-app dialog.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppDialogHost, hideDialog, showDialog } from '@/components/AppDialog';
import { TestDatePicker } from '@/components/TestDatePicker';

vi.mock('@/db', () => ({ getDb: () => ({}), initDb: async () => ({}) }));
vi.mock('@/lib/clock', async () => {
  const real = await vi.importActual<typeof import('@/lib/clock')>('@/lib/clock');
  return { ...real, todayLocal: () => '2026-12-08' };
});

afterEach(() => {
  act(() => hideDialog());
  cleanup();
});

describe('TestDatePicker (custom calendar)', () => {
  it('shows the month of the chosen date, Monday first, and picks a day', () => {
    const onChange = vi.fn();
    render(<TestDatePicker value="2026-12-20" min="2026-12-09" onChange={onChange} />);
    expect(screen.getByText('December 2026')).toBeTruthy();
    // 1 Dec 2026 is a Tuesday
    fireEvent.click(screen.getByLabelText('Tuesday 1 December'));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText('Wednesday 23 December'));
    expect(onChange).toHaveBeenCalledWith('2026-12-23');
  });

  it('cannot go back before the minimum month but can go forward across a year', () => {
    render(<TestDatePicker value="2026-12-20" min="2026-12-09" onChange={() => {}} />);
    fireEvent.click(screen.getByLabelText('Previous month'));
    expect(screen.getByText('December 2026')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Next month'));
    expect(screen.getByText('January 2027')).toBeTruthy();
    // 1 Jan 2027 is a Friday; February has 28 days
    expect(screen.getByLabelText('Friday 1 January')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Next month'));
    expect(screen.getByLabelText('Sunday 28 February')).toBeTruthy();
    expect(screen.queryByLabelText(/29 February/)).toBeNull();
  });
});

describe('AppDialog', () => {
  it('shows title, message and actions; an action runs and closes it', () => {
    const go = vi.fn();
    render(<AppDialogHost />);
    act(() =>
      showDialog({ title: 'Mission 3 is locked', message: 'Finish Mission 2 first.', actions: [{ label: 'Start Mission 2', onPress: go }, { label: 'Not now' }] }),
    );
    expect(screen.getByText('Mission 3 is locked')).toBeTruthy();
    expect(screen.getByText('Finish Mission 2 first.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Start Mission 2' }));
    expect(go).toHaveBeenCalledOnce();
    expect(screen.queryByText('Mission 3 is locked')).toBeNull();
  });

  it('defaults to a single OK button', () => {
    render(<AppDialogHost />);
    act(() => showDialog({ title: 'Restored' }));
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByText('Restored')).toBeNull();
  });
});

describe('no native pop-ups in app code', () => {
  const root = path.resolve(__dirname, '../..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f) && !/\.test\./.test(f)) files.push(p);
    }
  };
  walk(path.join(root, 'app'));
  walk(path.join(root, 'src'));

  it('never calls Alert, ActionSheetIOS or the native date picker', () => {
    const hits = files.filter((f) =>
      /\bAlert\.(alert|prompt)\b|ActionSheetIOS|@react-native-community\/datetimepicker/.test(readFileSync(f, 'utf8')),
    );
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });
});

describe('lesson signs are never drawn empty', () => {
  it('every triangle, red ring, blue disc or panel sign has a glyph or a real image', () => {
    const routes = path.resolve(__dirname, '../../../../content/routes');
    const empty: string[] = [];
    for (const r of readdirSync(routes)) {
      for (const f of readdirSync(path.join(routes, r))) {
        const m = JSON.parse(readFileSync(path.join(routes, r, f), 'utf8')) as {
          steps: { id: string; sign?: { shape: string; glyph?: string; imageRef?: string } }[];
        };
        for (const s of m.steps) {
          const sign = s.sign;
          if (!sign || sign.imageRef) continue;
          const needsGlyph = ['warning-triangle', 'order-red-ring', 'mandatory-blue', 'info-rect'].includes(sign.shape);
          if (needsGlyph && !sign.glyph) empty.push(s.id);
          if (sign.glyph === '///') empty.push(`${s.id} (text bars: use a countdown shape)`);
        }
      }
    }
    expect(empty).toEqual([]);
  });
});
