import type {
  InjectOptions,
  InjectScopeProvider,
  InjectionResolution,
} from "./decorators";
import type { InjectableKey, InjectablesRegistry } from "./registry";

/**
 * @description Options accepted by the {@link Inject} resolution factories.
 * @summary A narrowed {@link InjectOptions} that omits the `resolution` and `scope` fields, because each factory fixes the resolution policy itself and only {@link Inject.scoped} accepts a scope. Use it to pass constructor arguments ({@link InjectOptions.args}) and an optional instance transformer ({@link InjectOptions.transformer}) alongside a shortcut policy.
 * @typedef InjectPolicyOptions
 * @memberOf module:injectable-decorators
 */
export type InjectPolicyOptions = Omit<InjectOptions, "resolution" | "scope">;

let ambientScopeResolver:
  | (() => InjectablesRegistry | undefined)
  | undefined = undefined;

/**
 * @description Registers the ambient scope resolver used by scoped injection.
 * @summary Stores (or clears) a callback that returns the ambient {@link InjectablesRegistry} scope. {@link resolveWithPolicy} invokes it at resolution time whenever an injectable uses `resolution: "scoped"` without an explicit `scope` provider. Passing `undefined` removes the resolver, after which scoped resolution requires an explicit scope.
 * @param {function(): (InjectablesRegistry | undefined)} [resolver] Callback returning the currently active scope registry, or undefined when none is active. Omit or pass undefined to clear it.
 * @return {void}
 * @memberOf module:injectable-decorators
 * @see setAmbientScopeResolver
 * @see Injectables.setScopeResolver
 * @example
 * // derive the scope from whatever ambient context the host application uses
 * setAmbientScopeResolver(() => RequestContext.current()?.registry);
 *
 * // later, remove the ambient resolver
 * setAmbientScopeResolver();
 */
export function setAmbientScopeResolver(
  resolver?: () => InjectablesRegistry | undefined
): void {
  ambientScopeResolver = resolver;
}

/**
 * @description Returns the currently active ambient scope registry.
 * @summary Invokes the resolver registered through {@link setAmbientScopeResolver} and returns its result. When no resolver is registered it returns `undefined`. Scoped injection uses this as the fallback scope.
 * @return {InjectablesRegistry | undefined} The ambient scope registry, or undefined when no resolver is set or it returns nothing.
 * @memberOf module:injectable-decorators
 * @see setAmbientScopeResolver
 */
export function getAmbientScope(): InjectablesRegistry | undefined {
  return ambientScopeResolver ? ambientScopeResolver() : undefined;
}

/**
 * @description Normalizes an {@link InjectScopeProvider} into a registry instance.
 * @summary Resolves the scope used by the `scoped` policy: an explicit registry is returned as-is, a provider function is invoked, and an omitted provider falls back to {@link getAmbientScope}.
 * @param {InjectScopeProvider} [scope] Explicit scope registry or a callback that returns one.
 * @return {InjectablesRegistry | undefined} The resolved scope registry, or undefined when none is available.
 * @memberOf module:injectable-decorators
 */
function resolveScope(
  scope?: InjectScopeProvider
): InjectablesRegistry | undefined {
  if (typeof scope === "undefined") return getAmbientScope();
  if (typeof scope === "function")
    return (scope as () => InjectablesRegistry | undefined)();
  return scope;
}

/**
 * @description Outcome of resolving an injectable through a resolution policy.
 * @summary Carries the resolved instance together with the caching decision the policy dictates. `value` is the resolved (and optionally transformed) instance, or undefined when resolution produced nothing; `cache` tells the property accessor whether the value may be stored for reuse on the owner.
 * @template T Type of the resolved instance.
 * @property {T | undefined} value The resolved, optionally transformed instance.
 * @property {boolean} cache True when the accessor may cache the value on the owner; false for `access` and `scoped` resolutions that must re-resolve on every access.
 * @typedef ResolutionResult
 * @memberOf module:injectable-decorators
 */
export type ResolutionResult<T> = {
  value: T | undefined;
  cache: boolean;
};

/**
 * @description Resolves an injectable according to a resolution policy.
 * @summary Applies the policy named by `options.resolution` (defaulting to `inherit`) against the supplied registry, then runs `options.transformer` on the result when one is provided. Returns both the value and whether the caller may cache it on the owner. `access` and `scoped` never cache; the remaining policies do. This is the single place where the injectable resolution policies are interpreted.
 * @template T Type of the resolved instance.
 * @param {InjectablesRegistry} registry The registry used to resolve the injectable. For `scoped` this is the ambient/base registry, while the actual lookup happens on the resolved scope.
 * @param {InjectableKey<T>} name The key resolving the injectable (symbol, registration name, or constructor).
 * @param {InjectOptions} [options={}] Resolution policy, constructor arguments, optional explicit scope, and optional transformer.
 * @param {any} [owner] The object the injectable is being injected into; forwarded to the transformer as its second argument.
 * @return {ResolutionResult<T>} The resolved value and the caching decision for the policy.
 * @throws {Error} When the `scoped` policy has neither an explicit nor an ambient scope, or when the resolution name is unknown.
 * @memberOf module:injectable-decorators
 * @see Inject
 * @example
 * const { value, cache } = resolveWithPolicy(
 *   Injectables.scope ?? registry,
 *   UploadSession,
 *   Inject.perOwner({ args: [id] }),
 *   this
 * );
 *
 * @mermaid
 * sequenceDiagram
 *   autonumber
 *   participant Caller
 *   participant Policy as resolveWithPolicy
 *   participant Registry
 *
 *   Caller->>Policy: resolveWithPolicy(registry, name, options, owner)
 *   Policy->>Policy: read options.resolution (default "inherit")
 *   alt inherit
 *     Policy->>Registry: get(name, ...args)
 *   else singleton
 *     Policy->>Registry: singleton(name, ...args)
 *   else owner / access
 *     Policy->>Registry: construct(name, ...args)
 *   else scoped
 *     Policy->>Policy: resolveScope(options.scope) ?? ambient scope
 *     Policy->>Registry: scope.get(name, ...args)
 *   end
 *   Registry-->>Policy: instance
 *   opt options.transformer
 *     Policy->>Policy: transform(instance, owner)
 *   end
 *   Policy-->>Caller: { value, cache }
 */
export function resolveWithPolicy<T>(
  registry: InjectablesRegistry,
  name: InjectableKey<T>,
  options: InjectOptions = {},
  owner?: any
): ResolutionResult<T> {
  const resolution: InjectionResolution = options.resolution || "inherit";
  const args = options.args || [];
  let value: T | undefined;
  let cache = true;

  switch (resolution) {
    case "inherit":
      value = registry.get<T>(name, ...args);
      break;
    case "singleton":
      value = registry.singleton<T>(name, ...args);
      break;
    case "owner":
      value = registry.construct<T>(name, ...args);
      break;
    case "access":
      value = registry.construct<T>(name, ...args);
      cache = false;
      break;
    case "scoped": {
      const scope = resolveScope(options.scope);
      if (!scope) {
        throw new Error(
          `Cannot resolve scoped injection for ${String(name)}: no scope was provided and no ambient scope is active`
        );
      }
      value = scope.get<T>(name, ...args);
      cache = false;
      break;
    }
    default:
      throw new Error(
        `Unknown injection resolution "${String(resolution)}" for ${String(name)}`
      );
  }

  if (typeof value !== "undefined" && options.transformer) {
    try {
      value = options.transformer(value, owner);
    } catch (e) {
      console.error(e);
    }
  }

  return { value, cache };
}

/**
 * @description Shortcut factories that build {@link InjectOptions} for a specific resolution policy.
 * @summary Each factory fixes the `resolution` field and forwards any remaining {@link InjectPolicyOptions} (constructor `args` and `transformer`). Use them with `@inject`, `@service`, or {@link Injectables.resolve} instead of spelling out the resolution string by hand.
 * @const Inject
 * @memberOf module:injectable-decorators
 * @example
 * ```typescript
 * class Uploader {
 *   @inject(Inject.fresh())
 *   private session!: UploadSession;
 *
 *   @inject(Inject.scoped(Injectables.scoped()))
 *   private cache!: UploadCache;
 * }
 * ```
 */
export const Inject = {
  /**
   * @description Resolves using the registration's own lifecycle.
   * @summary Sets `resolution: "inherit"`, delegating to `registry.get(name, ...args)`: singletons return the cached instance while non-singleton registrations build a new one. This is the default policy when no resolution is provided.
   * @param {InjectPolicyOptions} [options={}] Additional constructor args and optional transformer.
   * @return {InjectOptions} Options with `resolution: "inherit"`.
   * @memberOf module:injectable-decorators
   */
  inherit: (options: InjectPolicyOptions = {}): InjectOptions => ({
    ...options,
    resolution: "inherit",
  }),
  /**
   * @description Resolves a single shared instance regardless of the registration lifecycle.
   * @summary Sets `resolution: "singleton"`, delegating to `registry.singleton(name, ...args)`. Registered singletons return their cached instance; non-singleton registrations are built once and pinned for the registry so repeated resolutions share the same instance.
   * @param {InjectPolicyOptions} [options={}] Constructor args used on first creation and an optional transformer.
   * @return {InjectOptions} Options with `resolution: "singleton"`.
   * @memberOf module:injectable-decorators
   */
  singleton: (options: InjectPolicyOptions = {}): InjectOptions => ({
    ...options,
    resolution: "singleton",
  }),
  /**
   * @description Resolves one detached instance per owner.
   * @summary Sets `resolution: "owner"`, delegating to `registry.construct(name, ...args)`. A new instance is built without touching the registry's cached instance, and the property accessor caches it on the owning object, so each owner keeps its own copy.
   * @param {InjectPolicyOptions} [options={}] Constructor args and an optional transformer.
   * @return {InjectOptions} Options with `resolution: "owner"`.
   * @memberOf module:injectable-decorators
   */
  perOwner: (options: InjectPolicyOptions = {}): InjectOptions => ({
    ...options,
    resolution: "owner",
  }),
  /**
   * @description Resolves a fresh instance on every access.
   * @summary Sets `resolution: "access"`, delegating to `registry.construct(name, ...args)` while marking the result as non-cacheable. The property accessor re-resolves and re-runs the transformer on each read, so callers never share an injected instance.
   * @param {InjectPolicyOptions} [options={}] Constructor args and an optional transformer.
   * @return {InjectOptions} Options with `resolution: "access"`.
   * @memberOf module:injectable-decorators
   */
  fresh: (options: InjectPolicyOptions = {}): InjectOptions => ({
    ...options,
    resolution: "access",
  }),
  /**
   * @description Resolves the instance from a scope registry.
   * @summary Sets `resolution: "scoped"` and stores the supplied scope provider. Resolution reads from the explicit scope when given, otherwise from the ambient scope registered through {@link setAmbientScopeResolver}. Scoped results are not cached on the owner. A scope is mandatory: either pass one here or ensure an ambient resolver is active, otherwise resolution throws.
   * @param {InjectScopeProvider} [scope] Explicit scope registry, or a callback returning one. Omit to use the ambient scope.
   * @param {InjectPolicyOptions} [options={}] Constructor args and an optional transformer.
   * @return {InjectOptions} Options with `resolution: "scoped"` and the given scope.
   * @throws {Error} At resolution time when neither an explicit nor an ambient scope is available.
   * @memberOf module:injectable-decorators
   * @see setAmbientScopeResolver
   * @example
   * ```typescript
   * @inject(Inject.scoped(() => RequestContext.current()?.registry))
   * private cache!: UploadCache;
   * ```
   */
  scoped: (
    scope?: InjectScopeProvider,
    options: InjectPolicyOptions = {}
  ): InjectOptions => ({ ...options, resolution: "scoped", scope }),
};
