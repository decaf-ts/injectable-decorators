import {
  Injectable,
  InjectableRegistryImp,
  InjectablesRegistry,
} from "./registry";
import type { InjectableKey } from "./registry";
import type { InjectOptions } from "./decorators";
import { resolveWithPolicy, setAmbientScopeResolver } from "./policies";
import { InjectableOptions } from "./types";

/**
 * @description Central registry for managing injectable dependencies.
 * @summary Static class holding the access to the injectables functions. Provides methods for registering,
 * retrieving, and building injectable objects.
 * @template T Type of the injectable object
 *
 * @class Injectables
 *
 * @example
 * // Define an injectable class
 * @injectable()
 * class MyService {
 *   doSomething() {
 *     return 'Hello World';
 *   }
 * }
 *
 * // Inject the service into another class
 * class MyComponent {
 *   @inject()
 *   private service!: MyService;
 *
 *   useService() {
 *     return this.service.doSomething();
 *   }
 * }
 *
 * @mermaid
 * sequenceDiagram
 *   participant Client
 *   participant Injectables
 *   participant Registry
 *
 *   Client->>Injectables: register(MyService)
 *   Injectables->>Registry: register(MyService)
 *   Registry-->>Injectables: void
 *
 *   Client->>Injectables: get("MyService")
 *   Injectables->>Registry: get("MyService")
 *   Registry-->>Injectables: MyService instance
 *   Injectables-->>Client: MyService instance
 */
export class Injectables {
  /**
   * @description Holds the active registry implementation used by the Injectables facade.
   * @summary Internal static reference that can be swapped via setRegistry to customize how injectables are stored and retrieved.
   * @type {InjectablesRegistry | undefined}
   */
  private static actingInjectablesRegistry?: InjectablesRegistry = undefined;

  private constructor() {}

  /**
   * @description Fetches an injectable instance by its registered name.
   * @summary Retrieves the named {@link Injectable} from the registry. If the injectable is a singleton,
   * returns the existing instance. Otherwise, creates a new instance.
   * @template T Type of the injectable object to retrieve
   * @param {string} name The registered name of the injectable to retrieve
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {Injectable<T> | undefined} The injectable instance or undefined if not found
   */
  static get<T>(
    name: symbol | string | { new (...args: any[]): T },
    ...args: any[]
  ): T | undefined {
    return Injectables.getRegistry().get(name, ...args);
  }

  /**
   * @description Adds a class or object to the injectable registry.
   * @summary Registers an injectable constructor or instance with the registry, making it available for injection.
   * @template T Type of the injectable object to register
   * @param {Injectable<T>} constructor The class constructor or object instance to register
   * @param {any[]} args Additional arguments for registration (category, singleton flag, etc.)
   * @return {void}
   */
  static register<T>(constructor: Injectable<T>, ...args: any[]): void {
    return Injectables.getRegistry().register(
      constructor,
      ...(args as [symbol, InjectableOptions<T>])
    );
  }

  /**
   * @description Creates a new instance of an injectable class.
   * @summary Instantiates an injectable class using its constructor and the provided arguments.
   * @template T Type of the object to build
   * @param {symbol} name symbol referencing the injectable
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   */
  static build<T>(name: symbol, ...args: any[]): T {
    return Injectables.getRegistry().build(name, ...args);
  }

  /**
   * @description Creates a new instance without touching the instance cache.
   * @summary Delegates to the active registry's `construct`, building a detached instance from the registered constructor and the supplied arguments. The registry's cached instance (for example a singleton) is neither read nor overwritten. Backs the `owner` and `access` resolution policies.
   * @template T Type of the object to build
   * @param {InjectableKey<T>} name The key resolving the injectable to construct (symbol, registration name, or constructor)
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   * @throws {Error} When the key is not registered in the active registry
   */
  static construct<T>(name: InjectableKey<T>, ...args: any[]): T {
    return Injectables.getRegistry().construct(name, ...args);
  }

  /**
   * @description Resolves a shared instance independent of the registration lifecycle.
   * @summary Delegates to the active registry's `singleton`, returning the registration singleton when one exists or pinning a single instance for the key otherwise. Backs the `singleton` resolution policy.
   * @template T Type of the injectable object to retrieve
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @param {any[]} args Constructor arguments to pass when the pinned instance is first created
   * @return {T} The shared instance
   * @throws {Error} When the key is not registered in the active registry
   */
  static singleton<T>(name: InjectableKey<T>, ...args: any[]): T {
    return Injectables.getRegistry().singleton(name, ...args);
  }

  /**
   * @description Resolves an injectable according to a resolution policy.
   * @summary Applies `options.resolution` (default `inherit`) against the active registry through `resolveWithPolicy`, runs the optional transformer, and returns only the resolved value. This is the entry point used by the `@inject` property accessor and the {@link Inject} factories.
   * @template T Type of the resolved instance
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @param {InjectOptions} [options={}] Resolution policy, constructor args, scope, and transformer
   * @param {any} [owner] The object the injectable is being injected into; forwarded to the transformer
   * @return {T | undefined} The resolved instance, or undefined when resolution produced nothing
   * @throws {Error} When the `scoped` policy has neither an explicit nor an ambient scope
   */
  static resolve<T>(
    name: InjectableKey<T>,
    options: InjectOptions = {},
    owner?: any
  ): T | undefined {
    return resolveWithPolicy(Injectables.getRegistry(), name, options, owner)
      .value;
  }

  /**
   * @description Registers the ambient scope resolver used by scoped injection.
   * @summary Delegates to {@link setAmbientScopeResolver}, storing (or clearing) the callback that supplies the ambient scope when an injectable uses the `scoped` resolution policy without an explicit scope.
   * @param {function(): (InjectablesRegistry | undefined)} [resolver] Callback returning the current ambient scope registry, or undefined to use none. Omit or pass undefined to clear it.
   * @return {void}
   * @see setAmbientScopeResolver
   */
  static setScopeResolver(
    resolver?: () => InjectablesRegistry | undefined
  ): void {
    setAmbientScopeResolver(resolver);
  }

  /**
   * @description Replaces the current registry implementation.
   * @summary Sets a new {@link InjectablesRegistry} implementation, allowing for custom registry behavior.
   * @param {InjectablesRegistry} operationsRegistry The new implementation of Registry to use
   * @return {void}
   */
  static setRegistry(operationsRegistry: InjectablesRegistry): void {
    Injectables.actingInjectablesRegistry = operationsRegistry;
  }
  /**
   * @description Provides access to the current registry instance.
   * @summary Returns the current {@link InjectablesRegistry} or creates a default one if none exists.
   * @return {InjectablesRegistry} The current registry instance
   */
  private static getRegistry(): InjectablesRegistry {
    if (!Injectables.actingInjectablesRegistry)
      Injectables.actingInjectablesRegistry = new InjectableRegistryImp();
    return Injectables.actingInjectablesRegistry;
  }

  /**
   * @description Clears all registered injectables.
   * @summary Resets the registry to a clean state by creating a new empty registry instance.
   * @return {void}
   */
  static reset(): void {
    Injectables.setRegistry(new InjectableRegistryImp());
  }

  /**
   * @description Removes specific injectables from the registry based on a pattern.
   * @summary Selectively resets the registry by removing only the injectables whose names match the provided pattern.
   * @param {string | RegExp} match A string or regular expression pattern to match against injectable names
   * @return {void}
   */
  static selectiveReset(match: string | RegExp): void {
    const regexp = typeof match === "string" ? new RegExp(match) : match;
    (Injectables.actingInjectablesRegistry as any)["cache"] = Object.entries(
      (Injectables.actingInjectablesRegistry as any)["cache"]
    ).reduce((accum: Record<string, any>, [key, val]) => {
      if (!key.match(regexp)) accum[key] = val;
      return accum;
    }, {});
  }

  /**
   * @description Creates an independent copy of the active registry.
   * @summary Delegates to the current {@link InjectablesRegistry.clone}, returning a new registry that carries the same registrations with a cleared instance cache. The active registry and its cached instances are left untouched.
   * @return {InjectablesRegistry} A new registry independent of the active one
   * @example
   * const clone = Injectables.clone();
   * clone.register(MyService, Symbol.for("MyService"), {
   *   singleton: true,
   *   callback: (instance) => instance,
   * });
   * Injectables.get(Symbol.for("MyService")); // undefined, the clone registration is isolated
   */
  static clone(): InjectablesRegistry {
    return Injectables.getRegistry().clone();
  }

  /**
   * @description Creates a child registry scoped to the active registry.
   * @summary Delegates to the current {@link InjectablesRegistry.scoped}, returning a scope that reads the active registrations, supports local shadowing through {@link InjectablesRegistry.register}, and caches instances privately so singletons are shared only inside the scope.
   * @return {InjectablesRegistry} A child registry whose parent is the active registry
   * @example
   * const scope = Injectables.scoped();
   * const instance = scope.get(Symbol.for("MyService")); // cached only in the scope
   * Injectables.get(Symbol.for("MyService")); // the active registry keeps its own instance
   */
  static scoped(): InjectablesRegistry {
    return Injectables.getRegistry().scoped();
  }
}
