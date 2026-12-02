// The editor's meeting rules and how a meeting matches them. A rule names who was on a call or words in its title,
// and the book such a meeting belongs to, so code applies it exactly; the sentence is how people read it. Pure.

export type Rule = { id: string; book: string; when: { person: string } | { titleHas: string } };

/** What sorting knows of a meeting when it decides where it goes. */
export type Sortable = { title: string; people?: string[] };

/** What the rules say about one meeting: the book they name, books that disagree, or nothing. */
export type RuleAnswer = { book: string; rules: Rule[] } | { conflict: string[]; rules: Rule[] } | null;

const plain = (s: string) => s.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();

/** The rule as a sentence: "Anything with Asha goes to screenplay-company". */
export const sentenceOf = (rule: Rule, bookTitle = rule.book) =>
  'person' in rule.when
    ? `Anything with ${rule.when.person} goes to ${bookTitle}`
    : `Calls whose title has “${rule.when.titleHas}” go to ${bookTitle}`;

/** Whether one rule covers a meeting: a person on it by name, or the words inside its title, ignoring case. */
export function covers(rule: Rule, meeting: Sortable): boolean {
  if ('person' in rule.when) {
    const who = plain(rule.when.person);
    return (meeting.people ?? []).some((p) => plain(p) === who);
  }
  const words = plain(rule.when.titleHas);
  return words.length > 0 && plain(meeting.title).includes(words);
}

/** Where the rules send a meeting. Every rule that covers it must agree, or the meeting waits for the editor. */
export function ruleFor(meeting: Sortable, rules: Rule[]): RuleAnswer {
  const matching = rules.filter((r) => covers(r, meeting));
  if (!matching.length) return null;
  const books = [...new Set(matching.map((r) => r.book))];
  return books.length === 1 ? { book: books[0], rules: matching } : { conflict: books, rules: matching };
}

/** Whether filing a meeting into `book` keeps to the rules: allowed only where no rule covers it, or where all agree. */
export function rulesAllow(meeting: Sortable, rules: Rule[], book: string): boolean {
  const answer = ruleFor(meeting, rules);
  return answer === null || ('book' in answer && answer.book === book);
}
