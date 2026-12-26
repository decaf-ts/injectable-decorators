import "reflect-metadata";
import { it } from "@decaf-ts/for-testing";
import { Metadata } from "@decaf-ts/decoration";
import {
  Injectables,
  inject,
  injectable,
  injected,
  injectables,
  installInjectableDecorators,
  onDemand,
  PACKAGE_NAME,
  uninstallInjectableDecorators,
  VERSION,
} from "../../src";

const metadata = Metadata as any;

class PlainModel {}

describe("injectable-decorators explicit install contract", () => {
  beforeEach(() => {
    uninstallInjectableDecorators();
    Injectables.reset();
  });

  afterAll(() => {
    uninstallInjectableDecorators();
  });

  it("reads injectable metadata through the free functions without install", () => {
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();
    expect(injectables()).toBeUndefined();
    expect(injected(PlainModel)).toBeUndefined();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBeUndefined();
  });

  it("installInjectableDecorators registers the library version idempotently and keeps it after uninstall", () => {
    const first = installInjectableDecorators();
    const second = installInjectableDecorators();
    expect(second).toBe(first);
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    uninstallInjectableDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);

    installInjectableDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
    uninstallInjectableDecorators();
    expect(Metadata.libraries()[PACKAGE_NAME]).toBe(VERSION);
  });

  it("installs Metadata statics idempotently and uninstalls them cleanly", () => {
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    const first = installInjectableDecorators();
    const second = installInjectableDecorators();

    expect(second).toBe(first);
    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);

    const keys = first.keys.map((key) => `${key.kind}:${key.target}.${key.key}`);
    expect(keys).toEqual(
      expect.arrayContaining([
        "static:Metadata.injectables",
        "static:Metadata.injected",
      ])
    );

    uninstallInjectableDecorators();

    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    installInjectableDecorators();

    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);
  });

  it("installs Metadata statics when @injectable() is applied, idempotently", () => {
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    @injectable("SAA5776DecoratedService")
    class FirstService {}

    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);

    const first = installInjectableDecorators();
    const second = installInjectableDecorators();
    expect(second).toBe(first);

    @injectable("SAA5776SecondService")
    class SecondService {}

    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);
    expect(new FirstService()).toBeInstanceOf(FirstService);
    expect(new SecondService()).toBeInstanceOf(SecondService);
  });

  it("installs Metadata statics when @inject() is applied, idempotently", () => {
    uninstallInjectableDecorators();
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    @injectable("SAA5776InjectedDependency")
    class InjectedDependency {}

    uninstallInjectableDecorators();
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    class Consumer {
      @inject("SAA5776InjectedDependency")
      dependency!: InjectedDependency;
    }

    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);

    const first = installInjectableDecorators();
    const second = installInjectableDecorators();
    expect(second).toBe(first);

    const consumer = new Consumer();
    expect(consumer.dependency).toBeInstanceOf(InjectedDependency);
    expect(consumer.dependency).toBe(new InjectedDependency());
  });

  it("keeps Injectables behavior unchanged with and without explicit install", () => {
    class ManualService {}

    Injectables.register(ManualService, Symbol.for("SAA5776Manual"), {
      singleton: true,
    });
    expect(Injectables.get(Symbol.for("SAA5776Manual"))).toBeInstanceOf(
      ManualService
    );

    @onDemand("SAA5776OnDemand")
    class OnDemandService {}

    class Consumer {
      @inject("SAA5776OnDemand")
      service!: OnDemandService;
    }

    const beforeUninstall = new Consumer();
    const firstBefore = beforeUninstall.service;

    uninstallInjectableDecorators();
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    const afterUninstall = new Consumer();
    const firstAfter = afterUninstall.service;

    expect(firstBefore).toBeInstanceOf(OnDemandService);
    expect(firstAfter).toBeInstanceOf(OnDemandService);
    expect(firstAfter).not.toBe(firstBefore);

    expect(Injectables.get(Symbol.for("SAA5776Manual"))).toBeInstanceOf(
      ManualService
    );

    installInjectableDecorators();

    const afterReinstall = new Consumer();
    expect(afterReinstall.service).toBeInstanceOf(OnDemandService);
    expect(afterReinstall.service).not.toBe(firstAfter);
    expect(metadata.injectables).toBe(injectables);
    expect(metadata.injected).toBe(injected);
  });

  it("reads injected and injectables metadata through the free functions without install", () => {
    uninstallInjectableDecorators();
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();

    const category = Symbol.for("SAA5776MetadataCategory");
    Metadata.set("injectable", category, { category });
    Metadata.set(PlainModel, "inject.dependency", {
      injectable: "SAA5776MetadataDependency",
    });

    expect(injectables(category)).toEqual({ category });
    expect(injectables()).toEqual(
      expect.objectContaining({ [category as any]: { category } })
    );
    expect(injected(PlainModel, "dependency" as any)).toEqual({
      injectable: "SAA5776MetadataDependency",
    });
    expect(injected(PlainModel)).toEqual(
      expect.objectContaining({
        dependency: { injectable: "SAA5776MetadataDependency" },
      })
    );
  });
});
