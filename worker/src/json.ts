export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

/** A JSON object no larger than `max` bytes from the request, or the answer that refuses it. */
export async function readJson(request: Request, max: number): Promise<Record<string, unknown> | Response> {
  if (!(request.headers.get('Content-Type') ?? '').startsWith('application/json')) return json({ error: 'json only' }, 415);
  if (Number(request.headers.get('Content-Length') ?? 0) > max) return json({ error: 'too large' }, 413);
  const raw = await request.arrayBuffer();
  if (raw.byteLength > max) return json({ error: 'too large' }, 413);
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(raw));
    if (typeof parsed === 'object' && parsed !== null) return parsed as Record<string, unknown>;
  } catch {
    // answered below
  }
  return json({ error: 'bad json' }, 400);
}
