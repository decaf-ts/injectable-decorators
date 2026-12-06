import { InjectableDef, InjectableOptions } from "./types";
import { InjectablesKeys } from "./constants";
import { getInjectKey } from "./utils";

/**
 * @description Type representing either a class constructor or an instance.
 * @summary Defines an Injectable type that can be either a class constructor or an instance of a class.
 * @template T The type of the injectable object
 * @typedef {function(any): T | T} Injectable
 * @memberOf module:injectable-decorators
 */
export type Injectable<T> = { new (...args: any[]): T } | T;

/**
 * @description Type representing any key accepted when looking up an injectable.
 * @summary A lookup key may be the registered symbol, the registration name as a string, or the injectable class constructor itself.
 * @template T The type of the injectable object the key resolves to
 * @typedef {symbol | string | Constructor<T>} InjectableKey
 * @memberOf module:injectable-decorators
 */
export type InjectableKey<T = any> =
  | symbol
  | string
  | { new (...args: any[]): T };

/**
 * @description Contract for a registry that manages injectable objects.
 * @summary Interface for an injectable registry that provides methods for retrieving, registering, and building injectable objects.
 * @template T Type parameter used in the interface methods
 * @interface InjectablesRegistry
 * @memberOf module:injectable-decorators
 */
export interface InjectablesRegistry {
  /**
   * @description Fetches an injectable instance by its registered name.
   * @summary Retrieves an {@link Injectable} from the registry by name, optionally passing constructor arguments.
   * @template T Type of the injectable object to retrieve
   * @param {symbol} name The registered name of the injectable to retrieve
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {Injectable<T> | undefined} The injectable instance or undefined if not found
   * @memberOf module:injectable-decorators
   */
  get<T>(
    name: symbol | string | { new (...args: any[]): T },
    ...args: any[]
  ): T | undefined;

  /**
   * @description Adds a class or object to the injectable registry.
   * @summary Registers an injectable constructor or instance with the registry, making it available for injection.
   * @template T Type of the injectable object to register
   * @param {Injectable<T>} constructor The class constructor or object instance to register
   * @param options
   * @param {any[]} args Additional arguments for registration (category, singleton flag, etc.)
   * @return {void}
   * @memberOf module:injectable-decorators
   */
  register<T>(
    constructor: Injectable<T>,
    category: symbol | undefined,
    options: InjectableOptions<T>,
    ...args: any[]
  ): void;

  /**
   * @description Creates a new instance of an injectable class.
   * @summary Instantiates an injectable class using its constructor and the provided arguments.
   * @template T Type of the object to build
   * @param {symbol} name Object containing the name of the injectable to build
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   * @memberOf module:injectable-decorators
   */
  build<T>(name: symbol, ...args: any[]): T;

  /**
   * @description Creates a new instance without touching the instance cache.
   * @summary Resolves the supplied {@link InjectableKey} and constructs a detached instance using the registered constructor and post-build callback. The registry's cached instance (for example a singleton) is neither read nor overwritten.
   * @template T Type of the object to build
   * @param {InjectableKey<T>} name The key resolving the injectable to construct
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   * @memberOf module:injectable-decorators
   */
  construct<T>(name: InjectableKey<T>, ...args: any[]): T;

  /**
   * @description Resolves a shared instance independent of the registration lifecycle.
   * @summary Returns the registry singleton when the injectable is registered as a singleton, otherwise builds and pins a single instance for that key so repeated resolutions share it. The forced instance is kept out of the registration's normal cache entry.
   * @template T Type of the injectable object to retrieve
   * @param {InjectableKey<T>} name The key resolving the injectable
   * @param {any[]} args Constructor arguments to pass when the pinned instance is first created
   * @return {T} The shared instance
   * @memberOf module:injectable-decorators
   */
  singleton<T>(name: InjectableKey<T>, ...args: any[]): T;

  /**
   * @description Checks whether an injectable is registered.
   * @summary Resolves the supplied {@link InjectableKey} and reports whether a matching registration exists in the registry.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {boolean} True when a registration exists for the resolved key; otherwise false
   * @memberOf module:injectable-decorators
   */
  has<T>(name: InjectableKey<T>): boolean;

  /**
   * @description Returns the stored definition for an injectable.
   * @summary Resolves the supplied {@link InjectableKey} and exposes its registry entry, including the constructor, options, and any cached instance, without building or caching a new instance.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {InjectableDef<T> | undefined} The stored definition, or undefined when the key is not registered
   * @memberOf module:injectable-decorators
   */
  definition<T>(name: InjectableKey<T>): InjectableDef<T> | undefined;

  /**
   * @description Creates an independent copy of the registry.
   * @summary Instantiates a new registry of the same concrete class and copies every registration into it, clearing cached instances so the clone lazily builds its own. The source registry and its cached instances are left untouched.
   * @return {InjectablesRegistry} A new, independent registry carrying the same registrations
   * @memberOf module:injectable-decorators
   */
  clone(): InjectablesRegistry;

  /**
   * @description Creates a child registry scoped to the current registry.
   * @summary Returns a registry that reads registrations from this parent, supports local shadowing through {@link InjectablesRegistry.register}, and keeps an isolated instance cache so singletons are shared only within the new scope. The parent registry is never mutated.
   * @return {InjectablesRegistry} A child registry bound to this registry as its parent
   * @memberOf module:injectable-decorators
   */
  scoped(): InjectablesRegistry;
}

/**
 * @description Default implementation of the InjectablesRegistry interface.
 * @summary Holds the various {@link Injectable}s in a cache and provides methods to register, retrieve, and build them.
 * @template T Type parameter used in the class methods
 *
 * @class InjectableRegistryImp
 * @implements InjectablesRegistry
 *
 * @memberOf module:injectable-decorators
 *
 * @example
 * // Create a new registry
 * const registry = new InjectableRegistryImp();
 *
 * // Register a class
 * class MyService {
 *   doSomething() {
 *     return 'Hello World';
 *   }
 * }
 * registry.register(MyService, 'MyService', true);
 *
 * // Get the instance
 * const service = registry.get('MyService');
 * service.doSomething(); // 'Hello World'
 *
 * @mermaid
 * sequenceDiagram
 *   participant Client
 *   participant Registry
 *
 *   Client->>Registry: register(MyService)
 *   Registry->>Registry: Store in cache
 *
 *   Client->>Registry: get("MyService")
 *   alt Instance exists and is singleton
 *     Registry-->>Client: Return cached instance
 *   else No instance or not singleton
 *     Registry->>Registry: build(name)
 *     Registry-->>Client: Return new instance
 *   end
 */
export class InjectableRegistryImp implements InjectablesRegistry {
  private cache: Record<symbol, InjectableDef> = {};
  private forced: Record<symbol, any> = {};

  /**
   * @description Resolves an injectable key to its registration symbol.
   * @summary Normalizes a string name into its global symbol, reads the injectable metadata symbol from a class constructor when present, and passes symbols through unchanged.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key to resolve (symbol, registration name, or constructor)
   * @return {symbol | undefined} The resolved registration symbol, or undefined when it cannot be derived
   * @memberOf module:injectable-decorators
   */
  protected resolveKey<T>(name: InjectableKey<T>): symbol | undefined {
    if (typeof name === "string") return Symbol.for(name);
    if (typeof name !== "symbol") {
      const meta = Reflect.getMetadata(
        getInjectKey(InjectablesKeys.INJECTABLE),
        name
      );
      return (meta?.symbol as symbol) || Symbol.for(name.toString());
    }
    return name;
  }

  /**
   * @description Checks whether an injectable is registered in this registry.
   * @summary Resolves the supplied key and reports whether the current registry holds a matching definition.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {boolean} True when the resolved key is registered in this registry; otherwise false
   * @memberOf module:injectable-decorators
   */
  has<T>(name: InjectableKey<T>): boolean {
    const key = this.resolveKey(name);
    return !!key && key in this.cache;
  }

  /**
   * @description Returns the stored definition for an injectable.
   * @summary Resolves the supplied key and returns its registry entry, including the constructor, options, and any cached instance, without building or caching a new instance.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {InjectableDef<T> | undefined} The stored definition, or undefined when the key is not registered
   * @memberOf module:injectable-decorators
   */
  definition<T>(name: InjectableKey<T>): InjectableDef<T> | undefined {
    const key = this.resolveKey(name);
    return key ? (this.cache[key] as InjectableDef<T>) : undefined;
  }

  /**
   * @description Copies a definition into this registry without its cached instance.
   * @summary Stores the constructor and options of the supplied definition under the given symbol and resets the instance, so the receiving registry builds and caches its own instance lazily.
   * @template T Type of the injectable object held by the definition
   * @param {symbol} key The resolved registration symbol to write
   * @param {InjectableDef<T>} definition The definition to import
   * @return {void}
   * @memberOf module:injectable-decorators
   */
  protected importDefinition<T>(
    key: symbol,
    definition: InjectableDef<T>
  ): void {
    this.cache[key] = {
      instance: undefined,
      constructor: definition.constructor,
      options: definition.options,
    };
  }

  /**
   * @inheritDoc
   */
  get<T>(name: InjectableKey<T>, ...args: any[]): T | undefined {
    const resolved = this.resolveKey(name);
    if (!resolved) throw new Error(`Injectable ${String(name)} not found`);

    if (!(resolved in this.cache)) {
      return undefined;
    }
    const cache = this.cache[resolved];
    if (!cache.options.singleton && !cache.instance)
      return this.build<T>(resolved, ...args);
    return cache.instance || this.build<T>(resolved, ...args);
  }
  /**
   * @inheritDoc
   */
  register<T>(
    obj: Injectable<T>,
    category: symbol | undefined,
    options: InjectableOptions<T>,
    force: boolean = false
  ): void {
    const castObj: Record<string, any> = obj as Record<string, any>;

    const constructor = !castObj.name && castObj.constructor;
    if (typeof castObj !== "function" && !constructor)
      throw new Error(
        `Injectable registering failed. Missing Class name or constructor`
      );

    const name = category || Symbol.for((obj as any).toString());

    if (!this.cache[name] || force)
      this.cache[name] = {
        instance: options.singleton && constructor ? obj : undefined,
        constructor: !constructor ? obj : (obj as any).constructor,
        options: options,
      };
  }
  /**
   * @inheritDoc
   */
  build<T>(name: symbol, ...args: any[]): T {
    const { constructor, options } = this.cache[name];
    let instance: T;
    try {
      instance = new constructor(...args);
    } catch (e: unknown) {
      throw new Error(
        `failed to build ${name.toString()} with args ${args}: ${e}`,
        { cause: e }
      );
    }
    if (options.singleton) {
      this.cache[name].instance = instance;
    }
    if (options.callback) instance = options.callback(instance, ...args);
    return instance;
  }

  /**
   * @description Instantiates a definition without reading or writing the registry cache.
   * @summary Shared helper for the detached-instance policies. Builds the definition's constructor with the supplied arguments and applies the optional post-build callback, but never stores the result in the registry. Both {@link InjectableRegistryImp.construct} and {@link InjectableRegistryImp.singleton} build on it.
   * @template T Type of the instance to build
   * @param {InjectableDef<T>} definition The stored definition providing the constructor, options, and callback
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created and, when configured, post-processed instance
   * @throws {Error} When the constructor throws; the original error is attached as `cause`
   * @memberOf module:injectable-decorators
   */
  protected instantiate<T>(definition: InjectableDef<T>, args: any[]): T {
    let instance: T;
    try {
      instance = new definition.constructor(...args);
    } catch (e: unknown) {
      throw new Error(
        `failed to build ${definition.constructor.name} with args ${args}: ${e}`,
        { cause: e }
      );
    }
    if (definition.options.callback)
      instance = definition.options.callback(instance, ...args);
    return instance;
  }

  /**
   * @description Creates a new instance without touching the instance cache.
   * @summary Resolves the supplied key and builds a detached instance through {@link InjectableRegistryImp.instantiate}. The registry's cached instance (for example a singleton) is neither read nor overwritten, so `owner` and `access` resolutions always see a new object.
   * @template T Type of the object to build
   * @param {InjectableKey<T>} name The key resolving the injectable to construct
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   * @throws {Error} When the key is not registered in this registry
   */
  construct<T>(name: InjectableKey<T>, ...args: any[]): T {
    const key = this.resolveKey(name);
    if (!key || !(key in this.cache))
      throw new Error(`Injectable ${String(name)} not found`);
    return this.instantiate(this.cache[key], args);
  }

  /**
   * @description Resolves a shared instance independent of the registration lifecycle.
   * @summary Returns the registration singleton when it is declared as a singleton, otherwise builds one instance and pins it for that key so repeated resolutions share it. The pinned instance is kept out of the registration's normal cache entry.
   * @template T Type of the injectable object to retrieve
   * @param {InjectableKey<T>} name The key resolving the injectable
   * @param {any[]} args Constructor arguments to pass when the pinned instance is first created
   * @return {T} The shared instance
   * @throws {Error} When the key is not registered in this registry
   */
  singleton<T>(name: InjectableKey<T>, ...args: any[]): T {
    const key = this.resolveKey(name);
    if (!key || !(key in this.cache))
      throw new Error(`Injectable ${String(name)} not found`);

    const definition = this.cache[key];
    if (definition.options.singleton) return this.get<T>(key, ...args) as T;

    if (!(key in this.forced))
      this.forced[key] = this.instantiate(definition, args);
    return this.forced[key] as T;
  }

  /**
   * @description Allocates an empty registry of the same concrete type.
   * @summary Factory hook used by {@link InjectableRegistryImp.clone} to instantiate the destination registry; subclasses override it to preserve their own type and constructor arguments.
   * @return {this} A new empty instance of the concrete registry class
   * @memberOf module:injectable-decorators
   */
  protected createClone(): this {
    const Registry = this.constructor as new () => this;
    return new Registry();
  }

  /**
   * @description Creates an independent copy of the registry.
   * @summary Allocates a new registry of the same concrete class and imports every registration with a cleared instance cache, so the clone lazily builds its own singletons. The source registry and its cached instances are left untouched.
   * @return {this} A new, independent registry of the same concrete class
   * @example
   * class MyService {}
   * const source = new InjectableRegistryImp();
   * source.register(MyService, Symbol.for("MyService"), {
   *   singleton: true,
   *   callback: (instance) => instance,
   * });
   * const sourceInstance = source.get(Symbol.for("MyService"));
   *
   * const clone = source.clone();
   * clone.get(Symbol.for("MyService")); // a separate singleton instance
   * source.get(Symbol.for("MyService")) === sourceInstance; // true, source is untouched
   * @memberOf module:injectable-decorators
   */
  clone(): this {
    const next = this.createClone();
    const target = next as unknown as InjectableRegistryImp;
    for (const key of Reflect.ownKeys(this.cache) as symbol[]) {
      const entry = this.cache[key];
      if (entry) target.importDefinition(key, entry);
    }
    return next;
  }

  /**
   * @description Creates a child registry scoped to this registry.
   * @summary Wraps this registry as the parent of a new {@link ScopedInjectablesRegistry}, which reads parent registrations, allows local shadowing, and caches instances in isolation. This registry is not mutated.
   * @return {InjectablesRegistry} A child registry whose parent is this registry
   * @memberOf module:injectable-decorators
   */
  scoped(): InjectablesRegistry {
    return new ScopedInjectablesRegistry(this);
  }
}

/**
 * @description Registry that overlays a parent registry with local registrations and an isolated cache.
 * @summary A child {@link InjectablesRegistry} that reads definitions from a parent, lets local registrations shadow parent ones, and keeps its own instance cache. Singletons are shared only within the scope and never with the parent registry.
 * @param {InjectablesRegistry} parent The parent registry read for keys that are not registered locally
 * @class ScopedInjectablesRegistry
 * @extends InjectableRegistryImp
 *
 * @example
 * class MyService {}
 * const root = new InjectableRegistryImp();
 * root.register(MyService, Symbol.for("MyService"), {
 *   singleton: true,
 *   callback: (instance) => instance,
 * });
 *
 * const scope = root.scoped();
 * const scopedInstance = scope.get(Symbol.for("MyService")); // cached in the scope
 * root.get(Symbol.for("MyService")) !== scopedInstance; // separate singleton in the parent
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Client
 *   participant Scope as ScopedInjectablesRegistry
 *   participant Parent as InjectablesRegistry
 *
 *   Client->>Scope: get(key)
 *   activate Scope
 *   Scope->>Scope: materialize(key)
 *   alt key not registered locally
 *     Scope->>Parent: definition(key)
 *     Parent-->>Scope: definition
 *     Scope->>Scope: importDefinition(key), clears instance
 *   end
 *   Scope->>Scope: build and cache instance
 *   Scope-->>Client: scoped instance
 *   deactivate Scope
 * @memberOf module:injectable-decorators
 */
export class ScopedInjectablesRegistry extends InjectableRegistryImp {
  constructor(private readonly parent: InjectablesRegistry) {
    super();
  }

  /**
   * @description Allocates an empty scoped registry bound to the same parent.
   * @summary Overrides the clone factory so copies of a scoped registry keep reading the same parent registry.
   * @return {this} A new empty scoped registry sharing this registry's parent
   */
  protected override createClone(): this {
    return new ScopedInjectablesRegistry(this.parent) as this;
  }

  /**
   * @description Checks whether an injectable is available in the scope or its parent.
   * @summary Resolves the supplied key and reports true when it is registered either locally or in the parent registry.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {boolean} True when the key is registered locally or in the parent registry; otherwise false
   */
  override has<T>(name: InjectableKey<T>): boolean {
    return super.has(name) || this.parent.has(name);
  }

  /**
   * @description Returns the definition for an injectable from the scope or its parent.
   * @summary Resolves the supplied key and returns the local definition when present, falling back to the parent registry's definition.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {InjectableDef<T> | undefined} The local or parent definition, or undefined when neither registry holds it
   */
  override definition<T>(
    name: InjectableKey<T>
  ): InjectableDef<T> | undefined {
    return super.definition(name) || this.parent.definition(name);
  }

  /**
   * @description Ensures a parent definition is available in the local cache.
   * @summary Resolves the supplied key and, when it is not registered locally, imports the parent definition without its cached instance so the scope can build and cache its own.
   * @template T Type of the injectable object referenced by the key
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @return {symbol | undefined} The resolved registration symbol, or undefined when it cannot be derived
   */
  private materialize<T>(name: InjectableKey<T>): symbol | undefined {
    const key = this.resolveKey(name);
    if (!key) return undefined;
    if (!super.has(key)) {
      const definition = this.parent.definition(key);
      if (definition) this.importDefinition(key, definition);
    }
    return key;
  }

  /**
   * @description Fetches an injectable instance from the scope, falling back to the parent.
   * @summary Materializes the key from the parent when needed, then resolves and caches the instance locally so scoped singletons stay isolated. Keys still unknown locally are delegated to the parent registry.
   * @template T Type of the injectable object to retrieve
   * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor)
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T | undefined} The scoped instance, or undefined when the key is not registered anywhere
   * @throws {Error} When the supplied key cannot be resolved to a symbol
   */
  override get<T>(name: InjectableKey<T>, ...args: any[]): T | undefined {
    const key = this.materialize(name);
    if (!key) throw new Error(`Injectable ${String(name)} not found`);
    if (super.has(key)) return super.get<T>(key, ...args);
    return this.parent.get<T>(name, ...args);
  }

  /**
   * @description Builds an injectable using the scope's definition, importing from the parent when needed.
   * @summary Copies the parent definition into the local cache when the key is not registered locally, then constructs and caches the instance within the scope.
   * @template T Type of the object to build
   * @param {symbol} name The resolved registration symbol of the injectable to build
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   * @throws {Error} When neither the scope nor the parent registry has a definition for the key
   */
  override build<T>(name: symbol, ...args: any[]): T {
    if (!super.has(name)) {
      const definition = this.parent.definition(name);
      if (!definition)
        throw new Error(`Injectable ${name.toString()} not found`);
      this.importDefinition(name, definition);
    }
    return super.build<T>(name, ...args);
  }

  /**
   * @description Constructs a detached instance from the scope, importing the parent definition when needed.
   * @summary Materializes the key from the parent registry when it is not registered locally, then constructs a fresh instance without reading or writing the scope's instance cache.
   * @template T Type of the object to build
   * @param {InjectableKey<T>} name The key resolving the injectable to construct
   * @param {any[]} args Constructor arguments to pass when instantiating the injectable
   * @return {T} The newly created instance
   */
  override construct<T>(name: InjectableKey<T>, ...args: any[]): T {
    const key = this.materialize(name);
    if (!key) throw new Error(`Injectable ${String(name)} not found`);
    return super.construct<T>(key, ...args);
  }

  /**
   * @description Resolves a shared instance pinned to this scope.
   * @summary Materializes the key from the parent registry when it is not registered locally, then returns the scope's shared instance, pinning a non-singleton registration inside the scope only.
   * @template T Type of the injectable object to retrieve
   * @param {InjectableKey<T>} name The key resolving the injectable
   * @param {any[]} args Constructor arguments to pass when the pinned instance is first created
   * @return {T} The shared scope instance
   */
  override singleton<T>(name: InjectableKey<T>, ...args: any[]): T {
    const key = this.materialize(name);
    if (!key) throw new Error(`Injectable ${String(name)} not found`);
    return super.singleton<T>(key, ...args);
  }
}
