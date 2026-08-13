/**
 * Helper to generate synthetic sample PDF files programmatically for instant live demos.
 */

// A valid, raw PDF document string (PDF 1.4 specification)
const createRawPDF = (title, author, contentLines) => {
  const streamText = `BT
/F1 18 Tf
50 720 Td
(${title}) Tj
/F2 10 Tf
0 -25 Td
(Author: ${author} | Sample Document for Testing) Tj
0 -30 Td
/F2 11 Tf
${contentLines.map(line => `(${line.replace(/[()]/g, '')}) Tj\n0 -18 Td`).join('\n')}
ET`;

  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>
endobj
4 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
6 0 obj
<< /Length ${streamText.length} >>
stream
${streamText}
endstream
endobj
xref
0 7
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000261 00000 n 
0000000337 00000 n 
0000000408 00000 n 
trailer
<< /Size 7 /Root 1 0 R >>
startxref
${500 + streamText.length}
%%EOF`;

  const blob = new Blob([pdfContent], { type: 'application/pdf' });
  return blob;
};

export const SAMPLES = [
  {
    id: 'academic',
    name: 'Sample_Research_Paper.pdf',
    title: 'Deep Learning in Document Analysis',
    author: 'Dr. Alex Rivera',
    badge: 'Multi-Column Paper',
    description: 'Academic format with title, abstract, H1/H2 headings, lists, and reference tables.',
    lines: [
      '1. Abstract',
      'This paper presents a spatial heuristic method for PDF layout reconstruction.',
      '2. Introduction',
      'Parsing unstructured PDFs into semantic JSON is a core challenge in document processing.',
      '3. Methodology',
      'We combine bounding box spatial geometry with font weight classification.',
      '- Grouping lines into blocks by vertical proximity',
      '- Detecting columns via gap histogram clustering',
      '4. Results & Benchmark Evaluation',
      'Our heuristic model achieves 94% precision without requiring heavy neural networks.'
    ]
  },
  {
    id: 'invoice',
    name: 'Sample_Corporate_Invoice.pdf',
    title: 'INVOICE #INV-2026-894',
    author: 'Acme Systems Inc.',
    badge: 'Structured Table',
    description: 'Corporate billing statement featuring structured key-value blocks and line tables.',
    lines: [
      'Billed To: Global Tech Solutions Ltd',
      'Date: August 13, 2026',
      'Itemized Description | Qty | Rate | Amount',
      '1. Cloud Infrastructure & Hosting | 10 | $150.00 | $1,500.00',
      '2. API Development & Support | 25 | $120.00 | $3,000.00',
      '3. Security & Compliance Audit | 1 | $750.00 | $750.00',
      'Subtotal: $5,250.00',
      'Tax (8%): $420.00',
      'Total Amount Due: $5,670.00'
    ]
  },
  {
    id: 'report',
    name: 'Sample_Annual_Report.pdf',
    title: 'Q3 Financial Performance Overview',
    author: 'Executive Operations',
    badge: 'Executive Summary',
    description: 'Multi-level corporate report with bullet points, confidence metrics, and summary.',
    lines: [
      'Executive Summary',
      'Revenue increased by 28% quarter-over-quarter driven by enterprise API adoption.',
      'Key Highlights',
      '1. Cloud ARR reached $14.2M (+32% YoY)',
      '2. Expanded engineering team across 4 global hubs',
      '3. Reduced extraction latency by 45%',
      'Future Outlook & Risk Factors',
      'Continued focus on privacy-first document analysis pipelines.'
    ]
  }
];

export function getSampleFile(sampleId) {
  const sample = SAMPLES.find(s => s.id === sampleId) || SAMPLES[0];
  const blob = createRawPDF(sample.title, sample.author, sample.lines);
  return new File([blob], sample.name, { type: 'application/pdf' });
}
