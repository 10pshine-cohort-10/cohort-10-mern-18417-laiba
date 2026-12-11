const { expect } = require('chai');
const sinon = require('sinon');

const pool = require('../../src/config/db');
const noteRepository = require('../../src/repositories/noteRepository');

describe('repositories/noteRepository', () => {
  let execute;

  beforeEach(() => {
    execute = sinon.stub(pool, 'execute');
  });

  afterEach(() => {
    const calls = execute.getCalls();
    sinon.restore(); // restore first, so a failed check below can't leak the stub
    // Every notes query must be scoped to a user.
    for (const call of calls) {
      expect(call.args[0]).to.include('user_id');
    }
  });

  describe('findAllByUser', () => {
    it('lists only the user\'s notes, newest updated first, without search', async () => {
      const rows = [{ id: 1 }, { id: 2 }];
      execute.resolves([rows, []]);

      const result = await noteRepository.findAllByUser(5);

      expect(result).to.equal(rows);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.include('WHERE user_id = ?');
      expect(sql).to.not.include('LIKE');
      expect(sql).to.include('ORDER BY updated_at DESC');
      expect(params).to.deep.equal([5]);
    });

    it('searches title and content with escaped LIKE wildcards', async () => {
      execute.resolves([[], []]);

      await noteRepository.findAllByUser(5, '50%_off!');

      const [sql, params] = execute.firstCall.args;
      // The OR must be inside parentheses under the user_id condition; otherwise
      // "user_id = ? AND title LIKE ? OR content LIKE ?" would match other users' notes.
      expect(sql).to.include("WHERE user_id = ? AND (title LIKE ? ESCAPE '!' OR content LIKE ? ESCAPE '!')");
      expect(sql).to.not.include('50%');
      expect(params).to.deep.equal([5, '%50!%!_off!!%', '%50!%!_off!!%']);
    });
  });

  describe('escapeLike', () => {
    it('escapes %, _ and the escape character itself', () => {
      expect(noteRepository.escapeLike('a%b_c!d')).to.equal('a!%b!_c!!d');
      expect(noteRepository.escapeLike('plain text')).to.equal('plain text');
    });
  });

  describe('findByIdForUser', () => {
    it('filters by note id AND user id', async () => {
      const row = { id: 3, user_id: 5 };
      execute.resolves([[row], []]);

      const result = await noteRepository.findByIdForUser(3, 5);

      expect(result).to.equal(row);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.include('WHERE id = ? AND user_id = ?');
      expect(params).to.deep.equal([3, 5]);
    });

    it('returns null when not found (or owned by someone else)', async () => {
      execute.resolves([[], []]);
      expect(await noteRepository.findByIdForUser(3, 6)).to.equal(null);
    });
  });

  describe('create', () => {
    it('inserts with the user id and returns the insertId', async () => {
      execute.resolves([{ insertId: 10 }, undefined]);

      const id = await noteRepository.create({ userId: 5, title: 'T', content: '<p>x</p>' });

      expect(id).to.equal(10);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.equal('INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)');
      expect(params).to.deep.equal([5, 'T', '<p>x</p>']);
    });
  });

  describe('updateForUser', () => {
    it('updates only when id and user_id match and returns true', async () => {
      execute.resolves([{ affectedRows: 1 }, undefined]);

      const updated = await noteRepository.updateForUser(3, 5, { title: 'New', content: '<p>y</p>' });

      expect(updated).to.equal(true);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.include('WHERE id = ? AND user_id = ?');
      expect(params).to.deep.equal(['New', '<p>y</p>', 3, 5]);
    });

    it('returns false when no row matched', async () => {
      execute.resolves([{ affectedRows: 0 }, undefined]);
      expect(await noteRepository.updateForUser(3, 6, { title: 'x', content: '' })).to.equal(false);
    });
  });

  describe('deleteForUser', () => {
    it('deletes only when id and user_id match and returns true', async () => {
      execute.resolves([{ affectedRows: 1 }, undefined]);

      const deleted = await noteRepository.deleteForUser(3, 5);

      expect(deleted).to.equal(true);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.equal('DELETE FROM notes WHERE id = ? AND user_id = ?');
      expect(params).to.deep.equal([3, 5]);
    });

    it('returns false when no row matched', async () => {
      execute.resolves([{ affectedRows: 0 }, undefined]);
      expect(await noteRepository.deleteForUser(3, 6)).to.equal(false);
    });
  });
});
