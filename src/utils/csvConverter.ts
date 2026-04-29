export const jsonToCsv = (data: any): string => {
  if (!data) return "";
  
  const flatten = (obj: any, prefix = ""): Record<string, any> => {
    const result: Record<string, any> = {};
    for (const key in obj) {
      const propName = prefix ? `${prefix}.${key}` : key;
      if (typeof obj[key] === "object" && obj[key] !== null && !Array.isArray(obj[key])) {
        Object.assign(result, flatten(obj[key], propName));
      } else {
        result[propName] = obj[key];
      }
    }
    return result;
  };

  const rows = Array.isArray(data) ? data : [data];
  const flattenedRows = rows.map(row => flatten(row));
  
  const headers = Array.from(new Set(flattenedRows.flatMap(row => Object.keys(row))));
  
  if (headers.length === 0) return "";

  const csvRows = [
    headers.join(","),
    ...flattenedRows.map(row => 
      headers.map(header => {
        const val = row[header];
        if (val === undefined || val === null) return "";
        const strVal = String(val).replace(/"/g, '""');
        return strVal.includes(",") || strVal.includes('"') || strVal.includes("\n") 
          ? `"${strVal}"` 
          : strVal;
      }).join(",")
    )
  ];

  return csvRows.join("\n");
};
