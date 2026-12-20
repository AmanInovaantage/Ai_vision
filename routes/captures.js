const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('node:fs/promises');
const { randomUUID } = require('node:crypto');
const dbService = require('../services/db');
const { analyze } = require('../services/vision');

module.exports = function (app, db) {
  app.use('/captures', express.static(path.join(__dirname, '..', 'captures')));

  router.post('/', analyze, async (req, res) => {
    const id = randomUUID();
    const filename = 'captures/' + id + '.jpeg';
    const filepath = path.join(__dirname, '..', filename);
    const aiResponse = req.analysis;
    const structured = aiResponse.structured;
    try {
      const rec = {
        id,
        timestamp: new Date().toISOString(),
        image_path: filename,
        caption_short: structured?.caption_short || null,
        caption_long: structured?.caption_long || aiResponse?.description || null,
        description: aiResponse?.description || (structured ? JSON.stringify(structured) : null),
        tags: structured?.tags || [],
        entities: structured?.entities || [],
        objects: structured?.objects || [],
        colors: structured?.colors || [],
        actions: structured?.actions || [],
        location_clues: structured?.location_clues || [],
        dimensions: structured?.dimensions || { width: null, height: null },
        safety_notes: structured?.safety_notes || [],
        confidence: structured?.confidence || 0,
        source: aiResponse.mode
      };

      await fs.writeFile(filepath, req.photo.data, { flag: 'wx', mode: 0o600 });
      try {
        await dbService.insertCapture(db, rec);
      } catch (err) {
        await fs.unlink(filepath);
        throw err;
      }

      const result = Object.assign({}, rec, { imageUrl: `/${filename}` });

      return res.json({ success: true, capture: result });
    } catch (error) {
      console.error('Capture save error', error.code);
      return res.status(500).json({ success: false, description: 'Failed to save capture' });
    }
  });

  router.put('/:id', async (req, res) => {
    const id = req.params.id;
    const name = String(req.body?.name || req.body?.title || '').trim();

    try {
      const ok = await dbService.updateCapture(db, id, name);
      if (!ok) return res.status(404).json({ success: false, description: 'Not found' });
      return res.json({ success: true, name });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Failed to update capture name' });
    }
  });

  router.get('/', async (req, res) => {
    const page = parseInt(req.query.page || '1');
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const tag = req.query.tag || null;
    const sort = req.query.sort || 'newest';
    try {
      const items = await dbService.listCaptures(db, { page, limit, tag, sort });
      return res.json({ success: true, captures: items });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Failed to list captures' });
    }
  });

  router.get('/search', async (req, res) => {
    const q = req.query.q || '';
    const page = parseInt(req.query.page || '1');
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    try {
      const items = await dbService.searchCaptures(db, q, { page, limit });
      return res.json({ success: true, results: items });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Search failed' });
    }
  });

  router.delete('/all', async (req, res) => {
    try {
      await dbService.deleteAllCaptures(db);
      return res.json({ success: true, deleted: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Failed to delete all captures' });
    }
  });

  router.get('/:id', async (req, res) => {
    const id = req.params.id;
    try {
      const rec = await dbService.getCapture(db, id);
      if (!rec) return res.status(404).json({ success: false, description: 'Not found' });
      rec.imageUrl = `/${rec.image_path}`;
      return res.json({ success: true, capture: rec });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Failed to get capture' });
    }
  });

  router.delete('/:id', async (req, res) => {
    const id = req.params.id;
    try {
      const ok = await dbService.deleteCapture(db, id);
      if (!ok) return res.status(404).json({ success: false, description: 'Not found' });
      return res.json({ success: true });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ success: false, description: 'Delete failed' });
    }
  });

  app.use('/captures-api', router);
};
