import { get, put } from '@vercel/blob';

export const config = {
  runtime: 'nodejs',
};

const PATHNAME = 'ppr-data.json';

export async function GET() {
  const result = await get(PATHNAME, { access: 'private' });

  if (!result) {
    return new Response('null', { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const text = await new Response(result.stream).text();
  return new Response(text, { status: 200, headers: { 'content-type': 'application/json' } });
}

export async function PUT(request: Request) {
  const body = await request.text();

  try {
    JSON.parse(body);
  } catch {
    return new Response('Invalid JSON body', { status: 400 });
  }

  await put(PATHNAME, body, {
    access: 'private',
    allowOverwrite: true,
    contentType: 'application/json',
  });

  return new Response('ok', { status: 200 });
}
