// The shape a value has after travelling as JSON: dates become strings.
export type Json<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Json<U>[]
    : T extends object
      ? { [K in keyof T]: Json<T[K]> }
      : T;

// Server Components use this so their initial data matches what /api returns.
export const toJson = <T>(value: T) => JSON.parse(JSON.stringify(value)) as Json<T>;

// Server data handed to React Query, stamped so it knows how old it is.
export const snapshot = <T>(value: T) => ({ data: toJson(value), at: Date.now() });
