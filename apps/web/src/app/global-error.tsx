"use client";

const GLOBAL_ERROR_CSS = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { height: 100%; margin: 0; }
  body {
    font-family: Inter, ui-sans-serif, system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
    color-scheme: light dark;
    background: #f5f5f4;
    color: #171717;
    display: flex;
    padding: 8px;
  }
  .surface {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 48px 24px;
    text-align: center;
    background: #ffffff;
    border: 1px solid rgb(0 0 0 / 0.07);
    border-radius: 14px;
  }
  .icon-chip {
    width: 40px;
    height: 40px;
    border-radius: 9999px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgb(0 0 0 / 0.045);
    color: #525252;
  }
  h1 {
    margin: 16px 0 0;
    font-size: 18px;
    font-weight: 500;
    letter-spacing: -0.02em;
    line-height: 1.3;
    text-wrap: balance;
  }
  p {
    margin: 6px 0 0;
    max-width: 34ch;
    font-size: 13px;
    line-height: 1.55;
    color: #737373;
  }
  .actions {
    margin-top: 20px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .btn-primary {
    height: 30px;
    padding: 0 12px;
    border-radius: 8px;
    border: 1px solid transparent;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    color: #ffffff;
    cursor: pointer;
    text-decoration: none;
    background-image:
      linear-gradient(180deg, #3b82f6 0%, #2563eb 100%),
      linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
    background-origin: padding-box, border-box;
    background-clip: padding-box, border-box;
    box-shadow:
      inset 0 1px 0 0 rgb(255 255 255 / 0.36),
      inset 0 -1px 0 0 rgb(0 0 0 / 0.14),
      0 1px 2px 0 rgb(0 0 0 / 0.14),
      0 2px 6px -2px rgb(37 99 235 / 0.45);
    transition: opacity 150ms ease, transform 120ms ease;
    -webkit-tap-highlight-color: transparent;
  }
  @media (hover: hover) {
    .btn-primary:hover {
      background-image:
        linear-gradient(180deg, #60a5fa 0%, #3b82f6 100%),
        linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
    }
  }
  .btn-primary:active {
    transform: translateY(1px);
    box-shadow:
      inset 0 1px 0 0 rgb(255 255 255 / 0.2),
      inset 0 1px 2px 0 rgb(0 0 0 / 0.14);
  }
  .btn-primary:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  @media (min-width: 640px) {
    body { padding: 16px; }
  }
  @media (prefers-color-scheme: dark) {
    body { background: #0a0a0a; color: #f5f5f5; }
    .surface {
      background: #141414;
      border-color: rgb(255 255 255 / 0.07);
    }
    .icon-chip {
      background: rgb(255 255 255 / 0.07);
      color: #d4d4d4;
    }
    p { color: #a3a3a3; }
  }
`;

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Outbox unavailable</title>
        <style>{GLOBAL_ERROR_CSS}</style>
      </head>
      <body>
        <main className="surface" role="alert">
          <div className="icon-chip" aria-hidden="true">
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9.5" />
              <line x1="12" y1="8" x2="12" y2="12.5" />
              <circle
                cx="12"
                cy="16"
                r="0.6"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </div>
          <h1>Outbox couldn’t load</h1>
          <p>
            A critical error interrupted the app. Try reloading to pick up where
            you left off.
          </p>
          <div className="actions">
            <button type="button" className="btn-primary" onClick={retry}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 11a8 8 0 1 0 2 5.3" />
                <path d="M20 4v7h-7" />
              </svg>
              <span>Try again</span>
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
