import {
  ExtensionInstallation,
  Metadata,
  registerExtensionPack,
} from "@decaf-ts/decoration";
import { injectables, injected } from "./introspection";

export const INJECTABLE_DECORATORS_EXTENSION =
  "@decaf-ts/injectable-decorators";

let registration: ReturnType<typeof registerExtensionPack> | undefined;

export function installInjectableDecorators(): ExtensionInstallation {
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

export function uninstallInjectableDecorators(): void {
  registration?.dispose();
  registration = undefined;
}
