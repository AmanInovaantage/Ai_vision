const sharp = require('sharp');
const prompt = `You are an objective image analyzer. Only describe what is visible in the image. Do not invent facts or imply unseen context. Return ONLY a single valid JSON object with the following fields: "image_title", "caption_short", "caption_long", "description", "tags", "objects", "entities", "colors", "actions", "location_clues", "text_detected", "safety_notes", "dimensions", "confidence", "notes".\n\nRequirements:\n- "image_title": 5-12 words descriptive title of the main subject.\n- "caption_short": one concise sentence (8-15 words).\n- "caption_long": 2-4 factual sentences.\n- "description": professional comprehensive visual description.\n- "tags": array of lowercase keywords.\n- "objects": array of {type,count,confidence}.\n- "entities": array of {type,name,count,confidence} or empty.\n- "colors": array of dominant colors.\n- "actions": array of visible verbs.\n- "location_clues": array like 'indoor','street','kitchen', or readable sign text.\n- "text_detected": array of strings with readable text; empty if none.\n- "safety_notes": visible hazards only.\n- "dimensions": {"width": NUMBER, "height": NUMBER} if you can infer; otherwise use nulls.\n- "confidence": number between 0 and 1.\n- "notes": short uncertainty notes or empty string.\n\nOnly include information that is clearly visible. Use "unknown" where identification is not possible. Do not include any explanatory text or markdown; output pure JSON.`;

const env = process.env;
const provider = (env.LLM_PROVIDER || env.AI_PROVIDER || 'gemini').toLowerCase();
const model = env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
const local = 'http://127.0.0.1:' + (env.AI_PORT || 5001);
if (!['gemini', 'local', 'openai'].includes(provider)) throw Error('Invalid LLM_PROVIDER');
if (provider === 'gemini' && (!env.GEMINI_API_KEY?.trim() || !/^[a-z0-9.-]+$/.test(model))) {
  throw Error('Set GEMINI_API_KEY and a valid GEMINI_MODEL');
}
const openai = provider === 'openai' ? new (require('openai'))({ timeout: 30000, maxRetries: 0 }) : null;

async function generate(data) {
  if (openai) {
    const response = await openai.responses.create({
      model: env.OPENAI_MODEL || 'gpt-4.1-mini',
      input: [{ role: 'user', content: [
        { type: 'input_text', text: prompt },
        { type: 'input_image', image_url: 'data:image/jpeg;base64,' + data }
      ] }]
    });
    return JSON.parse(response.output_text);
  }
  const gemini = provider === 'gemini';
  const url = gemini
    ? 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent'
    : local + '/analyze';
  const headers = { 'Content-Type': 'application/json' };
  if (gemini) headers['x-goog-api-key'] = env.GEMINI_API_KEY;
  const body = gemini ? {
    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: 'image/jpeg', data } }] }],
    generationConfig: { responseMimeType: 'application/json' }
  } : { image: data };
  const response = await fetch(url, {
    method: 'POST', headers, body: JSON.stringify(body),
    redirect: 'error', signal: AbortSignal.timeout(35000)
  });
  if (!response.ok) throw Object.assign(Error(), { status: response.status });
  const result = await response.json();
  if (!gemini) return result.structured || result;
  const parts = result.candidates?.[0]?.content?.parts || [];
  return JSON.parse(parts.filter(p => !p.thought).map(p => p.text).join(''));
}

async function imageBytes(req) {
  if (Buffer.isBuffer(req.body)) {
    if (!req.is('multipart/form-data')) return req.body;
    const form = await new Response(req.body, {
      headers: { 'Content-Type': req.get('Content-Type') }
    }).formData();
    const file = form.get('image') || form.get('file');
    return file?.arrayBuffer ? Buffer.from(await file.arrayBuffer()) : null;
  }
  const image = req.body?.image;
  if (typeof image !== 'string') return null;
  const encoded = image.trim().replace(/^data:[^,]*;base64,/i, '').replace(/\s/g, '');
  if (!/^[a-z0-9+/_-]+={0,2}$/i.test(encoded) || encoded.length % 4 === 1) return null;
  return Buffer.from(encoded, 'base64');
}

let active = 0;
async function analyze(req, res, next) {
  const fail = (status, description) => res.status(status).json({ success: false, description });
  if (active >= 4) return fail(503, 'Server busy. Try again shortly.');
  active++;
  try {
    const bytes = await imageBytes(req);
    if (!bytes?.length) {
      active--;
      return fail(400, 'Provide an image as base64, an image file or a binary body.');
    }
    const input = sharp(bytes, { limitInputPixels: 16000000, pages: 1 });
    await input.metadata();
    req.photo = await input.rotate().flatten({ background: '#fff' })
      .jpeg({ quality: 92 }).toBuffer({ resolveWithObject: true });
  } catch {
    active--;
    return fail(400, 'Cannot decode image. Check the file format and the 16 megapixel limit.');
  }
  try {
    const structured = await generate(req.photo.data.toString('base64'));
    const description = structured.caption_long || structured.description || structured.caption_short;
    if (typeof description !== 'string' || !description.trim()) throw Error();
    const { width, height } = req.photo.info;
    structured.dimensions = { width, height };
    req.analysis = { success: true, mode: provider, description, structured };
  } catch (err) {
    console.warn('Analysis failed', provider, Number(err.status) || 'invalid response or timeout');
    return fail(err.status === 429 ? 429 : 502, err.status === 429
      ? 'AI quota exceeded. Try again later.' : 'Image analysis failed. Please try again.');
  } finally {
    active--;
  }
  next();
}
module.exports = { analyze, provider, local };
