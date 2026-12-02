// The editor's rules decide exactly: a person on the call by name, or words in its title, ignoring case.
import { describe, expect, it } from 'vitest';
import { type Rule, ruleFor, rulesAllow, sentenceOf } from '../lib/book/sorting-rules';

const asha: Rule = { id: 'r1', book: 'screenplay-company', when: { person: 'Asha' } };
const sync: Rule = { id: 'r2', book: 'screenplay-company', when: { titleHas: 'Studio sync' } };
const cards: Rule = { id: 'r3', book: 'imagineer-cards', when: { titleHas: 'cards' } };

describe('meeting rules', () => {
  it('send a meeting with a named person to their book, whatever the case or spacing', () => {
    expect(ruleFor({ title: 'Call', people: ['  asha '] }, [asha])).toEqual({ book: 'screenplay-company', rules: [asha] });
  });
  it('match words inside a title, not part of a name', () => {
    expect(ruleFor({ title: 'Weekly studio SYNC #4' }, [sync])).toMatchObject({ book: 'screenplay-company' });
    expect(ruleFor({ title: 'Call', people: ['Ashanti'] }, [asha])).toBeNull();
  });
  it('agree, or the meeting waits', () => {
    expect(ruleFor({ title: 'Studio sync', people: ['Asha'] }, [asha, sync])).toMatchObject({ book: 'screenplay-company' });
    expect(ruleFor({ title: 'Cards review', people: ['Asha'] }, [asha, cards])).toMatchObject({ conflict: ['screenplay-company', 'imagineer-cards'] });
  });
  it('allow only the book they name, and any book when none covers the meeting', () => {
    expect(rulesAllow({ title: 'x', people: ['Asha'] }, [asha], 'imagineer-cards')).toBe(false);
    expect(rulesAllow({ title: 'x', people: ['Asha'] }, [asha], 'screenplay-company')).toBe(true);
    expect(rulesAllow({ title: 'x' }, [asha], 'imagineer-cards')).toBe(true);
    expect(rulesAllow({ title: 'Cards', people: ['Asha'] }, [asha, cards], 'imagineer-cards')).toBe(false);
  });
  it('read as sentences', () => {
    expect(sentenceOf(asha, 'Screenplay Company')).toBe('Anything with Asha goes to Screenplay Company');
  });
});
