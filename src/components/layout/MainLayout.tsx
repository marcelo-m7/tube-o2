import { SkipToContent } from '@/components/layout/SkipToContent';
import React from 'react';
import { Header } from './Header';
import { Footer } from './Footer';
import { MobileTabBar } from '@/components/layout/MobileTabBar';

interface MainLayoutProps {
  children: React.ReactNode;
  className?: string;
  immersive?: boolean;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children, className, immersive = false }) => {
  return (
    <div className={`o2-app-shell min-h-[100svh] flex flex-col bg-background text-foreground ${immersive ? "dark bg-background text-foreground pt-[var(--o2-safe-top)] pb-[var(--o2-safe-bottom)]" : "pb-[calc(var(--o2-mobile-tab-height)+1px+var(--o2-safe-bottom))] xl:pb-[var(--o2-safe-bottom)]"}`}>
      <SkipToContent />
      {!immersive && <Header />}
      <main id="main-content" tabIndex={-1} className={`flex-1 min-w-0 scroll-mt-20 ${className ?? ""}`}>
        {children}
      </main>
      {!immersive && <Footer />}
      {!immersive && <MobileTabBar />}
    </div>
  );
};
