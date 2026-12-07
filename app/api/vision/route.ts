import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const PROMPT_STUDY =
  'You are a GRE tutor. This camera frame shows a GRE practice question. ' +
  'Reply in exactly this format, plain text, no markdown:\n' +
  'Type: <section and question type, e.g. Quant Comparison, Text Completion, Sentence Equivalence, Reading Comprehension, Data Interpretation>\n' +
  'Answer: <the correct choice(s) or value>\n' +
  'Why: <2-3 short sentences showing the fastest reliable way to get there>\n' +
  'Trap: <the tempting wrong answer and why it is wrong>\n' +
  'If no GRE question is clearly visible, reply only: No question in view.';

function extractText(data: { content: Array<{ type: string; text?: string }> }): string {
  return data.content
    .filter(b => b.type === 'text')
    .map(b => b.text || '')
    .join('\n')
    .trim();
}

async function callClaude(key: string, messages: object[]): Promise<Response> {
  return fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 500,
      messages,
    }),
  });
}

export async function POST(req: NextRequest) {
  let body: { key?: string; image?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { key, image } = body;
  if (!key || !image) {
    return NextResponse.json({ error: 'Missing key or image' }, { status: 400 });
  }

  const r = await callClaude(key, [
    {
      role: 'user',
      content: [
        { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } },
        { type: 'text', text: PROMPT_STUDY },
      ],
    },
  ]);

  if (!r.ok) {
    let detail = '';
    try { const j = await r.json(); detail = j?.error?.message || JSON.stringify(j).slice(0, 200); }
    catch { detail = await r.text(); }
    return NextResponse.json({ error: detail }, { status: r.status });
  }

  const d = await r.json();
  return NextResponse.json({ text: extractText(d) });
}
