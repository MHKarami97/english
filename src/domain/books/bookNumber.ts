/** "book3" -> 3. Ids without a trailing number fall back to the list position. */
export function bookNumber(bookId: string, index: number): number {
  const match = /(\d+)$/.exec(bookId);
  return match ? Number(match[1]) : index + 1;
}
