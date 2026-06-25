export interface CsvColumn {
  header: string;
  key: string;
  formatter?: (value: unknown) => string;
}

export function exportToCsv(
  data: Record<string, unknown>[],
  columns: CsvColumn[],
  filename: string,
): void {
  // BOM for Excel UTF-8 recognition
  const BOM = '\uFEFF';

  // Header row
  const headerRow = columns.map((col) => col.header).join(',');

  // Data rows
  const dataRows = data.map((row) =>
    columns
      .map((col) => {
        const value = row[col.key];
        const formatted = col.formatter
          ? col.formatter(value)
          : String(value ?? '');
        // Escape commas and quotes in CSV
        if (
          formatted.includes(',') ||
          formatted.includes('"') ||
          formatted.includes('\n')
        ) {
          return `"${formatted.replace(/"/g, '""')}"`;
        }
        return formatted;
      })
      .join(','),
  );

  const csvContent = BOM + [headerRow, ...dataRows].join('\n');

  // Create download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
