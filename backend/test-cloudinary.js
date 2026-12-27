import "dotenv/config";
import crypto from "crypto";

const {
  CLOUDINARY_CLOUD_NAME: cloud,
  CLOUDINARY_API_KEY: key,
  CLOUDINARY_API_SECRET: secret,
} = process.env;

const timestamp = Math.floor(Date.now() / 1000);
const folder = "mini-cloud/test";
const signature = crypto
  .createHash("sha1")
  .update(`folder=${folder}&timestamp=${timestamp}${secret}`)
  .digest("hex");

const form = new FormData();
form.append(
  "file",
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
);
form.append("api_key", key);
form.append("timestamp", timestamp);
form.append("folder", folder);
form.append("signature", signature);

const res = await fetch(
  `https://api.cloudinary.com/v1_1/${cloud}/image/upload`,
  { method: "POST", body: form },
);
console.log("STATUS:", res.status);
console.log("HEADERS:", Object.fromEntries(res.headers));
console.log("BODY:", (await res.text()).slice(0, 800));
