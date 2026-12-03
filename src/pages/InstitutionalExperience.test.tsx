import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import FAQ from '@/pages/FAQ';
import Rules from '@/pages/Rules';
import About from '@/pages/About';
import PrivacyPolicy from '@/pages/PrivacyPolicy';

vi.mock('@/components/layout/Header', () => ({ Header: () => null }));
vi.mock('@/components/layout/Footer', () => ({ Footer: () => null }));
vi.mock('@/components/layout/MobileTabBar', () => ({ MobileTabBar: () => null }));

describe('institutional experience', () => {
  it('uses the real shared main landmark and keyboard-accessible FAQ', async () => {
    const user = userEvent.setup();
    renderWithProviders(<FAQ />, { route: '/faq' });
    const main = screen.getByRole('main');
    expect(main).toHaveAttribute('id', 'main-content');
    expect(within(main).getByRole('heading', { level: 1, name: 'FAQ' })).toBeInTheDocument();
    const skip = screen.getByRole('link', { name: /skip to/i });
    await user.click(skip);
    expect(main).toHaveFocus();
    const question = within(main).getByRole('button', { name: 'What is Tube O2?' });
    question.focus();
    await user.keyboard('{Enter}');
    expect(question).toHaveAttribute('aria-expanded', 'true');
    expect(within(main).getByText(/community-driven platform/)).toBeVisible();
    await user.keyboard('{Enter}');
    expect(question).toHaveAttribute('aria-expanded', 'false');
    expect(within(main).getByRole('link', { name: 'Contact' })).toHaveAttribute('href', '/contact');
  });

  it('keeps all seven translated rules and links to help', () => {
    renderWithProviders(<Rules />, { route: '/rules' });
    const main = screen.getByRole('main');
    expect(within(main).getByRole('heading', { level: 1, name: 'Rules' })).toBeInTheDocument();
    const rules = within(main).getByRole('region', { name: 'Community Guidelines' });
    expect(within(rules).getAllByRole('listitem')).toHaveLength(7);
    expect(within(main).getByRole('link', { name: 'FAQ' })).toHaveAttribute('href', '/faq');
    expect(within(main).getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
  });

  it('keeps about and legal pages in a single main landmark with home navigation', () => {
    const about = renderWithProviders(<About />, { route: '/about' });
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
    about.unmount();
    renderWithProviders(<PrivacyPolicy />, { route: '/privacy' });
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', 'https://open2.tech/privacy');
  });
});
