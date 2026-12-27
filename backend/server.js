import "dotenv/config";
import express from "express";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import fileRoutes from "./routes/files.js";
import shareRoutes from "./routes/share.js";

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

app.get("/", (req, res) => res.send("Mini Cloud API is running"));
app.use("/api/auth", authRoutes);
app.use("/api/files", fileRoutes);
app.use("/api/share", shareRoutes);

app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE")
    return res.status(413).json({
      message: `File exceeds the ${process.env.MAX_STORAGE_MB || 10} MB limit`,
    });
  if (err.name === "CastError")
    return res.status(404).json({ message: "File not found" });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ message: "Invalid request" });
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: "Server error" });
});

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() =>
    app.listen(PORT, () => console.log(`Server: http://localhost:${PORT}`)),
  )
  .catch((e) => {
    console.error("DB connect fail:", e.message);
    process.exit(1);
  });
