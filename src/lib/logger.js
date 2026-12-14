export function attachRequestLogger(req, res) {
  const startedAt = process.hrtime.bigint();

  res.on("finish", () => {
    const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const method = req.method || "UNKNOWN";
    const url = req.url || "/";
    const status = res.statusCode;
    console.log(`[${new Date().toISOString()}] ${method} ${url} -> ${status} (${elapsedMs.toFixed(2)} ms)`);
  });
}
