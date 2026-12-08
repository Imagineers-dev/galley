// How long an agent counts as working after it was last heard, and how long it is shown at all. Kept apart, with no
// imports, so the page can count the minutes in the browser.
export const NOW_FOR_MINUTES = 10;
export const SHOWN_FOR_MINUTES = 60;
/** An agent reports at least every ten minutes; a line older than this no longer says what it is doing. */
export const SAID_FOR_MINUTES = 15;
