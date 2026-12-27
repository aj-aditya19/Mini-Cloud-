import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import auth from "../middleware/auth.js";
import rateLimit from "../middleware/rateLimit.js";
import wrap from "../utils/asyncHandler.js";

const router = Router();
const limiter = rateLimit({ max: 10 });

const sign = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email });

router.post(
  "/register",
  limiter,
  wrap(async (req, res) => {
    const { name, email, password } = req.body || {};
    if (
      ![name, email, password].every((v) => typeof v === "string" && v.trim())
    )
      return res
        .status(400)
        .json({ message: "Name, email, and password are all required" });
    if (password.length < 6)
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });

    if (await User.findOne({ email: email.trim().toLowerCase() }))
      return res
        .status(409)
        .json({ message: "An account already exists for this email" });

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  }),
);

router.post(
  "/login",
  limiter,
  wrap(async (req, res) => {
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || "");
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: "Incorrect email or password" });

    res.json({ token: sign(user), user: publicUser(user) });
  }),
);

router.get(
  "/me",
  auth,
  wrap(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(401).json({ message: "User not found" });
    res.json({ user: publicUser(user) });
  }),
);

export default router;
