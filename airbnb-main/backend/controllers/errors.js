exports.notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    error: `Cannot ${req.method} ${req.originalUrl} - Route not found`,
    hint: "Frontend runs on http://localhost:5173, API endpoints start with /api"
  });
};
