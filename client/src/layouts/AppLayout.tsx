import { Suspense, useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { SkeletonList } from '@/components/common/Skeleton';
import { AttributionFooter } from '@/components/navigation/AttributionFooter';
import { AlertWatcher } from '@/components/notifications/AlertWatcher';
import { ConnectionBanner } from '@/components/pwa/ConnectionBanner';
import { UpdatePrompt } from '@/components/pwa/UpdatePrompt';
import { BottomNav } from '@/components/navigation/BottomNav';
import { Sidebar } from '@/components/navigation/Sidebar';
import { SkipLink } from '@/components/navigation/SkipLink';
import { TopBar } from '@/components/navigation/TopBar';

function useGlobalShortcuts() {
  const navigate = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);
      if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);
}

/** Scroll to top on route change (except hash links). */
function useScrollReset() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
}

export function AppLayout() {
  useGlobalShortcuts();
  useScrollReset();
  return (
    <div className="flex min-h-dvh">
      <SkipLink />
      <AlertWatcher />
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <ConnectionBanner />
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-5 outline-none md:px-6 md:pb-10">
          <Suspense fallback={<SkeletonList rows={6} label="Loading page" />}>
            <Outlet />
          </Suspense>
        </main>
        <div className="pb-14 md:pb-0">
          <AttributionFooter />
        </div>
      </div>
      <BottomNav />
      <UpdatePrompt />
    </div>
  );
}
