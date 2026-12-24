/**
 * @module app/layout
 * Root layout for the RockyGPT Next.js application.
 *
 * Sets global metadata (title, description, viewport, manifest),
 * applies the Geist font family, and wraps children in the
 * dark-mode theme provider.
 */

import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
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
  title: "RockyGPT | Ramapo College Assistant",
  description: "AI chatbot for Ramapo College campus information. Get instant answers about dining, events, campus services, and more!",
  applicationName: "RockyGPT",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "RockyGPT",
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
 * When the network drops for a moment while the page loads, a file of its program is missing.
 * Then nothing works, and the logo stayed on the screen without end (12-24). So the page asks for
 * every lost file until all have come. A style sheet is put in then. A script needs the whole page
 * again, at most every ten seconds, and never when the chat has already started.
 *
 * It asks for the file first because Safari remembers that the first script failed. Without that
 * the same page fails again in Safari, however often it loads.
 */
const ASK_AGAIN = `{
  let missing = 0;
  let needsPage = false;
  const loadAgain = () => {
    if (document.querySelector('form') && !document.getElementById('splash')) return;
    sessionStorage.setItem('rockygpt_loaded_again', Date.now());
    location.reload();
  };
  addEventListener('error', ({ target }) => {
    if (!target.matches?.('script[src*="/_next/"], link[rel="stylesheet"]')) return;
    if (target.src && document.readyState === 'complete' && !document.getElementById('splash')) return;
    missing += 1;
    const address = target.src || target.href;
    const ask = () => fetch(address, { cache: 'reload' }).then(({ ok }) => {
      missing -= 1;
      if (ok && target.rel && !address.endsWith('?again')) target.href = address + '?again';
      else needsPage = true;
      if (missing || !needsPage) return;
      const last = Number(sessionStorage.getItem('rockygpt_loaded_again'));
      setTimeout(loadAgain, Math.max(0, last + 10000 - Date.now()));
    }, () => setTimeout(ask, 1000));
    ask();
  }, true);
}`;

/**
 * Root document layout with app metadata, theme support, and global styles.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Not a plain script: that would wait for the style sheet and miss what gets lost before. */}
        <script type="module" async dangerouslySetInnerHTML={{ __html: ASK_AGAIN }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
