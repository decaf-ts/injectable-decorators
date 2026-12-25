import { DefaultInjectablesConfig, InjectablesKeys } from "./constants";
import { Injectables } from "./Injectables";
import type { InjectablesRegistry } from "./registry";
import { getInjectKey } from "./utils";
import { InjectableMetadata, InstanceCallback } from "./types";
import {
  Decoration,
  Metadata,
  prop,
  metadata,
  Constructor,
  inheritConstructorStatics,
} from "@decaf-ts/decoration";
import { ModelKeys } from "@decaf-ts/decorator-validation";
import { installInjectableDecorators } from "./extensions";

/**
 * @description Configuration options for the @injectable decorator.
 * @summary Controls lifecycle (singleton vs on-demand) and an optional instance transformation callback executed post-construction.
 * @template T The instance type affected by the callback when provided.
 * @property {boolean} singleton When true, a single instance is shared (singleton). When false, instances are created on demand.
 * @property {InstanceCallback<T>} [callback] Optional hook to transform the instance after it is constructed.
 * @typedef InjectableConfig
 * @memberOf module:injectable-decorators
 */
export type InjectableConfig = {
  singleton: boolean;
  callback?: InstanceCallback<any>;
};

/**
 * @description Factory for the base injectable decorator that wraps a class constructor so instantiations resolve through {@link Injectables}.
 * @summary Returns an inner class decorator that records injectable metadata on both the original and wrapper constructors, delegates construction to `Injectables.get`, keeps `original.prototype` for `instanceof`, copies `original`'s static members along its constructor-prototype chain onto the wrapper as own statics via {@link inheritConstructorStatics} without linking the wrapper's constructor prototype chain, and registers `original` with the resolved configuration. The wrapper `name` is redefined with a non-writable, configurable descriptor matching the original class name.
 *
 * Static preservation notes:
 * - The wrapper `name` descriptor is `configurable: true` so subsequent metadata writes can redefine it without throwing.
 * - Copied static methods are the same function objects, so `this` at call time is the wrapper constructor, not the original class. Static reads and writes target the wrapper's copied own statics and are visible through the exported decorated class.
 * - Private static fields still require referencing the declaring class explicitly, because the wrapper lacks the original class's private brand and `this.#privateStatic` throws.
 * @param {string|Constructor|Partial<InjectableConfig>} [category] Optional category name, constructor, or configuration object used to derive the injection token and lifecycle.
 * @param {Partial<InjectableConfig>} [cfg] Optional configuration overriding the default singleton lifecycle and/or adding an instance callback.
 * @returns {function(any): any} A class decorator that wraps the target class constructor with injectable behaviour.
 * @function injectableBaseDecorator
 * @category Class Decorators
 * @memberOf module:injectable-decorators
 */
export function injectableBaseDecorator(
  category?: string | Constructor | Partial<InjectableConfig>,
  cfg?: Partial<InjectableConfig>
) {
  cfg =
    cfg ||
    (typeof category === "object"
      ? Object.assign(category as Record<any, any>, DefaultInjectablesConfig)
      : DefaultInjectablesConfig);
  category =
    typeof category === "object"
      ? undefined
      : typeof category === "string"
        ? category
        : typeof category === "function" && category.name
          ? category
          : undefined;
  return function injectableInnerDecorator(original: any) {
    installInjectableDecorators();
    const symbol = Symbol.for(category || original.toString());
    category = category || original.name;

    const meta: InjectableMetadata = {
      class: category as string,
      symbol: symbol,
    };

    Reflect.defineMetadata(
      getInjectKey(InjectablesKeys.INJECTABLE),
      meta,
      original
    );
    // the new constructor behaviour
    const newConstructor: any = function (...args: any[]) {
      return Injectables.get<any>(symbol, ...args);
    };

    // copy prototype so instanceof operator still works
    newConstructor.prototype = original.prototype;
    inheritConstructorStatics(newConstructor, original);
    // Sets the proper constructor name for type verification
    Object.defineProperty(newConstructor, "name", {
      writable: false,
      enumerable: true,
      configurable: true,
      value: original.prototype.constructor.name,
    });

    Reflect.defineMetadata(
      getInjectKey(InjectablesKeys.INJECTABLE),
      meta,
      newConstructor
    );
    metadata(ModelKeys.CONSTRUCTOR, original)(newConstructor);
    Injectables.register(original, symbol, cfg);
    // return new constructor (will override original)
    return newConstructor;
  };
}

/**
 * @description Decorator that marks a class as available for dependency injection.
 * @summary Defines a class as an injectable that can be retrieved from the registry.
 * When applied to a class, replaces its constructor with one that returns an instance.
 *
 * @return {function(any): any} A decorator function that transforms the class into an injectable.
 *
 * @function injectable
 */
export function injectable(): (original: any) => any;
/**
 * @description Decorator that marks a class as available for dependency injection.
 * @summary Defines a class as an injectable that can be retrieved from the registry.
 * When applied to a class, replaces its constructor with one that returns an instance.
 *
 * @param {string | Constructor} category Defaults to the class category. Useful when minification occurs and names are changed,
 * or when you want to upcast the object to a different type.
 *
 * @return {function(any): any} A decorator function that transforms the class into an injectable.
 *
 * @function injectable
 */
export function injectable(
  category: string | Constructor
): (original: any) => any;
/**
 * @description Decorator that marks a class as available for dependency injection.
 * @summary Defines a class as an injectable that can be retrieved from the registry.
 * When applied to a class, replaces its constructor with one that returns an instance.
 *
 * @param {Partial<InjectableConfig>} cfg=DefaultInjectableConfig Allows overriding the default singleton behavior and adding a callback function.
 *
 * @return {function(any): any} A decorator function that transforms the class into an injectable.
 *
 * @function injectable
 */
export function injectable(
  cfg: Partial<InjectableConfig>
): (original: any) => any;

/**
 * @description Decorator that marks a class as available for dependency injection.
 * @summary Defines a class as an injectable that can be retrieved from the registry.
 * When applied to a class, replaces its constructor with one that returns an instance.
 *
 * @param category Defaults to the class category. Useful when minification occurs and names are changed,
 * or when you want to upcast the object to a different type.
 * @param {Partial<InjectableConfig>} cfg=DefaultInjectableConfig Allows overriding the default singleton behavior and adding a callback function.
 *
 * @return {function(any): any} A decorator function that transforms the class into an injectable.
 *
 * @function injectable
 */
export function injectable(
  category: string | Constructor,
  cfg: Partial<InjectableConfig>
): (original: any) => any;
/**
 * @description Decorator that marks a class as available for dependency injection.
 * @summary Defines a class as an injectable that can be retrieved from the registry.
 * When applied to a class, replaces its constructor with one that returns an instance.
 *
 * @param {string | Constructor} [category] Defaults to the class category. Useful when minification occurs and names are changed,
 * or when you want to upcast the object to a different type.
 * @param {Partial<InjectableConfig>} [cfg=DefaultInjectableConfig] Allows overriding the default singleton behavior and adding a callback function.
 *
 * @return {function(any): any} A decorator function that transforms the class into an injectable.
 *
 * @function injectable
 * @category Class Decorators
 *
 * @mermaid
 * sequenceDiagram
 *   participant Client
 *   participant Decorator
 *   participant Injectables
 *
 *   Client->>Decorator: @injectable()
 *   Decorator->>Decorator: Create new constructor
 *
 *   Note over Decorator: When new instance requested
 *   Decorator->>Injectables: get(category)
 *   alt Instance exists
 *     Injectables-->>Decorator: Return existing instance
 *   else No instance
 *     Decorator->>Injectables: register(original, category)
 *     Decorator->>Injectables: get(category)
 *     Injectables-->>Decorator: Return new instance
 *     opt Has callback
 *       Decorator->>Decorator: Call instanceCallback
 *     end
 *   end
 *   Decorator->>Decorator: Define metadata
 *   Decorator-->>Client: Return instance
 */
export function injectable(
  category?: string | Constructor | Partial<InjectableConfig>,
  cfg?: Partial<InjectableConfig>
) {
  installInjectableDecorators();
  return Decoration.for(InjectablesKeys.INJECTABLE)
    .define({ decorator: injectableBaseDecorator, args: [category, cfg] })
    .apply();
}

/**
 * @description Convenience decorator to register an injectable as a singleton.
 * @summary Wraps {@link injectable} forcing the singleton lifecycle so only one instance is created and reused.
 * @param {string|Constructor} [category] Optional explicit category/symbol source; defaults to the class.
 * @param {Omit<InjectableConfig, "singleton">} [cfg] Additional injectable configuration excluding the singleton flag.
 * @return {function(any): any} A class decorator that registers the target as a singleton injectable.
 * @function singleton
 * @category Class Decorators
 */
export function singleton(
  category?: string | Constructor,
  cfg?: Omit<InjectableConfig, "singleton">
) {
  return injectable(
    category as any,
    Object.assign({}, cfg || {}, { singleton: true })
  );
}

/**
 * @description Convenience decorator to register an injectable as on-demand (non-singleton).
 * @summary Wraps {@link injectable} forcing new instances to be created on every injection or retrieval.
 * @param {string|Constructor} [category] Optional explicit category/symbol source; defaults to the class.
 * @param {Omit<InjectableConfig, "singleton">} [cfg] Additional injectable configuration excluding the singleton flag.
 * @return {function(any): any} A class decorator that registers the target as a non-singleton injectable.
 * @function onDemand
 * @category Class Decorators
 */
export function onDemand(
  category?: string | Constructor,
  cfg?: Omit<InjectableConfig, "singleton">
) {
  return injectable(
    category as any,
    Object.assign({}, cfg || {}, { singleton: false })
  );
}
/**
 * @description Function type for transforming injectable instances before they're injected.
 * @summary Function which transforms a cached {@link injectable} instance before it's injected into a target object.
 *
 * @param {any} injectable The injectable instance to transform
 * @param {any} obj The object the injectable will be injected on
 * @return {any} The transformed injectable instance
 *
 * @typedef {Function} InstanceTransformer
 * @category Decorators
 * @memberOf module:injectable-decorators
 */
export type InstanceTransformer = (injectable: any, obj: any) => any;

/**
 * @description Supported injection resolution policies.
 * @summary Selects how the property accessor resolves its injectable. The policy is carried in {@link InjectOptions.resolution} and interpreted by `resolveWithPolicy`.
 * - `inherit` (default): defer to the registration lifecycle via `registry.get`; singletons are reused, non-singletons are rebuilt.
 * - `singleton`: always return one shared instance, pinning a non-singleton registration for reuse.
 * - `owner`: build a detached instance per owner and cache it on that owner.
 * - `access`: build a detached instance on every access; never cache on the owner.
 * - `scoped`: resolve from an explicit or ambient scope registry; never cache on the owner.
 * @typedef {("inherit"|"singleton"|"owner"|"access"|"scoped")} InjectionResolution
 * @memberOf module:injectable-decorators
 */
export type InjectionResolution =
  | "inherit"
  | "singleton"
  | "owner"
  | "access"
  | "scoped";

type ScopeResolver = () => InjectablesRegistry | undefined;

/**
 * @description Supplies the scope registry used by the `scoped` resolution policy.
 * @summary Either an {@link InjectablesRegistry} instance used directly, or a callback evaluated at resolution time that returns one (or undefined when no scope is active). When the `scoped` policy has neither an explicit provider nor an ambient resolver, resolution throws.
 * @typedef InjectScopeProvider
 * @memberOf module:injectable-decorators
 */
export type InjectScopeProvider = InjectablesRegistry | ScopeResolver;
/**
 * @description Options for the property-level `@inject` decorator and the {@link Inject} factories.
 * @summary Controls what is passed to the constructor, how the instance is transformed, and how it is resolved and cached. The `resolution`/`scope` pair selects the policy; the `transformer` runs once per resolution (and therefore on every access for the non-caching `access` and `scoped` policies).
 * @property {any[]} [args] Constructor arguments to use when an instance must be built.
 * @property {InstanceTransformer} [transformer] Optional function applied to the resolved instance before assignment, invoked per resolution.
 * @property {InjectionResolution} [resolution="inherit"] Resolution policy; defaults to the registration lifecycle when omitted.
 * @property {InjectScopeProvider} [scope] Scope registry or lazy scope provider. Used only by the `scoped` policy; it requires either this value or an active ambient scope.
 * @typedef InjectOptions
 * @memberOf module:injectable-decorators
 */
export type InjectOptions = {
  args?: any[];
  transformer?: InstanceTransformer;
  resolution?: InjectionResolution;
  scope?: InjectScopeProvider;
};

/**
 * @description Builds the property accessor that resolves and caches an injected dependency.
 * @summary Implements property-level injection. The effective configuration is `cfg` when supplied, otherwise the first argument when it is an options object, otherwise an empty object; a second-argument `cfg` therefore always takes precedence over options passed as the first argument. The accessor caches resolved values on the owner through a `WeakMap`, except for the non-caching `access` and `scoped` policies.
 * @param {symbol|string|Constructor|Partial<InjectOptions>} [category] Injectable key, or an options object when no `cfg` is given.
 * @param {Partial<InjectOptions>} [cfg] Explicit configuration; wins over an options object passed as `category`.
 * @return {function(any, any): void} The property decorator implementation.
 * @memberOf module:injectable-decorators
 */
export function injectBaseDecorator(
  category?: symbol | string | Constructor | Partial<InjectOptions>,
  cfg?: Partial<InjectOptions>
) {
  return function injectInnerDecorator(target: any, propertyKey?: any) {
    installInjectableDecorators();
    const config: InjectOptions = (
      cfg || (typeof category === "object" ? category : {})
    ) as InjectOptions;

    if (propertyKey) {
      prop()(target, propertyKey);
    }

    const definitionTarget =
      typeof target === "function" ? target.prototype : target;
    const lookupConstructor =
      typeof target === "function" ? target : target.constructor;

    const name: symbol | string | Constructor | undefined =
      (typeof category !== "object" &&
        (category as symbol | string | Constructor)) ||
      Metadata.type(lookupConstructor, propertyKey);

    if (!name) {
      throw new Error(
        `Could not determine injectable type for ${String(propertyKey)} on ${lookupConstructor?.name || "unknown"}`
      );
    }

    Reflect.defineMetadata(
      getInjectKey(InjectablesKeys.INJECT),
      {
        injectable: name,
      },
      target,
      propertyKey
    );

    const values = new WeakMap<any, any>();
    const perAccess =
      config.resolution === "access" || config.resolution === "scoped";

    Object.defineProperty(definitionTarget, propertyKey, {
      configurable: true,
      enumerable: true,
      get(this: any) {
        if (!perAccess && values.has(this)) return values.get(this);

        const obj = Injectables.resolve(name as any, config, this);
        if (typeof obj === "undefined") {
          throw new Error(
            `Could not get Injectable ${(name as any).toString()} to inject in ${this.constructor ? this.constructor.name : target.name}'s ${propertyKey}`
          );
        }

        if (!perAccess) values.set(this, obj);
        return obj;
      },
      set(this: any, value: any) {
        if (typeof value === "undefined") {
          values.delete(this);
          return;
        }
        values.set(this, value);
      },
    });
  };
}

/**
 * @description Property decorator that injects a dependency into a class property.
 * @summary Allows for the injection of an {@link injectable} decorated dependency into a class property.
 * The property must be typed for the requested dependency. Only concrete classes are supported; generics are not.
 *
 * @return {function(any, any): void} A property decorator function that sets up the dependency injection.
 *
 * @function inject
 */
export function inject(): (target: any, propertyKey: any) => void;
/**
 * @description Property decorator that injects a dependency into a class property.
 * @summary Allows for the injection of an {@link injectable} decorated dependency into a class property.
 * The property must be typed for the requested dependency. Only concrete classes are supported; generics are not.
 *
 * @param {string} category Defaults to the class name derived from the property type. Useful when minification occurs
 * and names are changed, or when you want to upcast the object to a different type.
 * @return {function(any, any): void} A property decorator function that sets up the dependency injection.
 *
 * @function inject
 */
export function inject(
  category: string | Constructor
): (target: any, propertyKey: any) => void;
/**
 * @description Property decorator that injects a dependency into a class property.
 * @summary Allows for the injection of an {@link injectable} decorated dependency into a class property.
 * The property must be typed for the requested dependency. Only concrete classes are supported; generics are not.
 *
 * @param {Partial<InjectOptions>} [cfg={}] Optional function to transform the injectable instance before it's injected, or arguments to pass the constructor when injecting onDemand
 * @return {function(any, any): void} A property decorator function that sets up the dependency injection.
 *
 * @function inject
 */
export function inject(
  cfg: Partial<InjectOptions>
): (target: any, propertyKey: any) => void;
/**
 * @description Property decorator that injects a dependency into a class property.
 * @summary Allows for the injection of an {@link injectable} decorated dependency into a class property.
 * The property must be typed for the requested dependency. Only concrete classes are supported; generics are not.
 *
 * @param {string} category Defaults to the class name derived from the property type. Useful when minification occurs
 * and names are changed, or when you want to upcast the object to a different type.
 * @param {Partial<InjectOptions>} cfg={} Optional function to transform the injectable instance before it's injected, or arguments to pass the constructor when injecting onDemand
 * @return {function(any, any): void} A property decorator function that sets up the dependency injection.
 *
 * @function inject
 */
export function inject(
  category: string | Constructor,
  cfg: Partial<InjectOptions>
): (target: any, propertyKey: any) => void;
/**
 * @description Property decorator that injects a dependency into a class property.
 * @summary Allows for the injection of an {@link injectable} decorated dependency into a class property.
 * The property must be typed for the requested dependency. Only concrete classes are supported; generics are not.
 *
 * Injected properties should be described like so:
 * <pre>
 *     class ClassName {
 *         ...
 *
 *         @inject()
 *         propertyName!: InjectableClass;
 *
 *         ...
 *     }
 * </pre>
 *
 * where InjectableClass is the class you want to inject.
 * Notice the use of '!:' to ensure the transpiler the property will be set outside the constructor but will always be defined.
 * For projects where minification occurs, you should use the category param to ensure the name is the same throughout.
 *
 * @param {string} [category] Defaults to the class name derived from the property type. Useful when minification occurs
 * and names are changed, or when you want to upcast the object to a different type.
 * @param {Partial<InjectOptions>} [cfg={}] Optional configuration: constructor `args`, an instance `transformer`, and the injection `resolution`/`scope` policy (see {@link InjectOptions}).
 * @return {function(any, any): void} A property decorator function that sets up the dependency injection.
 *
 * @function inject
 * @category Property Decorators
 *
 * @example
 * ```typescript
 * class Uploader {
 *   // use the registration lifecycle (default)
 *   @inject()
 *   private service!: UploadService;
 *
 *   // one detached, cached instance per Uploader
 *   @inject(Inject.perOwner())
 *   private session!: UploadSession;
 *
 *   // a fresh instance on every read
 *   @inject(Inject.fresh({ args: ["draft"] }))
 *   private buffer!: UploadBuffer;
 * }
 * ```
 *
 * @mermaid
 * sequenceDiagram
 *   participant Client
 *   participant Decorator
 *   participant Injectables
 *
 *   Client->>Decorator: @inject()
 *   Decorator->>Decorator: Get type from property
 *   Decorator->>Decorator: Define metadata
 *   Decorator->>Decorator: Define property getter
 *
 *   Note over Decorator: When property accessed
 *   Client->>Decorator: access property
 *   Decorator->>Decorator: Check if instance exists
 *   alt Instance exists in WeakMap
 *     Decorator-->>Client: Return cached instance
 *   else No instance
 *     Decorator->>Injectables: get(name)
 *     alt Injectable found
 *       Injectables-->>Decorator: Return injectable instance
 *       opt Has transformer
 *         Decorator->>Decorator: Call transformer
 *       end
 *       Decorator->>Decorator: Store in WeakMap
 *       Decorator-->>Client: Return instance
 *     else No injectable
 *       Decorator-->>Client: Throw error
 *     end
 *   end
 */
export function inject(
  category?: symbol | string | Constructor | Partial<InjectOptions>,
  cfg?: Partial<InjectOptions>
) {
  installInjectableDecorators();
  return Decoration.for(InjectablesKeys.INJECT)
    .define({ decorator: injectBaseDecorator, args: [category, cfg] })
    .apply();
}
