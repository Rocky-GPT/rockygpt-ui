'use client';

import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface PageLoadingScreenProps {
  /** Called when the splash begins to dissolve, or at once when it is skipped. */
  onFadeStart: () => void;
}

// The splash opens a visit. Whoever comes back from the About page goes straight to the chat.
let visitIsOpen = false;

export function PageLoadingScreen({ onFadeStart }: PageLoadingScreenProps) {
  // The server draws the splash as well. On a slow phone the program needs over 2 seconds to
  // load, and until then the page used to be empty.
  const [isVisible, setIsVisible] = useState(() => !visitIsOpen);
  const [isFadingOut, setIsFadingOut] = useState(false);
  /** How long the bar of a first visit runs, 0 = no bar. */
  const [barMs, setBarMs] = useState(0);

  // The parent re-creates its callback on every render, so keep it in a ref
  // and let the splash sequence below run exactly once per mount.
  const onFadeStartRef = useRef(onFadeStart);
  useEffect(() => {
    onFadeStartRef.current = onFadeStart;
  });

  useEffect(() => {
    const isOpening = !visitIsOpen;
    visitIsOpen = true;
    // Tests and `next dev` skip it. A production build on localhost shows it exactly as Vercel does.
    if (!isOpening || navigator.webdriver || process.env.NODE_ENV === 'development') {
      setIsVisible(false);
      onFadeStartRef.current();
      return;
    }

    // A first visit already gets the welcome tour right after this, so the
    // splash is a brand moment, not a wait: it held new students for 2.7s of
    // scripted progress before they could do anything.
    let isFirstVisit = false;
    try {
      isFirstVisit = !window.localStorage.getItem('rockygpt_welcome_seen');
    } catch {
      // Storage can be blocked. Then every visit is a later visit.
    }
    // It counts from the moment the student sees it, so a slow phone doesn't wait twice.
    const seenAt = performance.getEntriesByType('paint')[0]?.startTime ?? performance.now();
    const left = Math.max(0, seenAt + (isFirstVisit ? 900 : 750) - performance.now());
    if (isFirstVisit && left > 300) setBarMs(left - 50);

    let removeTimer: ReturnType<typeof setTimeout>;
    const timer = setTimeout(() => {
      setIsFadingOut(true);
      onFadeStartRef.current();
      removeTimer = setTimeout(() => setIsVisible(false), 300); // 300ms smooth dissolve
    }, left);

    return () => {
      clearTimeout(timer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (!isVisible) return null;

  return (
    <div
      id="splash"
      className={`fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[#09090b] transition-all duration-350 ease-out ${
        isFadingOut ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Dynamic Multi-Stop Maroon & Rose Ambient Core */}
      <div className="absolute w-[380px] sm:w-[520px] h-[380px] sm:h-[520px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(142,10,38,0.5),rgba(244,168,181,0.12)_45%,transparent_70%)] blur-3xl animate-pulse pointer-events-none" />

      {/* Main Logo Container */}
      <div aria-hidden="true" className="relative flex flex-col items-center gap-4 z-10 select-none">
        
        {/* Unique Orbital Starlight Crest */}
        <div className="relative flex items-center justify-center">
          {/* Rotating outer orbital ring */}
          <div className="absolute -inset-2.5 rounded-3xl border border-[#f4a8b5]/20 animate-spin duration-7000 pointer-events-none" />
          <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-[#8E0A26] via-[#f4a8b5] to-[#8E0A26] opacity-30 blur-md animate-pulse" />

          {/* Central Glassmorphic Badge */}
          <div className="relative flex items-center justify-center w-15 h-15 rounded-2xl bg-gradient-to-br from-[#4d161d] to-[#17171c] border border-[#8a2432]/70 shadow-[0_0_35px_rgba(142,10,38,0.6)]">
            <Sparkles className="w-7 h-7 text-[#f4a8b5] animate-sparkle-magical" />
          </div>
        </div>

        {/* Wordmark with Liquid Light Aesthetic */}
        <div className="flex items-center tracking-widest text-3xl sm:text-4xl font-black mt-1">
          <span className="text-white tracking-widest drop-shadow-[0_2px_14px_rgba(255,255,255,0.22)]">
            ROCKY
          </span>
          <span className="bg-gradient-to-r from-[#d43f5e] via-[#f4a8b5] to-[#fda4af] bg-clip-text text-transparent ml-1.5 font-black drop-shadow-[0_2px_18px_rgba(244,168,181,0.5)]">
            GPT
          </span>
        </div>

        {/* Campus Subtext */}
        <p className="text-[0.6875rem] sm:text-xs font-semibold tracking-widest text-neutral-400 uppercase">
          Your AI Guide to Ramapo College
        </p>

        {/* Luminous Energy Beam, only on a first visit. Its room is always kept, so the logo never jumps. */}
        <div
          className={`mt-3 w-44 sm:w-56 h-1 rounded-full bg-white/10 overflow-hidden relative shadow-[0_0_10px_rgba(142,10,38,0.3)] ${barMs ? '' : 'invisible'}`}
        >
          {barMs > 0 && (
            <div
              className="animate-splash-bar h-full bg-gradient-to-r from-[#8a2432] via-[#d43f5e] to-[#f4a8b5] shadow-[0_0_14px_#f4a8b5]"
              style={{ animationDuration: `${barMs}ms` }}
            />
          )}
        </div>
      </div>

      {/* Only styles, no program: it is for the page whose program never starts. */}
      <p className="animate-still-loading absolute inset-x-0 bottom-0 mx-auto max-w-sm p-6 text-center text-sm leading-6 text-neutral-300">
        This is taking a while. Your network may be weak, or your browser may be too old for this page.
        In danger, call 911. On campus, call Public Safety at{' '}
        <span className="whitespace-nowrap">201-684-6666</span>.
      </p>
    </div>
  );
}
