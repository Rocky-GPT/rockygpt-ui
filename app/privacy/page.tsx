import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Database, Smartphone } from 'lucide-react';

import { APP_NAME } from '@/lib/app-name';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `Privacy | ${APP_NAME}`,
  description: `What ${APP_NAME} stores, how long it is retained, and who processes it.`,
};

// Each statement here was checked against the code that does it (December 22,
// 2026, after the site moved to the v4 Brain): the Brain's cost counter, which
// lives in memory because v4 has no database, its two AI providers, the UI's
// rate limiter, its bot check, its two Vercel counters and browser storage.
// What the Vercel tools record comes from Vercel's own privacy pages
// (vercel.com/docs/analytics/privacy-policy and /docs/speed-insights/privacy-policy).
const facts = [
  {
    icon: Database,
    title: 'Your questions and answers',
    body: `Each question goes to the ${APP_NAME} service and to the AI model that writes the answer. When it looks something up, its search words also go to a second AI service that helps find the right page. ${APP_NAME} saves none of this text. It only counts what the AI costs: an ID, a time and an amount for each call, kept in memory and gone when the service restarts. Requests to the AI model are sent with storage turned off, though each provider’s own account-level policies still apply.`,
  },
  {
    icon: Smartphone,
    title: 'On your device',
    body: `The current conversation is kept in this browser tab so it survives a reload, and it is gone when the tab closes, along with a random value the tab sends only for the chat limit described below. Your browser also remembers that you have seen the welcome tour and the role you picked, if you picked one. ${APP_NAME} sets no cookies and has no advertising trackers. The website does count page views and measure how fast pages load, as described below.`,
  },
];

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus:ring-2 focus:ring-[#b84a5c]"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          Back to {APP_NAME}
        </Link>

        <header className="mt-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#e18b99]">
            Student privacy notice
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            What happens to your chat
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            {APP_NAME} answers general Ramapo College questions without student accounts. Do not enter
            passwords, student ID numbers, health details, financial information, or other personal
            or sensitive information. If you type a Social Security number, a card number or your R
            number anyway, the app takes it out before your question leaves your device.
          </p>
        </header>

        <section
          aria-labelledby="logging-status"
          className="mt-10 rounded-2xl border border-border bg-muted/35 p-5"
        >
          <h2 id="logging-status" className="font-semibold">
            {APP_NAME} does not keep your questions
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Questions and answers are used to answer you, then dropped. {APP_NAME} does not save
            them anywhere. What you type stays yours.
          </p>
        </section>

        <section aria-labelledby="stored-data" className="mt-12">
          <h2 id="stored-data" className="text-2xl font-semibold tracking-tight">
            What {APP_NAME} stores
          </h2>
          <div className="mt-5 grid gap-4">
            {facts.map(({ icon: Icon, title, body }) => (
              <article
                key={title}
                className="rounded-2xl border border-border bg-muted/35 p-5 sm:p-6"
              >
                <div className="flex items-start gap-4">
                  <div className="mt-0.5 rounded-xl bg-[#862633]/25 p-2.5 text-[#ef9baa]">
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="identifiers" className="mt-12 space-y-4">
          <h2 id="identifiers" className="text-2xl font-semibold tracking-tight">
            Identifiers and service providers
          </h2>
          <p className="leading-7 text-muted-foreground">
            {APP_NAME} does not identify you. It has no accounts, and nothing it keeps links one
            question to another or to a person.
          </p>
          <p className="leading-7 text-muted-foreground">
            To limit automated abuse, each browser tab can ask 12 questions a minute, and one
            network can ask 120. The website combines your network address and the tab&rsquo;s
            random value into a keyed digest and keeps only a request counter in memory for about a
            minute. Neither the address, the tab value nor the digest is written to logs or
            saved. An invisible check from Vercel, called BotID, also tests that a real browser is
            asking and not a program.
          </p>
          <p className="leading-7 text-muted-foreground">
            The website counts page views with Vercel Web Analytics and measures loading speed with
            Vercel Speed Insights. They record the page&rsquo;s address, the time, the kind of
            device and browser, and a rough location such as the city. Vercel says that neither is
            tied to your identity or network address, and that the code they use to tell visitors
            apart changes every day. They never get your questions or the answers.
          </p>
          <p className="leading-7 text-muted-foreground">
            The website runs on Vercel and the answering service on Google Cloud. Answers are
            written by an AI model from OpenAI. Google&rsquo;s Gemini service turns the search words
            into numbers that help find the right page. These companies keep their own request logs
            under their own policies.
          </p>
          <p className="leading-7 text-muted-foreground">
            {APP_NAME} does not have access to your student account, grades, schedule,
            financial-aid record, or other private College systems.
          </p>
        </section>

        <section aria-labelledby="contact" className="mt-12 rounded-2xl border border-border p-6">
          <h2 id="contact" className="text-2xl font-semibold tracking-tight">
            Questions or privacy concerns
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            {APP_NAME} is an independent project built by a Ramapo graduate. It is not an official
            Ramapo College service, it is not affiliated with or endorsed by the College, and no
            College office administers it. Email{' '}
            <a className="font-medium text-[#ef9baa] underline" href="mailto:drajakum@ramapo.edu">
              drajakum@ramapo.edu
            </a>{' '}
            with any question about this notice or the data it describes.
          </p>
        </section>

        <p className="mt-10 text-xs leading-5 text-muted-foreground">
          Last updated December 24, 2026.
        </p>
      </div>
    </main>
  );
}
