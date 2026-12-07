import { CircleCheck, Download, Share } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { isIos, useInstall } from '@/stores/installStore';

/** Install CourtSide as an app: native prompt where supported, instructions on iOS. */
export function InstallCard() {
  const deferred = useInstall((s) => s.deferred);
  const installed = useInstall((s) => s.installed);
  const set = useInstall((s) => s.set);

  if (installed) {
    return <p className="flex items-center gap-2 text-sm text-court-ok"><CircleCheck className="size-4" aria-hidden /> CourtSide is installed on this device.</p>;
  }
  if (deferred) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-court-muted">Add CourtSide to your home screen or desktop for a full-screen app that opens instantly and works offline.</p>
        <Button
          size="sm"
          variant="primary"
          icon={<Download className="size-3.5" />}
          onClick={async () => {
            await deferred.prompt();
            const { outcome } = await deferred.userChoice;
            set({ deferred: null, installed: outcome === 'accepted' });
          }}
        >
          Install app
        </Button>
      </div>
    );
  }
  if (isIos()) {
    return (
      <p className="flex items-start gap-2 text-sm text-court-muted">
        <Share className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>On iPhone or iPad: open CourtSide in Safari, tap <b className="text-court-text">Share</b>, then <b className="text-court-text">Add to Home Screen</b>.</span>
      </p>
    );
  }
  return (
    <p className="text-sm text-court-muted">
      To install, use your browser's install option (for example the install icon in Chrome or Edge's address bar). Some browsers, such as Firefox on desktop, don't support installing web apps.
    </p>
  );
}
