import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const { packages } = JSON.parse(readFileSync(
  new URL("../package-lock.json", import.meta.url),
  "utf8",
));

describe("native dependency lockfile portability", () => {
  it.each(["@napi-rs/canvas", "rolldown"])(
    "locks every platform binding declared by %s for clean cross-platform installs",
    (name) => {
      const { optionalDependencies } = packages[`node_modules/${name}`];

      for (const [binding, version] of Object.entries(optionalDependencies)) {
        expect(packages[`node_modules/${binding}`], binding).toMatchObject({
          version,
          optional: true,
        });
      }
    },
  );
});
