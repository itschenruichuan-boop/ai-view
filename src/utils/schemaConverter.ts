import type { SchemaNode } from "../types";

const toTitle = (key: string): string => {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, c => c.toUpperCase())
    .trim();
};

export const toJsonSchema = (node: SchemaNode): any => {
  const schema: any = {
    type: node.type,
    title: toTitle(node.key),
  };

  // Apply constraints
  if (node.minLength !== undefined) schema.minLength = node.minLength;
  if (node.maxLength !== undefined) schema.maxLength = node.maxLength;
  if (node.minimum !== undefined) schema.minimum = node.minimum;
  if (node.maximum !== undefined) schema.maximum = node.maximum;
  if (node.defaultValue !== undefined) schema.default = node.defaultValue;

  if (node.type === "object") {
    schema.properties = {};
    schema.required = [];

    if (node.children) {
      node.children.forEach((child) => {
        schema.properties[child.key] = toJsonSchema(child);
        if (child.required) {
          schema.required.push(child.key);
        }
      });
    }

    if (node.additionalProperties) {
      schema.additionalProperties = true;
    } else {
      schema.additionalProperties = false;
    }

    if (schema.required.length === 0) {
      delete schema.required;
    }
  } else if (node.type === "array") {
    schema.type = "array";
    if (node.children && node.children.length > 0) {
      schema.items = node.children.map((child, index) => ({
        ...toJsonSchema(child),
        title: `Item #${index + 1}`,
      }));
      schema.minItems = node.children.length;
      schema.maxItems = node.children.length;
      schema.additionalItems = false;
    } else {
      schema.items = { type: "string", title: "Item" };
      schema.maxItems = 0;
    }
  }

  return schema;
};
