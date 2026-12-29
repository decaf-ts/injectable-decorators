import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { Metadata } from "@decaf-ts/decoration";
import {
  inject,
  injectable,
  Injectables,
  PACKAGE_NAME,
  VERSION,
} from "../../src";

const PACKAGE_ROOT = resolve(__dirname, "../..");
const PACKAGE_VERSION = JSON.parse(
  readFileSync(resolve(PACKAGE_ROOT, "package.json"), "utf8")
).version as string;

const RESTORED_STATICS = {
  injectables: { name: "", length: 1 },
  injected: { name: "", length: 2 },
} as const;

const REMOVED_EXPORTS = [
  "installInjectableDecorators",
  "uninstallInjectableDecorators",
  "INJECTABLE_DECORATORS_EXTENSION",
  "injectables",
  "injected",
] as const;

type ModuleKind = "esm" | "cjs";

class PlainModel {}

function probeScript(moduleKind: ModuleKind, body: string): string {
  const importMetadata =
    moduleKind === "esm"
      ? 'import { Metadata } from "@decaf-ts/decoration";'
      : 'const { Metadata } = require("@decaf-ts/decoration");';
  const importEntry =
    moduleKind === "esm"
      ? `import * as mod from ${JSON.stringify(
          pathToFileURL(resolve(PACKAGE_ROOT, "lib/esm/index.js")).href
        )};`
      : `const mod = require(${JSON.stringify(
          resolve(PACKAGE_ROOT, "lib/cjs/index.cjs")
        )});`;
  return [importMetadata, importEntry, body].join("\n");
}

function runFreshProcess(moduleKind: ModuleKind, body: string): any {
  const args =
    moduleKind === "esm"
      ? ["--input-type=module", "-e", probeScript(moduleKind, body)]
      : ["-e", probeScript(moduleKind, body)];
  const output = execFileSync(process.execPath, args, {
    cwd: PACKAGE_ROOT,
    encoding: "utf8",
  });
  return JSON.parse(output.trim());
}

function freshImportProbe(moduleKind: ModuleKind) {
  return runFreshProcess(
    moduleKind,
    `
const statics = Object.fromEntries(${JSON.stringify(
      Object.keys(RESTORED_STATICS)
    )}.map((name) => [name, {
  type: typeof Metadata[name],
  name: typeof Metadata[name] === "function" ? Metadata[name].name : null,
  length: typeof Metadata[name] === "function" ? Metadata[name].length : null,
}]));

Metadata.set("injectable", Symbol.for("ImportTimeFreshCategory"), { category: "fresh" });
Metadata.set("ImportTimeFreshConsumer", "inject.dependency", { injectable: "ImportTimeFreshDependency" });

const allInjectables = Metadata.injectables();
const categoryInjectables = Metadata.injectables(Symbol.for("ImportTimeFreshCategory"));
const allInjected = Metadata.injected("ImportTimeFreshConsumer");
const propInjected = Metadata.injected("ImportTimeFreshConsumer", "dependency");

console.log(JSON.stringify({
  library: Metadata.libraries()[mod.PACKAGE_NAME] ?? null,
  version: mod.VERSION,
  packageName: mod.PACKAGE_NAME,
  statics,
  exports: Object.fromEntries(${JSON.stringify(REMOVED_EXPORTS)}.map((name) => [name, typeof mod[name]])),
  behavior: {
    categoryInjectables,
    hasCategory: !!(allInjectables && allInjectables[Symbol.for("ImportTimeFreshCategory")]),
    propInjected,
    allInjected,
  },
}));
`
  );
}

describe("injectable-decorators import-time statics", () => {
  it("installs both restored Metadata statics on import with original arity", () => {
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
    for (const [name, expected] of Object.entries(RESTORED_STATICS)) {
      const staticFn = (Metadata as any)[name];
      expect(typeof staticFn).toBe("function");
      expect(staticFn.name).toBe(expected.name);
      expect(staticFn.length).toBe(expected.length);
    }
  });

  it("restores Metadata.injectables and Metadata.injected behavior and binding", () => {
    const category = Symbol.for("ImportTimeMetadataCategory");
    (Metadata as any).set("injectable", category, { category });
    Metadata.set(PlainModel, "inject.dependency", {
      injectable: "ImportTimeMetadataDependency",
    });
    (Metadata as any).set("injectable", Symbol.for("OtherCategory"), {
      other: true,
    });

    expect((Metadata as any).injectables(category)).toEqual({ category });
    expect((Metadata as any).injectables()).toEqual(
      expect.objectContaining({ [category as any]: { category } })
    );
    expect(
      (Metadata as any).injected(PlainModel, "dependency" as any)
    ).toEqual({ injectable: "ImportTimeMetadataDependency" });
    expect((Metadata as any).injected(PlainModel)).toEqual(
      expect.objectContaining({
        dependency: { injectable: "ImportTimeMetadataDependency" },
      })
    );

    const detachedInjectables = (Metadata as any).injectables;
    const detachedInjected = (Metadata as any).injected;
    expect(detachedInjectables(category)).toEqual({ category });
    expect(
      detachedInjected(PlainModel, "dependency" as any)
    ).toEqual({ injectable: "ImportTimeMetadataDependency" });
  });

  it("keeps decorator-based injection working from the import-time entry", () => {
    Injectables.reset();

    @injectable("ImportTimeDecoratorDependency")
    class Dependency {}

    class Consumer {
      @inject("ImportTimeDecoratorDependency")
      dependency!: Dependency;
    }

    const consumer = new Consumer();
    expect(consumer.dependency).toBeInstanceOf(Dependency);
    expect(consumer.dependency).toBe(new Dependency());
  });

  for (const moduleKind of ["esm", "cjs"] as const) {
    it(`registers library and restores statics on a fresh ${moduleKind} import`, () => {
      const result = freshImportProbe(moduleKind);

      expect(result.packageName).toBe("@decaf-ts/injectable-decorators");
      expect(result.version).toBe(PACKAGE_VERSION);
      expect(result.library).toBe(result.version);
      expect(result.statics).toEqual(
        Object.fromEntries(
          Object.entries(RESTORED_STATICS).map(([name, expected]) => [
            name,
            { type: "function", ...expected },
          ])
        )
      );
      for (const name of REMOVED_EXPORTS) {
        expect(result.exports[name]).toBe("undefined");
      }
      expect(result.behavior).toEqual({
        categoryInjectables: { category: "fresh" },
        hasCategory: true,
        propInjected: { injectable: "ImportTimeFreshDependency" },
        allInjected: {
          dependency: { injectable: "ImportTimeFreshDependency" },
        },
      });
    });
  }
});
