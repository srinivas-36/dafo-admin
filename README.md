# DafoTalk Admin

Screens for the DafoTalk team. Runs on port 3001 and talks only to the admin backend.

```
npm install
npm run dev
```

Setup, going live, backups and the first Owner account: see `ADMIN_SETUP.md` in the backend repository.

| Setting | What it is | Default |
|---|---|---|
| `ADMIN_API_URL` | Admin backend | `http://localhost:8001` |
| `MEDIA_ORIGIN` | Where `/media/` is served in production | same as `ADMIN_API_URL` |
| `NEXT_PUBLIC_WEBSITE_URL` | Public website, for the "Open" link on a published page | no link |

The page preview in Content copies the website's styles from `src/lib/site-css.ts`. If the website's
`published-page.module.css` changes, change that file too.
