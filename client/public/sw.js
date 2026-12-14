// Never cache authenticated pages, verification links, API requests or payment data.
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    request.mode !== 'navigate' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>ETIMS 2027 offline</title><main style="font:18px system-ui;color:#581327;margin:15vh auto;padding:24px;max-width:440px"><h1>ETIMS 2027</h1><p>You are offline. Reconnect to view current dates, sign in or submit a form.</p><a href="">Try again</a></main></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
        ),
    ),
  );
});
