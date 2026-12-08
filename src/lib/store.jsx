import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { get, idOf, isAdmin, loginKeys, nameOf, statusOf } from "./model";
import defaultLevels from "../../levels.json";
import defaultRounds from "../../rounds.json";

const env = import.meta.env;
export const CFG = {
  files: {
    teachers: env.VITE_TEACHERS_PATH || "Teachers.json",
    students: env.VITE_STUDENTS_PATH || "Students.json",
    classes: env.VITE_CLASSES_PATH || "classes.json",
    levels: env.VITE_LEVELS_PATH || "levels.json",
    rounds: env.VITE_ROUNDS_PATH || "rounds.json",
    finance: env.VITE_FINANCE_PATH || "finance.json",
    notifications: env.VITE_NOTIFICATIONS_PATH || "notifications.json",
    chat: env.VITE_CHAT_PATH || "chat.json",
  },
};
export const KINDS = ["teachers", "students", "classes", "levels", "rounds", "finance", "notifications", "chat"];
const enc = (s) => btoa(unescape(encodeURIComponent(s)));
const dec = (b) => decodeURIComponent(escape(atob(b.replace(/\s/g, ""))));
const urlFor = (p) =>
  `/api/contents/${p.split("/").map(encodeURIComponent).join("/")}`;
const url = (k) => urlFor(CFG.files[k]);
const headers = () => ({
  Accept: "application/vnd.github+json",
  "Content-Type": "application/json",
});
const refQ = () => "";
const accessError = (status) => {
  if (status === 401)
    return "GitHub rejected the server token. Replace DATABASE_GH_TOKEN with a valid token and restart the server.";
  if (status === 403)
    return "GitHub denied access. Give the token Contents read and write permission to the configured repository and authorize SSO if required.";
  return `error ${status}.`;
};

// ---- generic file helpers (used by the Data tools: backups, create, delete) ----
export async function putFile(path, text, msg) {
  const r = await fetch(urlFor(path), {
    method: "PUT",
    headers: headers(),
    body: JSON.stringify({
      message: msg,
      content: enc(text),
    }),
  });
  if (!r.ok) throw new Error(`Could not create ${path} (${accessError(r.status)})`);
}
export async function listDir(dir) {
  const r = await fetch(urlFor(dir) + refQ(), {
    headers: headers(),
    cache: "no-store",
  });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`Could not list ${dir} (${accessError(r.status)})`);
  const j = await r.json();
  return Array.isArray(j) ? j.filter((x) => x.type === "file") : [];
}
export async function deleteFile(path, sha, msg) {
  const r = await fetch(urlFor(path), {
    method: "DELETE",
    headers: headers(),
    body: JSON.stringify({ message: msg, sha }),
  });
  if (!r.ok) throw new Error(`Could not delete ${path} (${accessError(r.status)})`);
}

async function pull(k) {
  const path = CFG.files[k];
  const r = await fetch(url(k) + refQ(), {
    headers: headers(),
    cache: "no-store",
  });
  if (r.status === 404) {
    const rr = await fetch(
      "/api/repository",
      { headers: headers() },
    );
    if (!rr.ok)
      throw new Error(
        "The database could not be found or accessed. Check the server-side database settings.",
      );
    const items = k === "levels" ? defaultLevels : k === "rounds" ? defaultRounds : [];
    return { items, sha: null, wrap: null, json: items, missing: true }; // will be created automatically
  }
  if (r.status === 401 || r.status === 403)
    throw new Error(
      accessError(r.status),
    );
  if (!r.ok) throw new Error(`Database error ${r.status} while reading ${path}.`);
  const j = await r.json();
  let text = j.content ? dec(j.content) : "";
  if (!text && j.size > 0) {
    // large files come back without content
    const raw = await fetch(url(k) + refQ(), {
      headers: { ...headers(), Accept: "application/vnd.github.raw+json" },
    });
    text = await raw.text();
  }
  let json;
  try {
    json = text.trim() ? JSON.parse(text) : [];
  } catch {
    throw new Error(
      `${path} is not valid JSON. Fix or empty the database file, then reload.`,
    );
  }
  let wrap = null,
    items = json;
  if (!Array.isArray(json)) {
    const vals = Object.values(json || {});
    wrap =
      Object.keys(json).find(
        (x) => x === k.toLowerCase() && Array.isArray(json[x]),
      ) ||
      Object.keys(json).find((x) => Array.isArray(json[x])) ||
      null;
    if (wrap) items = json[wrap];
    else if (!vals.length) items = [];
    else if (
      vals.every((v) => v && typeof v === "object" && !Array.isArray(v))
    ) {
      items = Object.entries(json).map(([key, v]) => ({ id: key, ...v }));
      json = items;
    } // {"id": {...}} map becomes a list
    else throw new Error(`${path} does not contain a list of records.`);
  }
  if (k === "levels") items = items.map((level) => typeof level === "string" ? { name: level, fee: 0 } : level);
  return { items, sha: j.sha, wrap, json };
}

// ---- password hashing (PBKDF2, salted) ----
const hex = (buf) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
export async function hashPw(pw, salt) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pw),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bytes = new Uint8Array(salt.match(/../g).map((h) => parseInt(h, 16)));
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: bytes, iterations: 100000 },
      key,
      256,
    ),
  );
}

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState({ state: "idle", msg: "" });
  const [session, setSession] = useState(() =>
    localStorage.getItem("nexo.session"),
  );
  const ref = useRef({}),
    meta = useRef({}),
    chain = useRef(Promise.resolve()),
    pending = useRef({}),
    missing = useRef([]);

  const load = useCallback(async () => {
    try {
      const res = await Promise.all(KINDS.map(pull));
      const d = {};
      missing.current = [];
      KINDS.forEach((k, i) => {
        d[k] = res[i].items;
        meta.current[k] = {
          sha: res[i].sha,
          wrap: res[i].wrap,
          json: res[i].json,
        };
        if (res[i].missing) missing.current.push(k);
      });
      ref.current = d;
      setData(d);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }, []);

  const refreshLiveFiles = useCallback(async () => {
    if (!ref.current.teachers) return;
    try {
      const updates = {};
      for (const kind of ["notifications", "chat"]) {
        if (pending.current[kind]) continue;
        const result = await pull(kind);
        if (pending.current[kind]) continue;
        meta.current[kind] = {
          sha: result.sha,
          wrap: result.wrap,
          json: result.json,
        };
        updates[kind] = result.items;
      }
      if (Object.keys(updates).length) {
        ref.current = { ...ref.current, ...updates };
        setData((current) => current ? { ...current, ...updates } : current);
      }
    } catch (e) {
      setStatus({ state: "error", msg: e.message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!data) return;
    const timer = setInterval(refreshLiveFiles, 20000);
    return () => clearInterval(timer);
  }, [data, refreshLiveFiles]);

  async function push(k, msg) {
    const m = meta.current[k];
    const out = m.wrap
      ? { ...m.json, [m.wrap]: ref.current[k] }
      : ref.current[k];
    const body = {
      message: msg,
      content: enc(JSON.stringify(out, null, 2) + "\n"),
    };
    if (m.sha) body.sha = m.sha;
    const r = await fetch(url(k), {
      method: "PUT",
      headers: headers(),
      body: JSON.stringify(body),
    });
    if (r.status === 409 || r.status === 422) {
      await load();
      throw new Error(
        "Someone else changed the data. The latest version was loaded; please repeat your last change.",
      );
    }
    if (!r.ok)
      throw new Error(
        `Could not save ${CFG.files[k]} (${accessError(r.status)})`,
      );
    const j = await r.json();
    m.sha = j.content.sha;
    m.json = out;
  }

  // Apply a change locally at once, then commit it (changes made in quick succession share one commit).
  const mutate = useCallback(
    (k, fn, msg) => {
      ref.current = { ...ref.current, [k]: fn(ref.current[k]) };
      setData(ref.current);
      setStatus({ state: "saving", msg: "" });
      if (pending.current[k]) return pending.current[k];
      const p = chain.current
        .then(() => {
          pending.current[k] = null;
          return push(k, msg);
        })
        .then(() => {
          setStatus({ state: "saved", msg: "" });
          return true;
        })
        .catch((e) => {
          setStatus({ state: "error", msg: e.message });
          return false;
        });
      pending.current[k] = p;
      chain.current = p;
      return p;
    },
    [load],
  );

  // Files that did not exist yet are created right after loading.
  useEffect(() => {
    if (data && missing.current.length) {
      const m = missing.current;
      missing.current = [];
      m.forEach((k) => mutate(k, (l) => l, `Create ${CFG.files[k]}`));
    }
  }, [data, mutate]);

  const found =
    data && session
      ? data.teachers.find((t) => String(idOf(t)) === session)
      : null;
  const user =
    found && (isAdmin(found) || statusOf(found) === "approved") ? found : null;
  const hasAdmin = !!data && data.teachers.some(isAdmin);

  async function setPassword(rec, pw) {
    const salt = randomHex(16),
      h = await hashPw(pw, salt),
      id = idOf(rec);
    return mutate(
      "teachers",
      (l) =>
        l.map((t) => {
          if (idOf(t) !== id) return t;
          const { password, ...rest } = t;
          return { ...rest, passwordHash: h, salt };
        }),
      `Update credentials: ${nameOf(rec)}`,
    );
  }
  async function login(identifier, pw) {
    const key = identifier.trim().toLowerCase();
    const rec = ref.current.teachers.find((t) => loginKeys(t).includes(key));
    const bad = new Error("Incorrect username or password.");
    if (!rec) throw bad;
    const h = get(rec, "hash"),
      s = get(rec, "salt"),
      plain = get(rec, "plain");
    const ok =
      h && s
        ? (await hashPw(pw, s)) === h
        : plain !== undefined && String(plain) === pw;
    if (!ok) throw bad;
    const st = statusOf(rec);
    if (!isAdmin(rec) && st === "pending")
      throw new Error("Your account is waiting for admin approval.");
    if (st === "rejected")
      throw new Error(
        "This account request was declined. Please contact the admin.",
      );
    if (!(h && s)) await setPassword(rec, pw); // upgrade an old plain-text password to a hash
    localStorage.setItem("nexo.session", String(idOf(rec)));
    setSession(String(idOf(rec)));
  }
  async function create(f, role) {
    const taken = [f.username, f.email]
      .filter(Boolean)
      .map((x) => x.trim().toLowerCase());
    if (
      ref.current.teachers.some((t) =>
        loginKeys(t).some((k) => taken.includes(k)),
      )
    )
      throw new Error("That username or email is already registered.");
    const salt = randomHex(16);
    const rec = {
      id: (role === "admin" ? "adm" : "tch") + Date.now().toString(36),
      name: f.name.trim(),
      username: f.username.trim(),
      email: (f.email || "").trim(),
      phone: (f.phone || "").trim(),
      subject: (f.subject || "").trim(),
      role,
      status: role === "admin" ? "approved" : "pending",
      passwordHash: await hashPw(f.password, salt),
      salt,
      createdAt: new Date().toISOString(),
    };
    if (
      !(await mutate(
        "teachers",
        (l) => [...l, rec],
        `New ${role} account: ${rec.name}`,
      ))
    )
      throw new Error("Could not save the account. Please try again.");
    return rec;
  }
  const signup = (f) => create(f, "teacher");
  async function setupAdmin(f) {
    if (hasAdmin) throw new Error("An admin account already exists.");
    const rec = await create(f, "admin");
    localStorage.setItem("nexo.session", String(idOf(rec)));
    setSession(String(idOf(rec)));
  }
  async function changePassword(oldPw, newPw) {
    const h = get(user, "hash"),
      s = get(user, "salt");
    if (!(h && s && (await hashPw(oldPw, s)) === h))
      throw new Error("Your current password is not correct.");
    await setPassword(user, newPw);
  }
  const logout = () => {
    localStorage.removeItem("nexo.session");
    setSession(null);
  };

  return (
    <Ctx.Provider
      value={{
        data,
        error,
        status,
        reload: load,
        refreshNotifications: refreshLiveFiles,
        mutate,
        user,
        hasAdmin,
        login,
        signup,
        setupAdmin,
        setPassword,
        changePassword,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
