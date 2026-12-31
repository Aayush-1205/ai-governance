// Facts about the seeded demo workspace, shared by the seed, API and UI.
export const DEMO_ORG_SLUG = "palnova-demo";
export const DEMO_ORG_NAME = "Palnova Demo Workspace";

export const isSeededSystem = (id: string) => id.startsWith("seed-system-");

export const SEEDED_DELETE_MESSAGE =
  "This is a sample system in the public demo, so it cannot be deleted.";
