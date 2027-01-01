export interface Page<T> {
  items: T[];
  /** Leads to the following page; null on the last one. */
  next: string | null;
}

export type PageReader<T> = (cursor: string | undefined) => Promise<Page<T>>;

/**
 * A list that is read when you use it: `await` gives the first page, `for await` goes through
 * every item of every page, and `all()` collects them.
 */
export class Listing<T> implements PromiseLike<Page<T>>, AsyncIterable<T> {
  constructor(private readonly read: PageReader<T>) {}

  then<A = Page<T>, B = never>(done?: ((page: Page<T>) => A | PromiseLike<A>) | null, failed?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<A | B> {
    return this.read(undefined).then(done, failed);
  }

  async *pages(): AsyncGenerator<Page<T>, void, undefined> {
    let cursor: string | undefined;
    do {
      const page = await this.read(cursor);
      yield page;
      cursor = page.next ?? undefined;
    } while (cursor);
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T, void, undefined> {
    for await (const page of this.pages()) yield* page.items;
  }

  /** Every item, or the first `most` of them. */
  async all(most = Number.POSITIVE_INFINITY): Promise<T[]> {
    const items: T[] = [];
    if (most <= 0) return items;
    for await (const item of this) {
      items.push(item);
      if (items.length >= most) break;
    }
    return items;
  }
}
