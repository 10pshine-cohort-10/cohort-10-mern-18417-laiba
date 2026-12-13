const authService = require('../services/authService');

// Controllers only read the request, call the service and send the response.
// Express 5 forwards rejected promises to the global error handler automatically.

async function signup(req, res) {
  const { name, email, password } = req.body;
  const result = await authService.signup({ name, email, password });
  res.status(201).json(result);
}

async function login(req, res) {
  const { email, password } = req.body;
  const result = await authService.login({ email, password });
  res.status(200).json(result);
}

function logout(req, res) {
  authService.logout(req.user);
  res.status(200).json({ message: 'Logged out successfully' });
}

async function me(req, res) {
  const user = await authService.getProfile(req.user.id);
  res.status(200).json({ user });
}

module.exports = { signup, login, logout, me };
