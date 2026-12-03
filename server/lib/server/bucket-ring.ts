// Fixed-size ring of time buckets: memory stays bounded however long the server runs. Each slot
// remembers which bucket it holds, so a slot reused by a newer bucket never mixes data with an older
// one, and an amount for a bucket older than the ring's span is dropped instead of overwriting.

export class BucketRing<Field extends string> {
  private readonly bucketIds: Float64Array;
  private readonly values: Record<Field, Float64Array>;

  constructor(
    private readonly slotCount: number,
    readonly bucketMs: number,
    fields: readonly Field[],
  ) {
    this.bucketIds = new Float64Array(slotCount).fill(-1);
    this.values = Object.fromEntries(fields.map((f) => [f, new Float64Array(slotCount)])) as Record<Field, Float64Array>;
  }

  /** Start (UTC ms) of the bucket containing `ms`. */
  bucketStart(ms: number): number {
    return Math.floor(ms / this.bucketMs) * this.bucketMs;
  }

  /** Adds `amount` to `field` of the bucket containing `ms`. Returns false when that bucket is too old. */
  add(ms: number, field: Field, amount: number): boolean {
    const id = Math.floor(ms / this.bucketMs);
    const slot = id % this.slotCount;
    const held = this.bucketIds[slot];
    if (held > id) return false;
    if (held < id) {
      this.bucketIds[slot] = id;
      for (const column of Object.values<Float64Array>(this.values)) column[slot] = 0;
    }
    this.values[field][slot] += amount;
    return true;
  }

  /** Value of `field` in the bucket starting at `bucketStartMs`, 0 when the ring does not hold it. */
  get(bucketStartMs: number, field: Field): number {
    const id = Math.floor(bucketStartMs / this.bucketMs);
    const slot = id % this.slotCount;
    return this.bucketIds[slot] === id ? this.values[field][slot] : 0;
  }

  /** Sum of `field` over the buckets whose START is in [fromMs, toMs). */
  sum(fromMs: number, toMs: number, field: Field): number {
    let total = 0;
    const first = Math.ceil(fromMs / this.bucketMs);
    const end = Math.ceil(toMs / this.bucketMs);
    for (let id = Math.max(first, end - this.slotCount); id < end; id++) {
      total += this.get(id * this.bucketMs, field);
    }
    return total;
  }
}
