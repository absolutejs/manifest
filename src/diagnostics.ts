import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { checkManifestFiles } from "./coverage";

const check = async ({ root, scope }: { root: string; scope: string }) => {
  const pkg: Parameters<typeof checkManifestFiles>[1] = JSON.parse(
    await readFile(join(root, "package.json"), "utf8"),
  );
  if (
    pkg.absolutejs?.manifestContract === undefined &&
    !pkg.exports?.["./manifest.json"]
  ) {
    if (scope !== "focused") return [];

    return [
      {
        detail: "This project does not declare a package manifest.",
        id: "manifest",
        label: "Project manifest",
        status: "skip",
      },
    ] as const;
  }
  const result = await checkManifestFiles(root, pkg);
  const id = "manifest";
  const label = "Project manifest";
  if (result.state === "ready")
    return [
      {
        detail: "The exported JSON matches the package identity and contract.",
        id,
        label,
        status: "ok",
      },
    ] as const;
  const summaries: Record<string, string> = {
    exports:
      "Export ./manifest and ./manifest.json from files in this package.",
    invalid:
      "Check the schema, package name and contract in the serialized manifest.",
    missing: "Declare absolutejs.manifestContract in package.json.",
    unsupported: "Update Manifest to inspect this contract.",
  };
  const summary =
    summaries[result.state] ??
    "Build the package and check both manifest export targets.";

  return [
    {
      detail: `Manifest coverage check returned ${result.state}.`,
      id,
      label,
      proposal: { id: "review-manifest", summary },
      status: "warn",
    },
  ] as const;
};
// eslint-disable-next-line no-restricted-exports -- Doctor contract 1 loads the default export.
export default { check, contract: 1 } as const;
