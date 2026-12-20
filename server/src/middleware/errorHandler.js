export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Endpoint not found.' });
}

export function errorHandler(err, _req, res, _next) {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) {
    console.error('[Healthy Server Error]', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Something went wrong on our end. Please try again.' : err.message,
    ...(err.details ? { details: err.details } : {})
  });
}
