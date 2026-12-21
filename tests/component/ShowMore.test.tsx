import { fireEvent, render, screen } from '@testing-library/react';
import ShowMore, { useShowMore } from '../../src/frontend/components/ShowMore';

function List({ n }: { n: number }) {
  const page = useShowMore();
  const items = Array.from({ length: n }, (_, i) => i);
  return <><ul>{items.slice(0, page.limit).map((i) => <li key={i}>{i}</li>)}</ul><ShowMore shown={Math.min(page.limit, n)} total={n} onMore={page.more} /></>;
}

describe('ShowMore', () => {
  it('shows 50 rows, then 50 more per click, and hides once all are shown', () => {
    render(<List n={120} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(50);
    fireEvent.click(screen.getByRole('button', { name: 'Show 50 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(100);
    fireEvent.click(screen.getByRole('button', { name: 'Show 20 more' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(120);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
