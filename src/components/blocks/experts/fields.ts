/** The fields on the platter, in the order the slices sit. To add one, see "Adding a field" in docs/HANDOFF.md. */
export type FieldKey = "architecture" | "sustainability" | "travel";

export const FIELDS: { key: FieldKey; name: string; tagline: string; tint: string }[] = [
  { key: "architecture", name: "Architecture", tagline: "Space, structure, material", tint: "--f1" },
  { key: "sustainability", name: "Sustainability", tagline: "Energy, waste, fabrication", tint: "--f2" },
  { key: "travel", name: "Travel", tagline: "Route, pacing, logistics", tint: "--f3" },
];
