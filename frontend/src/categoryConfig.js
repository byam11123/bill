/**
 * BOQ Measurement Category Templates
 * ------------------------------------
 * Each category defines:
 *  - label           : human-readable name
 *  - description     : what BOQ items this applies to
 *  - dataStartRow    : 0-indexed row in the Google Sheet where data begins
 *                      (row 11 in Excel = index 11 here since we skip header rows)
 *  - headerRow       : 0-indexed row that has the column headers (row 11 in Excel = index 10)
 *  - columns         : ordered column definitions matching the sheet layout
 *  - qtyColIndex     : which column index holds the "Quantity" for summing
 */

export const CATEGORIES = {

  RCC_DRAIN: {
    label: 'RCC Drain / Concrete Work',
    description: 'RCC Open Drain, Culverts, Retaining walls, Median walls',
    entryType: 'LBD',
    dataStartRow: 11,   // rows 0-10 are project header; row 11 is the actual column header
    columns: [
      { key: 'sno',         label: 'S No',         width: 50,  align: 'center' },
      { key: 'rfi',         label: 'RFI',           width: 110, align: 'left'   },
      { key: 'date',        label: 'Date',          width: 90,  align: 'center' },
      { key: 'description', label: 'Description',   width: 180, align: 'left'   },
      { key: 'layer_no',    label: 'Layer No.',     width: 70,  align: 'center' },
      { key: 'ch_from',     label: 'Ch From',       width: 80,  align: 'center' },
      { key: 'ch_to',       label: 'Ch To',         width: 80,  align: 'center' },
      { key: 'side',        label: 'Side',          width: 60,  align: 'center' },
      { key: 'no',          label: 'No',            width: 50,  align: 'right'  },
      { key: 'length',      label: 'Length (m)',    width: 80,  align: 'right'  },
      { key: 'width',       label: 'Width (m)',     width: 80,  align: 'right'  },
      { key: 'depth',       label: 'Depth (m)',     width: 80,  align: 'right'  },
      { key: 'qty',         label: 'Qty. (Rm)',     width: 90,  align: 'right', isQty: true },
      { key: 'ipc_no',      label: 'IPC No.',       width: 70,  align: 'center' },
      { key: 'remarks',     label: 'Remarks',       width: 120, align: 'left'   },
    ],
    qtyColIndex: 12,
  },

  ROAD_GSB: {
    label: 'Road Layers (GSB / WMM / DLC / PQC)',
    description: 'Granular Sub-Base, WMM, Dry Lean Concrete, PQC',
    entryType: 'ROAD',
    dataStartRow: 11,
    columns: [
      { key: 'sno',         label: 'S No',         width: 50,  align: 'center' },
      { key: 'rfi',         label: 'RFI',           width: 110, align: 'left'   },
      { key: 'date',        label: 'Date',          width: 90,  align: 'center' },
      { key: 'description', label: 'Description',   width: 180, align: 'left'   },
      { key: 'side',        label: 'Side',          width: 60,  align: 'center' },
      { key: 'ch_from',     label: 'Ch From',       width: 80,  align: 'center' },
      { key: 'ch_to',       label: 'Ch To',         width: 80,  align: 'center' },
      { key: 'length',      label: 'Length (m)',    width: 80,  align: 'right'  },
      { key: 'width',       label: 'Width (m)',     width: 80,  align: 'right'  },
      { key: 'thickness',   label: 'Thickness (m)', width: 90,  align: 'right'  },
      { key: 'qty',         label: 'Qty. (cum)',    width: 90,  align: 'right', isQty: true },
      { key: 'ipc_no',      label: 'IPC No.',       width: 70,  align: 'center' },
      { key: 'remarks',     label: 'Remarks',       width: 120, align: 'left'   },
    ],
    qtyColIndex: 10,
  },

  STEEL: {
    label: 'Reinforcement Steel',
    description: 'HYSD bars, Drain reinforcement, Raft steel',
    entryType: 'STEEL',
    dataStartRow: 11,
    columns: [
      { key: 'sno',         label: 'S No',          width: 50,  align: 'center' },
      { key: 'rfi',         label: 'RFI',            width: 110, align: 'left'   },
      { key: 'date',        label: 'Date',           width: 90,  align: 'center' },
      { key: 'description', label: 'Bar Description', width: 180, align: 'left'  },
      { key: 'dia',         label: 'Dia (mm)',        width: 70,  align: 'right'  },
      { key: 'spacing',     label: 'Spacing (mm)',    width: 80,  align: 'right'  },
      { key: 'num_bars',    label: 'No. of Bars',     width: 80,  align: 'right'  },
      { key: 'cutting_len', label: 'Cut. Len (m)',    width: 90,  align: 'right'  },
      { key: 'unit_wt',     label: 'Unit Wt (kg/m)', width: 100, align: 'right'  },
      { key: 'total_wt',    label: 'Total Wt (kg)',   width: 100, align: 'right', isQty: true },
      { key: 'ipc_no',      label: 'IPC No.',         width: 70,  align: 'center' },
      { key: 'remarks',     label: 'Remarks',         width: 120, align: 'left'   },
    ],
    qtyColIndex: 9,
  },

  EARTHWORK: {
    label: 'Earthwork / Excavation',
    description: 'Excavation, Embankment, Sub-grade, Clearing & Grubbing',
    entryType: 'LBD',
    dataStartRow: 11,
    columns: [
      { key: 'sno',         label: 'S No',         width: 50,  align: 'center' },
      { key: 'rfi',         label: 'RFI',           width: 110, align: 'left'   },
      { key: 'date',        label: 'Date',          width: 90,  align: 'center' },
      { key: 'description', label: 'Description',   width: 180, align: 'left'   },
      { key: 'location',    label: 'Location / Ch', width: 120, align: 'left'   },
      { key: 'no',          label: 'No',            width: 50,  align: 'right'  },
      { key: 'length',      label: 'Length (m)',    width: 80,  align: 'right'  },
      { key: 'width',       label: 'Width (m)',     width: 80,  align: 'right'  },
      { key: 'depth',       label: 'Depth (m)',     width: 80,  align: 'right'  },
      { key: 'qty',         label: 'Qty. (cum)',    width: 90,  align: 'right', isQty: true },
      { key: 'ipc_no',      label: 'IPC No.',       width: 70,  align: 'center' },
      { key: 'remarks',     label: 'Remarks',       width: 120, align: 'left'   },
    ],
    qtyColIndex: 9,
  },

  NOS: {
    label: 'NOS / Each (Count Items)',
    description: 'Tree Cutting, Signage, KM Stones, Dismantling',
    entryType: 'NOS',
    dataStartRow: 11,
    columns: [
      { key: 'sno',         label: 'S No',       width: 50,  align: 'center' },
      { key: 'rfi',         label: 'RFI',         width: 110, align: 'left'   },
      { key: 'date',        label: 'Date',        width: 90,  align: 'center' },
      { key: 'description', label: 'Description', width: 200, align: 'left'   },
      { key: 'location',    label: 'Location',    width: 120, align: 'left'   },
      { key: 'unit',        label: 'Unit',        width: 60,  align: 'center' },
      { key: 'qty',         label: 'Qty',         width: 80,  align: 'right', isQty: true },
      { key: 'ipc_no',      label: 'IPC No.',     width: 70,  align: 'center' },
      { key: 'remarks',     label: 'Remarks',     width: 120, align: 'left'   },
    ],
    qtyColIndex: 6,
  },

  GENERIC: {
    label: 'Generic (Auto-detect)',
    description: 'Use the first row of the sheet as headers',
    entryType: 'LBD',
    dataStartRow: 0,   // treat first row as header, second onwards as data
    columns: [],       // empty = auto-detect from sheet
    qtyColIndex: -1,
  },
};

export const CATEGORY_KEYS = Object.keys(CATEGORIES);

export function getCategoryConfig(category) {
  return CATEGORIES[category] || CATEGORIES.GENERIC;
}
