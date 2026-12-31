// Response shapes of the GET routes, derived from the queries that build them.
import type { getDashboardData, getSystemDetail, getWorkspace, listAiSystems, listMitigations } from "./governance/queries";
import type { Json } from "./json";

export type DashboardData = Json<Awaited<ReturnType<typeof getDashboardData>>>;
export type SystemList = Json<Awaited<ReturnType<typeof listAiSystems>>>;
export type SystemDetail = Json<NonNullable<Awaited<ReturnType<typeof getSystemDetail>>>>;
export type MitigationList = Json<Awaited<ReturnType<typeof listMitigations>>>;
export type Workspace = Json<Awaited<ReturnType<typeof getWorkspace>>>;
export type Persona = Workspace["users"][number];
