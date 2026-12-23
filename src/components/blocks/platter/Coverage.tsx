"use client";

import { FIELDS } from "../experts/fields";
import { DEFAULT_EXPERTS } from "../experts/expertsData";
import { useExperts } from "../experts/useExperts";

/** P4: What they cover. The topics each field's experts take on, a row per field. */
export default function Coverage() {
  const { experts, loading } = useExperts();
  const list = loading ? DEFAULT_EXPERTS : experts;
  return (
    <section className="cover">
      <div className="wrap">
        <h2 className="t-editorial">What they cover</h2>
        <p className="sub t-mono">Topics you can bring to a session</p>
        {FIELDS.map((f) => {
          const topics = list.filter((e) => (e.field ?? "architecture") === f.key).flatMap((e) => e.disciplines ?? []);
          if (!topics.length) return null;
          return (
            <div key={f.key} className="row" style={{ "--c": `var(${f.tint})` } as React.CSSProperties}>
              <h3 className="t-editorial">{f.name}</h3>
              {topics.slice(0, 3).map((t) => (
                <div key={t.title}>
                  <h4 className="t-display">{t.title}</h4>
                  <p>{t.desc}</p>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}
