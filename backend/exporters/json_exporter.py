"""JSON exporter."""
from __future__ import annotations
import json
from models import DocumentResult


def export_json(result: DocumentResult, indent: int = 2) -> str:
    return json.dumps(result.to_dict(), indent=indent, ensure_ascii=False)
