// Minimal environment API used by Deno helpers imported into Node-based Vitest tests.
// The deployed Edge Functions use their own Deno runtime types.
declare const Deno: { env: { get(name: string): string | undefined } };
