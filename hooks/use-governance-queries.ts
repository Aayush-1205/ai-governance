"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import type { DashboardData, MitigationList, SystemDetail, SystemList, Workspace } from "@/lib/api-types";
import { get, send, type ApiResult } from "@/lib/client-api";

export const keys = {
  workspace: ["workspace"] as const,
  dashboard: ["dashboard"] as const,
  systems: ["systems"] as const,
  systemDetail: ["systemDetail"] as const,
  mitigations: ["mitigations"] as const,
};

// What the server rendered, and when, so React Query knows how old it is.
export type Initial<T> = { data: T; at: number };

const seed = <T>(initial?: Initial<T>) =>
  initial && { initialData: initial.data, initialDataUpdatedAt: initial.at };

const query = (filters: Record<string, string>) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  return params.size ? `?${params}` : "";
};

export const useWorkspaceQuery = (initial?: Initial<Workspace>) =>
  useQuery({
    queryKey: keys.workspace,
    queryFn: () => get<Workspace>("/api/workspace"),
    staleTime: 5 * 60_000,
    ...seed(initial),
  });

export const useDashboardQuery = (initial?: Initial<DashboardData>) =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => get<DashboardData>("/api/dashboard"),
    ...seed(initial),
  });

export const useSystemsQuery = (filters: Record<string, string> = {}, initial?: Initial<SystemList>) =>
  useQuery({
    queryKey: [...keys.systems, filters],
    queryFn: () => get<SystemList>(`/api/systems${query(filters)}`),
    placeholderData: keepPreviousData,
    ...seed(initial),
  });

export const useSystemDetailQuery = (id: string, initial?: Initial<SystemDetail>) =>
  useQuery({
    queryKey: [...keys.systemDetail, id],
    queryFn: () => get<SystemDetail>(`/api/systems/${id}`),
    ...seed(initial),
  });

export const useMitigationsQuery = (filters: Record<string, string> = {}, initial?: Initial<MitigationList>) =>
  useQuery({
    queryKey: [...keys.mitigations, filters],
    queryFn: () => get<MitigationList>(`/api/mitigations${query(filters)}`),
    placeholderData: keepPreviousData,
    ...seed(initial),
  });

// Every change can move counts, scores, lists and the audit log.
const refresh = (client: QueryClient) =>
  Promise.all(
    [keys.dashboard, keys.systems, keys.systemDetail, keys.mitigations].map((queryKey) =>
      // "all" includes pages that are hidden, so returning to one never shows old values.
      client.invalidateQueries({ queryKey, refetchType: "all" }),
    ),
  );

// `send` never throws, so callers read field errors from the result.
function useApiMutation<V>(
  run: (variables: V) => Promise<ApiResult<{ id: string }>>,
  before?: (client: QueryClient, variables: V) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: async (result, variables) => {
      // A conflict means what is on screen is out of date.
      if (!result.ok && result.status !== 409) return;
      if (result.ok) before?.(client, variables);
      await refresh(client);
    },
  });
}

export const useCreateSystem = () =>
  useApiMutation((body: unknown) => send<{ id: string }>("POST", "/api/systems", body));

export const useUpdateSystem = (id: string) =>
  useApiMutation((body: unknown) => send<{ id: string }>("PATCH", `/api/systems/${id}`, body));

export const useDeleteSystem = (id: string) =>
  useApiMutation(
    () => send<{ id: string }>("DELETE", `/api/systems/${id}`),
    // Refetching a deleted system would only return 404.
    (client) => client.removeQueries({ queryKey: [...keys.systemDetail, id] }),
  );

export const useSubmitAssessment = (systemId: string) =>
  useApiMutation((body: unknown) => send<{ id: string }>("POST", `/api/systems/${systemId}/assessments`, body));

export const useUpdateMitigation = (id: string) =>
  useApiMutation((body: unknown) => send<{ id: string }>("PATCH", `/api/mitigations/${id}`, body));
