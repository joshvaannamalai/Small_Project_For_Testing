# YouTube Downloader

A full-stack **YouTube Video & MP3 Downloader** web application built with **ASP.NET Core Web API (.NET 10 LTS)**, **Entity Framework Core + SQLite**, **SignalR**, **yt-dlp**, **ffmpeg**, and a **React + TypeScript + Vite + Tailwind CSS** frontend.

> **IMPORTANT LEGAL NOTICE**
>
> This application must **only** be used to download media that you own or have explicit permission to download. Do not bypass DRM, paywalls, or access controls, and always comply with copyright laws and applicable terms of service.

---

## Architecture & Tech Stack

### Backend (`backend/YoutubeDownloader.Api`)
- **ASP.NET Core Web API (.NET 10 LTS)** with clean layered folders (`Controllers`, `Services`, `Models`, `DTOs`, `Hubs`, `Data`, `BackgroundJobs`, `Middleware`)
- **Entity Framework Core + SQLite** (`EnsureCreated()` initializes `youtube_downloader.db` with indexes on `CreatedAt` and `Format`)
- **Background Queue & Worker** (`Channel<DownloadJob>` + `BackgroundService`)
- **SignalR Hub** (`/hubs/download-progress`) streaming `jobAdded`, `progressUpdated`, `statusChanged`, `jobRemoved`, and `clearCompleted`
- **`yt-dlp` + `ffmpeg`** executed safely via `System.Diagnostics.Process` and `ProcessStartInfo.ArgumentList` (no raw shell strings)
- **Swagger / OpenAPI** enabled in Development (`/swagger`)
- **Global Exception Middleware** returning RFC 7807 `ProblemDetails`

### Frontend (`frontend`)
- **React 18 + TypeScript + Vite + Tailwind CSS**
- **TanStack Query** (`@tanstack/react-query`) — server state only (inspect, start download, history query, delete history)
- **Zustand** (`zustand`) — UI & ephemeral state only (selected mode/quality, embed metadata toggle, theme, toasts, panel visibility)
- **Redux Toolkit + React Redux** (`@reduxjs/toolkit`, `react-redux`) — download queue and real-time SignalR progress state only
- **SignalR Client** (`@microsoft/signalr`) — live queue synchronization with automatic reconnection

> **Library choices:** `Swashbuckle.AspNetCore` is used for Swagger/OpenAPI documentation in development, `lucide-react` for UI icons, and `react-router-dom` for client-side navigation between the Downloader and History pages.

---

## Prerequisites

Install the following tools before running the application:

1. **.NET 10 SDK** (or newer SDK with .NET 10 targeting/runtime) — https://dotnet.microsoft.com/download
2. **Node.js** (v20+ recommended; v18.20+ also tested) — https://nodejs.org/
3. **yt-dlp** — https://github.com/yt-dlp/yt-dlp#installation
   - Windows (`winget`): `winget install yt-dlp.yt-dlp`
   - macOS (`brew`): `brew install yt-dlp`
   - Python (`pip`): `pip install -U yt-dlp`
4. **ffmpeg** — https://ffmpeg.org/download.html
   - Windows (`winget`): `winget install Gyan.FFmpeg`
   - macOS (`brew`): `brew install ffmpeg`

Verify `yt-dlp` and `ffmpeg` are on your `PATH` (or configure explicit paths in `backend/YoutubeDownloader.Api/appsettings.json`).

---

## Configuration

### Backend (`backend/YoutubeDownloader.Api/appsettings.json`)
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Data Source=youtube_downloader.db"
  },
  "Cors": {
    "AllowedOrigins": [
      "http://localhost:5173",
      "http://127.0.0.1:5173"
    ]
  },
  "Storage": {
    "DownloadsPath": "../../downloads"
  },
  "Downloader": {
    "YtDlpPath": "yt-dlp",
    "FfmpegPath": "ffmpeg",
    "InspectTimeoutSeconds": 45,
    "DownloadTimeoutMinutes": 30,
    "MaxConcurrentDownloads": 2
  }
}
```
- `Storage:DownloadsPath` points outside source control (excluded in `.gitignore`).
- `Cors:AllowedOrigins` allows the Vite dev server (`http://localhost:5173`) with credentials for SignalR.

### Frontend (`frontend/vite.config.ts` & `frontend/.env.example`)
In development, Vite proxies `/api` and `/hubs` (WebSockets) to `http://localhost:5000`.
If deploying frontend and backend separately, copy `frontend/.env.example` to `frontend/.env` and set:
```env
VITE_API_BASE_URL=http://localhost:5000
```

---

## Running Locally

### 1. Start the Backend
```bash
cd backend/YoutubeDownloader.Api
dotnet restore
dotnet run
```
The API listens on `http://localhost:5000`. Swagger UI is available at `http://localhost:5000/swagger`.

### 2. Start the Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## API Endpoints

- `POST /api/media/inspect` — Validate YouTube URL and return title, thumbnail, channel, duration, video qualities, and audio bitrates.
- `POST /api/media/download` — Validate URL and enqueue a video (`mp4`) or audio (`mp3`) download job; returns `{ "jobId": "..." }`.
- `GET /api/media/file/{jobId}` — Stream the completed media file (`404` if missing or incomplete).
- `GET /api/media/queue` — Return current in-memory queue snapshot.
- `DELETE /api/media/queue/{jobId}` — Remove a job from the queue and broadcast `jobRemoved`.
- `POST /api/media/queue/clear-completed` — Clear completed/failed jobs and broadcast `clearCompleted`.
- `GET /api/history?page=1&pageSize=10&format=all&search=` — Paginated SQLite download history with format filter (`all`, `video`, `mp3`) and title/URL search.
- `DELETE /api/history/{id}?deleteFile=true` — Delete history entry and optionally remove the local file.
- `WS /hubs/download-progress` — SignalR hub for real-time download progress.
