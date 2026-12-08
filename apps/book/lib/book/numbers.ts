// Small sums over lists of numbers, defined once.

/** The middle value of a list (the mean of the two middle values when the list is even); the list must not be empty. */
export const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
