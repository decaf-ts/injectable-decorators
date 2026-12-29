/**
 * @module injectable-decorators/overrides
 * @description Import-time installation of the `Metadata.injectables` and
 * `Metadata.injected` statics. The package entry point imports this module and
 * lists it in `package.json#sideEffects`; the SAA-5410 explicit-install facades
 * were rejected and reverted.
 */
import { Constructor, Metadata } from "@decaf-ts/decoration";
import { InjectablesKeys } from "./constants";
import { InjectOptions } from "./decorators";

/**
 * @description Resolves registered injectables from metadata
 * @summary Reads the injectable metadata registry and returns either all
 * registered constructors or the entry for the given category (string name,
 * symbol, or constructor). Returns `undefined` when no injectable metadata is
 * present.
 * @template T - The category selector type: string, symbol, or constructor
 * @param {T} [category] - Optional category filter; omit to return all registered constructors
 * @return {Constructor[] | Constructor | undefined} All constructors, the matching entry, or `undefined`
 * @function injectables
 * @memberOf module:injectable-decorators
 */
(Metadata as any).injectables = function <
  T extends string | symbol | Constructor,
>(
  category?: T
): (T extends undefined ? Constructor[] : Constructor) | undefined {
  const meta = Metadata["innerGet"](Symbol.for(InjectablesKeys.INJECTABLE));
  if (!meta) return undefined;
  if (!category) return meta;
  let symbol: symbol;
  if (typeof category !== "symbol") {
    if (typeof category === "string") symbol = Symbol.for(category);
    else symbol = Metadata.Symbol(Metadata.constr(category) || category);
  } else {
    symbol = category;
  }
  return meta[symbol];
};

/**
 * @description Resolves `@inject` metadata for a class or one of its properties
 * @summary Reads the `@inject` metadata stored on the model constructor. When
 * `prop` is supplied, returns that property's injection options; otherwise
 * returns the record of options keyed by property.
 * @template T - The model type whose injection metadata is queried
 * @template K - The property key type
 * @param {Constructor<T>} model - The model constructor
 * @param {K} [prop] - Optional property name; omit to retrieve all injected properties
 * @return {InjectOptions | Record<K, InjectOptions> | undefined} The injection options or a property-keyed map
 * @function injected
 * @memberOf module:injectable-decorators
 */
(Metadata as any).injected = function <T, K extends keyof T>(
  model: Constructor<T>,
  prop?: K
): (K extends keyof T ? InjectOptions : Record<K, InjectOptions>) | undefined {
  const meta = Metadata.get(
    model,
    `${InjectablesKeys.INJECT}${prop ? `${Metadata.splitter}${prop.toString()}` : ""}`
  );
  return meta as K extends keyof T ? InjectOptions : Record<K, InjectOptions>;
};
