import { it } from "@decaf-ts/for-testing";
import {
  onDemand,
  singleton,
  InjectableRegistryImp,
  Injectables,
} from "../../src";

describe("Injectables scoped registry (SAA-2884)", () => {
  beforeEach(() => {
    Injectables.reset();
  });

  describe("clone()", () => {
    it("copies registrations without cached instances and does not mutate the source", () => {
      @singleton("SAA2905CloneSingleton")
      class CloneSingleton {
        readonly marker = {};
      }

      @onDemand("SAA2905CloneFresh")
      class CloneFresh {
        readonly marker = {};
      }

      const SINGLETON_KEY = Symbol.for("SAA2905CloneSingleton");
      const FRESH_KEY = Symbol.for("SAA2905CloneFresh");

      const sourceSingleton = Injectables.get<CloneSingleton>(SINGLETON_KEY);
      expect(sourceSingleton).toBeInstanceOf(CloneSingleton);
      expect(Injectables.get(SINGLETON_KEY)).toBe(sourceSingleton);

      const sourceFresh1 = Injectables.get<CloneFresh>(FRESH_KEY);
      const sourceFresh2 = Injectables.get<CloneFresh>(FRESH_KEY);
      expect(sourceFresh1).toBeInstanceOf(CloneFresh);
      expect(sourceFresh2).toBeInstanceOf(CloneFresh);
      expect(sourceFresh1).not.toBe(sourceFresh2);

      const clone = Injectables.clone();

      expect(clone).toBeInstanceOf(InjectableRegistryImp);
      expect(clone.has(SINGLETON_KEY)).toBe(true);
      expect(clone.has(FRESH_KEY)).toBe(true);
      expect(clone.definition(SINGLETON_KEY)).toBeDefined();
      expect(clone.definition(SINGLETON_KEY)?.options.singleton).toBe(true);
      expect(clone.definition(FRESH_KEY)?.options.singleton).toBe(false);

      const cloneSingleton = clone.get<CloneSingleton>(SINGLETON_KEY);
      expect(cloneSingleton).toBeInstanceOf(CloneSingleton);
      expect(cloneSingleton).not.toBe(sourceSingleton);
      expect(clone.get(SINGLETON_KEY)).toBe(cloneSingleton);

      expect(Injectables.get(SINGLETON_KEY)).toBe(sourceSingleton);
      expect(Injectables.get(SINGLETON_KEY)).not.toBe(cloneSingleton);

      const cloneFresh1 = clone.get<CloneFresh>(FRESH_KEY);
      const cloneFresh2 = clone.get<CloneFresh>(FRESH_KEY);
      expect(cloneFresh1).toBeInstanceOf(CloneFresh);
      expect(cloneFresh2).toBeInstanceOf(CloneFresh);
      expect(cloneFresh1).not.toBe(cloneFresh2);

      expect(Injectables.get(SINGLETON_KEY)).toBe(sourceSingleton);
      expect(clone.definition(SINGLETON_KEY)?.options.singleton).toBe(true);
    });

    it("is independent of the source registry after cloning", () => {
      @singleton("SAA2905CloneSource")
      class CloneSource {}

      const KEY = Symbol.for("SAA2905CloneSource");
      const sourceInstance = Injectables.get<CloneSource>(KEY);
      expect(sourceInstance).toBeInstanceOf(CloneSource);

      const clone = Injectables.clone();

      class CloneOnly {}
      const CLONE_ONLY_KEY = Symbol.for("SAA2905CloneOnly");
      clone.register(CloneOnly, CLONE_ONLY_KEY, { singleton: true } as any);

      expect(clone.has(CLONE_ONLY_KEY)).toBe(true);
      expect(Injectables.get(CLONE_ONLY_KEY)).toBeUndefined();

      class SourceOnly {}
      const SOURCE_ONLY_KEY = Symbol.for("SAA2905SourceOnly");
      Injectables.register(SourceOnly, SOURCE_ONLY_KEY, {
        singleton: true,
      } as any);

      expect(Injectables.get(SOURCE_ONLY_KEY)).toBeInstanceOf(SourceOnly);
      expect(clone.has(SOURCE_ONLY_KEY)).toBe(false);
      expect(clone.get(Symbol.for("SAA2905NotRegistered"))).toBeUndefined();
    });
  });

  describe("scoped()", () => {
    it("sees a parent registration and caches a singleton locally", () => {
      @singleton("SAA2905ScopedSingleton")
      class ScopedSingleton {
        readonly marker = {};
      }

      const KEY = Symbol.for("SAA2905ScopedSingleton");

      const parentInstance = Injectables.get<ScopedSingleton>(KEY);
      expect(parentInstance).toBeInstanceOf(ScopedSingleton);
      expect(Injectables.get(KEY)).toBe(parentInstance);

      const scope = Injectables.scoped();

      expect(scope.has(KEY)).toBe(true);
      expect(scope.definition(KEY)).toBeDefined();
      expect(scope.definition(KEY)?.options.singleton).toBe(true);

      const scopedInstance = scope.get<ScopedSingleton>(KEY);
      expect(scopedInstance).toBeInstanceOf(ScopedSingleton);
      expect(scopedInstance).not.toBe(parentInstance);
      expect(scope.get(KEY)).toBe(scopedInstance);

      expect(Injectables.get(KEY)).toBe(parentInstance);
      expect(Injectables.get(KEY)).not.toBe(scopedInstance);
    });

    it("lets a local register() shadow the parent for the same key", () => {
      @singleton("SAA2905Shadowed")
      class ParentRegistration {}

      const KEY = Symbol.for("SAA2905Shadowed");

      const scope = Injectables.scoped();

      class LocalShadow {
        readonly local = true;
      }

      scope.register(LocalShadow, KEY, { singleton: true } as any);

      expect(scope.has(KEY)).toBe(true);
      expect(scope.definition(KEY)?.constructor).toBe(LocalShadow);
      expect(scope.get(KEY)).toBeInstanceOf(LocalShadow);

      const parentInstance = Injectables.get(KEY);
      expect(parentInstance).toBeInstanceOf(ParentRegistration);
      expect(parentInstance).not.toBeInstanceOf(LocalShadow);
    });

    it("forwards constructor arguments through build()", () => {
      class ArgBuild {
        constructor(
          readonly label?: string,
          readonly count?: number
        ) {}
      }

      const KEY = Symbol.for("SAA2905ScopedBuildArgs");
      Injectables.register(ArgBuild, KEY, { singleton: false });

      const scope = Injectables.scoped();
      expect(scope.has(KEY)).toBe(true);

      const instance = scope.build<ArgBuild>(KEY, "alpha", 42);
      expect(instance).toBeInstanceOf(ArgBuild);
      expect(instance.label).toBe("alpha");
      expect(instance.count).toBe(42);
    });

    it("keeps non-singleton scoped lookups fresh", () => {
      class ScopedFresh {}

      const KEY = Symbol.for("SAA2905ScopedFresh");
      Injectables.register(ScopedFresh, KEY, { singleton: false });

      const scope = Injectables.scoped();
      const first = scope.get<ScopedFresh>(KEY);
      const second = scope.get<ScopedFresh>(KEY);

      expect(first).toBeInstanceOf(ScopedFresh);
      expect(second).toBeInstanceOf(ScopedFresh);
      expect(first).not.toBe(second);
    });
  });

  describe("constructor-arg lookup", () => {
    it("builds a registered non-singleton with the supplied arg", () => {
      class ArgService {
        constructor(readonly label?: string) {}
      }

      const KEY = Symbol.for("SAA2905GetArgs");
      Injectables.register(ArgService, KEY, { singleton: false });

      const instance = Injectables.get<ArgService>(KEY, "arg-value");
      expect(instance).toBeInstanceOf(ArgService);
      expect(instance?.label).toBe("arg-value");

      const second = Injectables.get<ArgService>(KEY, "other-value");
      expect(second).toBeInstanceOf(ArgService);
      expect(second).not.toBe(instance);
      expect(second?.label).toBe("other-value");
    });
  });

  describe("InjectableKey forms", () => {
    it("resolves symbols, strings, and constructors", () => {
      @singleton("SAA2905KeyForms")
      class KeyFormService {
        readonly value = 1;
      }

      const KEY = Symbol.for("SAA2905KeyForms");
      const scope = Injectables.scoped();

      expect(scope.has(KEY)).toBe(true);
      expect(scope.has("SAA2905KeyForms")).toBe(true);
      expect(scope.has(KeyFormService)).toBe(true);

      expect(scope.definition(KEY)).toBeDefined();
      expect(scope.definition("SAA2905KeyForms")).toBeDefined();
      expect(scope.definition(KeyFormService)).toBeDefined();

      const bySymbol = Injectables.get<KeyFormService>(KEY);
      const byString = Injectables.get<KeyFormService>("SAA2905KeyForms");
      const byConstructor = Injectables.get<KeyFormService>(KeyFormService);

      expect(bySymbol).toBeInstanceOf(KeyFormService);
      expect(byString).toBe(bySymbol);
      expect(byConstructor).toBe(bySymbol);
    });
  });
});
