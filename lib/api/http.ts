// Shared JSON envelope: { data } on success, { error, details? } on failure.
import { NextResponse } from "next/server";
import { z } from "zod";

export class ApiError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409 | 500,
    message: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new ApiError(404, `${what} not found`);

export function ok(data: unknown, status: 200 | 201 = 200) {
  return NextResponse.json({ data }, { status });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "Request body must be valid JSON");
  }
}

// Query string as an object, ignoring empty values such as `?status=`.
export function queryObject(params: URLSearchParams) {
  return Object.fromEntries([...params].filter(([, value]) => value !== ""));
}

// Errors keyed by dotted path, e.g. "answers.bias_1".
function fieldErrors(error: z.ZodError) {
  const fields: Record<string, string[]> = {};
  const add = (path: PropertyKey[], message: string) => {
    (fields[path.map(String).join(".") || "body"] ??= []).push(message);
  };
  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) add([...issue.path, key], "Field is not allowed");
    } else {
      add(issue.path, issue.message);
    }
  }
  return fields;
}

export async function handle(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: fieldErrors(error) },
        { status: 400 },
      );
    }
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: error.status },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}
