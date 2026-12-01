import Dexie, { type Table } from "dexie";
import { poolFile, type Pool, type Attempt } from "./model";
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
      tx
        .table("pools")
        .bulkAdd(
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
