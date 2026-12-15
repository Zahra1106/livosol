# Livosol ERP

React (Vite) + Node/Express + MongoDB. Realtime sync via Socket.io. Invoice PDFs via pdf-lib.

## Local run
1. `cd backend && cp .env.example .env` (set MONGO_URI and a long JWT_SECRET) && `npm install`
2. `npm run seed`   -> creates admin, sales, 3 dispatchers (password ChangeMe@123, change it!)
3. `npm run dev`    -> API on :5000
4. `cd ../frontend && npm install && npm run dev` -> http://localhost:5173

## Logins (after seed)
admin@livosol.com, sales@livosol.com, dispatcher1..3@livosol.com

## Real invoice template
Put your blank template as `backend/src/templates/invoice-template.png` (952x1220 px ratio)
and optional `logo.png` in same folder. If missing, a built-in LivoSol-style template is drawn.

## Production
`docker build -t livosol-erp .` then run with env MONGO_URI, JWT_SECRET, CLIENT_URL,
and mount volumes for /app/backend/uploads and /app/backend/storage.
Put Nginx/Caddy (HTTPS) in front. Backend serves the React build itself.
