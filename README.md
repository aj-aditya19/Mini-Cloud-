# Mini Cloud

A small personal cloud storage app. Users sign up, upload files, organise them and share them with expiring links. Each user gets 10 MB by default. The interface and API messages use clear English.

## Features

- Sign up and log in (JWT, valid for 7 days)
- Drag-and-drop upload with a progress bar
- Storage meter split by file type
- Preview, download, rename and star files
- Search and sort
- Trash with restore, permanent delete and empty trash
- Public share links that expire after 1, 7 or 30 days
- Rate limit on login and signup

## Tech stack

| Part         | Used                                                  |
| ------------ | ----------------------------------------------------- |
| Frontend     | React 19, Vite 7, React Router, Axios, react-dropzone |
| Backend      | Node.js, Express 4, Multer, bcryptjs, jsonwebtoken    |
| Database     | MongoDB with Mongoose                                 |
| File storage | Cloudinary                                            |

## Folder structure

```
backend/
  config/       MongoDB and Cloudinary setup
  middleware/   auth, rate limit
  models/       User, File
  routes/       auth, files, share
  utils/        async error handler, file download
  server.js
frontend/
  src/
    components/ Dialog, FileRow
    context/    AuthContext
    pages/      Auth, Dashboard
    utils/      file helpers
    api.js
    index.css
```

## Setup

You need Node.js 20.19+ or 22.12+, a MongoDB database (local or Atlas) and a Cloudinary account.

### 1. Backend

```bash
cd backend
npm install
```

Create `backend/.env`:

```env
MONGO_URI=mongodb://127.0.0.1:27017/minicloud
JWT_SECRET=replace-with-a-long-random-string
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
CLIENT_URL=http://localhost:5173
PORT=5000
MAX_STORAGE_MB=10
```

Start it:

```bash
npm run dev     # restarts on file changes
npm start       # normal run
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

The frontend calls `/api`, so Vite must forward those requests to the backend. If you don't already have `frontend/vite.config.js`, create it:

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://localhost:5000" },
  },
});
```

## API

Routes marked "Yes" need the header `Authorization: Bearer <token>`.

| Method | Route                      | Login | What it does                                  |
| ------ | -------------------------- | ----- | --------------------------------------------- |
| POST   | `/api/auth/register`       | No    | Create account (`name`, `email`, `password`)  |
| POST   | `/api/auth/login`          | No    | Log in (`email`, `password`)                  |
| GET    | `/api/auth/me`             | Yes   | Current user                                  |
| GET    | `/api/files`               | Yes   | All files, including trash, plus storage used |
| POST   | `/api/files/upload`        | Yes   | Upload (form field `file`)                    |
| PATCH  | `/api/files/:id`           | Yes   | Rename or star (`name`, `starred`)            |
| DELETE | `/api/files/:id`           | Yes   | Move to trash                                 |
| POST   | `/api/files/:id/restore`   | Yes   | Restore from trash                            |
| DELETE | `/api/files/:id/permanent` | Yes   | Delete a trashed file for good                |
| DELETE | `/api/files/trash`         | Yes   | Empty trash                                   |
| POST   | `/api/files/:id/share`     | Yes   | Create share link (`days`: 1 to 30)           |
| DELETE | `/api/files/:id/share`     | Yes   | Turn off share link                           |
| GET    | `/api/files/:id/download`  | Yes   | Download own file                             |
| GET    | `/api/share/:token`        | No    | Download through a share link                 |

## Good to know

- Files in trash still count towards storage until deleted permanently.
- Moving a file to trash turns off its share link. Restoring it does not bring the link back.
- Login and signup share a limit of 10 attempts per 15 minutes for each IP and email. It is kept in memory, so it resets when the server restarts.
- `MAX_STORAGE_MB` is both the total quota and the largest single file. The signup page text says 10 MB, so update `Auth.jsx` if you change it.
- Cloudinary file URLs used for preview are accessible to anyone who has them, even after a share link is turned off.

## Deployment

- Build the frontend with `npm run build` and serve the `dist` folder.
- The Vite proxy works only in development. In production, configure your host to forward `/api/*` to the backend and to serve `index.html` for other routes.
- Set `CLIENT_URL` to your frontend's address.

## Troubleshooting

| Problem                             | Check                                                        |
| ----------------------------------- | ------------------------------------------------------------ |
| `DB connect fail`                   | `MONGO_URI`, and your IP allow list if you use Atlas         |
| Upload fails                        | The three Cloudinary values in `.env`                        |
| PDF or ZIP won't open or download   | Allow PDF and ZIP delivery in Cloudinary's security settings |
| API calls return 404 in development | The proxy in `vite.config.js`                                |
