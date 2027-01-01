export type Handler<T> = (value: T) => void;

export class Emitter<E extends object> {
  private readonly handlers = new Map<keyof E, Set<Handler<never>>>();

  /** Calls the handler every time; the function it gives back ends that. */
  on<T extends keyof E>(type: T, handler: Handler<E[T]>): () => void {
    const known = this.handlers.get(type) ?? new Set();
    this.handlers.set(type, known);
    known.add(handler);
    return () => void known.delete(handler);
  }

  emit<T extends keyof E>(type: T, value: E[T]): void {
    for (const handler of [...(this.handlers.get(type) ?? [])]) {
      try {
        (handler as Handler<E[T]>)(value);
      } catch (error) {
        console.error(`[wizmoni] A handler of "${String(type)}" failed.`, error);
      }
    }
  }
}
