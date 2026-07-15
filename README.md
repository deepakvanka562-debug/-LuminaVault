# PhotoVault AI 🔒📸

**PhotoVault AI** is a secure, cloud-based private photo storage and gallery web application built using **React**, **TypeScript**, **Node.js (Express)**, **Prisma ORM**, and **Tailwind CSS v4**.

It supports absolute user isolation where every user can register and access their own secure vault. The tech stack is engineered to support cloud hosting on **Vercel** & **Railway**, while supporting local development with **SQLite** out-of-the-box.

---

## 🚀 Key Features

*   **Secure Authentication**: Standard Email/Password login, Remember Me support, JWT token session tracking, and simulated Google OAuth login.
*   **Absolute Privacy**: Every account's storage is fully isolated. Users can only view, search, upload, or modify their own files.
*   **Interactive Galleries**: Masonry grid layout, infinite scroll support, and a detailed Lightroom gallery view (supporting slideshows, zoom controls, downloads, and favorites).
*   **Vault Folders (Albums)**: Create, rename, and delete albums to group files. Cover images are dynamically set to the latest photo in the album if no default is provided.
*   **Dual-Storage Engine**:
    *   *Default*: Saves optimized compressed files locally to the `backend/uploads/` folder.
    *   *Cloud*: If Cloudinary credentials are set in the `.env` file, uploads are automatically securely stored in the cloud.
*   **Image Compression**: Automatically resize images over 1920px and apply JPEG compression (80% quality) using the **Sharp** image processing library to reduce space.
*   **Notification Logs**: Integrated notification drawer listing recent account operations (e.g. upload successes, logins, password updates).
*   **Trash soft-delete**: Deleted photos are moved to the Trash table, allowing users to restore them or delete them permanently.
*   **Admin Dashboard**:
    *   First registered user automatically gains the **ADMIN** role.
    *   Admin panel displays platform-wide statistics (active users, total database size, uploads count).
    *   Admin can look up all user statistics, update/block users, or permanently delete them along with their files.

---

## 🛠️ Tech Stack

*   **Frontend**: React (Vite, TypeScript, Tailwind CSS v4, React Router, Axios, Lucide Icons)
*   **Backend**: Node.js, Express, Multer, Sharp, JWT, bcryptjs
*   **Database**: PostgreSQL / SQLite (via Prisma ORM)

---

## 📂 Folder Structure

```text
photo-vault/
├── backend/
│   ├── prisma/             # Database Schemas (SQLite / postgres)
│   ├── src/
│   │   ├── config/         # Prisma Singleton client
│   │   ├── middleware/     # JWT authentication, Admin Guard
│   │   ├── routes/         # Auth, Photos, Albums, Trash, Notifications, Admin routes
│   │   ├── services/       # Local & Cloudinary Sharp image processors
│   │   └── index.ts        # Express entry point
│   ├── uploads/            # Local uploads fallback directory
│   ├── .env                # Port, Database connection, JWT & Cloudinary keys
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── context/        # Auth context, Light/Dark theme context
│   │   ├── layouts/        # Auth panel & Dashboard layouts
│   │   ├── pages/          # Login, Register, Gallery, Trash, Profile, Admin pages
│   │   ├── services/       # Axios API wrapper with request interceptors
│   │   ├── index.css       # Tailwind CSS imports & Glassmorphism definitions
│   │   ├── App.tsx         # Routing config
│   │   └── main.tsx
│   └── vite.config.ts
├── package.json            # Root process runner configurations
└── README.md
```

---

## ⚙️ Quick Start

### 1. Environment Configurations

Create a `.env` file inside the `backend/` folder (or edit the existing `backend/.env` file) with the following values:

```env
PORT=5000
DATABASE_URL="file:./dev.db"
JWT_SECRET="super-secret-key-photovault-ai-2026"
UPLOAD_DIR="uploads"

# Optional Cloudinary Storage (App will fall back to local disk if blank)
CLOUDINARY_CLOUD_NAME="your_cloud_name"
CLOUDINARY_API_KEY="your_api_key"
CLOUDINARY_API_SECRET="your_api_secret"
```

### 2. Setup & Installation

From the root project directory (`d:/image uploading system`), execute the following commands to install packages and start the project:

```bash
# Install dependencies for both frontend and backend
npm run install:all

# Run the concurrent dev environment (Starts Backend at port 5000 and Frontend)
npm run dev
```

*Note: The first user you register in the signup form will automatically receive the **ADMIN** role to test all administrative dashboard functions.*
