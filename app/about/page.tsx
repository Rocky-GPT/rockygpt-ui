import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  Bus,
  CalendarDays,
  GraduationCap,
  MapPin,
  Rocket,
  ShieldCheck,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { APP_NAME } from '@/lib/app-name';
import { cantRead, cantReadCheckedAt, cantReadDining, robotRules, whyLabel } from '@/lib/cant-read';
import { diningIsHidden } from '@/lib/dining-filter';
import { brainAddress } from '@/lib/services';
import { formatVersionReleased, versions } from '@/lib/versions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `About | ${APP_NAME}`,
  description:
    `The story behind ${APP_NAME} — from a 2023 SGA campaign promise to a campus assistant for Ramapo College.`,
};

const timeline = [
  {
    year: '2023',
    title: 'A campaign promise',
    body: `${APP_NAME} began with a promise I made during my 2023 SGA election campaign to improve Rocky the Roadrunner and make campus information easier for students to access.`,
  },
  {
    year: 'Then',
    title: 'A business plan',
    body: 'The idea later became a business plan in my entrepreneurship class, and eventually my senior capstone project.',
  },
  {
    year: 'After graduation',
    title: 'A campus assistant',
    body: 'After graduating from Ramapo, I kept building it — turning that idea into a campus assistant for dining, shuttles, buildings, faculty, clubs, and more.',
  },
  {
    year: 'Today',
    title: 'For the Roadrunner community',
    body: 'What started as a campaign promise became something I wanted to leave behind for the Roadrunner community.',
  },
];

const topics = [
  { icon: Utensils, label: 'Dining', desc: 'Menus, hours and meal swipes' },
  { icon: Bus, label: 'Shuttles', desc: 'Campus and shopping routes' },
  { icon: MapPin, label: 'Buildings', desc: 'Rooms, lots and the campus map' },
  { icon: GraduationCap, label: 'Faculty', desc: 'Offices and contact details' },
  { icon: Users, label: 'Clubs', desc: '100+ student organizations' },
  { icon: CalendarDays, label: 'Events', desc: 'Activities and key dates' },
];

const checkedLabel = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
}).format(new Date(`${cantReadCheckedAt}T12:00:00Z`));

export default async function AboutPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  // The onboarding modal opens this in its own tab, where "back" would strand
  // the reader on a second copy of the app instead of returning them.
  const openedInNewTab = (await searchParams).from === 'onboarding';
  const diningHidden = await diningIsHidden(brainAddress().url);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-16">
        {!openedInNewTab && (
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus:ring-2 focus:ring-[#b84a5c]"
          >
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Back to {APP_NAME}
          </Link>
        )}

        <header className={openedInNewTab ? '' : 'mt-8'}>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#e18b99]">
            About {APP_NAME}
          </p>
          <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Everything Ramapo, one conversation away
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            {APP_NAME} is an AI guide to Ramapo College. Ask about dining, shuttles, campus locations,
            faculty, clubs, events and deadlines without digging through different campus websites
            and PDFs.
          </p>
        </header>

        <section
          aria-labelledby="story"
          className="mt-12"
        >
          <h2 id="story" className="text-2xl font-semibold tracking-tight">
            The story behind {APP_NAME}
          </h2>
          <ol className="mt-6 space-y-0">
            {timeline.map((entry, index) => (
              <li key={entry.title} className="relative flex gap-4 pb-8 last:pb-0">
                {/* Connector line, stopping at the final milestone */}
                {index < timeline.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-8 bottom-0 w-px bg-border"
                  />
                )}
                <span className="relative mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#862633]/60 bg-[#862633]/25 text-[#ef9baa]">
                  <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e18b99]">
                    {entry.year}
                  </p>
                  <h3 className="mt-1 font-semibold">{entry.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="what-it-does" className="mt-12">
          <h2 id="what-it-does" className="text-2xl font-semibold tracking-tight">
            What you can ask about
          </h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {topics.map(({ icon: Icon, label, desc }) => (
              <article
                key={label}
                className="flex items-start gap-3 rounded-2xl border border-border bg-muted/35 p-4"
              >
                <div className="mt-0.5 rounded-xl bg-[#862633]/25 p-2 text-[#ef9baa]">
                  <Icon aria-hidden="true" className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold">{label}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {label === 'Dining' && diningHidden ? 'Where to eat and meal plans' : desc}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="how-it-works" className="mt-12 space-y-4">
          <h2 id="how-it-works" className="text-2xl font-semibold tracking-tight">
            How it works
          </h2>
          <p className="leading-7 text-muted-foreground">
            {APP_NAME} answers from official campus information that is collected and refreshed on a
            schedule — {diningHidden ? '' : 'dining menus, '}shuttle timetables, the building and room directory, faculty
            listings, the academic calendar and the student organization directory. Answers cite
            what they were drawn from, so you can check the source rather than take {APP_NAME} at its
            word.
          </p>
          <p className="leading-7 text-muted-foreground">
            It is free to use and needs no account. {APP_NAME} has no access to your student account,
            grades, schedule or financial-aid record — for anything binding, confirm with the
            office that owns it.
          </p>
          <p className="rounded-2xl border border-border bg-muted/35 p-5 text-sm leading-6 text-muted-foreground">
            {APP_NAME} is an independent project built by a Ramapo graduate. It is not an official
            Ramapo College service, it is not affiliated with or endorsed by the College, and no
            College office administers it.
          </p>
        </section>

        <section aria-labelledby="cant-read" className="mt-12">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#e18b99]">Limits</p>
          <h2 id="cant-read" className="mt-2 text-2xl font-semibold tracking-tight">
            What {APP_NAME} can&apos;t read
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            Some Ramapo pages ask robots to stay out, and some need your own sign-in. {APP_NAME} follows
            those rules, so it can&apos;t answer from these pages. When a question needs one of them,{' '}
            {APP_NAME} tells you where to look.
            {!diningHidden &&
              ` One exception while ${APP_NAME} is being tested: the dining site asks robots to stay out, too, and ${APP_NAME} still reads its menus and hours.`}
          </p>
          <p className="mt-4 inline-flex rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            Checked&nbsp;
            <time dateTime={cantReadCheckedAt} className="font-semibold text-foreground">
              {checkedLabel}
            </time>
          </p>
          <ul className="mt-5 grid gap-3">
            {(diningHidden ? [cantReadDining, ...cantRead] : cantRead).map((source) => (
              <li
                key={source.title}
                className="grid gap-1.5 rounded-2xl border border-border bg-muted/35 p-4"
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-sm font-semibold">{source.title}</h3>
                  <span className="font-mono text-xs text-muted-foreground">{source.site}</span>
                  <span
                    className={`ml-auto whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      source.why === 'robots'
                        ? 'bg-[#862633]/25 text-[#ef9baa]'
                        : 'border border-border text-muted-foreground'
                    }`}
                  >
                    {whyLabel[source.why]}
                  </span>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  <span className="font-medium text-foreground">{source.label}</span>{' '}
                  {source.effect}
                </p>
              </li>
            ))}
          </ul>
          <details className="mt-4 border-t border-border pt-3">
            <summary className="cursor-pointer text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[#b84a5c] rounded">
              Show the exact robot rules
            </summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="border-b border-border px-2 py-2 font-medium">Site</th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Paths it asks robots to skip
                    </th>
                    <th className="border-b border-border px-2 py-2 font-medium">
                      Wait between pages
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {robotRules.map((rule) => (
                    <tr key={rule.site} className="align-top">
                      <td className="whitespace-nowrap border-b border-border px-2 py-2">{rule.site}</td>
                      <td className="border-b border-border px-2 py-2">
                        <span className="flex flex-wrap gap-x-2 gap-y-1">
                          {rule.paths.map((path) => (
                            <code key={path} className="break-all text-xs">
                              {path}
                            </code>
                          ))}
                        </span>
                      </td>
                      <td className="whitespace-nowrap border-b border-border px-2 py-2">{rule.wait}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="mt-4 text-sm text-muted-foreground">
            Something here you think {APP_NAME} should know? Use the email under &ldquo;Found something
            wrong?&rdquo; below.
          </p>
        </section>

        <section aria-labelledby="versions" className="mt-12">
          <h2 id="versions" className="text-2xl font-semibold tracking-tight">
            Versions
          </h2>
          <ol className="mt-5 space-y-3">
            {versions.map((entry, index) => (
              <li
                key={entry.version}
                className={`rounded-2xl border bg-muted/35 p-4 ${
                  index === 0 ? 'border-[#862633]/60' : 'border-border'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="font-semibold">{entry.version}</h3>
                  {index === 0 && (
                    <span className="rounded-full border border-[#862633]/60 bg-[#862633]/25 px-2.5 py-0.5 text-xs font-semibold text-[#ef9baa]">
                      Latest
                    </span>
                  )}
                  <time dateTime={entry.released} className="ml-auto text-sm text-muted-foreground">
                    {formatVersionReleased(entry.released)}
                  </time>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{entry.summary}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="feedback" className="mt-12 rounded-2xl border border-border p-6">
          <h2 id="feedback" className="text-2xl font-semibold tracking-tight">
            Found something wrong?
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            To flag a wrong menu, a stale shuttle time or a missing club, or for anything else,
            email{' '}
            <a className="font-medium text-[#ef9baa] underline" href="mailto:drajakum@ramapo.edu">
              drajakum@ramapo.edu
            </a>
            .
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {!openedInNewTab && (
              <Link
                href="/"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-[#b84a5c]"
              >
                <Rocket aria-hidden="true" className="h-4 w-4" />
                Start asking
              </Link>
            )}
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-[#b84a5c]"
            >
              <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              Privacy notice
            </Link>
          </div>
        </section>

        <p className="mt-10 text-xs leading-5 text-muted-foreground">
          Built for the Ramapo College community. Free to use · No account required · Built for
          Roadrunners.
        </p>
      </div>
    </main>
  );
}
