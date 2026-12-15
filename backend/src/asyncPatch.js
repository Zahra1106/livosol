// Express 4 doesn't forward rejected promises from async handlers; this makes it do so.
const Layer = require('express/lib/router/layer');
Layer.prototype.handle_request = function (req, res, next) {
  const fn = this.handle;
  if (fn.length > 3) return next();
  try {
    const r = fn(req, res, next);
    if (r && typeof r.catch === 'function') r.catch(next);
  } catch (e) { next(e); }
};
