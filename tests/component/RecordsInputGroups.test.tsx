import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RecordsInput from '../../src/frontend/components/RecordsInput';
import { rowsFromForm, rowsToForm } from '../../src/frontend/data/records';

const columns = [{ key: 'day', label: 'Day' }, { key: 'time', label: 'Time' }, { key: 'activity', label: 'Activity' }];
const value = rowsToForm([{ day: 'Day 1', time: '04:00', activity: 'Wake up' }, { day: 'Day 1', time: '05:00', activity: 'Trek' }, { day: 'Day 2', time: '06:00', activity: 'Descend' }]);

describe('RecordsInput grouped by day', () => {
  it('shows one heading per day and renames every row of that day', () => {
    const onChange = vi.fn();
    render(<RecordsInput id="i" label="Itinerary" columns={columns} groupBy="day" value={value} disabled={false} onChange={onChange} />);
    expect(screen.getByLabelText('Day 1 name')).toHaveValue('Day 1');
    expect(screen.getByLabelText('Day 2 name')).toHaveValue('Day 2');
    fireEvent.change(screen.getByLabelText('Day 1 name'), { target: { value: 'Day 1 — Mt. Tenglawan' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.blur(screen.getByLabelText('Day 1 name'));
    expect(rowsFromForm(onChange.mock.calls[0][0]).map((r) => r.day)).toEqual(['Day 1 — Mt. Tenglawan', 'Day 1 — Mt. Tenglawan', 'Day 2']);
  });

  it('adds an activity at the end of its day, and a new day at the end', () => {
    const onChange = vi.fn();
    render(<RecordsInput id="i" label="Itinerary" columns={columns} groupBy="day" value={value} disabled={false} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole('button', { name: '+ Add activity' })[0]);
    expect(rowsFromForm(onChange.mock.calls[0][0]).map((r) => r.day)).toEqual(['Day 1', 'Day 1', 'Day 1', 'Day 2']);
    fireEvent.click(screen.getByRole('button', { name: '+ Add day' }));
    expect(rowsFromForm(onChange.mock.calls[1][0]).at(-1)?.day).toBe('Day 3');
  });
});

describe('RecordsInput grouped by shift', () => {
  const input = (shifts: string[], onChange: () => void) => render(<RecordsInput id="t" label="Team" columns={[{ key: 'shift', label: 'Shift' }, { key: 'name', label: 'Name' }]} groupBy="shift" groupWords={{ group: 'Shift', row: 'person' }} value={rowsToForm(shifts.map((shift) => ({ shift, name: 'Ana' })))} disabled={false} onChange={onChange} />);

  it('keeps the old name when the heading is left empty, so shifts never merge', () => {
    const onChange = vi.fn();
    input(['Shift 1', 'Shift 2'], onChange);
    fireEvent.change(screen.getByLabelText('Shift 2 name'), { target: { value: '' } });
    fireEvent.blur(screen.getByLabelText('Shift 2 name'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Shift 2 name')).toHaveValue('Shift 2');
  });

  it('never names a new shift like one in use', () => {
    const onChange = vi.fn();
    input(['Shift 2', 'Shift 3'], onChange);
    fireEvent.click(screen.getByRole('button', { name: '+ Add shift' }));
    expect(rowsFromForm(onChange.mock.calls[0][0]).at(-1)?.shift).toBe('Shift 4');
  });

  it('names groups and rows by the given words', () => {
    const onChange = vi.fn();
    const team = [{ key: 'shift', label: 'Shift' }, { key: 'name', label: 'Name' }];
    render(<RecordsInput id="t" label="Team" columns={team} groupBy="shift" groupWords={{ group: 'Shift', row: 'person' }} value={rowsToForm([{ shift: '', name: 'Ana' }])} disabled={false} onChange={onChange} />);
    expect(screen.getByLabelText('Shift 1 name')).toHaveValue('Shift 1');
    fireEvent.click(screen.getByRole('button', { name: '+ Add person' }));
    expect(rowsFromForm(onChange.mock.calls[0][0]).map((r) => r.shift)).toEqual(['Shift 1', 'Shift 1']);
    fireEvent.click(screen.getByRole('button', { name: '+ Add shift' }));
    expect(rowsFromForm(onChange.mock.calls[1][0]).at(-1)?.shift).toBe('Shift 2');
  });
});

describe('RecordsInput long text', () => {
  it('uses a growing text box for long columns and notes, a wrapping one-line box for text, an input for short values', () => {
    const cols = [{ key: 'message', label: 'Announcement', max: 1000 }, { key: 'note', label: 'Note', max: 200 }, { key: 'item', label: 'Item', max: 120 }, { key: 'amount', label: 'Amount', max: 12 }];
    const onChange = vi.fn();
    render(<RecordsInput id="a" label="Announcements" columns={cols} value={rowsToForm([{ message: 'Line one\nLine two', note: 'x', item: 'y', amount: '5' }])} disabled={false} onChange={onChange} />);
    expect(screen.getByLabelText('Announcement, row 1').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Note, row 1').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Item, row 1').tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText('Amount, row 1').tagName).toBe('INPUT');
    fireEvent.change(screen.getByLabelText('Item, row 1'), { target: { value: 'Bus\nfare' } });
    expect(rowsFromForm(onChange.mock.calls[0][0])[0].item).toBe('Bus fare');
    fireEvent.change(screen.getByLabelText('Note, row 1'), { target: { value: 'Line 1\nLine 2' } });
    expect(rowsFromForm(onChange.mock.calls[1][0])[0].note).toBe('Line 1\nLine 2');
  });
});

describe('RecordsInput cards', () => {
  it('shows each row as a card titled by its first column, with every field labelled', () => {
    const cols = [{ key: 'name', label: 'Mountain' }, { key: 'difficulty', label: 'Difficulty' }];
    const onChange = vi.fn();
    render(<RecordsInput id="m" label="Mountains" columns={cols} cards value={rowsToForm([{ name: 'Mt. Tenglawan', difficulty: '7/9' }])} disabled={false} onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Mt. Tenglawan' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Difficulty, row 1'), { target: { value: '6/9' } });
    expect(rowsFromForm(onChange.mock.calls[0][0])[0].difficulty).toBe('6/9');
  });
});

it('keeps the group heading in place when its name changes, so a click on its button still lands', () => {
  const columns = [{ key: 'shift', label: 'Shift' }, { key: 'name', label: 'Name' }];
  const input = (shift: string) => <RecordsInput id="t" label="Team" columns={columns} groupBy="shift" groupWords={{ group: 'Shift', row: 'person' }} value={rowsToForm([{ shift, name: 'Ana' }])} disabled={false} onChange={vi.fn()} />;
  const { rerender } = render(input('Shift 1'));
  const add = screen.getByRole('button', { name: '+ Add person' });
  rerender(input('Night'));
  expect(screen.getByRole('button', { name: '+ Add person' })).toBe(add);
  expect(screen.getByLabelText('Shift 1 name')).toHaveValue('Night');
});
