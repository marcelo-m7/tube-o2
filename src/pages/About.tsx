import { InstitutionalLayout } from '@/components/layout/InstitutionalLayout';
import { useTranslation } from 'react-i18next';
import { Sparkles, User, Heart, Lightbulb, ShieldCheck, Handshake, Scale } from 'lucide-react';

const About = () => {
  const { t } = useTranslation();

  return (
    <InstitutionalLayout title={t('about.title')} description={t('about.description')}>

      <div className="container min-w-0 max-w-4xl py-6 sm:py-10">
        <section className="space-y-5">
          {/* Our Mission */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-primary" />
              {t('aboutPage.missionTitle')}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t('aboutPage.missionDescription')}
            </p>
          </div>

          {/* About the Founder */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <User className="w-6 h-6 text-accent" />
              {t('aboutPage.founderTitle')}
            </h2>
            <div className="flex items-center gap-4 mb-4">
              <img 
                src="https://github.com/marcelo-m7.png" 
                alt=""
                width={80}
                height={80}
                loading="lazy"
                decoding="async" 
                className="h-20 w-20 shrink-0 rounded-full border-2 border-primary" 
              />
              <div>
                <h3 className="text-xl font-semibold">{t('aboutPage.founderName')}</h3>
                <p className="text-muted-foreground text-sm">{t('aboutPage.founderRole')}</p>
              </div>
            </div>
            <p className="text-muted-foreground leading-relaxed">
              {t('aboutPage.founderDescription')}
            </p>
            <div className="mt-4 flex flex-wrap gap-4">
              <a 
                href="https://github.com/marcelo-m7" 
                target="_blank" 
                rel="noopener noreferrer" 
                 className="text-foreground underline hover:opacity-75 transition-opacity text-sm"
              >
                {t('aboutPage.githubLink')}
              </a>
              <a 
                href="https://marcelo.open2.tech" 
                target="_blank" 
                rel="noopener noreferrer" 
                 className="text-foreground underline hover:opacity-75 transition-opacity text-sm"
              >
                {t('aboutPage.websiteLink')}
              </a>
            </div>
          </div>

          {/* Values */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Heart className="w-6 h-6 text-destructive" />
              {t('aboutPage.valuesTitle')}
            </h2>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 text-muted-foreground">
              <li className="flex items-center gap-2"><Scale className="w-4 h-4 text-primary" /> {t('aboutPage.value1')}</li>
              <li className="flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-primary" /> {t('aboutPage.value2')}</li>
              <li className="flex items-center gap-2"><Lightbulb className="w-4 h-4 text-primary" /> {t('aboutPage.value3')}</li>
              <li className="flex items-center gap-2"><Handshake className="w-4 h-4 text-primary" /> {t('aboutPage.value4')}</li>
              <li className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-primary" /> {t('aboutPage.value5')}</li>
            </ul>
          </div>

          {/* Philosophy */}
          <div className="min-w-0 rounded-lg border border-border/60 bg-card p-4 sm:p-6">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Lightbulb className="w-6 h-6 text-primary" />
              {t('aboutPage.philosophyTitle')}
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              {t('aboutPage.philosophyDescription')}
            </p>
          </div>
        </section>
      </div>
    </InstitutionalLayout>
  );
};

export default About;
