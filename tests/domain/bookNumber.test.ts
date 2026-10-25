import { describe, expect, it } from 'vitest';
import { bookNumber } from '@/domain/books/bookNumber';

describe('bookNumber', () => {
  it('reads the trailing number of the id', () => {
    expect(bookNumber('book1', 0)).toBe(1);
    expect(bookNumber('book12', 0)).toBe(12);
  });

  it('falls back to the list position', () => {
    expect(bookNumber('essentials', 2)).toBe(3);
  });
});
