![Banner](./workdocs/assets/decaf-logo.svg)
## Simple Injectables engine

A lightweight TypeScript dependency injection library that provides decorators for marking classes as injectable singletons and injecting dependencies into class properties. It features a centralized registry for managing dependencies, lazy loading of injected properties, and support for custom transformations of injected instances.

> Release docs refreshed on 2025-11-26. See [workdocs/reports/RELEASE_NOTES.md](./workdocs/reports/RELEASE_NOTES.md) for ticket summaries.

### Core Concepts

*   **`@injectable()`**: A class decorator that registers a class with the dependency injection system, making it available for injection.
*   **`@inject()`**: A property decorator that injects a registered dependency into a class property.
*   **`Injectables` Class**: A static class that acts as the central registry for managing injectable dependencies.
*   **Singleton vs. On-Demand**: Injectables can be configured to be singletons (one instance shared across the application) or on-demand (a new instance created each time it's injected).

![Licence](https://img.shields.io/github/license/decaf-ts/injectable-decorators.svg?style=plastic)
![GitHub language count](https://img.shields.io/github/languages/count/decaf-ts/injectable-decorators?style=plastic)
![GitHub top language](https://img.shields.io/github/languages/top/decaf-ts/injectable-decorators?style=plastic)

[![Build & Test](https://github.com/decaf-ts/injectable-decorators/actions/workflows/jest-coverage.yaml/badge.svg?event=pull_request)](https://github.com/decaf-ts/injectable-decorators/actions/workflows/jest-coverage.yaml)
[![CodeQL](https://github.com/decaf-ts/injectable-decorators/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/decaf-ts/injectable-decorators/actions/workflows/codeql-analysis.yml)[![Snyk Analysis](https://github.com/decaf-ts/injectable-decorators/actions/workflows/snyk-analysis.yaml/badge.svg)](https://github.com/decaf-ts/injectable-decorators/actions/workflows/snyk-analysis.yaml)
[![Release](https://github.com/decaf-ts/injectable-decorators/actions/workflows/release-on-merge-pr.yml/badge.svg?event=pull_request)](https://github.com/decaf-ts/injectable-decorators/actions/workflows/release-on-merge-pr.yml)

![Open Issues](https://img.shields.io/github/issues/decaf-ts/injectable-decorators.svg)
![Closed Issues](https://img.shields.io/github/issues-closed/decaf-ts/injectable-decorators.svg)
![Pull Requests](https://img.shields.io/github/issues-pr-closed/decaf-ts/injectable-decorators.svg)
![Maintained](https://img.shields.io/badge/Maintained%3F-yes-green.svg)

![Forks](https://img.shields.io/github/forks/decaf-ts/injectable-decorators.svg)
![Stars](https://img.shields.io/github/stars/decaf-ts/injectable-decorators.svg)
![Watchers](https://img.shields.io/github/watchers/decaf-ts/injectable-decorators.svg)

![Node Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Finjectable-decorators%2Fmaster%2Fpackage.json&label=Node&query=$.engines.node&colorB=blue)
![NPM Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Finjectable-decorators%2Fmaster%2Fpackage.json&label=NPM&query=$.engines.npm&colorB=purple)

Documentation available [here](https://decaf-ts.github.io/injectable-decorators/)

Minimal size: 35.4 KB kb gzipped


### Description

The `injectable-decorators` library is a standalone module that provides a lightweight and flexible dependency injection system for TypeScript applications. It is designed to simplify the management of dependencies between components through TypeScript decorators.

#### Core Components

1. **Injectables Registry (`Injectables` facade / `InjectableRegistryImp`)**
   - Central component that manages injectable registrations and cached instances.
   - Keys can be a symbol, a registration name string, or the injectable class constructor.
   - `Injectables` facade provides `get`, `register`, `build`, `construct`, `singleton`, `resolve`, `clone`, `scoped`, `selectiveReset`, `reset`, and `setRegistry`.
   - Registry instances (from `Injectables.clone()` / `Injectables.scoped()` or `InjectableRegistryImp`) also expose `has(key)` and `definition(key)`.
   - The registry implementation can be replaced with `Injectables.setRegistry(...)`.

2. **Decorators**
   - `@injectable()`: class decorator that registers a class and replaces its constructor so `new Class()` resolves the registry-managed instance. The wrapper keeps the original prototype for `instanceof`, copies the original class's static members (and those along its constructor-prototype chain) onto the wrapper via `inheritConstructorStatics` without linking the constructor prototype chain, and redefines `name` as a non-writable/configurable property.
     - Static fields, methods, getters/setters, symbols, and non-enumerable statics remain available on the decorated class. Inside copied static methods `this` is the wrapper constructor, and methods that touch private static fields (`#field`) must reference the declaring class explicitly.
     - Overloads: `@injectable()`, `@injectable(category)`, `@injectable(config)`, `@injectable(category, config)`.
     - Supports explicit category naming for minification safety and a post-construction `callback`.
   - `@singleton()`: convenience form forcing `{ singleton: true }`.
   - `@onDemand()`: convenience form forcing `{ singleton: false }`, so each registry lookup builds a new instance.
   - `@inject()`: property decorator that lazily resolves and injects a dependency.
     - Resolves the type from the property's emitted design type, or from an explicit category.
     - Supports constructor `args`, an instance `transformer`, and resolution policies (`inherit`, `singleton`, `owner`, `access`, `scoped`) via `Inject` helpers.
     - Implements lazy loading: the dependency is resolved on first property access.

3. **Resolution Policies (`Inject` helpers)**
   - `inherit` (default): defer to the registration lifecycle (`@singleton` reuses, `@onDemand` rebuilds).
   - `singleton`: always reuse one shared instance even for an on-demand registration.
   - `owner` (`Inject.perOwner()`): one detached instance cached per owning object.
   - `access` (`Inject.fresh()`): a fresh detached instance on every property read.
   - `scoped` (`Inject.scoped(scope?)`): resolve from an explicit or ambient `InjectablesRegistry` scope.

4. **Reflection Utilities**
   - Uses TypeScript's reflection metadata to determine property types.
   - `Injectables.setScopeResolver(...)` installs the ambient scope resolver used by `scoped` injection.
   - Importing the package entry point installs `Metadata.injectables(category?)` and `Metadata.injected(model, prop?)` through `src/overrides.ts` and registers the package version with `Metadata.registerLibrary(PACKAGE_NAME, VERSION)`.
   - `package.json#sideEffects` truthfully lists the root barrel and `overrides` modules that perform import-time registration. The SAA-5410 explicit-install architecture (`installInjectableDecorators`/`uninstallInjectableDecorators`, `src/introspection.ts`, and `src/extensions.ts`) was rejected and reverted; the import-time `Metadata` statics are the supported API.

#### Key Features

- **Singleton Management**: injectables default to singletons, sharing consistent state across the application.
- **Lazy Loading**: dependencies are instantiated when a property is first accessed.
- **Type Safety**: relies on TypeScript's design types and typed registries.
- **Minification Support**: explicit categories keep lookup keys stable when class names are mangled.
- **Custom Transformations**: `callback` (post-construction) and `transformer` (per resolution) hooks adapt instances.
- **Scoped Registries**: `Injectables.scoped()` creates a child registry with isolated instance caching and local shadowing; `Injectables.clone()` copies registrations without cached instances.
- **Static API Preservation**: decorated classes keep their static fields, methods, accessors, and symbols on the wrapper constructor.

#### Design Philosophy

The library follows a minimalist approach, focusing on essential dependency injection capabilities without unnecessary complexity:

- **Lightweight**: small footprint with minimal dependencies
- **Flexible**: adaptable to different application architectures
- **Intuitive**: simple API that follows natural TypeScript patterns
- **Non-intrusive**: minimal impact on existing code structure

Unlike more complex DI frameworks, it does not require extensive configuration. You decorate classes and properties, and the library handles instantiation and injection.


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


### Related

[![Readme Card](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=ts-workspace)](https://github.com/decaf-ts/ts-workspace)

### Social

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/decaf-ts/)




#### Languages

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![ShellScript](https://img.shields.io/badge/Shell_Script-121011?style=for-the-badge&logo=gnu-bash&logoColor=white)

## Getting help

If you have bug reports, questions or suggestions please [create a new issue](https://github.com/decaf-ts/ts-workspace/issues/new/choose).

## Contributing

I am grateful for any contributions made to this project. Please read [this](./workdocs/tutorials/Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/tutorials/Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is released under the [Mozilla Public License 2.0](./LICENSE.md).

By developers, for developers...
