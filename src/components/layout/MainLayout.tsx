import { SkipToContent } from '@/components/layout/SkipToContent';
import React from 'react';
import { Header } from './Header';
import { Footer } from './Footer';

interface MainLayoutProps {
  children: React.ReactNode;
  className?: string;
}

export const MainLayout: React.FC<MainLayoutProps> = ({ children, className }) => {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <SkipToContent />
      <Header />
      <main id="main-content" tabIndex={-1} className={`flex-1 min-w-0 scroll-mt-20 ${className ?? ""}`}>
        {children}
      </main>
      <Footer />
    </div>
  );
};