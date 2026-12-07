import { useState } from "react";
import {
  Dna,
  Orbit,
  Shapes,
  BookOpen,
  Calculator,
  Globe,
  Music,
  FlaskConical,
} from "lucide-react";
import { appearanceSchema, type Appearance, type Pool } from "./model";
import { db } from "./db";
import { Button } from "./components/ui/button";

const icons = {
  DNA: Dna,
  Orbit,
  Shapes,
  Book: BookOpen,
  Calculator,
  Globe,
  Music,
  Flask: FlaskConical,
};
const defaults: Appearance[] = [
  { icon: "DNA", pattern: "Rings", color: "Lavender" },
  { icon: "Orbit", pattern: "Waves", color: "Seafoam" },
  { icon: "Shapes", pattern: "Stripes", color: "Apricot" },
];
export function appearanceFor(pool: Pool): Appearance {
  return (
    pool.appearance ?? defaults[pool.theme % defaults.length] ?? defaults[0]
  );
}
export function PoolCover({ appearance }: { appearance: Appearance }) {
  const Icon = icons[appearance.icon];
  return (
    <div
      aria-hidden="true"
      className={`cover color-${appearance.color} pattern-${appearance.pattern}`}
    >
      <div className="rings" />
      <Icon className="glyph" strokeWidth={1.25} />
    </div>
  );
}
export function AppearanceSettings({ pool }: { pool: Pool }) {
  const [draft, setDraft] = useState(() => appearanceFor(pool));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const original = appearanceFor(pool);
  const changed =
    draft.icon !== original.icon ||
    draft.pattern !== original.pattern ||
    draft.color !== original.color;
  return (
    <details className="panel appearance-settings">
      <summary>Pool appearance</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            if (!(await db.pools.update(pool.id, { appearance: draft })))
              throw Error("Pool no longer exists.");
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not save appearance.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <PoolCover appearance={draft} />
        <fieldset disabled={busy}>
          {(["icon", "pattern", "color"] as const).map((key) => (
            <label key={key}>
              {
                {
                  icon: "Icon",
                  pattern: "Background pattern",
                  color: "Color theme",
                }[key]
              }
              <select
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              >
                {appearanceSchema.shape[key].options.map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          ))}
          <Button disabled={!changed || busy}>Save appearance</Button>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
