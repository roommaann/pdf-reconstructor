"""HTML exporter — produces semantic HTML from DocumentResult."""
from __future__ import annotations
from html import escape
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import DocumentResult, DocumentElement


def export_html(result: DocumentResult) -> str:
    parts = [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head><meta charset="UTF-8">',
        '<title>Reconstructed Document</title>',
        '<style>',
        'body{font-family:Georgia,serif;max-width:860px;margin:2rem auto;line-height:1.6}',
        'h1{font-size:2rem}h2{font-size:1.6rem}h3{font-size:1.3rem}',
        'table{border-collapse:collapse;width:100%;margin:1rem 0}',
        'th,td{border:1px solid #ccc;padding:0.4rem 0.8rem;text-align:left}',
        'th{background:#f0f0f0;font-weight:bold}',
        'ul,ol{margin:0.5rem 0 0.5rem 1.5rem}',
        '.confidence{font-size:0.75rem;color:#888;margin-left:0.5rem}',
        '</style></head><body>',
    ]

    for elem in result.elements:
        parts.append(_render_element(elem))

    parts.append('</body></html>')
    return '\n'.join(parts)


def _render_element(elem: DocumentElement) -> str:
    conf_badge = f'<span class="confidence">[{elem.confidence:.2f}]</span>'
    text = escape(elem.text)

    if elem.type == "title":
        return f'<h1 data-id="{elem.id}" data-page="{elem.page}">{text}{conf_badge}</h1>'

    if elem.type == "heading":
        tag = f'h{min(elem.level or 2, 6)}'
        return f'<{tag} data-id="{elem.id}" data-page="{elem.page}">{text}{conf_badge}</{tag}>'

    if elem.type == "paragraph":
        return f'<p data-id="{elem.id}" data-page="{elem.page}">{text}</p>'

    if elem.type == "list":
        tag = "ol" if elem.is_numbered_list else "ul"
        items_html = "".join(
            f'<li>{escape(item)}</li>'
            for item in (elem.list_items or [elem.text])
        )
        return f'<{tag} data-id="{elem.id}" data-page="{elem.page}">{items_html}</{tag}>'

    if elem.type == "table" and elem.table_data:
        rows = elem.table_data.rows
        html = [f'<table data-id="{elem.id}" data-page="{elem.page}">']
        for ri, row in enumerate(rows):
            html.append('<tr>')
            for cell in row:
                tag = 'th' if (elem.table_data.has_header and ri == 0) else 'td'
                html.append(f'<{tag}>{escape(cell.text)}</{tag}>')
            html.append('</tr>')
        html.append('</table>')
        return '\n'.join(html)

    return f'<div data-id="{elem.id}" data-page="{elem.page}">{text}</div>'
