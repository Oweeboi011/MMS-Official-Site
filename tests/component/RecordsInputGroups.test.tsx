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
