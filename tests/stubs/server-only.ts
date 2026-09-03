/**
 * Test stub for the `server-only` package.
 *
 * The real module throws on import so that a server module accidentally pulled
 * into a client bundle fails the build. Vitest runs in Node, where that check
 * has nothing to protect, so it is stubbed out here. The production guard is
 * untouched.
 */
export {};
