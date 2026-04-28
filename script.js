const sound = document.getElementById("sound");

window.onload = () => {
    navigator.geolocation.getCurrentPosition(
        pos => getWeather(pos.coords.latitude, pos.coords.longitude, "Your Location"),
        err => getWeatherByCityFallback("London") // fallback if location is denied
    );
};

function toggleTheme() {
    document.body.classList.toggle("dark");
    updateBackgroundAnimation();
}

function updateBackgroundAnimation() {
    const bgAnim = document.getElementById("bg-animation");
    if (bgAnim) {
        if (document.body.classList.contains("dark")) {
            bgAnim.innerHTML = '<div class="moon"></div>';
        } else {
            bgAnim.innerHTML = '<div class="sun"></div>';
        }
    }
}

// Add mouse drag to scroll functionality for forecast containers
document.addEventListener('DOMContentLoaded', () => {
    updateBackgroundAnimation();
    
    const sliders = document.querySelectorAll('.forecast');

    sliders.forEach(slider => {
        let isDown = false;
        let startX;
        let scrollLeft;

        slider.addEventListener('mousedown', (e) => {
            isDown = true;
            slider.style.cursor = 'grabbing';
            startX = e.pageX - slider.offsetLeft;
            scrollLeft = slider.scrollLeft;
        });

        slider.addEventListener('mouseleave', () => {
            isDown = false;
            slider.style.cursor = 'pointer';
        });

        slider.addEventListener('mouseup', () => {
            isDown = false;
            slider.style.cursor = 'pointer';
        });

        slider.addEventListener('mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = e.pageX - slider.offsetLeft;
            const walk = (x - startX) * 2; // Scroll speed multiplier
            slider.scrollLeft = scrollLeft - walk;
        });
    });
});

function getWeatherByCityFallback(city) {
    document.getElementById("cityInput").value = city;
    getWeatherByCity();
}

async function getWeatherByCity() {
    const cityInputElem = document.getElementById("cityInput");
    const city = cityInputElem.value;
    if (!city) return;

    try {
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
        const geoResponse = await fetch(geoUrl);
        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            document.getElementById("city").innerText = "City not found";
            resetUI();
            return;
        }

        const { latitude, longitude, name } = geoData.results[0];
        getWeather(latitude, longitude, name);
    } catch (error) {
        console.error("Geocoding Error:", error);
        document.getElementById("city").innerText = "Search Error";
        resetUI();
    }
}

let currentHourlyData = null;
let currentDailyData = null;

async function getWeather(lat, lon, cityName) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,precipitation_probability_max,sunrise,sunset,uv_index_max&timezone=auto`;
    const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi&timezone=auto`;

    try {
        const [response, aqiResponse] = await Promise.all([fetch(url), fetch(aqiUrl)]);
        const data = await response.json();
        const aqiData = await aqiResponse.json();

        if (data.error) {
            document.getElementById("city").innerText = "API Error";
            resetUI();
            return;
        }

        const current = data.current;
        const wmo = getWMOData(current.weather_code);
        const currentAqi = aqiData.current?.us_aqi || "--";

        document.getElementById("city").innerText = cityName;
        document.getElementById("temp").innerText = Math.round(current.temperature_2m) + "°";
        document.getElementById("desc").innerText = wmo.desc;
        document.getElementById("feelsLike").innerText = Math.round(current.apparent_temperature) + "°";
        document.getElementById("humidity").innerText = current.relative_humidity_2m + "%";
        document.getElementById("rain").innerText = data.daily.precipitation_probability_max[0] + "%";
        document.getElementById("wind").innerText = current.wind_speed_10m + " km/h";
        document.getElementById("uvIndex").innerText = data.daily.uv_index_max[0];
        document.getElementById("aqi").innerText = currentAqi;

        const sunriseTime = new Date(data.daily.sunrise[0]).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
        const sunsetTime = new Date(data.daily.sunset[0]).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
        document.getElementById("sunrise").innerText = sunriseTime;
        document.getElementById("sunset").innerText = sunsetTime;

        document.getElementById("icon").src = `https://openweathermap.org/img/wn/${wmo.icon}@2x.png`;

        changeBackground(wmo.main);
        playSound(wmo.main);

        currentHourlyData = data.hourly;
        currentDailyData = data.daily;
    } catch (error) {
        console.error("Weather API Error:", error);
        document.getElementById("city").innerText = "Network Error";
        resetUI();
    }
}

function generateHourlyHTML(hourly) {
    let html = "";
    const now = new Date();
    let startIndex = 0;
    for (let i = 0; i < hourly.time.length; i++) {
        if (new Date(hourly.time[i]) >= now) {
            startIndex = i;
            break;
        }
    }

    for (let i = startIndex; i < Math.min(startIndex + 24, hourly.time.length); i++) {
        const wmo = getWMOData(hourly.weather_code[i]);
        const timeObj = new Date(hourly.time[i]);

        let timeStr = timeObj.toLocaleTimeString("en-US", { hour: "numeric", hour12: true });
        if (i === startIndex) timeStr = "Now";

        html += `
      <div style="animation-delay: ${(i - startIndex) * 0.05}s">
        <p style="font-size: 0.8em; white-space: nowrap;">${timeStr}</p>
        <img src="https://openweathermap.org/img/wn/${wmo.icon}.png" style="width: 35px; margin: 5px 0;">
        <p>${Math.round(hourly.temperature_2m[i])}°</p>
      </div>`;
    }
    return html;
}

function generateDailyHTML(daily) {
    let html = "";
    const limit = Math.min(daily.time.length, 7);

    for (let i = 0; i < limit; i++) {
        const wmo = getWMOData(daily.weather_code[i]);
        html += `
      <div style="animation-delay: ${i * 0.15}s">
        <p>${new Date(daily.time[i]).toLocaleDateString("en", { weekday: "short" })}</p>
        <img src="https://openweathermap.org/img/wn/${wmo.icon}.png">
        <p>${Math.round(daily.temperature_2m_max[i])}°</p>
      </div>`;
    }
    return html;
}

function openModal(type) {
    const modal = document.getElementById("forecastModal");
    const title = document.getElementById("modalTitle");
    const content = document.getElementById("modalForecastContent");

    if (type === 'hourly' && currentHourlyData) {
        title.innerText = "Hourly Forecast";
        content.innerHTML = generateHourlyHTML(currentHourlyData);
    } else if (type === 'daily' && currentDailyData) {
        title.innerText = "7-Day Forecast";
        content.innerHTML = generateDailyHTML(currentDailyData);
    } else {
        content.innerHTML = "<p>No data available yet. Please search for a city.</p>";
    }

    modal.style.display = "flex";
}

function closeModal() {
    document.getElementById("forecastModal").style.display = "none";
}

window.onclick = function (event) {
    const modal = document.getElementById("forecastModal");
    if (event.target === modal) {
        modal.style.display = "none";
    }
}

function getWMOData(code) {
    if (code === 0) return { main: "Clear", desc: "Clear sky", icon: "01d" };
    if ([1, 2, 3].includes(code)) return { main: "Clouds", desc: "Cloudy", icon: "03d" };
    if ([45, 48].includes(code)) return { main: "Clouds", desc: "Fog", icon: "50d" };
    if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { main: "Rain", desc: "Rain", icon: "10d" };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { main: "Snow", desc: "Snow", icon: "13d" };
    if ([95, 96, 99].includes(code)) return { main: "Thunderstorm", desc: "Thunderstorm", icon: "11d" };
    return { main: "Clear", desc: "Unknown", icon: "01d" };
}

function changeBackground(weather) {
    if (weather === "Rain") document.body.style.background = "linear-gradient(-45deg, #000046, #1CB5E0, #373B44, #4286f4)";
    else if (weather === "Clear") document.body.style.background = "linear-gradient(-45deg, #FFB75E, #ED8F03, #fceabb, #f8b500)";
    else if (weather === "Snow") document.body.style.background = "linear-gradient(-45deg, #E0EAFC, #CFDEF3, #83a4d4, #b6fbff)";
    else document.body.style.background = "linear-gradient(-45deg, #ee7752, #e73c7e, #23a6d5, #23d5ab)"; // Default

    document.body.style.backgroundSize = "400% 400%";
}

function playSound(weather) {
    if (weather === "Rain") sound.src = "sounds/rain.mp3";
    else if (weather === "Thunderstorm") sound.src = "sounds/thunder.mp3";
    else sound.src = "sounds/clear.mp3";
    sound.loop = true;
    sound.play().catch(e => console.log("Audio playback blocked by browser"));
}

function resetUI() {
    document.getElementById("temp").innerText = "--°";
    document.getElementById("desc").innerText = "---";
    document.getElementById("feelsLike").innerText = "--°";
    document.getElementById("humidity").innerText = "--%";
    document.getElementById("rain").innerText = "--%";
    document.getElementById("wind").innerText = "-- km/h";
    document.getElementById("uvIndex").innerText = "--";
    document.getElementById("aqi").innerText = "--";
    document.getElementById("sunrise").innerText = "--:--";
    document.getElementById("sunset").innerText = "--:--";
    document.getElementById("icon").src = "";
    currentHourlyData = null;
    currentDailyData = null;
}
