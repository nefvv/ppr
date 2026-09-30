import { readText, writeText } from './_storage.js';

export const config = {
  runtime: 'nodejs',
};

const PATHNAME = 'ppr-data.json';

export async function GET() {
  const text = await readText(PATHNAME);
  return new Response(text ?? 'null', { status: 200, headers: { 'content-type': 'application/json' } });
}

export async function PUT(request: Request) {
  const body = await request.text();

  try {
    JSON.parse(body);
  } catch {
    return new Response('Invalid JSON body', { status: 400 });
  }

  await writeText(PATHNAME, body);

  return new Response('ok', { status: 200 });
}
