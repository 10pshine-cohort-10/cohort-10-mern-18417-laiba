const { expect } = require('chai');

const {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require('../../src/utils/AppError');

describe('utils/AppError', () => {
  it('stores message, statusCode and isOperational', () => {
    const err = new AppError('Oops', 418);
    expect(err).to.be.instanceOf(Error);
    expect(err.message).to.equal('Oops');
    expect(err.statusCode).to.equal(418);
    expect(err.isOperational).to.equal(true);
    expect(err.name).to.equal('AppError');
    expect(err.stack).to.be.a('string');
  });

  it('defaults to 500 and can be marked non-operational', () => {
    expect(new AppError('x').statusCode).to.equal(500);
    expect(new AppError('x', 500, false).isOperational).to.equal(false);
  });

  it('has subclasses with the right status codes and default messages', () => {
    const cases = [
      [BadRequestError, 400, 'Bad request'],
      [UnauthorizedError, 401, 'Unauthorized'],
      [ForbiddenError, 403, 'Forbidden'],
      [NotFoundError, 404, 'Not found'],
      [ConflictError, 409, 'Conflict'],
    ];
    for (const [ErrorClass, status, message] of cases) {
      const err = new ErrorClass();
      expect(err).to.be.instanceOf(AppError);
      expect(err.statusCode).to.equal(status);
      expect(err.message).to.equal(message);
      expect(err.name).to.equal(ErrorClass.name);
      expect(new ErrorClass('Custom').message).to.equal('Custom');
    }
  });
});
