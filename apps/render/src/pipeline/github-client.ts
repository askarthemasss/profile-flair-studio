export interface GithubGraphQLError {
  message?: string;
  type?: string;
  path?: Array<string | number>;
}

export interface GithubGraphQLResult<T> {
  data: T | null;
  error: string | null;
  errors: GithubGraphQLError[];
}

export function isMissingGithubUser(result: GithubGraphQLResult<{ user: unknown }>): boolean {
  // A missing field, a nested NOT_FOUND, or mixed errors do not prove that the
  // account is gone. Only GitHub's explicit null root user can evict a snapshot.
  return result.data?.user === null && (
    result.errors.length
      ? result.errors.every((error) => error.type === "NOT_FOUND" &&
          error.path?.length === 1 && error.path[0] === "user")
      : result.error === null
  );
}

export async function executeGithubGraphQL<T = unknown>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
): Promise<GithubGraphQLResult<T>> {
  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "Sigil-Render-Worker/1.0",
      },
      body: JSON.stringify({ query, variables }),
    });

    if (!res.ok) return { data: null, error: `GitHub API error: HTTP ${res.status}`, errors: [] };

    const json = (await res.json()) as { data?: T; errors?: unknown };
    const errors: GithubGraphQLError[] = Array.isArray(json.errors)
      ? json.errors.map((value: unknown) => {
          const e = value && typeof value === "object" ? value as GithubGraphQLError : {};
          return {
            message: typeof e.message === "string" ? e.message : undefined,
            type: typeof e.type === "string" ? e.type : undefined,
            path: Array.isArray(e.path) ? e.path : undefined,
          };
        })
      : [];
    if (json.errors !== undefined && !Array.isArray(json.errors)) {
      return { data: null, error: "Malformed GitHub response", errors: [] };
    }
    if (errors.length) {
      return { data: json.data ?? null, error: errors[0]?.message || "GraphQL error", errors };
    }
    if (!json.data || typeof json.data !== "object") {
      return { data: null, error: "Malformed GitHub response", errors: [] };
    }
    return { data: json.data, error: null, errors };
  } catch (err: unknown) {
    return { data: null, error: err instanceof Error ? err.message : "Failed to query GitHub GraphQL", errors: [] };
  }
}
