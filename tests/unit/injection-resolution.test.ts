import { it } from "@decaf-ts/for-testing";
import "reflect-metadata";
import {
  inject,
  onDemand,
  singleton,
  Inject,
  Injectables,
} from "../../src";

describe("injection resolution policies (SAA-2923)", () => {
  beforeEach(() => {
    Injectables.reset();
    Injectables.setScopeResolver(undefined);
  });

  afterEach(() => {
    Injectables.setScopeResolver(undefined);
  });

  describe("default inherit policy", () => {
    it("shares a singleton across owners and caches an onDemand instance per owner", () => {
      @singleton("SAA2923InheritSingleton")
      class InheritSingleton {
        readonly marker = {};
      }

      @onDemand("SAA2923InheritOnDemand")
      class InheritOnDemand {
        readonly marker = {};
      }

      class Consumer {
        @inject("SAA2923InheritSingleton")
        shared!: InheritSingleton;

        @inject("SAA2923InheritOnDemand")
        perOwner!: InheritOnDemand;
      }

      const first = new Consumer();
      const second = new Consumer();

      expect(first.shared).toBeInstanceOf(InheritSingleton);
      expect(first.shared).toBe(second.shared);

      expect(first.perOwner).toBeInstanceOf(InheritOnDemand);
      expect(first.perOwner).toBe(first.perOwner);
      expect(first.perOwner).not.toBe(second.perOwner);
    });
  });

  describe("Inject.fresh() (resolution: access)", () => {
    it("builds a new instance on every property read", () => {
      @onDemand("SAA2923FreshKey")
      class FreshService {
        readonly marker = {};
      }

      class Consumer {
        @inject("SAA2923FreshKey", Inject.fresh())
        service!: FreshService;
      }

      const consumer = new Consumer();
      const first = consumer.service;
      const second = consumer.service;

      expect(first).toBeInstanceOf(FreshService);
      expect(second).toBeInstanceOf(FreshService);
      expect(first).not.toBe(second);
    });

    it("runs the transformer on every read with the owning instance", () => {
      @singleton("SAA2923FreshTransformKey")
      class FreshTransform {}

      const transform = jest.fn((value: any, owner: any) => ({
        value,
        owner,
      }));

      class Consumer {
        @inject("SAA2923FreshTransformKey", Inject.fresh({ transformer: transform }))
        service!: any;
      }

      const consumer = new Consumer();
      const first = consumer.service;
      const second = consumer.service;

      expect(transform).toHaveBeenCalledTimes(2);
      expect(transform).toHaveBeenNthCalledWith(
        1,
        expect.any(FreshTransform),
        consumer
      );
      expect(first.value).toBeInstanceOf(FreshTransform);
      expect(second.value).toBeInstanceOf(FreshTransform);
      expect(first.value).not.toBe(second.value);
      expect(first.owner).toBe(consumer);
    });
  });

  describe("Inject.perOwner() (resolution: owner)", () => {
    it("creates one detached instance per owner without overwriting the singleton cache", () => {
      @singleton("SAA2923PerOwnerKey")
      class PerOwnerService {
        readonly marker = {};
      }

      const KEY = Symbol.for("SAA2923PerOwnerKey");
      const cachedSingleton = Injectables.get<PerOwnerService>(KEY);
      expect(cachedSingleton).toBeInstanceOf(PerOwnerService);

      class Consumer {
        @inject("SAA2923PerOwnerKey", Inject.perOwner())
        service!: PerOwnerService;
      }

      const first = new Consumer();
      const second = new Consumer();

      expect(first.service).toBeInstanceOf(PerOwnerService);
      expect(first.service).toBe(first.service);
      expect(first.service).not.toBe(second.service);
      expect(first.service).not.toBe(cachedSingleton);
      expect(second.service).not.toBe(cachedSingleton);

      expect(Injectables.get<PerOwnerService>(KEY)).toBe(cachedSingleton);
    });
  });

  describe("Inject.singleton() (resolution: singleton)", () => {
    it("shares one stable instance across owners even for an onDemand registration", () => {
      @onDemand("SAA2923ForcedSingletonKey")
      class ForcedSingleton {
        readonly marker = {};
      }

      class Consumer {
        @inject("SAA2923ForcedSingletonKey", Inject.singleton())
        service!: ForcedSingleton;
      }

      const first = new Consumer();
      const second = new Consumer();

      expect(first.service).toBeInstanceOf(ForcedSingleton);
      expect(first.service).toBe(first.service);
      expect(first.service).toBe(second.service);

      const KEY = Symbol.for("SAA2923ForcedSingletonKey");
      expect(Injectables.get<ForcedSingleton>(KEY)).not.toBe(first.service);
    });
  });

  describe("Inject.scoped() (resolution: scoped)", () => {
    it("shares a singleton within a scope and isolates it across scopes", () => {
      @singleton("SAA2923ScopedKey")
      class ScopedService {
        readonly marker = {};
      }

      const scopeA = Injectables.scoped();
      const scopeB = Injectables.scoped();

      class Consumer {
        @inject("SAA2923ScopedKey", Inject.scoped(scopeA))
        a!: ScopedService;

        @inject("SAA2923ScopedKey", Inject.scoped(scopeB))
        b!: ScopedService;
      }

      const first = new Consumer();
      const second = new Consumer();

      expect(first.a).toBeInstanceOf(ScopedService);
      expect(first.a).toBe(second.a);
      expect(first.b).toBe(second.b);
      expect(first.a).not.toBe(first.b);

      const root = Injectables.get<ScopedService>(
        Symbol.for("SAA2923ScopedKey")
      );
      expect(first.a).not.toBe(root);
      expect(first.b).not.toBe(root);
    });

    it("throws a clear error when neither an explicit nor ambient scope exists", () => {
      @singleton("SAA2923ScopedNoScopeKey")
      class NoScopeService {}

      class Consumer {
        @inject("SAA2923ScopedNoScopeKey", Inject.scoped())
        service!: NoScopeService;
      }

      expect(() => new Consumer().service).toThrow(
        /no scope was provided and no ambient scope is active/
      );
    });

    it("uses an ambient resolver and restores a deterministic error when cleared", () => {
      @singleton("SAA2923ScopedAmbientKey")
      class AmbientService {
        readonly marker = {};
      }

      const ambient = Injectables.scoped();
      Injectables.setScopeResolver(() => ambient);

      class AmbientConsumer {
        @inject("SAA2923ScopedAmbientKey", Inject.scoped())
        service!: AmbientService;
      }

      const first = new AmbientConsumer();
      const second = new AmbientConsumer();
      expect(first.service).toBeInstanceOf(AmbientService);
      expect(first.service).toBe(second.service);

      const explicit = Injectables.scoped();
      class MixedConsumer {
        @inject("SAA2923ScopedAmbientKey", Inject.scoped(explicit))
        explicit!: AmbientService;

        @inject("SAA2923ScopedAmbientKey", Inject.scoped())
        ambient!: AmbientService;
      }

      const mixed = new MixedConsumer();
      expect(mixed.explicit).toBeInstanceOf(AmbientService);
      expect(mixed.ambient).toBe(first.service);
      expect(mixed.explicit).not.toBe(mixed.ambient);

      Injectables.setScopeResolver(undefined);
      class ClearedConsumer {
        @inject("SAA2923ScopedAmbientKey", Inject.scoped())
        service!: AmbientService;
      }
      expect(() => new ClearedConsumer().service).toThrow(
        /no scope was provided and no ambient scope is active/
      );
    });
  });

  describe("Injectables facade", () => {
    it("resolve() honors policies and applies the transformer with the owner", () => {
      class ResolveTarget {
        readonly marker = {};
      }
      Injectables.register(ResolveTarget, Symbol.for("SAA2923FacadeResolve"), {
        singleton: true,
      });

      const KEY = Symbol.for("SAA2923FacadeResolve");

      const sharedA = Injectables.resolve<ResolveTarget>(
        KEY,
        Inject.singleton()
      );
      const sharedB = Injectables.resolve<ResolveTarget>(
        KEY,
        Inject.singleton()
      );
      expect(sharedA).toBeInstanceOf(ResolveTarget);
      expect(sharedA).toBe(sharedB);

      const freshA = Injectables.resolve<ResolveTarget>(KEY, Inject.fresh());
      const freshB = Injectables.resolve<ResolveTarget>(KEY, Inject.fresh());
      expect(freshA).toBeInstanceOf(ResolveTarget);
      expect(freshB).toBeInstanceOf(ResolveTarget);
      expect(freshA).not.toBe(freshB);

      const owner = {};
      const transformed = Injectables.resolve<ResolveTarget>(
        KEY,
        Inject.singleton({
          transformer: (value, resolvedOwner) => ({ value, resolvedOwner }),
        }),
        owner
      ) as any;
      expect(transformed.value).toBeInstanceOf(ResolveTarget);
      expect(transformed.resolvedOwner).toBe(owner);
    });

    it("construct() builds a detached instance without touching the singleton cache", () => {
      class ConstructTarget {}
      Injectables.register(
        ConstructTarget,
        Symbol.for("SAA2923FacadeConstruct"),
        { singleton: true }
      );

      const KEY = Symbol.for("SAA2923FacadeConstruct");
      const cached = Injectables.get<ConstructTarget>(KEY);
      expect(cached).toBeInstanceOf(ConstructTarget);

      const detached = Injectables.construct<ConstructTarget>(KEY);
      expect(detached).toBeInstanceOf(ConstructTarget);
      expect(detached).not.toBe(cached);
      expect(Injectables.get<ConstructTarget>(KEY)).toBe(cached);
    });

    it("singleton() pins one shared instance for an onDemand registration", () => {
      class PinnedTarget {}
      Injectables.register(PinnedTarget, Symbol.for("SAA2923FacadeSingleton"), {
        singleton: false,
      });

      const KEY = Symbol.for("SAA2923FacadeSingleton");
      const first = Injectables.singleton<PinnedTarget>(KEY);
      const second = Injectables.singleton<PinnedTarget>(KEY);

      expect(first).toBeInstanceOf(PinnedTarget);
      expect(first).toBe(second);
    });

  });

  describe("category + config precedence", () => {
    it("applies the transformer when an explicit key is supplied", () => {
      @singleton("SAA2923PrecedenceKey")
      class PrecedenceService {}

      class Consumer {
        @inject("SAA2923PrecedenceKey", {
          transformer: (value: any) => ({ wrapped: true, value }),
        })
        service!: any;
      }

      const consumer = new Consumer();
      expect(consumer.service.wrapped).toBe(true);
      expect(consumer.service.value).toBeInstanceOf(PrecedenceService);
    });

    it("applies the transformer when an explicit constructor is supplied", () => {
      @singleton("SAA2923PrecedenceCtor")
      class PrecedenceCtor {}

      const transform = jest.fn((value: any) => value);

      class Consumer {
        @inject(PrecedenceCtor, { transformer: transform })
        service!: PrecedenceCtor;
      }

      const consumer = new Consumer();
      const resolved = consumer.service;
      expect(transform).toHaveBeenCalledTimes(1);
      expect(resolved).toBeInstanceOf(PrecedenceCtor);
    });

    it("applies a config object passed as the category", () => {
      @singleton("SAA2923ObjectCategory")
      class ObjectCategory {}

      class Consumer {
        @inject({ transformer: (value: any) => ({ wrapped: value }) })
        service!: ObjectCategory;
      }

      const consumer = new Consumer();
      expect(consumer.service.wrapped).toBeInstanceOf(ObjectCategory);
    });
  });
});
