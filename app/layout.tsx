/**
 * @module app/layout
 * Root layout for the Next.js application.
 *
 * Sets global metadata (title, description, viewport, manifest),
 * applies the Geist font family, and wraps children in the
 * dark-mode theme provider.
 */

import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { DiningFilter } from "@/components/DiningFilter";
import { APP_NAME } from "@/lib/app-name";
import { diningIsHidden } from "@/lib/dining-filter";
import { brainAddress } from "@/lib/services";
import "@/app/globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/**
 * Site metadata rendered into the root document head.
 */
export const metadata: Metadata = {
  title: `${APP_NAME} | Ramapo College Assistant`,
  description: "AI chatbot for Ramapo College campus information. Get instant answers about dining, events, campus services, and more!",
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: APP_NAME,
  },
  // The college has not said yes to the app yet, so search engines stay out.
  // Anybody who has the address can open it. Take this out after the yes.
  robots: { index: false, follow: false },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
  },
};

/**
 * The home page is made at build time. A build that cannot ask the Brain would keep its first
 * example questions for good, so the page looks at the dining switch again once a minute.
 */
export const revalidate = 60;

/**
 * Viewport and browser chrome settings for mobile rendering.
 */
export const viewport = {
  themeColor: "#991B1E",
  width: "device-width",
  initialScale: 1,
  // The keyboard covers the page; it does not reflow it. `resizes-content`
  // would fix the composer by moving everything — scroll position, every fixed
  // element, the modal being read — which is not what Safari's own address bar
  // does. It holds the page still and floats one bar above the keyboard.
  // `lib/visual-viewport` measures the covered strip so the few things that
  // must clear the keyboard can move on their own. Stated rather than left to
  // the default, because that primitive is written against this behaviour.
  interactiveWidget: "resizes-visual",
} satisfies Viewport;

/**
 * When a weak network loses one of the page's files, the program does not start, and the logo
 * stayed on the screen without end (12-24). So the page asks for every lost file until it comes.
 * A style sheet is put in then. A script needs the whole page again, but never when the chat has
 * already started.
 *
 * It asks for a script before it loads the page again because Safari remembers that the first
 * script failed, and hands the failure on to the next page.
 *
 * This program itself waits for the style sheet, so it can miss what gets lost before. That is why
 * it looks once more when the page has loaded: which style sheet holds no rules (Firefox keeps an
 * empty one), and after five seconds, if the logo is still there.
 *
 * A very old browser can never start the program, so three times are enough.
 */
const REPAIR = `{
  const asked = new Set();
  let missing = 0;
  let needsPage = false;
  const logo = () => document.getElementById('splash');
  let loads = [];
  try {
    loads = [].concat(JSON.parse(sessionStorage.getItem('rockygpt_loaded_again')) || []);
  } catch {}
  const sinceLast = () => Date.now() - (loads.at(-1) || 0);
  const loadAgain = () => {
    if (missing || !needsPage || loads.length > 2 || (document.querySelector('form') && !logo())) return;
    needsPage = false;
    loads.push(Date.now());
    sessionStorage.setItem('rockygpt_loaded_again', JSON.stringify(loads));
    location.reload();
  };
  const get = (file) => {
    const address = file.src || file.href;
    if (asked.has(address)) return;
    asked.add(address);
    missing += 1;
    const ask = () => fetch(address, { cache: 'reload' }).then(({ ok }) => {
      missing -= 1;
      if (ok && file.rel && !address.endsWith('again')) file.href = address + (address.includes('?') ? '&again' : '?again');
      else needsPage = true;
      if (!missing && needsPage) setTimeout(loadAgain, Math.max(0, 10000 - sinceLast()));
    }, () => setTimeout(ask, 1000));
    ask();
  };
  addEventListener('error', ({ target }) => {
    if (target.matches?.('link[rel="stylesheet"][href*="/_next/"]')) get(target);
    if (target.matches?.('script[src*="/_next/"]') && (logo() || document.readyState !== 'complete')) get(target);
  }, true);
  addEventListener('load', () => {
    for (const link of document.querySelectorAll('link[rel="stylesheet"][href*="/_next/"]')) {
      try {
        if (link.sheet.cssRules.length) continue;
      } catch {}
      get(link);
    }
    const look = setInterval(() => {
      if (!logo()) {
        clearInterval(look);
        sessionStorage.removeItem('rockygpt_loaded_again');
      } else if (sinceLast() > 30000) document.querySelectorAll('script[src*="/_next/"]').forEach(get);
    }, 5000);
  });
}`;

/**
 * Root document layout with app metadata, theme support, and global styles.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: REPAIR }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <DiningFilter hidden={await diningIsHidden(brainAddress().url)}>{children}</DiningFilter>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
