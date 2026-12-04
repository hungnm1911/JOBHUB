import { describe, expect, it } from "vitest";

import { fillOmittedNullableFields } from "../src/llm/omitted-nullable-fields.js";

const schema = {
  type: "object",
  properties: {
    title: { type: "string" },
    note: { type: ["string", "null"] },
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: ["string", "null"] },
          credentialId: { type: ["string", "null"] },
          tags: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
};

describe("fillOmittedNullableFields", () => {
  it("reads omitted nullable properties as null at every depth", () => {
    expect(fillOmittedNullableFields({ title: "T", items: [{ name: "IELTS", tags: [] }] }, schema))
      .toEqual({ title: "T", note: null, items: [{ name: "IELTS", credentialId: null, tags: [] }] });
  });

  it("leaves non-nullable omissions, present values, and extra keys for the validators", () => {
    const result = fillOmittedNullableFields({ note: "kept", items: [{ extra: 1 }] }, schema);
    expect(result).toEqual({ note: "kept", items: [{ extra: 1, name: null, credentialId: null }] });
    expect(Object.hasOwn(result, "title")).toBe(false);
    expect(Object.hasOwn(result.items[0], "tags")).toBe(false);
  });

  it("returns non-object values unchanged", () => {
    expect(fillOmittedNullableFields(null, schema)).toBeNull();
    expect(fillOmittedNullableFields("text", schema)).toBe("text");
  });
});
