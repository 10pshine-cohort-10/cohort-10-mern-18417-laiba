const express = require('express');

const noteController = require('../controllers/noteController');
const { requireAuth } = require('../middlewares/auth');
const { validateNoteId, validateNoteBody, validateNoteSearch } = require('../middlewares/validate');

const router = express.Router();

// Every notes route needs a logged-in user.
router.use(requireAuth);

router.get('/', validateNoteSearch, noteController.list);
router.post('/', validateNoteBody, noteController.create);
router.get('/:id', validateNoteId, noteController.getOne);
router.put('/:id', validateNoteId, validateNoteBody, noteController.update);
router.delete('/:id', validateNoteId, noteController.remove);

module.exports = router;
