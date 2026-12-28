// Relais Open-Meteo : l'iPad ne parle qu'à notre domaine.
module.exports = async (req, res) => {
  const ville = String((req.query && req.query.ville) || 'Sion').slice(0, 60);
  try {
    const g = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(ville))).json();
    const l = g.results && g.results[0];
    if (!l) return res.status(404).json({ erreur: 'Ville introuvable' });
    const m = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + l.latitude + '&longitude=' + l.longitude +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=5')).json();
    if (!m.current || !m.daily) throw new Error('réponse météo incomplète');
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=1200');
    res.status(200).json({ ville: l.name, actuel: m.current, jours: m.daily });
  } catch (e) {
    res.status(502).json({ erreur: 'Météo indisponible' });
  }
};
