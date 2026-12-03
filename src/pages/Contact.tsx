import { MainLayout } from '@/components/layout/MainLayout';
import { PageHero } from '@/components/showcase/PageHero';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Mail, MapPin, Clock, Send, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState, useRef } from 'react';
import { emailSchema } from '@/shared/lib/validation';
import { submitContactForm } from '@/shared/api/contact.api';

// Define Zod schema for the contact form
const contactFormSchema = z.object({
  name: z.string().trim().min(1, 'contactPage.form.nameRequired'),
  email: emailSchema,
  subject: z.string().trim().min(1, 'contactPage.form.subjectRequired'),
  message: z.string().trim().min(1, 'contactPage.form.messageRequired').max(1000, 'contactPage.form.messageMaxLength'),
});

type ContactFormValues = z.infer<typeof contactFormSchema>;

const Contact = () => {
  const { t } = useTranslation();
  const [result, setResult] = useState<'success' | 'error' | null>(null);
  const submitLock = useRef(false);
  const [sending, setSending] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting }, reset } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: '',
      email: '',
      subject: '',
      message: '',
    },
  });

  const busy = sending || isSubmitting;

  const onSubmit = async (values: ContactFormValues) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setSending(true);
    setResult(null);
    try {
      await submitContactForm({
        name: values.name,
        email: values.email,
        subject: values.subject,
        message: values.message,
      });
      setResult('success');
      reset();
    } catch {
      setResult('error');
    } finally {
      submitLock.current = false;
      setSending(false);
    }
  };

  return (
    <MainLayout>
      <PageHero compact title={t('contact.title')} description={t('contact.description')} actions={<Button asChild variant="outline"><Link to="/"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('common.backToHome')}</Link></Button>} />
      <div className="container min-w-0 py-6 sm:py-8">
        <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {/* Contact Form */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-bold normal-case tracking-normal">{t('formExperience.contactForm')}</h2>
            <form noValidate onSubmit={handleSubmit(onSubmit)} aria-busy={busy} className="space-y-4">
              {result === "success" && <div role="status" className="flex items-start gap-2 rounded-lg border border-border/30 bg-muted/40 p-3 text-sm"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{t("contactPage.successMessage")}</div>}
              {result === "error" && <Alert variant="destructive"><AlertCircle className="h-4 w-4" aria-hidden="true" /><AlertTitle>{t("contactPage.errorMessage")}</AlertTitle><AlertDescription>{t("formExperience.contactDraft")}</AlertDescription></Alert>}
              <fieldset disabled={busy} className="min-w-0 space-y-4 [&_input]:min-h-11">
              <div className="space-y-2">
                <Label htmlFor="name">{t('contactPage.form.nameLabel')} *</Label>
                <Input
                  id="name"
                  autoComplete="name"
                  required
                  type="text"
                  placeholder={t('contactPage.form.namePlaceholder')}
                  {...register('name')}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? "contact-name-error" : undefined}
                />
                {errors.name && (
                  <p id="contact-name-error" role="alert" className="text-sm text-destructive">{t(errors.name.message as string)}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">{t('contactPage.form.emailLabel')} *</Label>
                <Input
                  id="email"
                  autoComplete="email"
                  required
                  type="email"
                  placeholder={t('contactPage.form.emailPlaceholder')}
                  {...register('email')}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? "contact-email-error" : undefined}
                />
                {errors.email && (
                  <p id="contact-email-error" role="alert" className="text-sm text-destructive">{t(errors.email.message as string)}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject">{t('contactPage.form.subjectLabel')} *</Label>
                <Input
                  id="subject"
                  required
                  type="text"
                  placeholder={t('contactPage.form.subjectPlaceholder')}
                  {...register('subject')}
                  aria-invalid={!!errors.subject}
                  aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                />
                {errors.subject && (
                  <p id="contact-subject-error" role="alert" className="text-sm text-destructive">{t(errors.subject.message as string)}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">{t('contactPage.form.messageLabel')} *</Label>
                <Textarea
                  id="message"
                  required
                  placeholder={t('contactPage.form.messagePlaceholder')}
                  {...register('message')}
                  rows={5}
                  maxLength={1000}
                  aria-invalid={!!errors.message}
                  aria-describedby={errors.message ? "contact-message-error" : undefined}
                />
                {errors.message && (
                  <p id="contact-message-error" role="alert" className="text-sm text-destructive">{t(errors.message.message as string)}</p>
                )}
              </div>

              <Button type="submit" className="min-h-12 w-full rounded-md whitespace-normal" size="lg" disabled={busy}>
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 motion-safe:animate-spin" />
                    {t('auth.submittingButton')}
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    {t('contactPage.form.sendButton')}
                  </>
                )}
              </Button>
              </fieldset>
            </form>
          </div>

          {/* Direct Contact Info */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6 space-y-6">
            <h2 className="text-lg font-bold normal-case tracking-normal">{t('contactPage.directEmailLabel')}</h2>
            <div className="flex items-center gap-3 text-muted-foreground">
              <Mail className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <a href="mailto:hello@open2.tech" className="min-w-0 break-all text-foreground underline underline-offset-4">hello@open2.tech</a>
            </div>

            <h2 className="text-lg font-bold normal-case tracking-normal">{t('contactPage.locationLabel')}</h2>
            <div className="flex items-center gap-3 text-muted-foreground">
              <MapPin className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <p className="text-foreground">{t('contactPage.locationValue')}</p>
            </div>

            <h2 className="text-lg font-bold normal-case tracking-normal">{t('contactPage.responseTimeLabel')}</h2>
            <div className="flex items-center gap-3 text-muted-foreground">
              <Clock className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              <p className="text-foreground">{t('contactPage.responseTimeValue')}</p>
            </div>

            <h2 className="text-lg font-bold normal-case tracking-normal">{t('contactPage.feedbackTitle')}</h2>
            <p className="text-muted-foreground leading-relaxed">
              {t('contactPage.feedbackDescription')}
            </p>
          </div>
        </div>
      </div>
    </MainLayout>
  );
};

export default Contact;