import { describe, expect, it } from "vitest";
import { safeNext } from "../src/lib/safe-path";

describe("safeNext", () => {
  it("keeps ordinary in-app paths", () => {
    expect(safeNext("/feed")).toBe("/feed");
    expect(safeNext("/messages/abc")).toBe("/messages/abc");
    expect(safeNext("/reset-password?x=1")).toBe("/reset-password?x=1");
  });

  it("rejects off-site and protocol-relative targets", () => {
    expect(safeNext("https://evil.example")).toBe("/feed");
    expect(safeNext("//evil.example")).toBe("/feed");
    expect(safeNext("/\\evil.example")).toBe("/feed");
    expect(safeNext("/%2f%2fevil.example")).toBe("/feed");
    expect(safeNext("/feed\nSet-Cookie")).toBe("/feed");
  });
});
