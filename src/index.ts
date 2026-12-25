/**
 * @description A lightweight dependency injection library for TypeScript applications.
 * @summary Adds a simple Injectables implementation to create singleton instances of an object
 * and easily inject it into other objects. Provides decorators for marking classes as injectable
 * and for injecting dependencies into class properties. Importing the entry point also installs
 * the `Metadata.injectables` and `Metadata.injected` runtime overrides.
 *
 * @module injectable-decorators
 */

import { Metadata } from "@decaf-ts/decoration";

import "./Metadata";

export * from "./constants";
export * from "./decorators";
export * from "./introspection";
export * from "./extensions";
export * from "./Injectables";
export * from "./policies";
export * from "./registry";
export * from "./types";
export * from "./utils";

/**
 * @description Current version of the injectable-decorators library.
 * @summary Defined on library build. Holds the library's current version string.
 * @const VERSION
 * @memberOf module:injectable-decorators
 */
export const VERSION = "##VERSION##";

/**
 * @description Represents the current commit hash of the module build.
 * @summary Stores the current git commit hash for the package. The build replaces
 * the placeholder with the actual commit hash at publish time.
 * @const COMMIT
 */
export const COMMIT = "##COMMIT##";

/**
 * @description Represents the full version string of the module.
 * @summary Stores the semver version and commit hash for the package.
 * The build replaces the placeholder with the actual `<version>-<commit>` value at publish time.
 * @const FULL_VERSION
 */
export const FULL_VERSION = "##FULL_VERSION##";

/**
 * @description Stores the current package name.
 * @summary A constant representing the `@decaf-ts/injectable-decorators`
 * package name used when registering the library with decoration metadata.
 * @const PACKAGE_NAME
 * @memberOf module:injectable-decorators
 */
export const PACKAGE_NAME = "##PACKAGE##";
Metadata.registerLibrary(PACKAGE_NAME, VERSION);
