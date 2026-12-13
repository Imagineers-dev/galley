// Where a new prompt may start: the four steps of building a first set of test requests for a product. You state the
// problem, name the dimensions along which requests differ, combine their values, and turn each combination into the
// message a person would send. Each is a draft to rewrite, never a prompt to keep as it is. Pure.

export type PromptStart = { slug: string; title: string; about: string; text: string };

export const PROMPT_STARTS: PromptStart[] = [
  {
    slug: 'problem',
    title: 'Problem statement',
    about: 'What the product does, for whom, and where it may go wrong',
    text: `What the product does
{{Two or three sentences: who uses it, and what they come to get done.}}

Who writes to it
{{The kinds of people who send it requests, and what each of them wants.}}

What a good answer is
{{What it must always do, and what it must never do.}}

Where it may go wrong
{{The failures you have seen or already suspect.}}
`,
  },
  {
    slug: 'dimensions',
    title: 'Dimensions',
    about: 'The ways requests differ that change how the product should answer',
    text: `You are helping me build a first set of test requests for {{the product}}.

{{Paste the problem statement here.}}

List the dimensions along which requests to this product differ in ways that change how it should answer. What the person wants, who they are and how clearly they ask are common ones; find the ones that matter here.

For each dimension give:
- its name;
- one line on why it matters for this product;
- three to six values, each different in kind from the others.

Give three dimensions unless a fourth clearly earns its place. Leave out any dimension whose values the product would all handle the same way.
`,
  },
  {
    slug: 'tuples',
    title: 'Tuples',
    about: 'Combinations of one value from each dimension',
    text: `Here are the dimensions of requests to {{the product}}, with their values:

{{Paste the dimensions here.}}

Write {{20}} combinations, each taking one value from every dimension.

- Keep only combinations a real person could bring. Drop any that could not happen, and say in one line why.
- Use every value at least once before you repeat one.
- Include the awkward ones: the combinations most likely to go wrong.

Give each combination on one line, as "dimension: value; dimension: value".
`,
  },
  {
    slug: 'queries',
    title: 'Queries',
    about: 'The message a person would really send, for one combination',
    text: `Below is one combination of dimension values for a request to {{the product}}:

{{Paste one combination here.}}

Write the message this person would really send.

- Write it the way they would type it: their words, their length, their mistakes.
- Do not name the dimensions or their values. Let them show in what is asked.
- Give the message only, with nothing before or after it.
`,
  },
];

/** The starting point with this slug, if there is one. */
export const promptStart = (slug: string | undefined) => PROMPT_STARTS.find((s) => s.slug === slug);
