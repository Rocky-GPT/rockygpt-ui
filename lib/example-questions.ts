/**
 * @module example-questions
 * The questions a visitor can tap instead of typing one.
 *
 * While the dining site is left out (lib/dining-filter.ts) Rocky knows no menu and no opening hour
 * of a dining place, so no example asks for one.
 */

export type UserRole =
  | 'current_student'
  | 'incoming_student'
  | 'alumni'
  | 'staff_faculty'
  | 'parent'
  | 'other';

const ROLE_QUESTIONS: Record<UserRole, string[]> = {
  current_student: [
    "yo what's on the menu at birch today",
    "when does the next shuttle pull up to the train station",
    "any campus events with free food this week",
    "where's the best hidden quiet study spot on campus",
    "how do i get to the csi office in the student center",
    "is dunkin open rn in the library and can i use flex",
  ],
  incoming_student: [
    "what's freshman dorm life & roommate selection like?",
    "how do meal swipes and flex dollars actually work?",
    "what are the biggest campus traditions and clubs to join?",
    "how do i find my classrooms in the academic wings before day 1?",
    "what should i pack for move-in day at Bischoff or Mackin?",
    "what are the most fun things to do around Mahwah on weekends?",
  ],
  alumni: [
    "How do I request official transcripts or degree verification?",
    "What alumni career networking and Homecoming events are coming up?",
    "Can alumni still use the Potter Library and Bradley Center gym?",
    "How do I connect with the Ramapo Alumni Mentor network?",
    "What has changed on campus since the new Adler Center opened?",
  ],
  staff_faculty: [
    "What are today's dining specials and campus cafe hours?",
    "When are key academic deadlines, add/drop, and final grading dates?",
    "Where is the nearest faculty print kiosk and IT Help Desk?",
    "What is the Public Safety dispatch line and emergency contact?",
    "How do I reserve a meeting room or conference space in ASB?",
  ],
  parent: [
    "Where is designated visitor parking when coming to visit campus?",
    "What campus safety resources and 24/7 security escorts are available?",
    "When is Family Day and graduation Commencement ceremony?",
    "How can I add funds to my student's flex account or check meal plans?",
    "What health and counseling services are available for students?",
  ],
  other: [
    "How do I navigate between academic wings and the student center?",
    "Are the scenic campus walking trails and Potter Library open to the public?",
    "Where is the Bradley Center athletic complex and visitor parking?",
    "What campus performances, art galleries, and events are open to guests?",
    "Where can campus visitors grab coffee or lunch on campus?",
  ],
};

const WITHOUT_THE_DINING_SITE: Record<string, string> = {
  "yo what's on the menu at birch today": "how much is the cheapest meal plan",
  "is dunkin open rn in the library and can i use flex": "where's dunkin and can i use flex there",
  "What are today's dining specials and campus cafe hours?": "Where can I get coffee on campus?",
};

export function roleQuestions(role: UserRole, diningHidden: boolean): string[] {
  const questions = ROLE_QUESTIONS[role];
  return diningHidden
    ? questions.map((question) => WITHOUT_THE_DINING_SITE[question] ?? question)
    : questions;
}

/** The first question on the home screen: the meal that Birch serves at this hour on campus. */
export function mealQuestion(hour: number, diningHidden: boolean): string {
  if (diningHidden) return 'Where can I get coffee on campus?';
  if (hour < 10) return "What's for breakfast at Birch today?";
  if (hour < 14) return "What's for lunch at Birch today?";
  return hour < 20 ? "What's for dinner at Birch tonight?" : "What's for lunch at Birch tomorrow?";
}
