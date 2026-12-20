# Gemini camera app

Use Node.js 24 LTS. Run `npm ci`, copy `.env.example` to `.env` if you don't have one, set `GEMINI_API_KEY`, then run `npm start`. Open http://localhost:3000. Gemini needs no Python setup.

Every image analyzed, including automatic captures, goes to Google. Inform users and obtain permission before enabling the camera. On Render, the gallery index lives in memory and photos use temporary disk storage. Expect to lose captures on restart or redeploy. Set a retention policy and protect backups.

## Deploy a private single-operator instance

1. Install with `npm ci --omit=dev`. Start with `npm start`.
2. Set `NODE_ENV=production`, `LLM_PROVIDER=gemini`, `GEMINI_MODEL=gemini-3.1-flash-lite`, a fresh `GEMINI_API_KEY` and a random `APP_PASSWORD` of at least 20 characters in the host's secret settings. Generate one with `openssl rand -hex 24`. Use the host's PORT.
3. Route traffic through an HTTPS proxy. Block direct public access to the application port. Use HTTPS for camera access and Basic authentication. Sign in as `admin`. Everyone with this password shares the same gallery and can delete all captures.
4. Outside Render, mount persistent writable storage for both `data/` and `captures/`. Run one instance. Limit request size and request rates at the proxy. The app allows 20 image requests per minute per connecting IP, shared behind a proxy. Configure Gemini quotas and spending alerts.
5. Use `/health` for liveness. Cloud availability indicates configuration only. Verify a test capture after deployment.

For local development only, set LLM_PROVIDER=local and run `npm run setup:ai` before starting, or set LLM_PROVIDER=openai and OPENAI_API_KEY.
