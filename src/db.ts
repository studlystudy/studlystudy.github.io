import Dexie, { type Table } from "dexie";
import {
  poolFile,
  question,
  type Question,
  type Pool,
  type Attempt,
} from "./model";
import examples from "./seeds.json";
class Library extends Dexie {
  pools!: Table<Pool, string>;
  attempts!: Table<Attempt, string>;
  constructor() {
    super("StudlyStudy");
    this.version(1).stores({
      pools: "id",
      attempts: "id,pool,[pool+question],time",
    });
    this.on("populate", (tx) =>
      tx.table("pools").bulkAdd(
        examples.map((p, i) => ({
          ...poolFile.parse(p),
          name: p.name,
          id: String(i + 1),
          theme: i,
        })),
      ),
    );
  }
}
export const db = new Library();
export async function importFile(
  raw: unknown,
  name: string,
  target: string,
  replace: boolean,
) {
  const parsed = poolFile.parse(raw);
  return db.transaction("rw", db.pools, async () => {
    const old = target ? await db.pools.get(target) : undefined;
    if (target && !old) throw Error("Pool no longer exists.");
    const ids = new Set(old?.questions.map((q) => q.id));
    if (old && !replace && parsed.questions.some((q) => ids.has(q.id)))
      throw Error(
        "A question ID already exists in this pool. Use new IDs to append.",
      );
    const pool: Pool = {
      id: old?.id ?? crypto.randomUUID(),
      appearance: old ? old.appearance : parsed.appearance,
      theme: old?.theme ?? (await db.pools.count()) % 3,
      name: old?.name ?? (name.trim() || parsed.name || "Imported pool"),
      questions:
        old && !replace
          ? [...old.questions, ...parsed.questions]
          : parsed.questions,
    };
    await db.pools.put(pool);
    return pool.id;
  });
}

// Read and write in one transaction so editing different cards in separate tabs is safe.
export async function changeQuestion(
  poolId: string,
  previous: Question | null,
  next: Question | null,
) {
  const validated = next && question.parse(next);
  await db.transaction("rw", db.pools, async () => {
    const pool = await db.pools.get(poolId);
    if (!pool) throw new Error("Pool no longer exists.");
    const id = previous?.id ?? validated?.id;
    const index = pool.questions.findIndex((q) => q.id === id);
    if (
      previous &&
      JSON.stringify(pool.questions[index]) !== JSON.stringify(previous)
    ) {
      throw new Error(
        "This question changed in another tab. Cancel and reopen it to use the latest version.",
      );
    }
    if (!previous && index >= 0)
      throw new Error("This question ID already exists.");
    if (validated && previous && validated.id !== previous.id)
      throw new Error("Question ID cannot change.");
    if (previous)
      pool.questions.splice(index, 1, ...(validated ? [validated] : []));
    else if (validated) pool.questions.push(validated);
    await db.pools.update(poolId, { questions: pool.questions });
  });
}

export async function deletePool(poolId: string) {
  await db.transaction("rw", db.pools, db.attempts, async () => {
    await db.attempts.where("pool").equals(poolId).delete();
    await db.pools.delete(poolId);
  });
  localStorage.removeItem("studly.selectionScheme." + poolId);
  localStorage.removeItem("studly.tagSort." + poolId);
  if (localStorage.getItem("studly.currentPool") === poolId)
    localStorage.removeItem("studly.currentPool");
}

export function saveAttempt(attempt: Attempt) {
  return db.transaction("rw", db.pools, db.attempts, async () => {
    if (!(await db.pools.where("id").equals(attempt.pool).count()))
      throw new Error("Pool no longer exists.");
    return db.attempts.add(attempt);
  });
}
