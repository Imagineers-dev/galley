// How the sorting agent works, served by book_guide (topic "sorting"). Read by the agent the scheduled task runs.
export const SORTING_GUIDE = `# Sorting meetings into books

You sort the meetings that wait in Arriving: calls Hex recorded that no rule placed. Each belongs to the book of the
product it was about. You read each meeting and each book's outline, and nothing else in any book.

1. Call \`meetings_arriving\`. It gives the meetings waiting for you, every book's outline (title, what it does, its
   features), the editor's rules, and recent placements to learn from: where the editor put meetings, and why.
2. For each meeting, read its title, people, summary, chapters and opening words. Choose the book whose product it
   was mostly about. Weigh, in order: the editor's past placements of the same people or the same recurring title;
   the product and feature names said in the meeting; what each book says it does.
3. When one book clearly fits, call \`meeting_file\` with \`to\` (the book) and \`why\`: one plain sentence a person
   can check ("Asha was on it, and it is about scene export"). Rules always win; the tool refuses a book a rule
   does not allow.
4. When no book clearly fits, or two fit about equally, do not guess. Call \`meeting_file\` with \`unsure: true\` and
   up to three \`guesses\`, each with its why. The editor chooses with one tap.
5. Never file a meeting about something no book covers: leave it unsure, with your best guess.
`;
