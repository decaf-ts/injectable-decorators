import { Metadata } from "@decaf-ts/decoration";
import * as injectableDecorators from "../../src";

const metadata = Metadata as any;

describe("injectable-decorators import contract", () => {
  it("does not install Metadata statics merely by importing the package entry", () => {
    expect(metadata.injectables).toBeUndefined();
    expect(metadata.injected).toBeUndefined();
  });

  it("exposes introspection and extension controls on the package entry", () => {
    expect(typeof injectableDecorators.injectables).toBe("function");
    expect(typeof injectableDecorators.injected).toBe("function");
    expect(typeof injectableDecorators.installInjectableDecorators).toBe(
      "function"
    );
    expect(typeof injectableDecorators.uninstallInjectableDecorators).toBe(
      "function"
    );
    expect(injectableDecorators.INJECTABLE_DECORATORS_EXTENSION).toBe(
      "@decaf-ts/injectable-decorators"
    );
  });
});
