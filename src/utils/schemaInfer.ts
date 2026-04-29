import { v4 as uuidv4 } from "uuid";
import type { SchemaNode, DataFormat } from "../types";
import { xmlToJson, yamlToJson } from "./dataConverter";

export const inferType = (value: any): SchemaNode["type"] => {
  if (typeof value === "boolean") return "boolean";
  if (typeof value === "number") return "number";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object" && value !== null) return "object";
  return "string";
};

export const buildSchemaFromData = (data: any, key = "root"): SchemaNode => {
  const type = inferType(data);

  if (type === "object" && data !== null) {
    const children: SchemaNode[] = Object.entries(data).map(([k, v]) =>
      buildSchemaFromData(v, k)
    );
    return {
      id: uuidv4(),
      key,
      type,
      children,
    };
  }

  if (type === "array" && Array.isArray(data)) {
    if (data.length > 0) {
      const children: SchemaNode[] = data.map((item, idx) =>
        buildSchemaFromData(item, `item_${idx}`)
      );
      return { id: uuidv4(), key, type, children };
    }
    return { id: uuidv4(), key, type, children: [] };
  }

  return {
    id: uuidv4(),
    key,
    type,
  };
};

export interface ValidationIssue {
  path: string;
  message: string;
  line?: number;
  column?: number;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  format: DataFormat | null;
}

const tryParseJSON = (text: string): { data: any; error: string | null; line?: number; column?: number } => {
  try {
    const data = JSON.parse(text);
    return { data, error: null };
  } catch (e: any) {
    const match = e.message.match(/position (\d+)/);
    const pos = match ? parseInt(match[1]) : null;
    let line = 1, column = 1;
    if (pos !== null) {
      const lines = text.substring(0, pos).split("\n");
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    }
    return { data: null, error: e.message, line, column };
  }
};

const tryParseYAML = (text: string): { data: any; error: string | null } => {
  try {
    const data = yamlToJson(text);
    if (data === null || data === undefined) {
      return { data: null, error: "Empty or invalid YAML" };
    }
    return { data, error: null };
  } catch (e: any) {
    return { data: null, error: e.message || "YAML parse error" };
  }
};

const tryParseXML = (text: string): { data: any; error: string | null } => {
  try {
    const trimmed = text.trim();
    if (!trimmed.startsWith("<")) {
      return { data: null, error: "Does not start with <" };
    }
    const data = xmlToJson(text);
    if (data === null || data === undefined) {
      return { data: null, error: "Empty or invalid XML" };
    }
    return { data, error: null };
  } catch (e: any) {
    return { data: null, error: e.message || "XML parse error" };
  }
};

export const detectAndValidate = (text: string): ValidationResult => {
  const trimmed = text.trim();

  if (!trimmed) {
    return { valid: false, issues: [{ path: "", message: "Empty input" }], format: null };
  }

  if (trimmed.startsWith("{")) {
    const result = tryParseJSON(trimmed);
    if (result.error) {
      return {
        valid: false,
        issues: [{
          path: "root",
          message: `JSON Error: ${result.error}`,
          line: result.line,
          column: result.column
        }],
        format: "json"
      };
    }
    return { valid: true, issues: [], format: "json" };
  }

  if (trimmed.startsWith("<")) {
    const result = tryParseXML(trimmed);
    if (result.error) {
      return {
        valid: false,
        issues: [{
          path: "root",
          message: `XML Error: ${result.error}`
        }],
        format: "xml"
      };
    }
    return { valid: true, issues: [], format: "xml" };
  }

  const result = tryParseYAML(trimmed);
  if (result.error) {
    return {
      valid: false,
      issues: [{
        path: "root",
        message: `YAML Error: ${result.error}`
      }],
      format: "yaml"
    };
  }
  return { valid: true, issues: [], format: "yaml" };
};

export const parseAndInfer = (
  text: string,
  format: DataFormat
): { schema: SchemaNode; data: any } | null => {
  let parsed: any = null;

  try {
    if (format === "json") {
      parsed = JSON.parse(text);
    } else if (format === "yaml") {
      parsed = yamlToJson(text);
    } else if (format === "xml") {
      parsed = xmlToJson(text);
    }
  } catch (e) {
    console.error("Parse error:", e);
    return null;
  }

  if (parsed === null || parsed === undefined) {
    return null;
  }

  const schema = buildSchemaFromData(parsed);
  return { schema, data: parsed };
};
