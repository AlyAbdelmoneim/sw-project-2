import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { prisma } from "./prisma.js";
import { signToken, verifyToken, authHeaderToken } from "@study-buddy/shared";
import { publishUserRegistered } from "./kafka.js";

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3001;
const JWT_SECRET = process.env.JWT_SECRET ?? "dev-secret-change-me";

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const token = authHeaderToken(req.headers.authorization);
  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  try {
    const payload = verifyToken(JWT_SECRET, token);
    (req as express.Request & { userId: string }).userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "user" });
});

app.post("/register", async (req, res) => {
  const { email, password, name, university, academicYear, contactEmail, contactPhone } =
    req.body ?? {};
  if (!email || !password || !name) {
    res.status(400).json({ error: "email, password, and name are required" });
    return;
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const correlationId = (req.headers["x-correlation-id"] as string) || randomUUID();
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      university: university ?? null,
      academicYear: academicYear ?? null,
      contactEmail: contactEmail ?? null,
      contactPhone: contactPhone ?? null,
    },
  });
  await publishUserRegistered(correlationId, user.id, user.email);
  const token = signToken(JWT_SECRET, { sub: user.id, email: user.email });
  res.status(201).json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      university: user.university,
      academicYear: user.academicYear,
      contactEmail: user.contactEmail,
      contactPhone: user.contactPhone,
    },
  });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "email and password required" });
    return;
  }
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }
  const token = signToken(JWT_SECRET, { sub: user.id, email: user.email });
  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      university: user.university,
      academicYear: user.academicYear,
      contactEmail: user.contactEmail,
      contactPhone: user.contactPhone,
    },
  });
});

app.get("/me", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    university: user.university,
    academicYear: user.academicYear,
    contactEmail: user.contactEmail,
    contactPhone: user.contactPhone,
  });
});

app.patch("/me", requireAuth, async (req, res) => {
  const userId = (req as express.Request & { userId: string }).userId;
  const { name, university, academicYear, contactEmail, contactPhone } = req.body ?? {};
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(name !== undefined && { name }),
      ...(university !== undefined && { university }),
      ...(academicYear !== undefined && { academicYear }),
      ...(contactEmail !== undefined && { contactEmail }),
      ...(contactPhone !== undefined && { contactPhone }),
    },
  });
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    university: user.university,
    academicYear: user.academicYear,
    contactEmail: user.contactEmail,
    contactPhone: user.contactPhone,
  });
});

app.listen(PORT, () => {
  console.log(`user-service listening on ${PORT}`);
});
