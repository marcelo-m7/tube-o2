import { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { AuthProvider } from '@/features/auth/useAuth';
import { I18nextProvider } from 'react-i18next';
import { HelmetProvider } from 'react-helmet-async';
import i18n from '@/i18n/config';
import { ThemeProvider } from 'next-themes';
import { PwaUpdateNotice } from '@/components/PwaUpdateNotice';
import { PwaInstallProvider } from '@/components/PwaInstall';
import { ConnectivityNotice } from '@/components/ConnectivityNotice';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <HelmetProvider>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
            <AuthProvider>
              <TooltipProvider>
                <Sonner position="top-center" />
                <ConnectivityNotice />
                <PwaUpdateNotice />
                <PwaInstallProvider>{children}</PwaInstallProvider>
              </TooltipProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </I18nextProvider>
    </HelmetProvider>
  );
}
