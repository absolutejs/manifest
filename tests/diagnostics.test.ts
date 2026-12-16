import { expect, test } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, writeFile } from "node:fs/promises";
import provider from "../src/diagnostics";
test("project checks stay local, skip unrelated apps and redact invalid input", async () => {
  const root = await mkdtemp(join(tmpdir(), "doctor-project-"));
  const file = join(root, "package.json");
  const name = "@absolutejs/example";
  const version = "1.0.0";
  const check = () => provider.check({ root, scope: "focused" });
  await writeFile(file, JSON.stringify({ name, version }));
  expect(await provider.check({ root, scope: "quick" })).toEqual([]);
  expect((await check())[0]?.status).toBe("skip");
  await writeFile(
    file,
    JSON.stringify({
      absolutejs: { manifestContract: 2 },
      exports: {
        "./manifest": "./boom.js",
        "./manifest.json": "./manifest.json",
      },
      name,
      version,
    }),
  );
  await writeFile(join(root, "boom.js"), "throw Error('never import')");
  const target = join(root, "manifest.json");
  await writeFile(
    target,
    JSON.stringify({
      contract: 2,
      identity: { category: "app", name, tagline: "Application" },
      settings: { type: "object" },
      wiring: [],
    }),
  );
  expect((await check())[0]?.status).toBe("ok");
  await writeFile(target, "private-data");
  const result = await check();
  expect(result[0]?.status).toBe("warn");
  expect(JSON.stringify(result)).not.toContain("private-data");
});
