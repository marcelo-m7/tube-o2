import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CatalogState } from './CatalogState';

describe('catalog recovery states', () => {
  it('distinguishes empty and filtered results from failures', () => {
    const {rerender} = render(<CatalogState kind="empty" title="Nothing yet" />);
    expect(screen.getByRole('status')).toHaveTextContent('Nothing yet');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    rerender(<CatalogState kind="filtered" title="No matches" />);
    expect(screen.getByRole('status')).toHaveTextContent('No matches');
  });
  it('announces an error and keeps the retry action accessible outside the live region', () => {
    const retry = vi.fn();
    render(<CatalogState kind="error" title="Could not load" description="Try again" action={<button onClick={retry}>Retry</button>} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.getByRole('alert')).toHaveTextContent('Try again');
    fireEvent.click(screen.getByRole('button', {name:'Retry'}));
    expect(retry).toHaveBeenCalledTimes(1);
  });
  it('does not render a fake recovery action when no action is provided', () => {
    render(<CatalogState kind="empty" title="No films" tone="dark" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', {name:'No films'})).toBeInTheDocument();
  });
});
