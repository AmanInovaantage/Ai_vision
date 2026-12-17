# AI Server Setup

This project includes `ai_server.py`, a Flask-based image captioning app using Hugging Face `transformers`, served locally with Waitress. The Express app serves the web UI and starts the local AI service together.

To prepare the local AI environment once:

```bash
npm run setup:ai
```

Start the app:

```bash
npm start
```

Open the URL printed by the server (usually `http://localhost:3000`). The app's health check reports the AI as ready only when the configured OpenAI provider or local model service is available. The local model is downloaded on first run and requires internet access and disk space.

To use OpenAI for image descriptions, set these values in your local `.env` file:

```env
AI_PROVIDER=openai
OPENAI_MODEL=gpt-4.1-mini
OPENAI_API_KEY=your_api_key
```

Keep the API key private and do not commit `.env`. Set `AI_PROVIDER=local` to use the local captioning model instead. If `AI_PROVIDER` is omitted, the app uses OpenAI when a valid API key is present and otherwise uses the local model.

To run only the AI service for development, activate `.venv` and run `python ai_server.py`; it uses port 5001 by default. Set `AI_PORT` to use a different port.
