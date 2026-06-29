# Crypto Hunter AI v1

Simple crypto opportunity scanner focused on quality projects, sharp pullbacks, market trend, and liquidation-reset proxy.

## Run locally
```bash
npm run install-all
npm run dev
```
Frontend: http://localhost:5173
Backend: http://localhost:10000

## Deploy to Render
1. Upload to GitHub.
2. Create a new Render Web Service from the repo.
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Add env var: `PORT=10000`

## Real data used in v1
- CoinGecko public API for live prices, 24h/7d change, volume, and market cap.
- Binance public klines for simple trend/correction checks.
- Alternative.me Fear & Greed Index.

## Notes
This is not financial advice. Scores are research signals only.
