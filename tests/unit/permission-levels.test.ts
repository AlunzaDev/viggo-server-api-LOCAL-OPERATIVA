import { describe, expect, it } from "vitest";
import { hasModuleLevel, levelForMethod, normalizeModuleLevels } from "../../src/domain/constants";

describe("levelForMethod", () => {
  it.each([
    ["GET", "view"],
    ["HEAD", "view"],
    ["DELETE", "full"],
    ["POST", "edit"],
    ["PUT", "edit"],
    ["PATCH", "edit"],
  ] as const)("asigna %s a %s", (method, level) => {
    expect(levelForMethod(method)).toBe(level);
  });
});

describe("normalizeModuleLevels", () => {
  it("fills missing and invalid levels with full", () => {
    expect(normalizeModuleLevels(["tickets", "pensions", "payments"], { tickets: "view", pensions: "owner" })).toEqual({
      tickets: "view",
      pensions: "full",
      payments: "full",
    });
  });

  it("ignores keys that are not in modules", () => {
    expect(normalizeModuleLevels(["tickets"], { tickets: "edit", pensions: "view" })).toEqual({ tickets: "edit" });
  });

  it("treats a value that is not an object as no levels", () => {
    expect(normalizeModuleLevels(["tickets"], null)).toEqual({ tickets: "full" });
    expect(normalizeModuleLevels(["tickets"], ["view"])).toEqual({ tickets: "full" });
  });
});

describe("hasModuleLevel", () => {
  it("orders the levels as view < edit < full", () => {
    expect(hasModuleLevel({ tickets: "view" }, "tickets", "view")).toBe(true);
    expect(hasModuleLevel({ tickets: "view" }, "tickets", "edit")).toBe(false);
    expect(hasModuleLevel({ tickets: "edit" }, "tickets", "edit")).toBe(true);
    expect(hasModuleLevel({ tickets: "edit" }, "tickets", "full")).toBe(false);
    expect(hasModuleLevel({ tickets: "full" }, "tickets", "full")).toBe(true);
  });

  it("counts a module without a level as full", () => {
    expect(hasModuleLevel({}, "tickets", "full")).toBe(true);
  });
});
