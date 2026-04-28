const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.WEATHER_API_KEY;

app.use(cors());
app.use(express.static(path.join(__dirname)));

app.get('/api/weather', async (req, res) => {
    try {
        const { city, lat, lon } = req.query;
        let url = '';

        if (city) {
            url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&units=metric&appid=${API_KEY}`;
        } else if (lat && lon) {
            url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
        } else {
            return res.status(400).json({ error: 'Missing parameters' });
        }

        if (!API_KEY || API_KEY === 'your_openweathermap_api_key_here') {
            return res.json({
                name: city || "Mock City",
                main: { temp: 22, humidity: 60 },
                weather: [{ description: "clear sky", icon: "01d", main: "Clear" }],
                wind: { speed: 10 }
            });
        }

        const response = await fetch(url);
        const data = await response.json();
        
        if (!response.ok) {
            return res.status(response.status).json(data);
        }

        res.json(data);
    } catch (error) {
        console.error('Error fetching weather:', error);
        res.status(500).json({ error: 'Failed to fetch weather data' });
    }
});

app.get('/api/forecast', async (req, res) => {
    try {
        const { city, lat, lon } = req.query;
        let url = '';

        if (city) {
            url = `https://api.openweathermap.org/data/2.5/forecast?q=${city}&units=metric&appid=${API_KEY}`;
        } else if (lat && lon) {
            url = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${API_KEY}`;
        } else {
            return res.status(400).json({ error: 'Missing parameters' });
        }

        if (!API_KEY || API_KEY === 'your_openweathermap_api_key_here') {
            const list = [];
            for (let i = 0; i < 40; i++) {
                const date = new Date();
                date.setHours(date.getHours() + (i * 3));
                list.push({
                    dt_txt: date.toISOString(),
                    main: { temp: 20 + Math.random() * 5 },
                    weather: [{ icon: "01d", main: "Clear" }]
                });
            }
            return res.json({ list });
        }

        const response = await fetch(url);
        const data = await response.json();
        
        if (!response.ok) {
            return res.status(response.status).json(data);
        }

        res.json(data);
    } catch (error) {
        console.error('Error fetching forecast:', error);
        res.status(500).json({ error: 'Failed to fetch forecast data' });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
