"""Markdown exporter."""
from __future__ import annotations
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import DocumentResult, DocumentElement


def export_markdown(result: DocumentResult) -> str:
    lines = []
    for elem in result.elements:
        lines.append(_render_element(elem))
        lines.append("")
    return "\n".join(lines)


def _render_element(elem: DocumentElement) -> str:
    if elem.type == "title":
        return f"# {elem.text}"

    if elem.type == "heading":
        level = elem.level or 2
        prefix = "#" * min(level + 1, 6)
        return f"{prefix} {elem.text}"

    if elem.type == "paragraph":
        return elem.text

    if elem.type == "list":
        items = elem.list_items or [elem.text]
        if elem.is_numbered_list:
            return "\n".join(f"{i+1}. {item}" for i, item in enumerate(items))
        else:
            return "\n".join(f"- {item}" for item in items)

    if elem.type == "table" and elem.table_data:
        rows = elem.table_data.rows
        if not rows:
            return ""
        md_lines = []
        # Header row
        header = rows[0]
        md_lines.append("| " + " | ".join(c.text for c in header) + " |")
        md_lines.append("| " + " | ".join("---" for _ in header) + " |")
        for row in rows[1:]:
            md_lines.append("| " + " | ".join(c.text for c in row) + " |")
        return "\n".join(md_lines)

    return elem.text
