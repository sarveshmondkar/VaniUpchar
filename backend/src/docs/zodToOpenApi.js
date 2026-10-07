// Minimal Zod (v3) -> OpenAPI 3 schema converter. Covers the constructs used in
// the validation files of this project; anything unknown degrades to `{}`.

export function zodToSchema(schema) {
  const def = schema._def;

  switch (def.typeName) {
    case "ZodObject": {
      const properties = {};
      const required = [];
      for (const [key, field] of Object.entries(def.shape())) {
        properties[key] = zodToSchema(field);
        if (!field.isOptional()) required.push(key);
      }
      return { type: "object", properties, ...(required.length ? { required } : {}) };
    }

    case "ZodString": {
      const out = { type: "string" };
      for (const c of def.checks) {
        if (c.kind === "min") out.minLength = c.value;
        else if (c.kind === "max") out.maxLength = c.value;
        else if (c.kind === "email") out.format = "email";
        else if (c.kind === "uuid") out.format = "uuid";
        else if (c.kind === "url") out.format = "uri";
      }
      return out;
    }

    case "ZodNumber": {
      const out = { type: def.checks.some((c) => c.kind === "int") ? "integer" : "number" };
      for (const c of def.checks) {
        if (c.kind === "min") out.minimum = c.value;
        else if (c.kind === "max") out.maximum = c.value;
      }
      return out;
    }

    case "ZodBoolean":
      return { type: "boolean" };

    case "ZodDate":
      return { type: "string", format: "date-time" };

    case "ZodEnum":
      return { type: "string", enum: def.values };

    case "ZodLiteral":
      return { enum: [def.value] };

    case "ZodArray":
      return {
        type: "array",
        items: zodToSchema(def.type),
        ...(def.minLength ? { minItems: def.minLength.value } : {}),
        ...(def.maxLength ? { maxItems: def.maxLength.value } : {}),
      };

    case "ZodOptional":
      return zodToSchema(def.innerType);

    case "ZodNullable":
      return { ...zodToSchema(def.innerType), nullable: true };

    case "ZodDefault":
      return { ...zodToSchema(def.innerType), default: def.defaultValue() };

    case "ZodEffects": // .refine() / .transform() / z.coerce wrappers
      return zodToSchema(def.schema);

    default:
      return {};
  }
}

// Turns a z.object(...) query schema into OpenAPI `in: query` parameters.
export function zodToQueryParameters(schema) {
  const inner = schema._def.typeName === "ZodEffects" ? schema._def.schema : schema;
  return Object.entries(inner._def.shape()).map(([name, field]) => ({
    name,
    in: "query",
    required: !field.isOptional(),
    schema: zodToSchema(field),
  }));
}
