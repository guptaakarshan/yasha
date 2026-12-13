export const notFoundHandler = (req, res) => res.status(404).json({ success: false, error: 'NotFound', message: 'API endpoint not found' });
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const suppliedStatus = err.status || err.statusCode;
  let status = Number.isInteger(suppliedStatus) && suppliedStatus >= 400 && suppliedStatus <= 599 ? suppliedStatus : 500;
  let error = 'InternalServerError';
  let message = 'An unexpected error occurred';
  if (err.name === 'VersionError') { status = 409; error = 'Conflict'; message = 'Record changed; reload and retry'; }
  else if (err.name === 'ValidationError') { status = 400; error = 'ValidationError'; message = 'Request validation failed'; }
  else if (err.code === 11000) { status = 409; error = 'Conflict'; message = 'A record with these details already exists'; }
  else if (err.name === 'CastError') { status = 400; error = 'InvalidFormat'; message = 'Invalid identifier'; }
  else if (err.type === 'entity.parse.failed') { status = 400; error = 'InvalidJSON'; message = 'Request body must be valid JSON'; }
  else if (err.type === 'entity.too.large') { status = 413; error = 'PayloadTooLarge'; message = 'Request body is too large'; }
  else if (status >= 400 && status < 500) { error = 'RequestError'; message = err.message; }
  if (status >= 500) console.error('API request failed', { method: req.method, path: req.path, name: err.name });
  res.status(status).json({ success: false, error, message });
};
