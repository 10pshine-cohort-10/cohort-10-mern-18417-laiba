const { expect } = require('chai');
const sinon = require('sinon');
const dotenv = require('dotenv');

const ENV_PATH = require.resolve('../../src/config/env');

/**
 * Loads a fresh copy of env.js with the given changes to process.env.
 * dotenv.config is stubbed so the real backend/.env file is never read.
 */
function loadEnvWith(changes) {
  const saved = { ...process.env };
  const cached = require.cache[ENV_PATH];
  const configStub = sinon.stub(dotenv, 'config').returns({ parsed: {} });

  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  delete require.cache[ENV_PATH];

  try {
    return require(ENV_PATH);
  } finally {
    configStub.restore();
    process.env = saved;
    require.cache[ENV_PATH] = cached; // other modules keep using the original config
  }
}

describe('config/env', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('builds the config object from environment variables', () => {
    const config = loadEnvWith({ PORT: '6000', DB_PORT: '3307', JWT_EXPIRES_IN: '2h' });

    expect(config.port).to.equal(6000);
    expect(config.db.port).to.equal(3307);
    expect(config.db.database).to.equal(process.env.DB_NAME);
    expect(config.jwt.expiresIn).to.equal('2h');
  });

  it('uses defaults for optional variables', () => {
    const config = loadEnvWith({
      PORT: undefined,
      DB_PORT: undefined,
      NODE_ENV: undefined,
      JWT_EXPIRES_IN: undefined,
      LOG_LEVEL: undefined,
      CLIENT_URL: undefined,
    });

    expect(config.port).to.equal(5000);
    expect(config.db.port).to.equal(3306);
    expect(config.nodeEnv).to.equal('development');
    expect(config.jwt.expiresIn).to.equal('1d');
    expect(config.logLevel).to.equal('info');
    expect(config.clientUrl).to.equal('http://localhost:5173');
  });

  it('throws a clear error listing every missing required variable', () => {
    expect(() => loadEnvWith({ DB_PASSWORD: undefined, JWT_SECRET: '   ' })).to.throw(
      /Missing required environment variable\(s\): DB_PASSWORD, JWT_SECRET/
    );
  });

  it('throws when a port is not a valid number', () => {
    expect(() => loadEnvWith({ PORT: 'abc' })).to.throw(/PORT must be a valid port number/);
    expect(() => loadEnvWith({ DB_PORT: '70000' })).to.throw(/DB_PORT must be a valid port number/);
  });
});
