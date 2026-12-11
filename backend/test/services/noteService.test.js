const { expect } = require('chai');
const sinon = require('sinon');

const noteRepository = require('../../src/repositories/noteRepository');
const noteService = require('../../src/services/noteService');
const { NotFoundError } = require('../../src/utils/AppError');
const { catchError } = require('../helpers/catchError');

const NOW = new Date('2026-01-01T00:00:00Z');
const USER_ID = 5;

function noteRow(overrides = {}) {
  return {
    id: 3,
    user_id: USER_ID,
    title: 'Shopping',
    content: '<p>Milk</p>',
    created_at: NOW,
    updated_at: NOW,
    ...overrides,
  };
}

const EXPECTED_NOTE = { id: 3, title: 'Shopping', content: '<p>Milk</p>', createdAt: NOW, updatedAt: NOW };

describe('services/noteService', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('toNote', () => {
    it('maps snake_case rows to camelCase and hides user_id', () => {
      expect(noteService.toNote(noteRow())).to.deep.equal(EXPECTED_NOTE);
    });

    it('turns NULL content into an empty string', () => {
      expect(noteService.toNote(noteRow({ content: null })).content).to.equal('');
    });
  });

  describe('listNotes', () => {
    it('returns the user\'s notes mapped to camelCase', async () => {
      const findAll = sinon.stub(noteRepository, 'findAllByUser').resolves([noteRow()]);

      const notes = await noteService.listNotes(USER_ID);

      expect(notes).to.deep.equal([EXPECTED_NOTE]);
      expect(findAll.calledOnceWithExactly(USER_ID, undefined)).to.equal(true);
    });

    it('trims the search term and ignores a blank one', async () => {
      const findAll = sinon.stub(noteRepository, 'findAllByUser').resolves([]);

      await noteService.listNotes(USER_ID, '  milk ');
      await noteService.listNotes(USER_ID, '   ');

      expect(findAll.firstCall.args).to.deep.equal([USER_ID, 'milk']);
      expect(findAll.secondCall.args).to.deep.equal([USER_ID, undefined]);
    });
  });

  describe('getNote', () => {
    it('returns the note when it belongs to the user', async () => {
      const findOne = sinon.stub(noteRepository, 'findByIdForUser').resolves(noteRow());

      expect(await noteService.getNote(USER_ID, 3)).to.deep.equal(EXPECTED_NOTE);
      expect(findOne.calledOnceWithExactly(3, USER_ID)).to.equal(true);
    });

    it('throws 404 "Note not found" when missing or owned by another user', async () => {
      sinon.stub(noteRepository, 'findByIdForUser').resolves(null);

      const err = await catchError(() => noteService.getNote(99, 3));

      expect(err).to.be.instanceOf(NotFoundError);
      expect(err.statusCode).to.equal(404);
      expect(err.message).to.equal('Note not found');
    });
  });

  describe('createNote', () => {
    it('trims the title, sanitizes HTML (removes <script> and javascript: links) and returns the note', async () => {
      const create = sinon.stub(noteRepository, 'create').resolves(3);
      sinon.stub(noteRepository, 'findByIdForUser').resolves(noteRow());

      const note = await noteService.createNote(USER_ID, {
        title: '  Shopping  ',
        content: '<p>Hi</p><script>alert(1)</script><a href="javascript:alert(1)">x</a>',
      });

      expect(create.firstCall.args[0]).to.deep.equal({
        userId: USER_ID,
        title: 'Shopping',
        content: '<p>Hi</p><a>x</a>',
      });
      expect(note).to.deep.equal(EXPECTED_NOTE);
    });

    it('stores an empty string when content is missing', async () => {
      const create = sinon.stub(noteRepository, 'create').resolves(3);
      sinon.stub(noteRepository, 'findByIdForUser').resolves(noteRow({ content: '' }));

      await noteService.createNote(USER_ID, { title: 'Empty' });

      expect(create.firstCall.args[0].content).to.equal('');
    });
  });

  describe('updateNote', () => {
    it('sanitizes and updates the note, then returns it', async () => {
      const update = sinon.stub(noteRepository, 'updateForUser').resolves(true);
      sinon.stub(noteRepository, 'findByIdForUser').resolves(noteRow({ title: 'New' }));

      const note = await noteService.updateNote(USER_ID, 3, {
        title: ' New ',
        content: '<p onclick="steal()">Eggs</p><iframe src="https://evil.example"></iframe>',
      });

      expect(update.firstCall.args).to.deep.equal([3, USER_ID, { title: 'New', content: '<p>Eggs</p>' }]);
      expect(note.title).to.equal('New');
    });

    it('throws 404 when no row was affected', async () => {
      sinon.stub(noteRepository, 'updateForUser').resolves(false);
      const findOne = sinon.stub(noteRepository, 'findByIdForUser');

      const err = await catchError(() => noteService.updateNote(USER_ID, 3, { title: 'x', content: '' }));

      expect(err).to.be.instanceOf(NotFoundError);
      expect(err.message).to.equal('Note not found');
      expect(findOne.called).to.equal(false);
    });
  });

  describe('deleteNote', () => {
    it('deletes the user\'s note', async () => {
      const del = sinon.stub(noteRepository, 'deleteForUser').resolves(true);

      await noteService.deleteNote(USER_ID, 3);

      expect(del.calledOnceWithExactly(3, USER_ID)).to.equal(true);
    });

    it('throws 404 when no row was affected', async () => {
      sinon.stub(noteRepository, 'deleteForUser').resolves(false);

      const err = await catchError(() => noteService.deleteNote(USER_ID, 3));

      expect(err).to.be.instanceOf(NotFoundError);
      expect(err.statusCode).to.equal(404);
    });
  });
});
