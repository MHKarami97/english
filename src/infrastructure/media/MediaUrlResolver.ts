import { CONTENT_CDN_DATA_BASE, resolveBookAssetUrl } from '@/config/contentSource';
import type { BookRef, Unit, Word } from '@/domain/entities';
import type { MediaLocator } from '@/domain/download/ports';

export class MediaUrlResolver implements MediaLocator {
  private readonly books = new Map<string, Pick<BookRef, 'path' | 'source'>>();

  constructor(private readonly contentBase: string = CONTENT_CDN_DATA_BASE) {}

  register(books: readonly BookRef[]): void {
    books.forEach((book) => this.books.set(book.id, { path: book.path, source: book.source }));
  }

  audio(word: Word): string | null {
    return this.resolve(word.bookId, 'audio', word.sound);
  }

  wordImage(word: Word): string | null {
    return this.resolve(word.bookId, 'images', word.image);
  }

  unitImage(unit: Unit): string | null {
    return this.resolve(unit.bookId, 'images', unit.image);
  }

  preloadImage(url: string | null): void {
    if (!url) return;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.src = url;
  }

  /** Absolute url of a manifest path such as "audio/apple.mp3"; the same url the player requests. */
  fileUrl(bookId: string, relativePath: string): string | null {
    const book = this.books.get(bookId);
    if (!book || !relativePath) return null;
    return resolveBookAssetUrl(book, relativePath, this.contentBase);
  }

  bookPrefix(bookId: string): string | null {
    const book = this.books.get(bookId);
    return book ? resolveBookAssetUrl(book, '', this.contentBase) : null;
  }

  private resolve(bookId: string, folder: 'audio' | 'images', file: string): string | null {
    const book = this.books.get(bookId);
    return book && file ? resolveBookAssetUrl(book, `${folder}/${file}`, this.contentBase) : null;
  }
}
