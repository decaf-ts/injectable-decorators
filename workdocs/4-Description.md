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
