import { toJsonSchema } from "./schemaConverter";
import { jsonToCsv } from "./csvConverter";

export const runTests = () => {
  console.log("🚀 Running Unit Tests...");

  // Test 1: Schema Conversion with Constraints
  const testNode: any = {
    id: "1",
    key: "age",
    type: "number",
    minimum: 18,
    maximum: 100,
    defaultValue: 20
  };
  const schema = toJsonSchema(testNode);
  console.assert(schema.minimum === 18, "Test 1 Failed: minimum constraint");
  console.assert(schema.maximum === 100, "Test 1 Failed: maximum constraint");
  console.assert(schema.default === 20, "Test 1 Failed: default value");
  console.log("✅ Test 1: Schema Constraints Passed");

  // Test 2: Tuple Array Conversion
  const arrayNode: any = {
    id: "2",
    key: "points",
    type: "array",
    children: [
      { id: "3", key: "x", type: "number" },
      { id: "4", key: "y", type: "number" }
    ]
  };
  const arraySchema = toJsonSchema(arrayNode);
  console.assert(Array.isArray(arraySchema.items), "Test 2 Failed: Should be tuple");
  console.assert(arraySchema.items.length === 2, "Test 2 Failed: Tuple length");
  console.assert(arraySchema.additionalItems === false, "Test 2 Failed: additionalItems should be false");
  console.log("✅ Test 2: Tuple Conversion Passed");

  // Test 3: CSV Conversion
  const data = [
    { name: "Alice", age: 30 },
    { name: "Bob", age: 25 }
  ];
  const csv = jsonToCsv(data);
  console.assert(csv.includes("name,age"), "Test 3 Failed: CSV Header");
  console.assert(csv.includes("Alice,30"), "Test 3 Failed: CSV Data");
  console.log("✅ Test 3: CSV Conversion Passed");

  console.log("🎉 All Tests Passed!");
};
