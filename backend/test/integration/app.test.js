const { expect } = require('chai');
const sinon = require('sinon');
const request = require('supertest');

const app = require('../../src/app');
const pool = require('../../src/config/db');
const { installInMemoryRepos } = require('../helpers/inMemoryRepos');

// Full HTTP tests through the real Express app (routes, middlewares, controllers,
// services). Only the repositories / DB pool are replaced, so no MySQL is needed.

describe('integration: Express app', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('GET /api/health', () => {
    it('returns 200 when the database answers', async () => {
      sinon.stub(pool, 'query').resolves([[{ 1: 1 }], []]);

      const res = await request(app).get('/api/health');

      expect(res.status).to.equal(200);
      expect(res.body).to.deep.equal({ status: 'ok', database: 'up' });
    });

    it('returns 503 when the database is down', async () => {
      sinon.stub(pool, 'query').rejects(Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }));

      const res = await request(app).get('/api/health');

      expect(res.status).to.equal(503);
      expect(res.body).to.deep.equal({ status: 'error', database: 'down' });
    });
  });

  describe('general behaviour', () => {
    it('returns a JSON 404 with a request id for unknown routes', async () => {
      const res = await request(app).get('/api/does-not-exist');

      expect(res.status).to.equal(404);
      expect(res.body.error.message).to.equal('Route not found: GET /api/does-not-exist');
      expect(res.body.error.requestId).to.equal(res.headers['x-request-id']);
    });

    it('returns 400 for an invalid JSON body', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": bad');

      expect(res.status).to.equal(400);
      expect(res.body.error.message).to.equal('Invalid JSON in request body');
    });

    it('reuses a safe incoming X-Request-Id and replaces an unsafe one', async () => {
      const safe = await request(app).get('/api/nope').set('X-Request-Id', 'abc-123');
      const unsafe = await request(app).get('/api/nope').set('X-Request-Id', 'bad id <script>');

      expect(safe.headers['x-request-id']).to.equal('abc-123');
      expect(unsafe.headers['x-request-id']).to.not.equal('bad id <script>');
      expect(unsafe.headers['x-request-id']).to.match(/^[0-9a-f-]{36}$/);
    });
  });

  describe('auth + notes flow', () => {
    let store;

    beforeEach(() => {
      store = installInMemoryRepos();
    });

    async function signupAndLogin(name, email) {
      const password = 'Secret123';
      const signup = await request(app).post('/api/auth/signup').send({ name, email, password });
      expect(signup.status).to.equal(201);

      const login = await request(app).post('/api/auth/login').send({ email, password });
      expect(login.status).to.equal(200);
      return `Bearer ${login.body.token}`;
    }

    it('signup -> login -> create -> list -> other user gets 404 -> delete 204', async () => {
      // Signup + login as user A
      const tokenA = await signupAndLogin('Ann', 'ann@example.com');
      expect(store.users[0].password_hash).to.match(/^\$2[aby]\$12\$/);

      // Duplicate signup and wrong password
      const dup = await request(app)
        .post('/api/auth/signup')
        .send({ name: 'Ann', email: 'ANN@example.com', password: 'Secret123' });
      expect(dup.status).to.equal(409);
      const wrong = await request(app).post('/api/auth/login').send({ email: 'ann@example.com', password: 'Nope12345' });
      expect(wrong.status).to.equal(401);
      expect(wrong.body.error.message).to.equal('Invalid email or password');

      // /me never exposes the password hash
      const me = await request(app).get('/api/auth/me').set('Authorization', tokenA);
      expect(me.status).to.equal(200);
      expect(me.body.user.email).to.equal('ann@example.com');
      expect(JSON.stringify(me.body)).to.not.include('password');

      // Create a note (script tag is removed)
      const created = await request(app)
        .post('/api/notes')
        .set('Authorization', tokenA)
        .send({ title: '  Shopping ', content: '<p>Milk</p><script>alert(1)</script>' });
      expect(created.status).to.equal(201);
      expect(created.body.note).to.include({ title: 'Shopping', content: '<p>Milk</p>' });
      const noteId = created.body.note.id;

      // List + search
      const list = await request(app).get('/api/notes').set('Authorization', tokenA);
      expect(list.status).to.equal(200);
      expect(list.body.notes).to.have.length(1);
      const search = await request(app).get('/api/notes?search=Milk').set('Authorization', tokenA);
      expect(search.body.notes).to.have.length(1);
      // Case-insensitive like MySQL: "milk" finds "Milk"
      const lowerSearch = await request(app).get('/api/notes?search=milk').set('Authorization', tokenA);
      expect(lowerSearch.body.notes).to.have.length(1);
      expect(lowerSearch.body.notes[0].id).to.equal(noteId);

      // Update
      const updated = await request(app)
        .put(`/api/notes/${noteId}`)
        .set('Authorization', tokenA)
        .send({ title: 'Shopping v2', content: '<p>Eggs</p>' });
      expect(updated.status).to.equal(200);
      expect(updated.body.note.title).to.equal('Shopping v2');

      // User B cannot see, change or delete A's note
      const tokenB = await signupAndLogin('Bob', 'bob@example.com');
      const bGet = await request(app).get(`/api/notes/${noteId}`).set('Authorization', tokenB);
      const bPut = await request(app)
        .put(`/api/notes/${noteId}`)
        .set('Authorization', tokenB)
        .send({ title: 'hacked', content: '' });
      const bDelete = await request(app).delete(`/api/notes/${noteId}`).set('Authorization', tokenB);
      const bList = await request(app).get('/api/notes').set('Authorization', tokenB);
      for (const res of [bGet, bPut, bDelete]) {
        expect(res.status).to.equal(404);
        expect(res.body.error.message).to.equal('Note not found');
      }
      expect(bList.body.notes).to.deep.equal([]);
      expect(store.notes[0].title).to.equal('Shopping v2'); // unchanged

      // Logout, delete, then it's gone
      const logout = await request(app).post('/api/auth/logout').set('Authorization', tokenA);
      expect(logout.status).to.equal(200);
      const del = await request(app).delete(`/api/notes/${noteId}`).set('Authorization', tokenA);
      expect(del.status).to.equal(204);
      expect(del.text).to.equal('');
      const gone = await request(app).get(`/api/notes/${noteId}`).set('Authorization', tokenA);
      expect(gone.status).to.equal(404);
    });

    it('lists newest updated first and never reuses a deleted note id', async () => {
      const token = await signupAndLogin('Ann', 'ann@example.com');
      const create = (title) => request(app).post('/api/notes').set('Authorization', token).send({ title });

      const first = (await create('First')).body.note;
      const second = (await create('Second')).body.note;
      // Same timestamp is possible in fast tests, so id DESC breaks the tie
      const list = await request(app).get('/api/notes').set('Authorization', token);
      expect(list.body.notes.map((n) => n.id)).to.deep.equal([second.id, first.id]);

      // Updating the older note moves it to the top
      store.notes.find((n) => n.id === first.id).updated_at = new Date(Date.now() + 60_000);
      const reordered = await request(app).get('/api/notes').set('Authorization', token);
      expect(reordered.body.notes.map((n) => n.id)).to.deep.equal([first.id, second.id]);

      // Delete the newest, create again: the id is new, like AUTO_INCREMENT
      await request(app).delete(`/api/notes/${second.id}`).set('Authorization', token).expect(204);
      const third = (await create('Third')).body.note;
      expect(third.id).to.be.greaterThan(second.id);
    });

    it('protects notes routes and validates input', async () => {
      const noToken = await request(app).get('/api/notes');
      expect(noToken.status).to.equal(401);
      expect(noToken.headers['www-authenticate']).to.equal('Bearer realm="notes-api"');

      const tokenA = await signupAndLogin('Ann', 'ann@example.com');
      const badId = await request(app).get('/api/notes/abc').set('Authorization', tokenA);
      expect(badId.status).to.equal(400);
      const noTitle = await request(app).post('/api/notes').set('Authorization', tokenA).send({ content: 'x' });
      expect(noTitle.status).to.equal(400);
      expect(noTitle.body.error.message).to.equal('Title is required');
    });
  });
});
