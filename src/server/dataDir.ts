import "server-only";
import path from "node:path";

// Runtime data (store, leads, logs, uploads). Production sets DATA_DIR to a
// folder outside the build output: the standalone server chdir()s into
// .next/standalone, so a cwd-relative folder would be wiped by every rebuild.
export const DATA_DIR =
  process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data");
