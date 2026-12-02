# Minecraft Skin Gallery

A fast, dark-themed Minecraft Skin Showcase website built purely with **HTML, CSS, and Vanilla JavaScript** using a static JSON catalog (`data/skins.json`) so it can be hosted for free on **GitHub Pages** with zero backend or database.

## Folder Structure

```text
├── index.html            # Public gallery homepage & skin details modal
├── admin.html            # Hidden password-protected admin dashboard (/admin)
├── admin/
│   └── index.html        # Redirects /admin/ to ../admin.html
├── css/
│   └── style.css         # Responsive dark charcoal & deep purple theme
├── js/
│   ├── app.js            # Public gallery filtering, search, pagination, downloads
│   ├── admin.js          # Admin authentication, CRUD draft, JSON export & GitHub API sync
│   └── skin-renderer.js  # Pure Vanilla JS 3D voxel skin viewer & preview generator
├── data/
│   └── skins.json        # Static catalog of skins, categories, and website settings
├── assets/
│   ├── previews/         # Skin showcase preview images
│   └── skins/            # Downloadable 64×64 Minecraft skin PNG files
└── README.md
```

## Features

- **Public Gallery (`index.html`)**:
  - Hero showcase with featured skin preview.
  - Featured Skins and Latest Skins views.
  - Real-time search by title, category filter tabs (`Girls`, `Boys`, `Anime`, `Gaming`, `Superheroes`, `Cute Skins`, `Other`), and sorting.
  - Responsive grid with **Load More** pagination.
  - **Skin Details Modal** (`#skin=<id>`) with preview image, **Interactive 3D Skin Viewer** (drag to rotate, walk/spin animation, outer-layer toggle), direct PNG file download, and Related Skins.
  - **How to Download Minecraft Skins** step-by-step guide visible to all visitors.
- **Hidden Admin Panel (`/admin` or `admin.html`)**:
  - Not linked anywhere on the public homepage.
  - Password-protected sign-in screen (default starter password: `craftadmin2026` — change it immediately under **Website Settings** and commit the updated `data/skins.json`).
  - Add new skins (upload a 64×64 PNG + optional preview image, or auto-generate a 3D preview from the skin PNG, or paste a custom download URL).
  - Edit, feature/unfeature, and delete existing skins.
  - Customize website title, logo text, hero heading/description, featured title, and footer info.

## Deploying to GitHub Pages (Free Static Hosting)

Because this project uses pure HTML, CSS, Vanilla JS, and `data/skins.json`, no build step is required on GitHub Pages:

1. Create a new GitHub repository and push the root files (`index.html`, `admin.html`, `admin/`, `css/`, `js/`, `data/`, `assets/`).
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **Deploy from a branch**.
4. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Your site will be live at `https://<your-username>.github.io/<repo-name>/` and your hidden admin dashboard at `https://<your-username>.github.io/<repo-name>/admin`.

## Publishing Changes Without a Database

GitHub Pages is static hosting—changes saved in `localStorage` inside your browser's Admin Panel are **local drafts only** and are **not** visible to other visitors until committed to your repository.

You have two safe ways to publish updates:

### Option A: Manual Export & Git Commit (Recommended for Simplicity)
1. Sign in at `/admin` and add/edit your skins or website settings.
2. Go to the **Export & GitHub Publish** tab and click **Download data/skins.json**.
3. If you uploaded new skin PNG files locally, save them into `assets/skins/` and `assets/previews/`.
4. Replace `data/skins.json` in your repository, commit, and push to `main`.

### Option B: Direct GitHub REST API Publish from `/admin`
1. Create a Fine-Grained GitHub Personal Access Token scoped **only** to this repository with **Contents: Read and write** permission.
2. Open **Export & GitHub Publish** in `/admin`, enter `owner/repo`, branch (`main`), and paste your token.
3. Click **Commit & Push to GitHub**. Uploaded skin PNGs are committed to `assets/` and `data/skins.json` is updated automatically.

> **Security Note:** Never hardcode a private GitHub token in frontend JavaScript files, because any visitor can read client-side source code. In this project, the token is entered at runtime and kept strictly in `sessionStorage` for your current browser tab. For multi-editor workflows, trigger a **GitHub Actions `workflow_dispatch`** workflow or use a small authenticated serverless proxy function (such as a Cloudflare Worker or Netlify/Vercel function) to hold the token server-side.
