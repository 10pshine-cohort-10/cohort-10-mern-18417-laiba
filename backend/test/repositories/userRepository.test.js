const { expect } = require('chai');
const sinon = require('sinon');

const pool = require('../../src/config/db');
const userRepository = require('../../src/repositories/userRepository');

describe('repositories/userRepository', () => {
  let execute;

  beforeEach(() => {
    execute = sinon.stub(pool, 'execute');
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('findByEmail', () => {
    it('uses a placeholder for the email and returns the row (with password_hash)', async () => {
      const row = { id: 1, name: 'Ann', email: 'ann@example.com', password_hash: 'hash' };
      execute.resolves([[row], []]);

      const result = await userRepository.findByEmail('ann@example.com');

      expect(result).to.equal(row);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.include('WHERE email = ?');
      expect(sql).to.include('password_hash');
      expect(sql).to.not.include('ann@example.com');
      expect(params).to.deep.equal(['ann@example.com']);
    });

    it('returns null when no user has that email', async () => {
      execute.resolves([[], []]);
      expect(await userRepository.findByEmail('nobody@example.com')).to.equal(null);
    });
  });

  describe('findById', () => {
    it('never selects password_hash', async () => {
      const row = { id: 5, name: 'Ann', email: 'ann@example.com' };
      execute.resolves([[row], []]);

      const result = await userRepository.findById(5);

      expect(result).to.equal(row);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.include('WHERE id = ?');
      expect(sql).to.not.include('password_hash');
      expect(params).to.deep.equal([5]);
    });

    it('returns null when the user does not exist', async () => {
      execute.resolves([[], []]);
      expect(await userRepository.findById(999)).to.equal(null);
    });
  });

  describe('create', () => {
    it('inserts with placeholders and returns the insertId', async () => {
      execute.resolves([{ insertId: 42, affectedRows: 1 }, undefined]);

      const id = await userRepository.create({ name: 'Ann', email: 'ann@example.com', passwordHash: 'hashed' });

      expect(id).to.equal(42);
      const [sql, params] = execute.firstCall.args;
      expect(sql).to.equal('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
      expect(params).to.deep.equal(['Ann', 'ann@example.com', 'hashed']);
    });
  });
});
