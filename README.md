# rockygpt-ui

The RockyGPT student site: pages, API routes and React components.

Answers come from the Brain, over HTTP. Since December 21, 2026 that is v4, in the private
repository `rockygpt`, which also collects the campus facts. `rockygpt-brain` and
`rockygpt-data` are the version before it. What lives here is the browser's edge of the
product: the chat, its windows, and the routes that pass a question on to the Brain.

## Running

    npm install
    cp .env.example .env      # set BRAIN_URL
    npm run dev

The Brain must be running for chat to work. A request holds `messages`, the conversation in
order. A long one is shortened first (`lib/chat-conversation.ts`), and `omittedMessages` says
how many older messages were left out. The answer can come as a stream (`lib/chat-stream.ts`).

The site has no campus data panels: the menu, shuttle, map, directory, events, clubs, calendar
and majors panels read Brain routes that no longer exist and were removed on November 17, 2026.
Campus questions go through the chat. Print Locations and Campus Safety are static and stay.

The name of the app stands in `lib/app-name.ts`, and every page takes it from there. The name of
the installed app is in `public/manifest.json`, and a unit test compares the two.

## Tests

    npm run test:unit
    npm run test:e2e          # needs: npx playwright install chromium webkit

The browser tests run against a stand-in for the Brain (`e2e/support/mock-brain.mjs`), in Chrome
on a computer and a phone and in Safari's engine on an iPhone. Vercel's robot check is off in
them, because it works only in a production build.

## Release

Pull requests go to `dev`. Merging `dev` into `main` puts the site live on Vercel. Every release
adds one entry to `lib/versions.ts`, which the About page shows.
