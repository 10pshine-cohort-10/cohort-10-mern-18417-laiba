/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.{js,jsx}'],
  setupFiles: ['<rootDir>/test/polyfills.js'],
  setupFilesAfterEnv: ['<rootDir>/test/setupTests.js'],
  moduleNameMapper: {
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '\\.(png|jpe?g|gif|webp|avif|svg|ico)$': '<rootDir>/test/mocks/fileMock.js',
  },
  // Every test starts with fresh mocks: calls AND implementations are reset
  // (in Jest 30, restoreMocks alone doesn't touch mocks made in jest.mock factories).
  resetMocks: true,
  restoreMocks: true,
  collectCoverageFrom: [
    'src/**/*.{js,jsx}',
    '!src/main.jsx', // only mounts the app
    '!src/config.js', // reads import.meta.env, mocked in tests
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'], // lcov is used by SonarQube
};
