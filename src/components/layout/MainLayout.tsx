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
    <div className={`min-h-[100svh] flex flex-col bg-background text-foreground ${immersive ? "dark bg-background text-foreground pb-[env(safe-area-inset-bottom)]" : "pb-[calc(var(--o2-mobile-tab-height)+1px+env(safe-area-inset-bottom))] xl:pb-0"}`}>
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
