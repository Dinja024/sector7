# SECTOR-7 — Online Multiplayer Server

This package turns **SECTOR-7** into a live hosted website where you and your friends can play online from different PCs and browsers using room codes.

## Run Locally
```bash
npm install
npm start
```
Then open `http://localhost:3000` in your browser. Players on your local network can join via your machine's LAN IP (`http://<your-ip>:3000`).

## Deploy to a Public URL (Play Over the Internet)
Any Node.js host with WebSocket support works out of the box (`npm start`, listening on `process.env.PORT`):
- **Render**: Create a new **Web Service**, upload this folder (or push to GitHub), set Build Command to `npm install` and Start Command to `npm start`.
- **Railway / Fly.io**: Deploy directly from this directory; Railway/Fly automatically detect `package.json` and `npm start`.

Once deployed, open your live `https://...` URL, click **PLAY ONLINE**, create a room, and send the 5-character room code to your friends.
