import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { renderWithProviders } from '@/shared/test/renderWithProviders';
import Contact from './Contact';
import VerifyEmail from './VerifyEmail';
import { ResendConfirmationEmail } from '@/components/account/ResendConfirmationEmail';

const mocks=vi.hoisted(()=>({contact:vi.fn(),resend:vi.fn(),auth:vi.fn(),success:vi.fn(),error:vi.fn()}));
vi.mock('@/components/layout/MainLayout',()=>({MainLayout:({children}:{children:ReactNode})=><main id="main-content">{children}</main>}));
vi.mock('@/shared/api/contact.api',()=>({submitContactForm:mocks.contact}));
vi.mock('@/features/auth/auth.api',()=>({resendConfirmationEmail:mocks.resend}));
vi.mock('@/features/auth/useAuth',()=>({useAuth:()=>mocks.auth()}));
vi.mock('@/shared/lib/notify',()=>({notify:{success:mocks.success,error:mocks.error}}));
beforeEach(()=>{
  vi.clearAllMocks();
  mocks.auth.mockReturnValue({user:null,loading:false});
  mocks.contact.mockResolvedValue(undefined);
  mocks.resend.mockResolvedValue({error:null});
});
afterEach(()=>vi.useRealTimers());

async function fillContact(){
  const user=userEvent.setup();
  await user.type(screen.getByLabelText(/^Name/),'  Alex  ');
  await user.type(screen.getByLabelText(/^Email/),'alex@example.com');
  await user.type(screen.getByLabelText(/^Subject/),'  Feedback  ');
  await user.type(screen.getByLabelText(/^Message/),'  A useful suggestion.  ');
  return user;
}

describe('contact form',()=>{
  it('associates validation errors and blocks empty submission',async()=>{
    renderWithProviders(<Contact/>);
    await userEvent.click(screen.getByRole('button',{name:'Send Message'}));
    await waitFor(()=>expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-invalid','true'));
    expect(screen.getByLabelText(/^Name/)).toHaveAttribute('aria-describedby','contact-name-error');
    expect(mocks.contact).not.toHaveBeenCalled();
  });
  it('keeps entered values after a failure and clears them only after success',async()=>{
    mocks.contact.mockRejectedValueOnce(new Error('Unavailable'));
    renderWithProviders(<Contact/>);
    const user=await fillContact();
    await user.click(screen.getByRole('button',{name:'Send Message'}));
    await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Your details were kept.'));
    expect(screen.getByLabelText(/^Message/)).toHaveValue('  A useful suggestion.  ');
    await user.click(screen.getByRole('button',{name:'Send Message'}));
    await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Message sent successfully!'));
    expect(mocks.contact).toHaveBeenLastCalledWith({name:'Alex',email:'alex@example.com',subject:'Feedback',message:'A useful suggestion.'});
    expect(screen.getByLabelText(/^Message/)).toHaveValue('');
  });
});

describe('email verification and resend',()=>{
  it('uses the hydrated authentication state',()=>{
    mocks.auth.mockReturnValue({user:null,loading:true});
    renderWithProviders(<VerifyEmail/>);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy','true');
    expect(screen.queryByText('Email confirmed')).not.toBeInTheDocument();
  });
  it('does not confirm another address using an unrelated session',()=>{
    mocks.auth.mockReturnValue({user:{email:'other@example.com',email_confirmed_at:'2026-01-01T00:00:00Z'},loading:false});
    renderWithProviders(<VerifyEmail/>,{route:'/auth/verify-email?email=alex%40example.com'});
    expect(screen.getByText(/current session belongs to another email address/i)).toBeInTheDocument();
    expect(screen.queryByText('Email confirmed')).not.toBeInTheDocument();
  });
  it('shows success for the matching confirmed address',()=>{
    mocks.auth.mockReturnValue({user:{email:'alex@example.com',email_confirmed_at:'2026-01-01T00:00:00Z'},loading:false});
    renderWithProviders(<VerifyEmail/>,{route:'/auth/verify-email?email=alex%40example.com'});
    expect(screen.getByRole('heading',{name:'Email confirmed'})).toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Resend Confirmation'})).not.toBeInTheDocument();
  });
  it('re-enables resend when the cooldown expires without another interaction',async()=>{
    vi.useFakeTimers();
    renderWithProviders(<ResendConfirmationEmail email="alex@example.com"/>);
    await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Resend Confirmation'}));});
    expect(mocks.resend).toHaveBeenCalledOnce();
    expect(screen.getByRole('button',{name:'Resend Confirmation'})).toBeDisabled();
    act(()=>{vi.advanceTimersByTime(60000);});
    expect(screen.getByRole('button',{name:'Resend Confirmation'})).toBeEnabled();
  });
});
