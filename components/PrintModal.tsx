/**
 * @module components/PrintModal
 * Where students can print.
 *
 * A fixed list goes out of date and nobody notices: until 12-2026 this one sent
 * students to 18 computer labs. The college's printing page names only the
 * places below (https://www.ramapo.edu/its/mobile-printing/, read 12-23-2026),
 * and the library's page names the rooms.
 */

'use client';

import { useEffect } from 'react';
import { ExternalLink, Printer, X } from 'lucide-react';
import { useAccessibleDialog } from '@/components/useAccessibleDialog';
import { MODAL_OVERLAY, MODAL_PANEL } from '@/components/modalShell';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const printLocations = [
  { place: 'Fishbowl', detail: 'C-Wing, 2nd floor, across from the Micro Market' },
  { place: 'Learning Commons, 1st floor', detail: 'Print Counter, across from the computer lab' },
  { place: 'Learning Commons, 2nd floor', detail: 'Print Room 205' },
  { place: 'Learning Commons, 3rd floor', detail: 'Print Room 311' },
  { place: 'Learning Commons, 4th floor', detail: 'Room 408 and the Help Desk area' },
];

const links = [
  { label: 'How to print, and prices', url: 'https://www.ramapo.edu/its/mobile-printing/' },
  { label: 'Library printing', url: 'https://www.ramapo.edu/library/printing-and-photocopying/' },
  { label: 'Library hours', url: 'https://www.ramapo.edu/library/library-hours/' },
];

/**
 * Modal that presents campus printing locations and the college's own pages about them.
 */
export function PrintModal({ isOpen, onClose }: ModalProps) {
  const dialogRef = useAccessibleDialog(isOpen, onClose);
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={MODAL_OVERLAY}>
      <div className="absolute inset-0" onClick={onClose} />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Campus printing locations"
        tabIndex={-1}
        className={MODAL_PANEL}>
        <div className="flex items-center justify-between px-6 py-4 tiny:px-3 tiny:py-2 border-b border-border bg-background">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary/10 rounded-xl tiny:hidden">
              <Printer className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold leading-none mb-1">Campus Print Locations</h2>
              <p className="text-xs text-muted-foreground font-medium">{printLocations.length} locations</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campus printing locations"
            className="p-2 hover:bg-muted rounded-full transition-colors opacity-70 hover:opacity-100"
          >
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-none p-6 tiny:p-3 space-y-6">
          <section className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Upload your file at{' '}
              <a
                href="https://print.ramapo.edu"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground underline underline-offset-4"
              >
                print.ramapo.edu
              </a>{' '}
              (works only on campus), then swipe your Ramapo ID card at any of these printers.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {printLocations.map(({ place, detail }) => (
                <article key={place} className="rounded-xl border border-border bg-muted/15 px-3 py-3">
                  <h3 className="text-sm font-semibold leading-tight">{place}</h3>
                  <p className="mt-1 text-xs leading-tight text-muted-foreground">{detail}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold">Official Printing Links</h3>
            <div className="flex flex-wrap gap-2">
              {links.map(({ label, url }) => (
                <a
                  key={url}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-xs font-medium"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {label}
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
