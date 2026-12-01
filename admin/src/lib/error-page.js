export function renderErrorPage() {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>This page didn't load</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 14.25px/1.5 system-ui, -apple-system, sans-serif; background: var(--color-tradeflow-gray-50, Canvas); color: var(--color-tradeflow-navy, CanvasText); display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.1875rem; margin: 0 0 0.5rem; }
      p { color: var(--color-tradeflow-gray-500, GrayText); margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: var(--color-tradeflow-green, ButtonFace); color: var(--color-tradeflow-navy, ButtonText); }
      .secondary { background: var(--color-tradeflow-white, ButtonFace); color: var(--color-tradeflow-navy, ButtonText); border-color: var(--color-tradeflow-gray-200, ButtonBorder); }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>This page didn't load</h1>
      <p>Something went wrong on our end. You can try refreshing or head back home.</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">Try again</button>
        <a class="secondary" href="/">Go home</a>
      </div>
    </div>
  </body>
</html>`;
}
