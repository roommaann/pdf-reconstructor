"""
CSV and Excel exporters for detected table data.
Uses pandas to convert TableData into .csv and .xlsx files.
"""
from __future__ import annotations
import io
from typing import List
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import DocumentResult, DocumentElement


def _table_elements(result: DocumentResult) -> List[DocumentElement]:
    """Return all elements with type 'table'."""
    return [e for e in result.elements if e.type == 'table' and e.table_data is not None]


def export_csv(result: DocumentResult, table_index: int = 0) -> bytes:
    """
    Export a single detected table as CSV bytes.
    table_index: which table (0-based) to export.
    """
    import pandas as pd

    tables = _table_elements(result)
    if not tables or table_index >= len(tables):
        return b''

    table = tables[table_index]
    td = table.table_data

    # Build rows as list of lists of strings
    rows = []
    for row in td.rows:
        rows.append([cell.text for cell in row])

    df = pd.DataFrame(rows)

    # Promote first row to header if table has a detected header row
    if td.has_header and rows:
        df.columns = df.iloc[0]
        df = df.iloc[1:].reset_index(drop=True)

    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return buf.getvalue().encode('utf-8')


def export_all_tables_csv(result: DocumentResult) -> bytes:
    """Export ALL detected tables merged into a single CSV, separated by blank rows."""
    import pandas as pd

    tables = _table_elements(result)
    if not tables:
        return b'No tables detected in this document.\n'.encode('utf-8')

    buf = io.StringIO()
    for i, table in enumerate(tables):
        buf.write(f'Table {i + 1} (Page {table.page})\n')
        td = table.table_data
        rows = []
        for row in td.rows:
            rows.append([cell.text for cell in row])
        df = pd.DataFrame(rows)
        if td.has_header and rows:
            df.columns = df.iloc[0]
            df = df.iloc[1:].reset_index(drop=True)
        df.to_csv(buf, index=False)
        buf.write('\n\n')

    return buf.getvalue().encode('utf-8')


def export_all_tables_excel(result: DocumentResult) -> bytes:
    """
    Export ALL detected tables into a multi-sheet Excel workbook (.xlsx).
    Each table gets its own sheet named 'Table 1 - p1', 'Table 2 - p3', etc.
    """
    import pandas as pd

    tables = _table_elements(result)

    buf = io.BytesIO()

    if not tables:
        # Return a workbook with a single sheet explaining no tables found
        df = pd.DataFrame({'Message': ['No tables detected in this document.']})
        with pd.ExcelWriter(buf, engine='openpyxl') as writer:
            df.to_excel(writer, sheet_name='No Tables', index=False)
        return buf.getvalue()

    with pd.ExcelWriter(buf, engine='openpyxl') as writer:
        for i, table in enumerate(tables):
            td = table.table_data
            rows = []
            for row in td.rows:
                rows.append([cell.text for cell in row])

            df = pd.DataFrame(rows)
            if td.has_header and rows:
                df.columns = [str(c) for c in df.iloc[0]]
                df = df.iloc[1:].reset_index(drop=True)

            sheet_name = f'Table {i + 1} - p{table.page}'[:31]  # Excel sheet name max 31 chars
            df.to_excel(writer, sheet_name=sheet_name, index=False)

            # Auto-size columns for readability
            worksheet = writer.sheets[sheet_name]
            for col in worksheet.columns:
                max_len = max((len(str(cell.value or '')) for cell in col), default=8)
                worksheet.column_dimensions[col[0].column_letter].width = min(max_len + 4, 50)

    return buf.getvalue()
