// Strict JSON Schema output lists every property as required, but some providers
// still drop the nullable ones. An omitted property whose schema allows null is
// read as null; anything else stays as returned so the validators still reject it.
const fillOmittedNullableFields = (value, schema) => {
  if (Array.isArray(value)) {
    return schema?.items ? value.map((item) => fillOmittedNullableFields(item, schema.items)) : value;
  }
  if (value === null || typeof value !== "object" || !schema?.properties) return value;

  const filled = { ...value };
  for (const [key, fieldSchema] of Object.entries(schema.properties)) {
    if (Object.hasOwn(filled, key)) {
      filled[key] = fillOmittedNullableFields(filled[key], fieldSchema);
    } else if ([fieldSchema.type].flat().includes("null")) {
      filled[key] = null;
    }
  }
  return filled;
};

export { fillOmittedNullableFields };
