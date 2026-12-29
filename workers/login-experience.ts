// Public, untrusted measurements. Bound the body before parsing, then
// rebuild the event from the allowed fields only. Never load a session.
const duration = (value: number) =>
  Number.isInteger(value) && value >= 0 && value <= 60_000 && value % 10 === 0;

export const loginExperience = async (request: Request, url: URL) => {
  const headers = request.headers;
  const length = Number(headers.get('Content-Length'));
  if (
    request.method !== 'POST' ||
    url.search ||
    headers.get('Origin') !== url.origin ||
    (headers.has('Sec-Fetch-Site') &&
      headers.get('Sec-Fetch-Site') !== 'same-origin') ||
    headers.has('Cookie') ||
    headers.has('Authorization') ||
    headers.has('Content-Encoding') ||
    headers.get('Content-Type') !== 'application/json' ||
    !Number.isInteger(length) ||
    length <= 0 ||
    length > 48
  )
    return new Response(null, { status: 400 });

  const payload: unknown = await request.json().catch(() => null);
  if (!Array.isArray(payload) || payload.length !== 4) {
    return new Response(null, { status: 400 });
  }
  const [outcome, actionMs, elapsedMs, dashboardMs] = payload;
  if (
    !['ready', 'rejected', 'unavailable', 'interrupted', 'timeout'].includes(
      outcome,
    ) ||
    !duration(elapsedMs) ||
    !(duration(actionMs) || actionMs === -1) ||
    actionMs > elapsedMs ||
    !(
      dashboardMs === -1 ||
      (outcome === 'ready' && duration(dashboardMs) && dashboardMs <= elapsedMs)
    ) ||
    ((outcome === 'ready' || outcome === 'rejected') && actionMs < 0)
  )
    return new Response(null, { status: 400 });

  if (headers.get('DNT') !== '1' && headers.get('Sec-GPC') !== '1') {
    console.info(
      JSON.stringify({
        event: 'login-experience',
        outcome,
        actionMs,
        elapsedMs,
        dashboardMs,
      }),
    );
  }
  return new Response(null, { status: 204 });
};
