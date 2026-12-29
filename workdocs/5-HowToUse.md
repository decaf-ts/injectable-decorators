# How to Use

This guide provides examples of the main features of `@decaf-ts/injectable-decorators`.

> Decorator examples require TypeScript `experimentalDecorators` and `emitDecoratorMetadata`, plus `import "reflect-metadata";` in your entry point.

## Runtime behavior and metadata access

Importing `@decaf-ts/injectable-decorators` has deliberate, declared side
effects: `src/overrides.ts` installs the `Metadata.injectables` and
`Metadata.injected` statics and the entry point registers the package version
with `Metadata.registerLibrary(PACKAGE_NAME, VERSION)`. There is no explicit
install or uninstall step:

```typescript
import { Metadata } from "@decaf-ts/injectable-decorators";

// Installed on import; no installInjectableDecorators() call is needed.
const registrations = Metadata.injectables();
const serviceCategory = Metadata.injectables("MyService");
const injectedOptions = Metadata.injected(MyService);
const injectedProperties = Metadata.injected(MyService, "client");
```

`package.json#sideEffects` truthfully lists the root barrel and `overrides`
modules because they perform this import-time registration. The earlier SAA-5410
explicit-install design (`installInjectableDecorators()` /
`uninstallInjectableDecorators()`, `src/introspection.ts`, and
`src/extensions.ts`) was rejected and reverted; consumers read the `Metadata`
statics directly instead of calling an installer.

## Creating an Injectable Service

`@injectable()` marks a class as available for dependency injection. It replaces the class constructor with one that resolves the registry-managed instance:

```typescript
import { injectable } from "@decaf-ts/injectable-decorators";

@injectable()
class MyService {
  greet() {
    return "Hello from MyService!";
  }
}

const first = new MyService(); // first construction creates the singleton
const second = new MyService(); // returns the same registered instance
const same = first === second; // true
```

### Static Members on Injectables

`@injectable()` copies the original class's own static members onto the wrapper constructor, so static fields, methods, getters/setters, and symbols remain available on the decorated class:

```typescript
@injectable()
class Registry {
  static instances = 0;

  static currentCount() {
    return Registry.instances;
  }
}

Registry.instances; // 0
Registry.currentCount(); // 0
```

As with any decorated class, `this` inside a copied static method is the wrapper constructor. Static methods that use private static fields (`#field`) must reference the declaring class explicitly because the wrapper lacks the original class's private brand.

## Injecting a Service

`@inject()` injects a registered dependency into a class property. The dependency is resolved lazily the first time the property is read:

```typescript
import { inject, injectable } from "@decaf-ts/injectable-decorators";

@injectable()
class MyService {
  greet() {
    return "Hello from MyService!";
  }
}

class MyComponent {
  @inject()
  service!: MyService;

  doSomething() {
    return this.service.greet();
  }
}

const component = new MyComponent();
component.doSomething(); // "Hello from MyService!"
```

The accessor caches the resolved value per owning object by default. Two components of the same class receive the same singleton service instance.

## Singleton vs. On-Demand

By default injectables are singletons. Use `@onDemand()` when each registry lookup must build a new instance.

### Singleton (Default)

```typescript
import { injectable, singleton } from "@decaf-ts/injectable-decorators";

@injectable() // same as @singleton()
class MySingletonService {}

const a = new MySingletonService();
const b = new MySingletonService();
const shared = a === b; // true
```

### On-Demand

```typescript
import { onDemand, inject } from "@decaf-ts/injectable-decorators";

@onDemand()
class MyOnDemandService {
  readonly created = Date.now();
}

class ComponentA {
  @inject()
  service!: MyOnDemandService;
}

class ComponentB {
  @inject()
  service!: MyOnDemandService;
}

const a = new ComponentA();
const b = new ComponentB();
const firstForA = a.service; // resolved on first read
const firstForB = b.service; // different instance for the second owner
const perOwnerCached = a.service === firstForA; // true
```

Each owning instance caches its resolved dependency once. For a new instance on every access, use `Inject.fresh()` (see below).

## Injecting with a Category

Use a string or class category when type names may be minified or when you want to bind an implementation to an interface token:

```typescript
import { injectable, inject } from "@decaf-ts/injectable-decorators";

const IMyService = "IMyService";

@injectable(IMyService)
class MyServiceImpl {
  value = 42;
}

class MyOtherComponent {
  @inject(IMyService)
  service!: MyServiceImpl;
}
```

Registration with the string `"IMyService"` stores the entry under `Symbol.for("IMyService")`; `@inject("IMyService")`, `Injectables.get("IMyService")`, `Injectables.get(Symbol.for("IMyService"))`, and `Injectables.get(MyServiceImpl)` all resolve it.

## Constructor Args and Transformers

`@inject` accepts an options object with `args` and `transformer`:

```typescript
import { inject } from "@decaf-ts/injectable-decorators";

class Controller {
  @inject({ args: ["a", "b"] })
  service!: MyOnDemandService;

  @inject({
    transformer: (value) => ({ value, tag: "wrapped" }),
  })
  wrapped!: MyService;
}
```

The `transformer` receives `(resolvedInstance, owner)` and runs once per resolution (so once per owner for cached policies, and on every read for `access`/`scoped`).

## Resolution Policies

Use the `Inject` helpers instead of spelling out `resolution`/`scope` manually:

```typescript
import {
  Inject,
  Injectables,
  inject,
  onDemand,
  singleton,
} from "@decaf-ts/injectable-decorators";

@singleton("UploadSession")
class UploadSession {}

@onDemand("UploadBuffer")
class UploadBuffer {
  constructor(readonly draft = "draft") {}
}

@singleton("UploadCache")
class UploadCache {}

class Uploader {
  // inherit (default): follow the registration lifecycle
  @inject("UploadSession")
  session!: UploadSession;

  // one detached instance per Uploader owner
  @inject("UploadSession", Inject.perOwner())
  ownSession!: UploadSession;

  // a fresh detached instance on every read
  @inject("UploadBuffer", Inject.fresh({ args: ["draft"] }))
  buffer!: UploadBuffer;

  // share one instance even for an on-demand registration
  @inject("UploadBuffer", Inject.singleton())
  sharedBuffer!: UploadBuffer;

  // resolve from an explicit scope registry
  @inject("UploadCache", Inject.scoped(Injectables.scoped()))
  cache!: UploadCache;
}
```

For ambient scopes, install a resolver with `Injectables.setScopeResolver(() => currentScope)`; pass `Inject.scoped()` without an argument. Scoped resolution throws when neither an explicit nor an ambient scope exists.

## Registry Usage Directly

```typescript
import {
  InjectableRegistryImp,
  Injectables,
  injectable,
} from "@decaf-ts/injectable-decorators";

@injectable("RequestState")
class RequestState {
  constructor(
    readonly user: string,
    readonly role: string
  ) {}
}

const existing = Injectables.get(RequestState); // shared registered instance
const built = Injectables.build(Symbol.for("RequestState"), "ana", "admin");
const detached = Injectables.construct(RequestState, "bob", "reader");

const clone = Injectables.clone(); // same registrations, fresh instance cache
const scope = Injectables.scoped(); // child registry, isolated instance cache

Injectables.setRegistry(new InjectableRegistryImp()); // replace registry
Injectables.reset(); // wipe all registrations
```

- `Injectables.build(symbol, ...args)` builds using the registered symbol. For a singleton registration it also updates the cached instance.
- `Injectables.construct(key, ...args)` builds a detached instance without reading or touching the cached instance.
- `Injectables.resolve(key, options, owner)` applies a resolution policy and transformer outside property injection.
- `Injectables.clone()`/`Injectables.scoped()` are useful for test isolation or request-scoped caches.

## Inject into Models

`@inject()` works on `Model` subclasses. Keep the model constructor forwarding `arg` to `super(arg)`:

```typescript
import { Model, ModelArg, model, required } from "@decaf-ts/decorator-validation";
import { inject, injectable } from "@decaf-ts/injectable-decorators";

@injectable()
class ApiClient {}

@model()
class UserModel extends Model {
  @required()
  name!: string;

  @inject()
  client!: ApiClient;

  constructor(arg?: ModelArg<UserModel>) {
    super(arg);
  }
}
```

If the class is not decorated with `@model()`, call `Model.fromObject(this, arg)` or `Model.fromModel(this, arg)` in the constructor instead.

## FAQ / Known Issues

- **`@injectable({ singleton: false })` still behaves like a singleton**: the single options-object overload currently merges defaults with `Object.assign(category, DefaultInjectablesConfig)` (`src/decorators.ts:36`), which overwrites `singleton: false`. Use `@onDemand()` or the two-argument form `@injectable("Key", { singleton: false })` until the source is fixed.
- **`Injectables.selectiveReset(...)` clears everything**: the cache is symbol-keyed and `selectiveReset` iterates it with `Object.entries` (`src/Injectables.ts:199-207`). Prefer `Injectables.reset()`, `Injectables.scoped()`, or a cloned registry for isolation until the source is fixed.
- **When is the instance created?** Lazily: only when the injected property is first read (or when `Injectables.get` is called). `new MyComponent()` alone does not construct injected dependencies.
- **Why is my new instance shared across components?** `@injectable()` defaults to singleton and the property accessor caches per owner. Use `@onDemand()` for per-owner instances or `Inject.fresh()` for a fresh instance on every read.
- **`Injectables.reset()` and test isolation**: `reset()` replaces the registry, so decorator-registered entries from modules loaded earlier are gone. Define/re-import decorated classes after reset, or reset before loading your module under test.
- **Custom registry**: implement `InjectablesRegistry` and install it with `Injectables.setRegistry(...)`. `InjectableRegistryImp` is the default implementation.
- **Bundlers dropping registrations**: importing the package installs `Metadata.injectables`/`Metadata.injected` (the root entry and `overrides` module are listed in `package.json#sideEffects`), but `@injectable`/`@inject` registrations still happen when decorated classes are defined. Keep decorated classes reachable from your entrypoint so the class definitions and their decorators are not tree-shaken away.
- **`@inject()` fields read as `undefined` with `useDefineForClassFields: true`**: TypeScript class fields then create own properties that shadow the prototype getter installed by `@inject()`. Set `"useDefineForClassFields": false` (as the decaf-ts packages do), or declare injected fields with `declare` so no field initializer is emitted.
