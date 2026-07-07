// web/api/health.js
export default function handler(req, res) {
  res.status(200).json({ status: 'ok', tokenConfigured: Boolean(process.env.THENEWSAPI_TOKEN) });
}
