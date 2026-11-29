import { createApiApp } from "./index.js";

const PORT = Number(process.env.API_PORT || 4000);
const app = createApiApp();

app.listen(PORT, "127.0.0.1", () => {
  console.log(`Tracekit Express API Gateway listening on http://127.0.0.1:${PORT}`);
});
