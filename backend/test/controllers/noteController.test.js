const { expect } = require('chai');
const sinon = require('sinon');

const noteService = require('../../src/services/noteService');
const noteController = require('../../src/controllers/noteController');
const { mockReq, mockRes } = require('../helpers/mockExpress');
const { catchError } = require('../helpers/catchError');

const AUTH_USER = { id: 5, email: 'ann@example.com' };
const NOTE = { id: 3, title: 'Shopping', content: '<p>Milk</p>' };

describe('controllers/noteController', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('list: passes user id + search and responds 200 { notes }', async () => {
    const listNotes = sinon.stub(noteService, 'listNotes').resolves([NOTE]);
    const res = mockRes();

    await noteController.list(mockReq({ user: AUTH_USER, query: { search: 'milk' } }), res);

    expect(listNotes.calledOnceWithExactly(5, 'milk')).to.equal(true);
    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.calledOnceWithExactly({ notes: [NOTE] })).to.equal(true);
  });

  it('getOne: converts the id param to a number and responds 200 { note }', async () => {
    const getNote = sinon.stub(noteService, 'getNote').resolves(NOTE);
    const res = mockRes();

    await noteController.getOne(mockReq({ user: AUTH_USER, params: { id: '3' } }), res);

    expect(getNote.calledOnceWithExactly(5, 3)).to.equal(true);
    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.calledOnceWithExactly({ note: NOTE })).to.equal(true);
  });

  it('create: passes only title/content and responds 201 { note }', async () => {
    const createNote = sinon.stub(noteService, 'createNote').resolves(NOTE);
    const res = mockRes();

    await noteController.create(
      mockReq({ user: AUTH_USER, body: { title: 'Shopping', content: '<p>Milk</p>', user_id: 999 } }),
      res
    );

    expect(createNote.firstCall.args).to.deep.equal([5, { title: 'Shopping', content: '<p>Milk</p>' }]);
    expect(res.status.calledOnceWithExactly(201)).to.equal(true);
    expect(res.json.calledOnceWithExactly({ note: NOTE })).to.equal(true);
  });

  it('update: responds 200 { note }', async () => {
    const updateNote = sinon.stub(noteService, 'updateNote').resolves(NOTE);
    const res = mockRes();

    await noteController.update(
      mockReq({ user: AUTH_USER, params: { id: '3' }, body: { title: 'New', content: '' } }),
      res
    );

    expect(updateNote.firstCall.args).to.deep.equal([5, 3, { title: 'New', content: '' }]);
    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
  });

  it('remove: responds 204 with no body', async () => {
    const deleteNote = sinon.stub(noteService, 'deleteNote').resolves();
    const res = mockRes();

    await noteController.remove(mockReq({ user: AUTH_USER, params: { id: '3' } }), res);

    expect(deleteNote.calledOnceWithExactly(5, 3)).to.equal(true);
    expect(res.status.calledOnceWithExactly(204)).to.equal(true);
    expect(res.end.calledOnce).to.equal(true);
    expect(res.json.called).to.equal(false);
  });

  it('lets service errors bubble up', async () => {
    const notFound = new Error('Note not found');
    sinon.stub(noteService, 'getNote').rejects(notFound);

    const err = await catchError(() =>
      noteController.getOne(mockReq({ user: AUTH_USER, params: { id: '3' } }), mockRes())
    );

    expect(err).to.equal(notFound);
  });
});
