const noteService = require('../services/noteService');

// req/res only. req.user is set by requireAuth; ids/body are already validated.

async function list(req, res) {
  const notes = await noteService.listNotes(req.user.id, req.query.search);
  res.status(200).json({ notes });
}

async function getOne(req, res) {
  const note = await noteService.getNote(req.user.id, Number(req.params.id));
  res.status(200).json({ note });
}

async function create(req, res) {
  const { title, content } = req.body;
  const note = await noteService.createNote(req.user.id, { title, content });
  res.status(201).json({ note });
}

async function update(req, res) {
  const { title, content } = req.body;
  const note = await noteService.updateNote(req.user.id, Number(req.params.id), { title, content });
  res.status(200).json({ note });
}

async function remove(req, res) {
  await noteService.deleteNote(req.user.id, Number(req.params.id));
  res.status(204).end();
}

module.exports = { list, getOne, create, update, remove };
