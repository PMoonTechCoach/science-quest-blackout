/**
 * Fisher-Yates shuffle returning a new array without mutating the input.
 */
export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = items.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Caches shuffled answer orders per question key for the lifetime of an activity mount.
 * - Prevents reshuffling while a student is actively answering the same question.
 * - Generates a fresh order when a new question is presented or the activity is restarted.
 * - Tracks recent correct-answer positions so consecutive questions vary where the right answer appears.
 */
export class QuestionOrderCache {
  private cache = new Map<string, unknown[]>();
  private lastCorrectIdx = -1;

  public getOrder<T>(
    key: string,
    items: readonly T[],
    isCorrect?: (item: T) => boolean
  ): T[] {
    const existing = this.cache.get(key) as T[] | undefined;
    if (existing && existing.length === items.length) {
      return existing;
    }

    let shuffled = shuffleArray(items);
    if (isCorrect && items.length >= 2 && this.lastCorrectIdx >= 0) {
      // Avoid repeating the exact same correct-answer position on consecutive questions when possible
      let attempts = 0;
      while (attempts < 4) {
        const idx = shuffled.findIndex(isCorrect);
        if (idx !== this.lastCorrectIdx) break;
        shuffled = shuffleArray(items);
        attempts++;
      }
    }

    if (isCorrect) {
      this.lastCorrectIdx = shuffled.findIndex(isCorrect);
    }

    this.cache.set(key, shuffled);
    return shuffled;
  }

  public clear(key?: string): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
      this.lastCorrectIdx = -1;
    }
  }
}
