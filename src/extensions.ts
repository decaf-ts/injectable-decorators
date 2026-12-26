import {
  ExtensionInstallation,
  Metadata,
  registerExtensionPack,
} from "@decaf-ts/decoration";
import { PACKAGE_NAME, VERSION } from "./version";
import { injectables, injected } from "./introspection";

/**
 * @description Extension pack identifier for `@decaf-ts/injectable-decorators`
 * @summary Name used when registering the injectable-decorators extension pack with the decoration registry
 * @const INJECTABLE_DECORATORS_EXTENSION
 * @memberOf module:injectable-decorators
 */
export const INJECTABLE_DECORATORS_EXTENSION =
  "@decaf-ts/injectable-decorators";

let registration: ReturnType<typeof registerExtensionPack> | undefined;

let libraryRegistered = false;

/**
 * @description Registers the package version in decoration metadata
 * @summary Temporarily allows metadata re-registration, registers the package name and version, and restores the previous policy in a `finally` block so the global flag cannot leak when registration throws. Runs once per module instance.
 * @function registerLibraryVersion
 * @memberOf module:injectable-decorators
 */
function registerLibraryVersion(): void {
  if (libraryRegistered) return;
  Metadata.allowReregistration(true);
  try {
    Metadata.registerLibrary(PACKAGE_NAME, VERSION);
  } finally {
    Metadata.allowReregistration(false);
  }
  libraryRegistered = true;
}

/**
 * @description Installs the injectable-decorators extension pack
 * @summary Registers the package version and exposes the injectable introspection functions on Metadata. Idempotent: repeated calls return the existing installation.
 * @returns {ExtensionInstallation} The active extension installation handle.
 * @function installInjectableDecorators
 * @memberOf module:injectable-decorators
 */
export function installInjectableDecorators(): ExtensionInstallation {
  registerLibraryVersion();
  if (!registration) {
    registration = registerExtensionPack({
      name: INJECTABLE_DECORATORS_EXTENSION,
      statics: {
        Metadata: {
          injectables,
          injected,
        },
      },
    });
  }
  return registration.install({ Metadata });
}

/**
 * @description Uninstalls the injectable-decorators extension pack
 * @summary Disposes the active installation and clears cached registration so a later install re-registers the extension.
 * @function uninstallInjectableDecorators
 * @memberOf module:injectable-decorators
 */
export function uninstallInjectableDecorators(): void {
  registration?.dispose();
  registration = undefined;
}
