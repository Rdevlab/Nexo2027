const FILE_ENV = {
  teachers: "DATABASE_TEACHERS_PATH",
  students: "DATABASE_STUDENTS_PATH",
  classes: "DATABASE_CLASSES_PATH",
  levels: "DATABASE_LEVELS_PATH",
  rounds: "DATABASE_ROUNDS_PATH",
  finance: "DATABASE_FINANCE_PATH",
  notifications: "DATABASE_NOTIFICATIONS_PATH",
  chat: "DATABASE_CHAT_PATH",
};

const FILE_DEFAULTS = {
  teachers: "Teachers.json",
  students: "Students.json",
  classes: "classes.json",
  levels: "levels.json",
  rounds: "rounds.json",
  finance: "finance.json",
  notifications: "notifications.json",
  chat: "chat.json",
};

function json(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(value));
}

function validPath(path) {
  return path
    && !path.includes("\\")
    && !path.split("/").some((part) => !part || part === "." || part === "..")
    && path.length <= 500;
}

function readBody(req) {
  if (req.body !== undefined) {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      return Promise.resolve(body && typeof body === "object" ? body : {});
    } catch {
      return Promise.reject(new Error("Request body must be valid JSON."));
    }
  }

  return new Promise((resolve, reject) => {
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 6_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    req.on("error", reject);
  });
}

export function createRepositoryApi(env) {
  const owner = env.DATABASE_GH_OWNER || "";
  const repo = env.DATABASE_GH_REPO || "";
  const branch = env.DATABASE_GH_BRANCH || "main";
  const token = env.DATABASE_GH_TOKEN || "";
  const paths = Object.fromEntries(
    Object.entries(FILE_ENV).map(([kind, key]) => [
      kind,
      env[key] || env[`VITE_${key.slice("DATABASE_".length)}`] || FILE_DEFAULTS[kind],
    ]),
  );
  const allowedPaths = new Set(Object.values(paths));
  const apiBase = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  return async function handleRepositoryApi(req, res) {
    const requestUrl = new URL(req.url || "/", "http://localhost");
    if (!requestUrl.pathname.startsWith("/api/")) return false;
    if (!owner || !repo || !token) {
      json(res, 503, { message: "Server database settings are incomplete." });
      return true;
    }

    const origin = req.headers.origin;
    const host = req.headers.host;
    if (origin && new URL(origin).host !== host) {
      json(res, 403, { message: "Cross-origin database requests are not allowed." });
      return true;
    }

    let targetUrl;
    let payload;
    if (requestUrl.pathname === "/api/repository" && req.method === "GET") {
      targetUrl = apiBase;
    } else if (requestUrl.pathname.startsWith("/api/contents/")) {
      let path;
      try {
        path = requestUrl.pathname.slice("/api/contents/".length)
          .split("/")
          .map(decodeURIComponent)
          .join("/");
      } catch {
        json(res, 400, { message: "Invalid repository path." });
        return true;
      }
      if (!validPath(path) || !(allowedPaths.has(path) || path === "backup" || path.startsWith("backup/"))) {
        json(res, 404, { message: "Repository path is not available through this application." });
        return true;
      }
      if (!["GET", "PUT", "DELETE"].includes(req.method)) {
        json(res, 405, { message: "Method not allowed." });
        return true;
      }
      if (req.method === "DELETE" && !path.startsWith("backup/")) {
        json(res, 403, { message: "Only backup files can be deleted through this application." });
        return true;
      }
      targetUrl = `${apiBase}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;
      if (req.method === "GET") {
        targetUrl += `?ref=${encodeURIComponent(branch)}`;
      } else {
        try {
          payload = await readBody(req);
        } catch (error) {
          json(res, 400, { message: error.message });
          return true;
        }
        if (typeof payload.message !== "string" || !payload.message.trim()) {
          json(res, 400, { message: "A commit message is required." });
          return true;
        }
        payload.branch = branch;
      }
    } else {
      json(res, 404, { message: "API route not found." });
      return true;
    }

    try {
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: req.headers.accept?.includes("application/vnd.github.raw+json")
          ? "application/vnd.github.raw+json"
          : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      };
      if (payload) headers["Content-Type"] = "application/json";
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        ...(payload ? { body: JSON.stringify(payload) } : {}),
        cache: "no-store",
      });
      const responseBody = await upstream.text();
      res.writeHead(upstream.status, {
        "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(responseBody);
    } catch (error) {
      json(res, 502, { message: `Database service request failed: ${error.message}` });
    }
    return true;
  };
}
