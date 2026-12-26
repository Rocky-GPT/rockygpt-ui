/**
 * @module dining-filter
 * Whether Rocky leaves the college's dining site out at the moment.
 *
 * The company behind that site asks every robot to stay out. One switch in the Brain's data hides
 * its menus and opening hours, and Rocky links to the site instead. The Brain tells the position in
 * /readiness, and this site follows it: with the switch on, nothing here promises a menu.
 */

export async function diningIsHidden(brain: string | null): Promise<boolean> {
  if (!brain) return false;
  try {
    const response = await fetch(`${brain}/readiness`, {
      // One look a minute is enough: the Brain itself needs about a minute to follow the switch.
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(3_000),
    } as RequestInit);
    return ((await response.json()) as { dining_filter?: unknown }).dining_filter === true;
  } catch {
    return false;
  }
}
