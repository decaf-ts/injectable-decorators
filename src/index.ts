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
export * from "./version";
