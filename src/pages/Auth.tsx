import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { notify } from '@/shared/lib/notify';
import { Play, Mail, Lock, User, ArrowLeft } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { requestPasswordReset, signOutUser } from '@/features/auth/auth.api';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { supabase } from '@/shared/api/supabase/supabaseClient';
import { ResetPasswordForm } from '@/components/auth/ResetPasswordForm';
import { emailSchema, passwordSchema, optionalUsernameSchema } from '@/shared/lib/validation';

// Define Zod schemas for validation using shared validators
const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

const signupSchema = z.object({
  username: optionalUsernameSchema,
  email: emailSchema,
  password: passwordSchema,
});

const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export default function Auth() {
  const { t } = useTranslation();
  const [authFeedback, setAuthFeedback] = useState<{ type: 'info' | 'success' | 'error'; message: string } | null>(null);
  const [isLogin, setIsLogin] = useState(true);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const { signIn, signUp, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const emailRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);

  // Form setup for login/signup
  const { register, handleSubmit, formState: { errors, isSubmitting }, reset, watch } = useForm<z.infer<typeof loginSchema> | z.infer<typeof signupSchema>>({
    resolver: zodResolver(isLogin ? loginSchema : signupSchema),
    defaultValues: {
      email: '',
      password: '',
      ...(isLogin ? {} : { username: '' }),
    },
  });

  // Form setup for forgot password
  const { register: registerForgotPassword, handleSubmit: handleSubmitForgotPassword, formState: { errors: forgotPasswordErrors, isSubmitting: isForgotPasswordSubmitting }, reset: resetForgotPassword } = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: '',
    },
  });

  // Check for password reset mode
  useEffect(() => {
    const isReset = searchParams.get('reset') === 'true';
    
    if (isReset) {
      // Listen for PASSWORD_RECOVERY event
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          setShowResetPassword(true);
        }
      });

      // Also check if we already have a session (user clicked the link)
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setShowResetPassword(true);
        }
      });

      return () => subscription.unsubscribe();
    }
  }, [searchParams]);

  useEffect(() => {
    // Only redirect if not in reset password mode
    if (!loading && user && !showResetPassword) {
      if (location.state?.fromFavorites === true) {
        navigate('/favorites', { replace: true });
        return;
      }

      const redirectAfterLogin = localStorage.getItem('redirectAfterLogin');
      const prefillVideoUrl = localStorage.getItem('prefillVideoUrl');

      if (redirectAfterLogin && prefillVideoUrl) {
        localStorage.removeItem('redirectAfterLogin');
        localStorage.removeItem('prefillVideoUrl');
        navigate(redirectAfterLogin, { state: { prefillVideoUrl: prefillVideoUrl } });
      } else if (redirectAfterLogin) {
        localStorage.removeItem('redirectAfterLogin');
        navigate(redirectAfterLogin);
      } else {
        navigate('/');
      }
    }
  }, [user, loading, navigate, location, showResetPassword]);

  useEffect(() => {
    reset(); // Reset form fields when switching between login/signup
    setAuthFeedback(null);
    
    // Focus appropriate field
    const timer = setTimeout(() => {
      if (!showForgotPassword && !showResetPassword) {
        if (isLogin) {
          emailRef.current?.focus();
        } else {
          usernameRef.current?.focus();
        }
      }
    }, 50);
    return () => clearTimeout(timer);
  }, [isLogin, showForgotPassword, showResetPassword, reset]);

  const onSubmit = async (values: z.infer<typeof loginSchema> | z.infer<typeof signupSchema>) => {
    try {
      setAuthFeedback({ type: 'info', message: t('auth.submittingButton') });

      if (isLogin) {
        const { data, error } = await signIn(values.email, values.password);
        
        if (error) {
          let message = t('auth.error.loginGeneric');
          if (error.message.includes('Invalid login credentials')) {
            message = t('auth.error.invalidCredentials');
          } else if (error.message.includes('Email not confirmed')) {
            message = t('auth.error.emailNotConfirmed');
          }
          notify.error(t('auth.error.loginGeneric'), {
            description: message,
          });
          setAuthFeedback({ type: 'error', message });
          return;
        }

        // CRITICAL SECURITY CHECK: Check if email is confirmed
        if (data?.session?.user && !data.session.user.email_confirmed_at) {
          // If session exists but email is not confirmed, sign out immediately
          await signOutUser();
          notify.error(t('auth.error.emailNotConfirmed'), { 
            description: t('auth.error.confirmBeforeLogin') 
          });
          setAuthFeedback({ type: 'error', message: t('auth.error.confirmBeforeLogin') });
          // Redirect to verification page to allow resend
          navigate(`/auth/verify-email?email=${encodeURIComponent(values.email)}`);
          return;
        }

        notify.success(t('auth.success.welcomeBack'), {
          description: t('auth.success.loginSuccess')
        });
        setAuthFeedback({ type: 'success', message: t('auth.success.loginSuccess') });
        reset(); // Clear form on successful login
        
      } else {
        const signupValues = values as z.infer<typeof signupSchema>;
        const { data, error } = await signUp(signupValues.email, signupValues.password, signupValues.username || undefined);
        
        if (error) {
          let message = t('auth.error.signupGeneric');
          if (error.message.includes('already registered')) {
            message = t('auth.error.emailRegistered');
          }
          notify.error(t('auth.error.signupGeneric'), {
            description: message,
          });
          setAuthFeedback({ type: 'error', message });
          return;
        }

        // If signup is successful, ensure no session is active (if Supabase created one)
        if (data?.session) {
          await signOutUser();
        }

        notify.success(t('auth.success.accountCreated'), {
          description: t('auth.success.confirmEmail')
        });
        setAuthFeedback({ type: 'success', message: t('auth.success.confirmEmail') });
        
        reset(); // Clear form on successful signup
        setIsLogin(true); // Switch to login mode
        
        // Redirect to dedicated verification page
        navigate(`/auth/verify-email?email=${encodeURIComponent(signupValues.email)}`);
      }
    } catch (err) {
      console.error('Auth submission error:', err);
      const message = err instanceof Error ? err.message : String(err);
      notify.error(t('auth.error.genericAuthError'), {
        description: message,
      });
      setAuthFeedback({ type: 'error', message });
    }
  };

  const onForgotPasswordSubmit = async (values: z.infer<typeof forgotPasswordSchema>) => {
    try {
      const { error } = await requestPasswordReset(values.email);

      if (error) {
        notify.error(t('auth.error.forgotPasswordGeneric'), {
          description: error.message,
        });
      } else {
        notify.success(t('auth.success.passwordResetEmailSent'), {
          description: t('auth.success.checkEmailForReset'),
        });
        setShowForgotPassword(false);
        resetForgotPassword();
      }
    } catch (err) {
      console.error('Forgot password error:', err);
      notify.error(t('auth.error.genericAuthError'), {
        description: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleResetPasswordSuccess = () => {
    setShowResetPassword(false);
    navigate('/auth');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-primary">{t('auth.loading')}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="p-4">
        <Button
          variant="ghost"
          onClick={() => navigate('/')}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {t('common.back')}
        </Button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
                <Play className="w-6 h-6 text-primary-foreground fill-current" />
              </div>
            </div>
            <h1 className="text-3xl font-bold text-foreground">
              Tube<span className="text-primary">O2</span>
            </h1>
            {!showResetPassword && (
              <p className="text-muted-foreground mt-2">
                {showForgotPassword ? t('auth.forgotPasswordTitle') : (isLogin ? t('auth.loginTitle') : t('auth.signupTitle'))}
              </p>
            )}
          </div>

          {/* Form Card */}
          <div className="bg-card border border-border rounded-2xl p-8 shadow-elegant">
            {showResetPassword ? (
              <ResetPasswordForm onSuccess={handleResetPasswordSuccess} />
            ) : showForgotPassword ? (
              <form onSubmit={handleSubmitForgotPassword(onForgotPasswordSubmit)} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email" className="text-foreground">
                    {t('auth.emailLabel')}
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="forgot-email"
                      type="email"
                      placeholder={t('auth.emailPlaceholder')}
                      {...registerForgotPassword('email')}
                      className="pl-10"
                    />
                  </div>
                  {forgotPasswordErrors.email && (
                    <p className="text-sm text-destructive">{t(forgotPasswordErrors.email.message as string)}</p>
                  )}
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={isForgotPasswordSubmitting}
                >
                  {isForgotPasswordSubmitting
                    ? t('auth.submittingButton')
                    : t('auth.sendResetLinkButton')
                  }
                </Button>
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotPassword(false);
                      resetForgotPassword();
                      reset({ email: '', password: '' });
                    }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {t('auth.backToLogin')}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                <div
                  aria-live="polite"
                  role={authFeedback?.type === 'error' ? 'alert' : 'status'}
                  className={authFeedback
                    ? authFeedback.type === 'error'
                      ? 'rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive'
                      : authFeedback.type === 'success'
                        ? 'rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300'
                        : 'rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground'
                    : 'sr-only'
                  }
                >
                  {authFeedback?.message ?? ''}
                </div>

                {!isLogin && (
                  <div className="space-y-2">
                    <Label htmlFor="username" className="text-foreground">
                      {t('auth.usernameLabel')}
                    </Label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        id="username"
                        type="text"
                        placeholder={t('auth.usernamePlaceholder')}
                        {...register('username')}
                        ref={(e) => {
                          register('username').ref(e);
                          usernameRef.current = e;
                        }}
                        className="pl-10"
                      />
                    </div>
                    {'username' in errors && errors.username && (
                      <p className="text-sm text-destructive">{t(errors.username.message as string)}</p>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-foreground">
                    {t('auth.emailLabel')}
                  </Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      placeholder={t('auth.emailPlaceholder')}
                      {...register('email')}
                      ref={(e) => {
                        register('email').ref(e);
                        emailRef.current = e;
                      }}
                      className="pl-10"
                    />
                  </div>
                  {errors.email && (
                    <p className="text-sm text-destructive">{t(errors.email.message as string)}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-foreground">
                    {t('auth.passwordLabel')}
                  </Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      id="password"
                      type="password"
                      placeholder={t('auth.passwordPlaceholder')}
                      {...register('password')}
                      className="pl-10"
                    />
                  </div>
                  {errors.password && (
                    <p className="text-sm text-destructive">{t(errors.password.message as string)}</p>
                  )}
                </div>

                {isLogin && (
                  <div className="text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotPassword(true);
                        resetForgotPassword({ email: watch('email') });
                      }}
                       className="text-sm text-muted-foreground hover:opacity-75 transition-opacity underline"
                    >
                      {t('auth.forgotPasswordLink')}
                    </button>
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                >
                  {isSubmitting
                    ? t('auth.submittingButton')
                    : isLogin
                      ? t('auth.loginButton')
                      : t('auth.signupButton')
                  }
                </Button>
              </form>
            )}

            {!showResetPassword && (
              <div className="mt-6 text-center">
                {!showForgotPassword && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin(!isLogin);
                      setAuthFeedback(null);
                    }}
                    className="text-sm text-muted-foreground hover:text-primary transition-colors"
                  >
                    {isLogin
                      ? t('auth.noAccount')
                      : t('auth.hasAccount')
                    }
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Tip */}
          <p className="text-center text-xs text-muted-foreground mt-6">
            {t('auth.termsAgreementPrefix')}{' '}
            <Link to="/terms" className="font-semibold text-foreground underline hover:text-primary">
              {t('footer.terms')}
            </Link>{' '}
            {t('auth.termsAgreementAnd')}{' '}
            <Link to="/privacy" className="font-semibold text-foreground underline hover:text-primary">
              {t('footer.privacy')}
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}