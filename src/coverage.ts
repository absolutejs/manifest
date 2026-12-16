import { readFile, realpath, stat } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { Value } from "typebox/value";
import { manifestSchema } from "./schema";
import { manifestsToAgentsText } from "./discovery";

type Metadata = {
  name?: string;
  version?: string;
  private?: boolean;
  absolutejs?: { manifestContract?: number; doctorContract?: number };
  exports?: Record<string, unknown>;
};
const limit = 4_194_304;
const target = (value: unknown) => {
  if (!value || typeof value !== "object") return value;

  return (
    Reflect.get(value, "bun") ??
    Reflect.get(value, "import") ??
    Reflect.get(value, "default")
  );
};
export const checkManifestFiles = async (directory: string, pkg: Metadata) => {
  const contract = pkg.absolutejs?.manifestContract;
  if (contract === undefined) return { state: "missing" };
  if (contract !== 1 && contract !== 2) return { state: "unsupported" };
  const path = target(pkg.exports?.["./manifest.json"]);
  const entry = target(pkg.exports?.["./manifest"]);
  if (
    typeof path !== "string" ||
    !path.startsWith("./") ||
    !path.endsWith(".json") ||
    typeof entry !== "string" ||
    !entry.startsWith("./")
  )
    return { state: "exports" };
  try {
    const root = await realpath(directory);
    const file = await realpath(resolve(root, path));
    const modulePath = await realpath(resolve(root, entry));
    if (
      !file.startsWith(root + sep) ||
      !modulePath.startsWith(root + sep) ||
      !(await stat(modulePath)).isFile()
    )
      return { state: "exports" };
    const info = await stat(file);
    if (!info.isFile() || info.size > limit) return { state: "invalid" };
    const data: unknown = JSON.parse(await readFile(file, "utf8"));
    if (
      !Value.Check(manifestSchema, data) ||
      data.identity.name !== pkg.name ||
      data.contract !== contract
    )
      return { state: "invalid" };

    return { manifest: data, state: "ready" };
  } catch (error) {
    return { state: error instanceof SyntaxError ? "invalid" : "unavailable" };
  }
};

// Read the serialized projection only. Never import a project's modules or run its tools.
export const coverage = async (args: string[]) => {
  const agents = args.includes("--agents");
  const roots = args.filter((arg) => arg !== "--agents");
  const packages = [];
  const manifests = [];
  for (const dir of roots.length ? roots : ["."]) {
    // Read one package at a time to bound memory on large workspaces.
    const pkg: Metadata = JSON.parse(
      // eslint-disable-next-line no-await-in-loop
      await readFile(join(dir, "package.json"), "utf8"),
    );
    if (pkg.private || !pkg.name?.startsWith("@absolutejs/")) continue;
    // eslint-disable-next-line no-await-in-loop
    const { state, manifest } = await checkManifestFiles(dir, pkg);
    packages.push({
      contract: pkg.absolutejs?.manifestContract ?? null,
      name: pkg.name,
      provider: pkg.absolutejs?.doctorContract ?? null,
      state,
      version: pkg.version,
    });
    if (manifest) manifests.push(manifest);
  }
  if (agents) console.log(manifestsToAgentsText(manifests));
  else
    console.log(
      JSON.stringify(
        { packages, ready: manifests.length, total: packages.length },
        null,
        2,
      ),
    );
  if (!packages.length || packages.length !== manifests.length)
    process.exitCode = 1;
};
