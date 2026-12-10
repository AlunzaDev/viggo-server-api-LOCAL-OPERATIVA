import { describe, expect, it } from "vitest";
import { currentPlatform, operativoRelease, reportedRelease } from "../../src/application/services/release/reported-release";

describe("reportedRelease", () => {
  it("accepts a MAJOR.MINOR.PATCH version on a known platform", () => {
    expect(reportedRelease({ version: " 1.2.0 ", platform: "linux/arm64" })).toEqual({ version: "1.2.0", platform: "linux/arm64" });
  });

  it.each([
    undefined,
    null,
    "1.2.0",
    { version: "v1.2.0", platform: "linux/arm64" },
    { version: "latest", platform: "linux/arm64" },
    { version: "1.2.0", platform: "linux/arm/v7" },
    { version: "1.2.0" },
  ])("ignores %j", (value) => {
    expect(reportedRelease(value)).toBeNull();
  });
});

describe("currentPlatform", () => {
  it("maps Node's names to release platforms", () => {
    expect(currentPlatform("linux", "x64")).toBe("linux/amd64");
    expect(currentPlatform("linux", "arm64")).toBe("linux/arm64");
  });

  it("is null where no image exists, such as development on Windows", () => {
    expect(currentPlatform("win32", "x64")).toBeNull();
    expect(operativoRelease("1.1.0", currentPlatform("win32", "x64"))).toBeNull();
  });

  it("builds OPERATIVO's release from its version and platform", () => {
    expect(operativoRelease("1.1.0", "linux/amd64")).toEqual({ version: "1.1.0", platform: "linux/amd64" });
  });
});
