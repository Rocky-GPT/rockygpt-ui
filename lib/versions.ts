/**
 * @module versions
 * The app's production releases, shown under "Versions" on the About page.
 *
 * Newest first: the first entry is the one labelled Latest. A release adds one
 * entry at the top. `released` is when the release was merged into main, as a
 * UTC time (GitHub's merged_at); the page shows it in campus (New York) time.
 * An entry whose exact time isn't known gives only its New York calendar day.
 */

export interface Version {
  version: string;
  /** A UTC time like 2026-09-27T16:43:37Z, or YYYY-MM-DD when only the day is known. */
  released: string;
  summary: string;
}

export const versions: Version[] = [
  {
    version: 'v4.4.0',
    released: '2026-12-26',
    summary:
      'The site follows the switch for dining menus. While RockyGPT is being tested, this page says that it still reads the dining site. When the menus are switched off, the suggested questions stop asking for them, and RockyGPT links to the dining site instead.',
  },
  {
    version: 'v4.3.0',
    released: '2026-12-26',
    summary:
      'A new version of the bot. While it looks something up, the page says what it is reading. A menu looks like a menu: all dishes in short lines below one link. RockyGPT knows more now: which classes count as Gen Ed, 115 graduation plans, and more than 20 guides that Ramapo keeps as PDF files. It names all professors of a subject, knows what happens in the welcome weeks, and says when a closed office opens again. Many old texts on Ramapo\'s pages are left out.',
  },
  {
    version: 'v4.2.0',
    released: '2026-12-26',
    summary:
      'Long answers are much shorter on a phone. RockyGPT\'s own words come first, as before. Below them, each page of the college shows only the lines that fit the answer, and "Show more" opens the rest. A printed answer still has everything. Five of the suggested questions ask for something that Ramapo\'s pages really answer. And Google\'s AI is not used any more, so it is gone from the privacy page.',
  },
  {
    version: 'v4.1.13',
    released: '2026-12-24',
    summary:
      'When you copy an answer, a check mark and the word "Copied" show that it worked. A phone turned sideways leaves more room for the answer. If the page takes long to start, it says what may be wrong and whom to call in danger. If the robot check takes you for a program, the message says what to do. And the site uses its whole name, RockyGPT, everywhere. Answers are unchanged.',
  },
  {
    version: 'v4.1.12',
    released: '2026-12-24',
    summary:
      'The privacy page says two more things now: if you type a Social Security number, a card number or your R number, the app takes it out before your question leaves your device, and what you type stays yours. And 330 old pictures that no page used are gone. Answers are unchanged.',
  },
  {
    version: 'v4.1.11',
    released: '2026-12-24',
    summary:
      'In a very long chat the app sends a shorter form of your earlier messages. When it cut one in the middle of an emoji, every later question of that chat failed. Now the chat goes on. Answers are unchanged.',
  },
  {
    version: 'v4.1.10',
    released: '2026-12-24',
    summary:
      'If you ask in another language, a screen reader now reads the answer with a voice of that language, and the words that come from a page of the college in English. Before, it read a Spanish answer as if it were English. Answers are unchanged.',
  },
  {
    version: 'v4.1.9',
    released: '2026-12-24',
    summary:
      'Answers in Arabic, Hebrew, Farsi and Urdu are now shown from right to left. Before, times and phone numbers in them were torn apart. If you set bigger letters in your browser, the answer grows too, and on a zoomed phone the emergency numbers are no longer cut off. The copy button gives you clean words, with the address behind each link, ready to send to a friend. And on a printed answer, no line is covered any more. Answers are unchanged.',
  },
  {
    version: 'v4.1.8',
    released: '2026-12-24',
    summary:
      'If your browser translates this site, you now get the whole answer in your language, all at once. Before, sentences were cut in the middle. Your browser no longer keeps your questions for the next person at the same computer. And when a weak network loses a part of the page, the page repairs itself. Before, it stayed on the logo. Answers are unchanged.',
  },
  {
    version: 'v4.1.7',
    released: '2026-12-23',
    summary:
      'If your connection drops for a moment, "Try again" now brings your answer. It used to wait without end. You can tap every phone number in an answer to call it, help lines too, and no number is cut into two lines. Answers are unchanged.',
  },
  {
    version: 'v4.1.6',
    released: '2026-12-23',
    summary:
      'A question you type while the page is still loading is no longer lost. The site now asks search engines not to list it. Nothing looks different, and answers are unchanged.',
  },
  {
    version: 'v4.1.5',
    released: '2026-12-23',
    summary:
      'If you type a Social Security number, a card number or your R number, the app takes it out before your question leaves your device. RockyGPT never needs one. Nothing looks different, and answers are unchanged.',
  },
  {
    version: 'v4.1.4',
    released: '2026-12-23',
    summary:
      'The page opens faster. On a slow phone the logo is there after 1 second instead of 2, and you can type 1 second earlier. When you come back from this page, the chat is there right away. Nothing looks different, and answers are unchanged.',
  },
  {
    version: 'v4.1.3',
    released: '2026-12-23',
    summary:
      'An answer can no longer load a picture from another website, and a link with an unsafe address is plain text. The site can no longer ask for your location, because the map that needed it is gone. Nothing looks different, and answers are unchanged.',
  },
  {
    version: 'v4.1.2',
    released: '2026-12-23',
    summary:
      'RockyGPT is easier to use with a screen reader: it reads the finished answer out loud, and a heading says who wrote each message. If you use the keyboard instead of a mouse, you keep your place after you pick a suggested question, press Stop, try again or start a new chat. Nothing looks different, and answers are unchanged.',
  },
  {
    version: 'v4.1.1',
    released: '2026-12-23',
    summary:
      'The link to the emergency alerts in the Campus Safety window opens the right Ramapo page again. Answers are unchanged.',
  },
  {
    version: 'v4.1.0',
    released: '2026-12-23',
    summary:
      'RockyGPT remembers much more of a long chat: about 40 of your questions instead of 11. So you can come back to something you asked much earlier. A long answer now shows its beginning, not its end. If you ask something in an emergency, the numbers to call show at once and no longer wait for the rest of the answer. The Print Locations window names the places where students can print now: the Fishbowl and four floors of the Learning Commons. Words in a table are no longer cut in the middle on a phone.',
  },
  {
    version: 'v4.0.0',
    released: '2026-12-23',
    summary:
      'RockyGPT\'s answers come from a rebuilt system. It says the answer first and shows the part of the Ramapo page behind it, with a link. A sentence with a number, time or room that no page backs up is left out. In an emergency the numbers to call come first. If you press Stop before an answer arrives, you can keep asking in the same chat. The site now counts page views, still without cookies, and the privacy page describes all of this.',
  },
  {
    version: 'v3.2.0',
    released: '2026-11-18',
    summary:
      'A new "What Rocky can\'t read" section on this page lists the Ramapo pages RockyGPT stays out of, either because the site asks robots not to read them or because they need your own sign-in, and what that means for answers. Answers are unchanged.',
  },
  {
    version: 'v3.1.1',
    released: '2026-11-18',
    summary:
      'The chat limit of 12 questions a minute now holds across the whole site, not just on one of its servers. Answers are unchanged.',
  },
  {
    version: 'v3.1.0',
    released: '2026-11-17',
    summary:
      'The menu, shuttle, map, directory, events, clubs, calendar and majors panels are gone: they could no longer load, so ask the chat instead. The thumbs buttons are gone too, because ratings were not being saved, and the privacy page now says so. The chat limit can no longer be dodged with a made-up header. Behind the scenes, the site\'s web framework is updated with its latest security fixes.',
  },
  {
    version: 'v3.0.2',
    released: '2026-11-02',
    summary:
      'Behind the scenes: the setting that lets this site talk to RockyGPT\'s answer service has a shorter name. Answers are unchanged.',
  },
  {
    version: 'v3.0.1',
    released: '2026-11-02',
    summary:
      'Behind the scenes: RockyGPT runs on the same tested library versions every time it is updated, and the site behaves the same on a test computer as it does here. Answers are unchanged.',
  },
  {
    version: 'v3.0.0',
    released: '2026-10-22T17:44:46Z',
    summary:
      'RockyGPT is rebuilt as one assistant. For offices (phone, email, hours, room and whether it is open now), emergencies, shuttle times, dining menus and allergens, and courses and programs, it works out the facts from Ramapo\'s published records first and then writes the answer. It also answers how-to and policy questions, events and clubs, and faculty and staff lookups. Long chats keep the whole recent conversation, safety information shows at once, and stopping an answer keeps it whole.',
  },
  {
    version: 'v2.3.5',
    released: '2026-09-29T02:47:00Z',
    summary:
      'Asking what you can eat right now between meals shows the next meal\'s menu in one answer, a few seconds faster. Late at night, "when is the last shuttle?" says today\'s last times have passed and gives tomorrow\'s first. The overnight guest policy answer gives the actual rule, "Common Grounds" finds the Starbucks there, and requests like "register me" or "show my grades" get an instant answer about what RockyGPT can\'t access.',
  },
  {
    version: 'v2.3.4',
    released: '2026-09-28T23:03:29Z',
    summary:
      'More answers come straight from the published records in about a second: who convenes a program ("who is the CS convener"), a day\'s events, the first, next or last shuttle (including the first one to a stop like Garden State Plaza), and contact details however you ask. If RockyGPT can\'t answer, it still shows emergency numbers.',
  },
  {
    version: 'v2.3.3',
    released: '2026-09-28T20:14:57Z',
    summary:
      'When one detail of an answer can\'t be checked, RockyGPT leaves out just that detail and keeps the rest. It understands names students use, like "Dunkin" and "Atrium", reads "tmrw" as tomorrow, and lists Birch\'s late night dishes without the toppings.',
  },
  {
    version: 'v2.3.2',
    released: '2026-09-28T17:39:51Z',
    summary:
      'Menu answers cover the whole meal, not just the first 12 items: RockyGPT lists the main dishes, says how many items there are, and shows the full menu when you ask. Plain questions like "what\'s for lunch at Birch?" or "library hours today" are answered faster, straight from the published menu and hours.',
  },
  {
    version: 'v2.3.1',
    released: '2026-09-28T14:39:43Z',
    summary:
      'Asking for Public Safety\'s number gives both the emergency and non-emergency lines. "Tonight\'s menu" means dinner, and when the directory doesn\'t list an office\'s phone or hours, RockyGPT checks the office\'s own pages.',
  },
  {
    version: 'v2.3.0',
    released: '2026-09-28T12:43:01Z',
    summary:
      'Simple contact questions, like an office\'s phone number or email, are answered in about a second. Questions with several parts, like hours, a phone number and the next shuttle, get every part looked up at once.',
  },
  {
    version: 'v2.2.0',
    released: '2026-09-28T03:37:44Z',
    summary:
      'More questions go straight to the answer: RockyGPT better understands which office, day, meal or detail you mean, so hours, menus, phone numbers, shuttle times and follow-ups like "and their email?" come back sooner.',
  },
  {
    version: 'v2.1.1',
    released: '2026-09-27T16:43:37Z',
    summary:
      'Answers can arrive a little sooner: RockyGPT does its behind-the-scenes checks in fewer steps.',
  },
  {
    version: 'v2.1.0',
    released: '2026-09-27T14:27:58Z',
    summary:
      'Library hours questions, like the Potter Library, get answered instead of "couldn\'t verify". Dining menus show every item, and meals already served are listed newest first.',
  },
  {
    version: 'v2.0.1',
    released: '2026-09-27T02:40:57Z',
    summary:
      'When only part of an answer can be checked, RockyGPT keeps that part and says what it could not verify instead of giving up.',
  },
  {
    version: 'v2.0.0',
    released: '2026-09-26',
    summary:
      'Rebuilt from the ground up. Answers come from official campus information, cite their sources and are checked before you see them.',
  },
  {
    version: 'v1.0.0',
    released: '2026-08-31',
    summary: 'The first RockyGPT, saved as version 1.0.0 before the rebuild began.',
  },
];

/**
 * "2026-09-27T16:43:37Z" → "Sep 27, 2026, 12:43 PM EDT", in campus time.
 * "2026-09-26" → "Sep 26, 2026", read as a calendar day so no timezone shifts it.
 */
export function formatVersionReleased(released: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(released)) {
    return new Date(`${released}T00:00:00Z`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }
  return new Date(released).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
    timeZoneName: 'short',
  });
}
