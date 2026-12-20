import { useState, useEffect } from "react";
import "./App.css";

function getWeatherInfo(code) {
  if (code === 0) return { condition: "Clear Sky", icon: "☀️" };
  if ([1, 2, 3].includes(code)) return { condition: "Cloudy", icon: "☁️" };
  if ([45, 48].includes(code)) return { condition: "Foggy", icon: "🌫️" };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code))
    return { condition: "Rainy", icon: "🌧️" };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { condition: "Snowy", icon: "❄️" };
  if ([95, 96, 99].includes(code))
    return { condition: "Thunderstorm", icon: "⛈️" };

  return { condition: "Cloudy", icon: "☁️" };
}

function App() {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [history, setHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("weatherHistory")) || [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  async function getWeather(searchCity = city) {
    if (!searchCity.trim()) {
      setError("Please enter a city name");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setWeather(null);
      setForecast([]);

      const cityResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchCity)}&count=1`
      );

      if (!cityResponse.ok) throw new Error("City search failed");

      const cityData = await cityResponse.json();

      if (!cityData.results?.length) {
        throw new Error("City not found");
      }

      const { latitude, longitude, name, country } = cityData.results[0];

      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6`
      );

      if (!response.ok) throw new Error("Weather data unavailable");

      const data = await response.json();

      setWeather({
        name,
        country,
        temperature: data.current.temperature_2m,
        humidity: data.current.relative_humidity_2m,
        wind: data.current.wind_speed_10m,
        ...getWeatherInfo(data.current.weather_code)
      });

      const nextDays = data.daily.time.slice(1, 6).map((date, index) => ({
        date,
        temperature: data.daily.temperature_2m_max[index + 1],
        minTemperature: data.daily.temperature_2m_min[index + 1],
        ...getWeatherInfo(data.daily.weather_code[index + 1])
      }));

      setForecast(nextDays);

      const updatedHistory = [
        name,
        ...history.filter(
          item => item.toLowerCase() !== name.toLowerCase()
        )
      ].slice(0, 5);

      setHistory(updatedHistory);
      localStorage.setItem("weatherHistory", JSON.stringify(updatedHistory));
      setCity(name);

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function getMyLocation() {
    if (!navigator.geolocation) {
      setError("Location is not supported by your browser");
      return;
    }

    setLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async position => {
        const { latitude, longitude } = position.coords;

        try {
          const response = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=6`
          );

          if (!response.ok) throw new Error("Weather unavailable");

          const data = await response.json();

          const locationResponse = await fetch(
            `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=en&format=json`
          );

          const locationData = await locationResponse.json();
          const name = locationData.name || "My Location";

          setWeather({
            name,
            temperature: data.current.temperature_2m,
            humidity: data.current.relative_humidity_2m,
            wind: data.current.wind_speed_10m,
            ...getWeatherInfo(data.current.weather_code)
          });

          setForecast(
            data.daily.time.slice(1, 6).map((date, index) => ({
              date,
              temperature: data.daily.temperature_2m_max[index + 1],
              minTemperature: data.daily.temperature_2m_min[index + 1],
              ...getWeatherInfo(data.daily.weather_code[index + 1])
            }))
          );

          setCity(name);

        } catch (err) {
          setError(err.message);
        } finally {
          setLoading(false);
        }
      },
      () => {
        setError("Location permission denied or unavailable");
        setLoading(false);
      }
    );
  }

  function clearHistory() {
    setHistory([]);
    localStorage.removeItem("weatherHistory");
  }

  return (
    <div className="app">

      <header>
        <h1>🌤️ Weather App</h1>
        <p>Live Weather & Forecast Dashboard</p>
        <p className="clock">
          {currentTime.toLocaleString("en-IN")}
        </p>
      </header>

      <div className="search-box">
        <input
          type="text"
          placeholder="Search city..."
          value={city}
          onChange={e => setCity(e.target.value)}
          onKeyDown={e => {
            if (e.key === "Enter") getWeather();
          }}
        />

        <button onClick={() => getWeather()}>Search</button>
        <button className="location-btn" onClick={getMyLocation}>
          📍 My Location
        </button>
      </div>

      {loading && <p className="message">Loading weather...</p>}
      {error && <p className="error">{error}</p>}

      {weather && (
        <>
          <section className="weather-card">
            <h2>{weather.name}, {weather.country || ""}</h2>

            <div className="main-icon">{weather.icon}</div>

            <h1>{weather.temperature}°C</h1>
            <h3>{weather.condition}</h3>

            <div className="weather-details">
              <div className="detail-box">
                <span>💧</span>
                <h3>{weather.humidity}%</h3>
                <p>Humidity</p>
              </div>

              <div className="detail-box">
                <span>💨</span>
                <h3>{weather.wind} km/h</h3>
                <p>Wind Speed</p>
              </div>
            </div>
          </section>

          <h2 className="section-title">5-Day Forecast</h2>

          <section className="forecast-container">
            {forecast.map(day => (
              <div className="forecast-card" key={day.date}>
                <p>
                  {new Date(day.date + "T12:00:00").toLocaleDateString(
                    "en-IN",
                    { weekday: "short" }
                  )}
                </p>
                <div className="forecast-icon">{day.icon}</div>
                <h3>{day.temperature}°</h3>
                <p className="min-temp">{day.minTemperature}°</p>
                <small>{day.condition}</small>
              </div>
            ))}
          </section>
        </>
      )}

      <section className="history-section">
        <h2>🕘 Search History</h2>

        {history.length === 0 ? (
          <p>No search history yet</p>
        ) : (
          <div className="history-list">
            {history.map(item => (
              <button
                className="history-btn"
                key={item}
                onClick={() => getWeather(item)}
              >
                {item}
              </button>
            ))}
          </div>
        )}

        {history.length > 0 && (
          <button className="clear-btn" onClick={clearHistory}>
            Clear History
          </button>
        )}
      </section>

      <footer>
        <p>Powered by Open-Meteo API</p>
        <p>Built with React ⚛️</p>
      </footer>

    </div>
  );
}

export default App;


