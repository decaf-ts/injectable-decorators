/**
 * @description A lightweight dependency injection library for TypeScript applications.
 * @summary Adds a simple Injectables implementation to create singleton instances of an object
 * and easily inject it into other objects. Provides decorators for marking classes as injectable
 * and for injecting dependencies into class properties. Importing the entry point deliberately
 * installs the `Metadata.injectables` and `Metadata.injected` runtime overrides from
 * `src/overrides.ts` and registers the package version with
 * `Metadata.registerLibrary(PACKAGE_NAME, VERSION)`. The SAA-5410 explicit-install facade
 * architecture was rejected and reverted; there is no `installInjectableDecorators()` call.
 * `package.json#sideEffects` lists the root barrel and override modules accordingly.
 *
 * @module injectable-decorators
 */

import { Metadata } from "@decaf-ts/decoration";
import { PACKAGE_NAME, VERSION } from "./version";

import "./Metadata";
import "./overrides";

export * from "./constants";
export * from "./decorators";
export * from "./Injectables";
export * from "./policies";
export * from "./registry";
export * from "./types";
export * from "./utils";
export * from "./version";
Metadata.registerLibrary(PACKAGE_NAME, VERSION);
