import type { Diagram } from "@/features/diagrams/model";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly payload?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const body = (await response.json().catch(() => null)) as {
    error?: string;
    code?: string;
    updatedAt?: string;
  } | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error ?? `Error ${response.status}`,
      body?.code,
      body ?? undefined,
    );
  }

  return body as T;
}

export interface CreateDiagramInput {
  name: string;
  nodes: Diagram["nodes"];
  edges: Diagram["edges"];
}

export interface UpdateDiagramInput {
  name?: string;
  nodes?: Diagram["nodes"];
  edges?: Diagram["edges"];
  isPublic?: boolean;
  expectedUpdatedAt?: string;
}

export const diagramsApi = {
  list() {
    return request<Diagram[]>("/api/diagrams");
  },

  get(id: string) {
    return request<Diagram>(`/api/diagrams/${encodeURIComponent(id)}`);
  },

  create(input: CreateDiagramInput) {
    return request<Diagram>("/api/diagrams", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  update(id: string, input: UpdateDiagramInput) {
    return request<Diagram>(`/api/diagrams/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  remove(id: string) {
    return request<{ success: boolean }>(
      `/api/diagrams/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  },
};
