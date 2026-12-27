// Logging in, signing up and recovering an account go through the same code as everything else, with a much tighter limit in front.
import api from './api.mjs';
export default (req, context) => api(req, context);
export const config = { path: ['/api/login', '/api/signup', '/api/recover'], rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
