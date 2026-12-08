import { createRepositoryApi } from "../server/repositoryApi.js";

const handleRepositoryApi = createRepositoryApi(process.env);

export default async function handler(req, res) {
  try {
    await handleRepositoryApi(req, res);
  } catch (error) {
    console.error("Vercel repository API request failed:", error);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ message: "The database API could not process the request." }));
    }
  }
}
