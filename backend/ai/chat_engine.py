"""
AI Chat endpoint: uses the Groq API (free, fast) to answer natural language
questions about the document structure extracted by the pipeline.

The document's reconstructed element list (text, type, page, confidence) is
injected as RAG context into the system prompt. The LLM then answers questions
and returns citations with element IDs, page numbers, and bounding boxes so the
frontend can highlight the referenced section in the PDF viewer.
"""
from __future__ import annotations

import json
from typing import List, Optional
from dataclasses import dataclass

import httpx


# ---------------------------------------------------------------------------
# Data models
# ---------------------------------------------------------------------------

@dataclass
class Citation:
    element_id: str
    page: int
    bbox: List[float]
    text_snippet: str
    element_type: str


@dataclass
class ChatResponse:
    answer: str
    citations: List[Citation]
    model: str
    tokens_used: int


# ---------------------------------------------------------------------------
# RAG Context Builder
# ---------------------------------------------------------------------------

def build_rag_context(elements: list, max_chars: int = 12000) -> str:
    """
    Build a compact RAG context string from document elements.
    Each element is formatted as a structured block with its metadata
    so the LLM can reference it precisely.
    """
    parts = []
    total_chars = 0

    for elem in elements:
        if total_chars >= max_chars:
            parts.append(f"[... {len(elements) - elements.index(elem)} more elements truncated to fit context ...]")
            break

        elem_type = elem.get('type', 'unknown')
        page = elem.get('page', 1)
        elem_id = elem.get('id', '')
        text = elem.get('text', '').strip()
        level = elem.get('level')
        confidence = elem.get('confidence', 0)

        if not text:
            continue

        type_label = f"{elem_type.upper()}"
        if level:
            type_label += f" H{level}"

        block = (
            f"[ELEMENT id={elem_id} type={type_label} page={page} conf={confidence:.2f}]\n"
            f"{text[:500]}"
        )
        parts.append(block)
        total_chars += len(block)

    return "\n\n".join(parts)


def build_system_prompt(context: str, doc_filename: str = "document") -> str:
    return f"""You are an intelligent document analysis assistant for a PDF reconstruction tool.
You have been given the semantically structured content of a PDF document called "{doc_filename}".

The document has been automatically parsed and reconstructed into structured elements (headings, paragraphs, tables, lists) with page numbers and unique element IDs.

Your job is to:
1. Answer user questions about the document content accurately and concisely.
2. Always cite your sources by referencing the specific element(s) using their [ELEMENT id=...] identifiers and page numbers.
3. At the END of your response, output a JSON citations array in this exact format (do not skip this):

CITATIONS_JSON:
[
  {{"element_id": "...", "snippet": "short text excerpt from the element"}}
]

If no specific element is relevant, output: CITATIONS_JSON: []

== DOCUMENT STRUCTURE ==

{context}

== END OF DOCUMENT ==

Respond naturally and helpfully. Be precise. If you cannot answer from the document content, say so clearly."""


# ---------------------------------------------------------------------------
# Groq API Client
# ---------------------------------------------------------------------------

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_MODEL = "llama-3.1-8b-instant"  # free, very fast


async def chat_with_document(
    question: str,
    elements: list,
    api_key: str,
    doc_filename: str = "document",
    model: str = DEFAULT_MODEL,
) -> ChatResponse:
    """
    Send the user's question + RAG context to Groq API and return
    a structured response with answer text and source citations.
    """
    context = build_rag_context(elements)
    system_prompt = build_system_prompt(context, doc_filename)

    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": question},
    ]

    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(
            GROQ_API_URL,
            headers={
                "Authorization": f"Bearer {api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": messages,
                "max_tokens": 1024,
                "temperature": 0.3,
            },
        )

        if response.status_code == 401:
            raise ValueError("Invalid Groq API key. Get a free key at https://console.groq.com")
        if response.status_code == 429:
            raise ValueError("Groq API rate limit exceeded. Please wait a moment and try again.")
        if response.status_code != 200:
            raise ValueError(f"Groq API error {response.status_code}: {response.text[:300]}")

        data = response.json()

    raw_answer = data["choices"][0]["message"]["content"]
    tokens_used = data.get("usage", {}).get("total_tokens", 0)

    # Parse citations from the structured response
    answer_text, citations = _parse_citations(raw_answer, elements)

    return ChatResponse(
        answer=answer_text,
        citations=citations,
        model=model,
        tokens_used=tokens_used,
    )


def _parse_citations(raw_text: str, elements: list) -> tuple[str, List[Citation]]:
    """Extract the answer text and parse citation JSON from the model response."""
    citations: List[Citation] = []

    # Split on the CITATIONS_JSON marker
    if "CITATIONS_JSON:" in raw_text:
        parts = raw_text.split("CITATIONS_JSON:", 1)
        answer_text = parts[0].strip()
        citations_raw = parts[1].strip()
    else:
        answer_text = raw_text.strip()
        citations_raw = "[]"

    # Build element lookup map by id
    elem_by_id = {e.get("id", ""): e for e in elements}

    try:
        citation_list = json.loads(citations_raw)
        for c in citation_list:
            elem_id = c.get("element_id", "")
            snippet = c.get("snippet", "")
            elem = elem_by_id.get(elem_id)
            if elem:
                citations.append(Citation(
                    element_id=elem_id,
                    page=elem.get("page", 1),
                    bbox=elem.get("bbox", [0, 0, 0, 0]),
                    text_snippet=snippet or elem.get("text", "")[:120],
                    element_type=elem.get("type", "unknown"),
                ))
    except (json.JSONDecodeError, TypeError):
        pass  # If parsing fails, return no citations (answer still usable)

    return answer_text, citations
