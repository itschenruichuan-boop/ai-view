import yaml from "js-yaml";
import { XMLBuilder, XMLParser } from "fast-xml-parser";

export const jsonToYaml = (json: any): string => {
  try {
    const normalized = normalizeData(json);
    return yaml.dump(normalized);
  } catch (e) {
    return `Error converting to YAML: ${e}`;
  }
};

export const yamlToJson = (str: string): any => {
  try {
    return yaml.load(str);
  } catch (e) {
    console.error("YAML to JSON error:", e);
    return null;
  }
};

const normalizeData = (data: any): any => {
  if (Array.isArray(data)) {
    return data.map(item => normalizeData(item));
  }
  if (data && typeof data === 'object') {
    const result: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (key.startsWith('item_')) {
        result[key] = normalizeData(value);
      } else {
        result[key] = normalizeData(value);
      }
    }
    return result;
  }
  return data;
};

const xmlBuilder = new XMLBuilder({ format: true, ignoreAttributes: false });
const xmlParser = new XMLParser({ ignoreAttributes: false });

export const jsonToXml = (json: any): string => {
  try {
    const normalized = normalizeData(json);
    const wrapped = { root: normalized };
    return xmlBuilder.build(wrapped);
  } catch (e) {
    return `Error converting to XML: ${e}`;
  }
};

export const xmlToJson = (str: string): any => {
  try {
    const result = xmlParser.parse(str);
    return result.root || result;
  } catch (e) {
    console.error("XML to JSON error:", e);
    return null;
  }
};
