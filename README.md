# Jetspace Institute

Live site: **[https://jetspace.institute](https://jetspace.institute)**

This folder is the source only. The public face is always the custom domain — visitors should never need a `*.github.io` or `*.vercel.app` URL.

## Local preview

```bash
cd jetspace.institute
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000).

## What’s next — deploy to jetspace.institute

### 1. Put the source on GitHub

Under the `jetspace` org (or your account), create a repo such as:

- `github.com/jetspace/jetspace.institute` (recommended), or  
- `github.com/jetspace/website`

Push **only the contents of this folder** (or the folder as the repo root):

```bash
cd jetspace.institute
git init   # if not already its own repo
git add index.html css js assets CNAME README.md
git commit -m "Initial Jetspace Institute site"
git branch -M main
git remote add origin git@github.com:jetspace/jetspace.institute.git
git push -u origin main
```

Public or private both work. Public is nicer if you want the source citable; private is fine if you prefer closed source for now.

You do **not** need a public `username.github.io` URL for visitors.

### 2. Choose a static host (pick one)

Any of these work with a custom domain + HTTPS + deploy-on-push:

| Host | Notes |
|------|--------|
| **Cloudflare Pages** | Excellent DNS + free HTTPS; works well with private repos |
| **Vercel** | Simple GitHub connect; apex + www easy |
| **Netlify** | Same idea |
| **GitHub Pages** | Fine for a public repo; private Pages needs a paid org/plan |

**Recommended:** Cloudflare Pages or Vercel connected to the GitHub repo, auto-deploy from `main`.

### 3. Connect the repo and set the custom domain

In the host’s dashboard:

1. Import / link `jetspace/jetspace.institute` (or whatever you named it).
2. Build settings: **no build step** — publish the repo root (static HTML/CSS/JS).
3. Add custom domain: `jetspace.institute` (and optionally `www.jetspace.institute`).
4. Copy the DNS records the host shows you (A/AAAA or ALIAS for apex, CNAME for `www`, plus any TXT verification).

### 4. DNS at the registrar that owns `jetspace.institute`

Add exactly what the host asks for. Typical pattern:

| Name | Type | Value (examples — use *your* host’s values) |
|------|------|-----------------------------------------------|
| `@` (apex) | A / AAAA or ALIAS | Host-supplied addresses |
| `www` | CNAME | e.g. `cname.vercel-dns.com` or `….pages.dev` |
| (optional) | TXT | Domain verification string from the host |

Wait for propagation (minutes to a few hours). In the host UI, confirm the domain is **verified / active** and that the TLS certificate issued.

### 5. Force HTTPS + redirect

In the host settings:

- Force HTTPS on.
- Redirect `www` → apex (or the reverse) so one canonical URL exists: `https://jetspace.institute`.

### 6. Confirm

- Open `https://jetspace.institute` — you should see this site.
- Confirm you are **not** sent to a `github.io` / `vercel.app` / `pages.dev` URL in the address bar.
- Scroll-zoom and links (GitHub, YouTube, Discord) work.

### 7. Ongoing updates

Every push to `main` should redeploy automatically. Edit locally → preview on `:8000` → commit → push.

---

**Short chain:** GitHub source → host continuous deploy → registrar DNS → `https://jetspace.institute` is the only public face.
