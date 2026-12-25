import "reflect-metadata";
import { it } from "@decaf-ts/for-testing";
import { model } from "@decaf-ts/decorator-validation";
import { Injectables, injectable, onDemand, singleton } from "../../src";

describe("injectable decorator static preservation", () => {
  beforeEach(() => {
    Injectables.reset();
  });

  it("preserves statics on @injectable(): primitives, symbols, accessors, methods, and descriptors", () => {
    const symbolKey = Symbol("injectable-static");
    class InjectableBase {
      static inherited = "base";
      static inheritedMethod() {
        return `base:${this.inherited}`;
      }
    }
    class InjectableSource extends InjectableBase {
      static count = 2;
      static label = "injectable";
      static enabled = true;
      static [symbolKey] = "injectable-symbol";
      static method() {
        return `${this.label}:${this.count}`;
      }
      static bump() {
        this.count += 1;
        return this.count;
      }
      static get doubled() {
        return this.count * 2;
      }
      static set doubled(value: number) {
        (this as any).assigned = value;
      }
    }
    Object.defineProperty(InjectableSource, "hidden", {
      value: 21,
      writable: false,
      enumerable: false,
      configurable: true,
    });
    const originalInjectable = InjectableSource;
    const Injected = injectable("SAA5555Injected")(
      InjectableSource
    ) as typeof InjectableSource;

    expect(Object.getPrototypeOf(Injected)).toBe(Function.prototype);
    expect(Object.getOwnPropertyDescriptor(Injected, "count")).toEqual({
      value: 2,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(Object.getOwnPropertyDescriptor(Injected, "label")?.value).toBe(
      "injectable"
    );
    expect(Object.getOwnPropertyDescriptor(Injected, "enabled")?.value).toBe(
      true
    );
    expect(Object.getOwnPropertyDescriptor(Injected, symbolKey)?.value).toBe(
      "injectable-symbol"
    );
    expect(Object.getOwnPropertyDescriptor(Injected, "hidden")).toEqual({
      value: 21,
      writable: false,
      enumerable: false,
      configurable: true,
    });

    const methodDescriptor = Object.getOwnPropertyDescriptor(
      Injected,
      "method"
    );
    expect(methodDescriptor?.value).toBe(InjectableSource.method);
    expect(methodDescriptor?.enumerable).toBe(false);
    expect(methodDescriptor?.writable).toBe(true);
    expect(methodDescriptor?.configurable).toBe(true);

    const accessorDescriptor = Object.getOwnPropertyDescriptor(
      Injected,
      "doubled"
    );
    expect(accessorDescriptor?.get).toBe(
      Object.getOwnPropertyDescriptor(InjectableSource, "doubled")?.get
    );
    expect(accessorDescriptor?.enumerable).toBe(false);
    expect(accessorDescriptor?.configurable).toBe(true);

    expect(Injected.method()).toBe("injectable:2");
    expect(Injected.doubled).toBe(4);
    Injected.doubled = 8;
    expect((Injected as any).assigned).toBe(8);
    expect((originalInjectable as any).assigned).toBeUndefined();

    expect(Injected.bump()).toBe(3);
    expect(Injected.count).toBe(3);
    expect(originalInjectable.count).toBe(2);

    expect(Injected.inherited).toBe("base");
    expect(
      Object.prototype.hasOwnProperty.call(Injected, "inherited")
    ).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(Injected, "inherited")?.value
    ).toBe("base");
    expect(Injected.inheritedMethod()).toBe("base:base");
    expect(
      Object.prototype.hasOwnProperty.call(Injected, "inheritedMethod")
    ).toBe(true);

    expect(Object.getOwnPropertyDescriptor(Injected, "name")).toEqual({
      value: "InjectableSource",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    const first = new Injected();
    const second = new Injected();
    expect(first).toBeInstanceOf(Injected);
    expect(first).toBeInstanceOf(originalInjectable);
    expect(first).toBe(second);
    expect(Injectables.get("SAA5555Injected")).toBe(first);
  });

  it("preserves statics on @singleton() and keeps singleton lifecycle", () => {
    const symbolKey = Symbol("singleton-static");
    class SingletonBase {
      static inherited = "base";
    }

    @singleton()
    class SingletonStatic extends SingletonBase {
      static count = 3;
      static [symbolKey] = "singleton-symbol";
      static get computed() {
        return this.count * 2;
      }
      static describe() {
        return `count:${this.count}`;
      }
      constructor(public readonly value?: number) {
        super();
      }
    }

    expect(SingletonStatic.count).toBe(3);
    expect(SingletonStatic[symbolKey]).toBe("singleton-symbol");
    expect(SingletonStatic.inherited).toBe("base");
    expect(SingletonStatic.computed).toBe(6);
    expect(SingletonStatic.describe()).toBe("count:3");
    expect(Object.getOwnPropertyDescriptor(SingletonStatic, "describe")).toEqual({
      value: SingletonStatic.describe,
      writable: true,
      enumerable: false,
      configurable: true,
    });
    expect(
      Object.getOwnPropertyDescriptor(SingletonStatic, symbolKey)?.value
    ).toBe("singleton-symbol");
    expect(Object.getOwnPropertyDescriptor(SingletonStatic, "name")).toEqual({
      value: "SingletonStatic",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    const first = new SingletonStatic(1);
    const second = new SingletonStatic(2);
    expect(first).toBeInstanceOf(SingletonStatic);
    expect(first).toBe(second);
    expect(first.value).toBe(1);
  });

  it("preserves statics on @onDemand() and keeps on-demand lifecycle", () => {
    const symbolKey = Symbol("on-demand-static");

    @onDemand()
    class OnDemandStatic {
      static label = "on-demand";
      static [symbolKey] = "on-demand-symbol";
      static method() {
        return this.label;
      }
      static bump() {
        this.label = "updated";
        return this.label;
      }
      constructor(public readonly value?: number) {}
    }

    expect(OnDemandStatic.label).toBe("on-demand");
    expect(OnDemandStatic[symbolKey]).toBe("on-demand-symbol");
    expect(OnDemandStatic.method()).toBe("on-demand");
    expect(
      Object.getOwnPropertyDescriptor(OnDemandStatic, "label")?.value
    ).toBe("on-demand");
    expect(
      Object.getOwnPropertyDescriptor(OnDemandStatic, symbolKey)
    ).toBeDefined();
    expect(Object.getOwnPropertyDescriptor(OnDemandStatic, "name")).toEqual({
      value: "OnDemandStatic",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    expect(OnDemandStatic.bump()).toBe("updated");
    expect(OnDemandStatic.label).toBe("updated");

    const first = new OnDemandStatic(1);
    const second = new OnDemandStatic(2);
    expect(first).toBeInstanceOf(OnDemandStatic);
    expect(first).not.toBe(second);
    expect(first.value).toBe(1);
    expect(second.value).toBe(2);
  });

  it("preserves statics when composing injectable()(model()(class))", () => {
    class ModelInnerSource {
      static z = 9;
      static q() {
        return 42;
      }
    }
    const originalModelInner = ModelInnerSource;
    const ModelInner = injectable()(
      model()(ModelInnerSource)
    ) as typeof ModelInnerSource;

    expect(ModelInner.z).toBe(9);
    expect(ModelInner.q()).toBe(42);
    expect(Object.getOwnPropertyDescriptor(ModelInner, "z")).toEqual({
      value: 9,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(Object.getOwnPropertyDescriptor(ModelInner, "q")).toBeDefined();
    expect(Object.getOwnPropertyDescriptor(ModelInner, "name")).toEqual({
      value: "ModelInnerSource",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    const instance = new ModelInner();
    expect(instance).toBeInstanceOf(ModelInner);
    expect(instance).toBeInstanceOf(originalModelInner);
  });

  it("preserves statics when composing model()(injectable()(class))", () => {
    class InjectableInnerSource {
      static z = 9;
      static q() {
        return 42;
      }
    }
    const originalInjectableInner = InjectableInnerSource;
    const InjectableInner = model()(
      injectable()(InjectableInnerSource)
    ) as typeof InjectableInnerSource;

    expect(InjectableInner.z).toBe(9);
    expect(InjectableInner.q()).toBe(42);
    expect(Object.getOwnPropertyDescriptor(InjectableInner, "z")).toEqual({
      value: 9,
      writable: true,
      enumerable: true,
      configurable: true,
    });
    expect(Object.getOwnPropertyDescriptor(InjectableInner, "q")).toBeDefined();
    expect(Object.getOwnPropertyDescriptor(InjectableInner, "name")).toEqual({
      value: "InjectableInnerSource",
      writable: false,
      enumerable: true,
      configurable: true,
    });

    const instance = new InjectableInner();
    expect(instance).toBeInstanceOf(InjectableInner);
    expect(instance).toBeInstanceOf(originalInjectableInner);
  });

  it("keeps the literal composed user repro: injectable()(model()(class C))", () => {
    const Composed = injectable()(
      model()(
        class LiteralComposed {
          static z = 9;
          static q() {
            return 42;
          }
        }
      )
    ) as any;

    expect(Composed.z).toBe(9);
    expect(Composed.q()).toBe(42);
    expect(Object.prototype.hasOwnProperty.call(Composed, "z")).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(Composed, "q")).toBe(true);
  });

  it("does not expose Reflect metadata owned by the original @injectable constructor", () => {
    class InjectableMetadataSource {
      static tokenTag = "static-token";
      static describe() {
        return `token:${this.tokenTag}`;
      }
    }
    const sourceProperties = [{ key: "agents", type: "harness-agents" }];
    Reflect.defineMetadata(
      "self:properties_metadata",
      sourceProperties,
      InjectableMetadataSource
    );
    Reflect.defineMetadata(
      "design:paramtypes",
      [String],
      InjectableMetadataSource
    );
    const Wrapped = injectable("SAA5656MetadataInjectable")(
      InjectableMetadataSource
    ) as typeof InjectableMetadataSource;

    expect(Object.getPrototypeOf(Wrapped)).toBe(Function.prototype);
    expect(
      Reflect.hasOwnMetadata("self:properties_metadata", Wrapped)
    ).toBe(false);
    expect(Reflect.hasMetadata("self:properties_metadata", Wrapped)).toBe(false);
    expect(
      Reflect.getMetadata("self:properties_metadata", Wrapped)
    ).toBeUndefined();
    expect(Reflect.hasOwnMetadata("design:paramtypes", Wrapped)).toBe(false);
    expect(Reflect.hasMetadata("design:paramtypes", Wrapped)).toBe(false);
    expect(Reflect.getMetadata("design:paramtypes", Wrapped)).toBeUndefined();

    expect(Wrapped.tokenTag).toBe("static-token");
    expect(Wrapped.describe()).toBe("token:static-token");
    expect(Object.prototype.hasOwnProperty.call(Wrapped, "tokenTag")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(Wrapped, "tokenTag")?.value).toBe(
      "static-token"
    );
    expect(
      Reflect.getMetadata(
        "self:properties_metadata",
        InjectableMetadataSource
      )
    ).toEqual(sourceProperties);
  });

  it("does not expose Reflect metadata through composed model/injectable wrappers", () => {
    class ComposedInjectableOverModelSource {
      static z = 9;
      static q() {
        return 42;
      }
    }
    class ComposedModelOverInjectableSource {
      static z = 9;
      static q() {
        return 42;
      }
    }
    const sourceProperties = [{ key: "agents", type: "harness-agents" }];
    Reflect.defineMetadata(
      "self:properties_metadata",
      sourceProperties,
      ComposedInjectableOverModelSource
    );
    Reflect.defineMetadata(
      "self:properties_metadata",
      sourceProperties,
      ComposedModelOverInjectableSource
    );

    const ModelFirst = model()(
      ComposedInjectableOverModelSource
    ) as typeof ComposedInjectableOverModelSource;
    const InjectableOverModel = injectable()(
      ModelFirst
    ) as typeof ComposedInjectableOverModelSource;
    const InjectableFirst = injectable()(
      ComposedModelOverInjectableSource
    ) as typeof ComposedModelOverInjectableSource;
    const ModelOverInjectable = model()(
      InjectableFirst
    ) as typeof ComposedModelOverInjectableSource;

    for (const Wrapped of [
      ModelFirst,
      InjectableOverModel,
      InjectableFirst,
      ModelOverInjectable,
    ]) {
      expect(Reflect.hasMetadata("self:properties_metadata", Wrapped)).toBe(
        false
      );
      expect(
        Reflect.getMetadata("self:properties_metadata", Wrapped)
      ).toBeUndefined();
      expect(Wrapped.z).toBe(9);
      expect(Wrapped.q()).toBe(42);
      expect(Object.prototype.hasOwnProperty.call(Wrapped, "z")).toBe(true);
    }
    expect(
      Reflect.getMetadata(
        "self:properties_metadata",
        ComposedInjectableOverModelSource
      )
    ).toEqual(sourceProperties);
    expect(
      Reflect.getMetadata(
        "self:properties_metadata",
        ComposedModelOverInjectableSource
      )
    ).toEqual(sourceProperties);
  });

  it("documents the private-static edge case for wrapper invocations", () => {
    class PrivateInjectableSource {
      static #secret = "private";
      static readSecret() {
        return this.#secret;
      }
      static readDeclaringSecret() {
        return PrivateInjectableSource.#secret;
      }
    }
    const Wrapped = injectable()(
      PrivateInjectableSource
    ) as typeof PrivateInjectableSource;

    expect(PrivateInjectableSource.readSecret()).toBe("private");
    expect(() => Wrapped.readSecret()).toThrow(TypeError);
    expect(Wrapped.readDeclaringSecret()).toBe("private");
  });

  it("audits methods relying on this === Original after wrapping", () => {
    class AuditInjectableSource {
      static identity() {
        return this;
      }
      static isOriginal() {
        return this === AuditInjectableSource;
      }
    }
    const Original = AuditInjectableSource;
    const Wrapped = injectable()(
      AuditInjectableSource
    ) as typeof AuditInjectableSource;

    expect(Original.identity()).toBe(Original);
    expect(Original.isOriginal()).toBe(true);
    expect(Wrapped.identity()).toBe(Wrapped);
    expect(Wrapped.identity()).not.toBe(Original);
    expect(Wrapped.isOriginal()).toBe(false);
  });
});
