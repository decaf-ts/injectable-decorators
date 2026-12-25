import type { Constructor } from "@decaf-ts/decoration";
import { InjectOptions } from "./decorators";

declare module "@decaf-ts/decoration" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  export namespace Metadata {
    /**
     * @description Resolves registered injectable constructors from metadata.
     * @summary Reads the injectables metadata registry and returns either all
     * registered constructors or the metadata entry registered under the
     * supplied category. Categories may be a string name, a symbol, or a
     * constructor.
     * @template T Category selector: string, symbol, or constructor. Omit to retrieve all registered constructors.
     * @param {T} [category] Optional category filter; omit to return all registered constructors.
     * @returns {Constructor[] | Constructor | undefined} All constructors when no category is supplied, the matching category metadata, or `undefined` when no injectables metadata exists.
     * @function injectables
     * @memberOf module:injectable-decorators
     */
    function injectables<T extends string | symbol | Constructor>(
      category?: T
    ): (T extends undefined ? Constructor[] : Constructor) | undefined;

    /**
     * @description Resolves `@inject` metadata for a model class or instance.
     * @summary Reads injection metadata for the given model. When `prop` is
     * supplied, the injection options for that property are returned;
     * otherwise the record of options keyed by property is returned. `K`
     * defaults to `keyof T` but accepts arbitrary property keys.
     * @template T Model type whose injection metadata is queried.
     * @template K Property key selector; defaults to `keyof T` and accepts any property key.
     * @param {T | Constructor<T>} model Model instance or constructor whose injection metadata is queried.
     * @param {K} [prop] Optional property name; omit to retrieve all injected properties.
     * @returns {InjectOptions | Record<K, InjectOptions> | undefined} Injection options for the requested property, a map of property keys to injection options, or `undefined` when no metadata exists.
     * @function injected
     * @memberOf module:injectable-decorators
     */
    function injected<T, K extends PropertyKey = keyof T>(
      model: T | Constructor<T>,
      prop?: K
    ):
      | (K extends keyof T ? InjectOptions : Record<K, InjectOptions>)
      | undefined;
  }
}
