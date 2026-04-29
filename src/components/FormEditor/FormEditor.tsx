import React, { useMemo, useRef, useEffect } from "react";
import Form from "@rjsf/core";
import validator from "@rjsf/validator-ajv8";
import { useStore } from "../../store/useStore";
import { toJsonSchema } from "../../utils/schemaConverter";
import type {
  RJSFSchema,
  UiSchema,
  FieldTemplateProps,
  ArrayFieldTemplateProps,
  ObjectFieldTemplateProps
} from "@rjsf/utils";
import "../../styles/form.css";

const FieldTemplate: React.FC<FieldTemplateProps> = ({
  children,
  displayLabel,
  label,
  required,
  schema,
  classNames,
}) => {
  const type = schema.type as string;
  const typeClass = type ? `type-${type}` : '';

  // Custom rendering for Boolean as iOS Switch
  if (type === "boolean") {
    return (
      <div className={`boolean-toggle flex items-center justify-between py-2 px-0 ${classNames || ''}`}>
        {displayLabel && label && (
          <label className="field-label !mb-0 !text-sm">
            <span className="field-name">{label}</span>
            {required && <span className="field-required">*</span>}
          </label>
        )}
        <label className="toggle-track">
          {children}
        </label>
      </div>
    );
  }

  return (
    <div className={`field ${classNames || ''}`}>
      {displayLabel && label && (
        <label className="field-label">
          <span className="field-name">{label}</span>
          {type && type !== 'object' && type !== 'array' && (
            <span className={`field-type ${typeClass}`}>{type}</span>
          )}
          {required && <span className="field-required">*</span>}
        </label>
      )}
      <div className="w-full">
        {children}
      </div>
    </div>
  );
};

const ObjectFieldTemplate: React.FC<ObjectFieldTemplateProps> = ({
  properties,
  uiSchema,
}) => {
  const depth = uiSchema?.["ui:classNames"]?.match(/depth-(\d+)/)?.[1] || "0";

  return (
    <div className={`field-object depth-${depth}`}>
      {properties.map((element) => (
        <div key={element.name} className="property-wrapper">
          {element.content}
        </div>
      ))}
    </div>
  );
};

const ArrayFieldTemplate: React.FC<ArrayFieldTemplateProps> = (props: any) => {
  const { items, uiSchema, schema } = props;
  const depth = uiSchema?.["ui:classNames"]?.match(/depth-(\d+)/)?.[1] || "0";

  return (
    <div className={`field-array depth-${depth}`}>
      {items && items.length > 0 ? (
        <div className="space-y-3">
          {items.map((element: any, idx: number) => {
            const isReactElement = React.isValidElement(element);
            const actualIndex = isReactElement ? idx : (element.index ?? idx);
            const content = isReactElement ? element : element.children;

            const itemSchema = Array.isArray(schema?.items) ? schema.items[actualIndex] : schema?.items;
            const itemTitle = itemSchema?.title || `Item #${actualIndex + 1}`;

            return (
              <div key={element.key || actualIndex} className="array-item">
                <div className="array-item-header">
                  <span>{itemTitle}</span>
                </div>
                <div className="array-item-content min-h-[40px]">
                  {content}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-field">
          No items defined.
        </div>
      )}
    </div>
  );
};

const generateUiSchema = (schema: any, depth = 0): UiSchema => {
  const uiSchema: UiSchema = {};

  if (!schema) return uiSchema;

  // Depth constraint check
  if (depth > 10) {
    return {
      "ui:field": () => (
        <div className="p-2 text-xs text-red-500 bg-red-50 rounded border border-red-100">
          Max nesting depth (10) reached. Further nesting is disabled.
        </div>
      )
    };
  }

  // Force default widgets for primitive types to ensure they render in all contexts
  if (schema.type === "string") uiSchema["ui:widget"] = "text";
  if (schema.type === "number") uiSchema["ui:widget"] = "updown";
  if (schema.type === "boolean") uiSchema["ui:widget"] = "checkbox";

  if (schema.type === "object") {
    // uiSchema["ui:ObjectFieldTemplate"] = ObjectFieldTemplate; // Let Form templates handle this
  }

  if (schema.type === "array") {
    // Disable array item operations — structure is controlled by MindMap
    uiSchema["ui:options"] = {
      addable: false,
      orderable: false,
      removable: false,
    };
  }

  if (schema.type === "array" && schema.items) {
    const isTuple = Array.isArray(schema.items);
    uiSchema["ui:options"] = {
      addable: false,
      orderable: false,
      removable: false,
    };

    if (isTuple) {
      const itemsUiSchema = schema.items.map((item: any) => generateUiSchema(item, depth + 1));
      // For Tuples, we apply both 'items' array AND index-based keys for triple-layered compatibility
      uiSchema.items = itemsUiSchema;
      itemsUiSchema.forEach((u: any, idx: number) => {
        uiSchema[idx] = u;
      });
    } else if (typeof schema.items === "object") {
      const itemsUiSchema = generateUiSchema(schema.items, depth + 1);
      if (Object.keys(itemsUiSchema).length > 0) {
        uiSchema.items = itemsUiSchema;
      }
    }
  }

  if (schema.properties) {
    Object.entries(schema.properties).forEach(([key, prop]: [string, any]) => {
      uiSchema[key] = {
        "ui:classNames": `depth-${depth}`,
      };

      const nested = generateUiSchema(prop, depth + 1);
      Object.assign(uiSchema[key], nested);
    });
  }

  return uiSchema;
};

export const FormEditor: React.FC = () => {
  const { schema, data, setData, setActiveFieldPath } = useStore();
  const formRef = useRef<HTMLDivElement>(null);

  const jsonSchema = useMemo(() => {
    const s = toJsonSchema(schema) as RJSFSchema;
    console.log("DEBUG: Final JSON Schema:", JSON.stringify(s, null, 2));
    return s;
  }, [schema]);

  const uiSchema = useMemo(() => {
    const u = generateUiSchema(jsonSchema);
    console.log("DEBUG: Final UI Schema:", JSON.stringify(u, null, 2));
    return u;
  }, [jsonSchema]);

  const onChange = ({ formData }: any) => {
    console.log("Form Data Changed:", formData);
    setData(formData);
  };

  useEffect(() => {
    const el = formRef.current;
    if (!el) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      const fieldEl = target.closest("[id^='root_']");
      if (fieldEl) {
        setActiveFieldPath(fieldEl.id);
      }
    };

    el.addEventListener("focusin", handleFocusIn);
    return () => el.removeEventListener("focusin", handleFocusIn);
  }, [setActiveFieldPath]);

  return (
    <div ref={formRef} className="w-full h-full p-6 overflow-auto bg-white">
      <Form
        key={JSON.stringify(jsonSchema)}
        schema={jsonSchema}
        uiSchema={uiSchema}
        validator={validator}
        formData={data}
        onChange={onChange}
        templates={{
          FieldTemplate,
          ObjectFieldTemplate,
          ArrayFieldTemplate
        }}
      >
        <button type="submit" className="hidden" />
      </Form>
    </div>
  );
};
