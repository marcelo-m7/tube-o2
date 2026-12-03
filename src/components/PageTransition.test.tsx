import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link, useLocation, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PageTransition } from './PageTransition';

function RouteContent() {
  const location = useLocation();
  const navigate = useNavigate();
  return <main id="main-content" tabIndex={-1}>
    <h1>{location.pathname}</h1>
    <Link to="/videos">Videos</Link>
    <Link to="/videos?q=cinema">Filter</Link>
    <Link to="/videos#section">Fragment</Link>
    <button onClick={() => navigate(-1)}>Back</button>
    <section id="section">Section</section>
  </main>;
}

describe('route transition focus', () => {
  it('moves lost focus to new route content without focusing the initial route', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><PageTransition><RouteContent /></PageTransition></MemoryRouter>);
    expect(screen.getByRole('main')).not.toHaveFocus();
    await user.click(screen.getByRole('link', {name:'Videos'}));
    expect(screen.getByRole('heading', {name:'/videos'})).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveFocus();
    await user.click(screen.getByRole('link', {name:'Filter'}));
    expect(screen.getByRole('link', {name:'Filter'})).toHaveFocus();
    await user.click(screen.getByRole('link', {name:'Fragment'}));
    expect(screen.getByRole('link', {name:'Fragment'})).toHaveFocus();
  });

  it('does not force focus on a history POP to another path', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={['/', '/videos']} initialIndex={1}><PageTransition><RouteContent /></PageTransition></MemoryRouter>);
    await user.click(screen.getByRole('button', {name:'Back'}));
    expect(screen.getByRole('heading', {name:'/'})).toBeInTheDocument();
    expect(screen.getByRole('main')).not.toHaveFocus();
  });
});
