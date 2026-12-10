import { expect, test } from "bun:test";
import { Type } from "typebox";
import { Value } from "typebox/value";
import { manifest } from "../src/manifest.js";

test("manifest schemas are typebox 1.x schemas", () => {
  expect(Type.IsObject(manifest.settings)).toBe(true);
  for (const tool of manifest.tools ?? []) {
    expect({
      tool: tool.name,
      isSchema: Type.IsObject(tool.input) || Type.IsUnion(tool.input),
    }).toEqual({ tool: tool.name, isSchema: true });
  }
  expect(Value.Default(manifest.settings, {})).toEqual({});
});
