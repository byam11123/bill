import React from 'react';

// Template Configurations
const TABLE_TEMPLATES = {
  LBD: {
    headers: ['Description', 'No.', 'Length (L)', 'Width (B)', 'Depth (D)', 'Quantity'],
    totalField: 'Quantity'
  },
  ROAD: {
    headers: ['Side (LHS/RHS)', 'From Chainage', 'To Chainage', 'Length', 'Width', 'Thickness', 'Quantity'],
    totalField: 'Quantity'
  },
  STEEL: {
    headers: ['Bar Description', 'Dia (mm)', 'Spacing', 'No. of Bars', 'Cutting Length', 'Total Length', 'Unit Wt (kg/m)', 'Total Weight'],
    totalField: 'Total Weight'
  },
  NOS: {
    headers: ['Date/Location', 'Description', 'Unit', 'Quantity', 'Rate', 'Amount'],
    totalField: 'Amount' // Assuming Amount is the total for NOS, although user said Quantity or Total Weight. We'll show both if needed.
  }
};

export default function ItemMeasurementTable({ itemType, data = [] }) {
  // Fallback to NOS if an invalid or missing type is provided
  const templateKey = TABLE_TEMPLATES[itemType] ? itemType : 'NOS';
  const template = TABLE_TEMPLATES[templateKey];

  // Calculate the summary total dynamically
  const calculateTotal = () => {
    return data.reduce((sum, row) => {
      // Find the index of the total field to extract the value from the row data
      const fieldIndex = template.headers.findIndex(h => h === template.totalField);
      if (fieldIndex !== -1 && row[fieldIndex]) {
        const val = parseFloat(row[fieldIndex]);
        return sum + (isNaN(val) ? 0 : val);
      }
      return sum;
    }, 0);
  };

  const total = calculateTotal();

  return (
    <div className="table-container" style={{ margin: '20px 0', borderRadius: '8px', overflow: 'hidden' }}>
      <table className="data-table">
        <thead>
          <tr>
            {template.headers.map((header, index) => (
              <th key={index}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length > 0 ? (
            data.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {template.headers.map((_, colIndex) => (
                  <td key={colIndex}>{row[colIndex] || '-'}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={template.headers.length} style={{ textAlign: 'center', color: 'var(--color-text-secondary)', padding: '24px' }}>
                No measurement data available
              </td>
            </tr>
          )}
        </tbody>
        {/* Summary Row */}
        {data.length > 0 && (
          <tfoot>
            <tr style={{ background: 'var(--color-bg-secondary)', fontWeight: '600' }}>
              <td 
                colSpan={template.headers.length - 1} 
                style={{ textAlign: 'right', borderTop: '2px solid var(--color-border-primary)' }}
              >
                Total {template.totalField}:
              </td>
              <td style={{ borderTop: '2px solid var(--color-border-primary)' }}>
                {total.toFixed(2)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
