import http from "node:http";
import { attachRequestLogger } from "./lib/logger.js";
import { handleRoute } from "./router.js";
import { sendJson } from "./lib/httpHelpers.js";

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer(async (req, res) => {
  attachRequestLogger(req, res);

  try {
    await handleRoute(req, res);
  } catch (err) {
    console.error("Unhandled server error:", err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: "Internal Server Error" });
    }
  }
});

server.listen(PORT, () => {
  console.log(`City Bike Sharing A1 server running on http://localhost:${PORT}`);
});
