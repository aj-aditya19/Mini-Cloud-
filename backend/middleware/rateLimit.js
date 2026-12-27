export default function rateLimit({
  max = 10,
  windowMs = 15 * 60 * 1000,
} = {}) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [key, v] of hits) if (v.reset <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = `${req.ip}:${String(req.body?.email || "").toLowerCase()}`;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now)
      hits.set(key, (entry = { count: 0, reset: now + windowMs }));

    if (++entry.count > max) {
      const mins = Math.ceil((entry.reset - now) / 60000);
      return res.status(429).json({
        message: `Too many attempts. Please try again in ${mins} minute${mins === 1 ? "" : "s"}.`,
      });
    }
    next();
  };
}
