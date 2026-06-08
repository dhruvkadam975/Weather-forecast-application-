// Initialize Lucide Icons immediately
lucide.createIcons();

// We will use the user's existing API key
const apiKey = "2f89a77e3f5dccf0e9016031cd7f8e2e"; 
let searchHistory = JSON.parse(localStorage.getItem("weather_history")) || [];

// DOM Elements
const cityInput = document.getElementById("city-input");
const locationBtn = document.getElementById("location-btn");
const weatherContent = document.getElementById("weather-content");
const loading = document.getElementById("loading");
const errorMsg = document.getElementById("error-message");
const errorText = document.getElementById("error-text");
const weatherBackground = document.getElementById("weather-background");

// Current Weather Elements
const cityName = document.getElementById("city-name");
const currentDate = document.getElementById("current-date");
const temperature = document.getElementById("temperature");
const currentIcon = document.getElementById("current-icon");
const weatherDesc = document.getElementById("weather-description");
const windSpeed = document.getElementById("wind-speed");
const humidity = document.getElementById("humidity");
const visibility = document.getElementById("visibility");
const feelsLike = document.getElementById("feels-like");

// Forecast & History Elements
const forecastList = document.getElementById("forecast-list");
const historyList = document.getElementById("search-history");
const clearHistoryBtn = document.getElementById("clear-history-btn");

// Initialization
document.addEventListener("DOMContentLoaded", () => {
    displayHistory();
    // Default city or user's location on load
    if (searchHistory.length > 0) {
        fetchWeatherByCity(searchHistory[0]);
    } else {
        fetchWeatherByCity("London"); // Default
    }
});

// Event Listeners
cityInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        const city = cityInput.value.trim();
        if (city) fetchWeatherByCity(city);
    }
});

// Using event delegation or direct selection for the search icon
const searchBox = document.querySelector(".search-box");
searchBox.addEventListener("click", (e) => {
    if (e.target.closest('.search-icon')) {
        const city = cityInput.value.trim();
        if (city) fetchWeatherByCity(city);
    }
});

locationBtn.addEventListener("click", () => {
    if (navigator.geolocation) {
        showLoading();
        navigator.geolocation.getCurrentPosition(
            (position) => {
                fetchWeatherByCoords(position.coords.latitude, position.coords.longitude);
            },
            (error) => {
                showError("Unable to retrieve your location. Please check permissions.");
            }
        );
    } else {
        showError("Geolocation is not supported by your browser.");
    }
});

clearHistoryBtn.addEventListener("click", () => {
    searchHistory = [];
    localStorage.removeItem("weather_history");
    displayHistory();
});

// Core Functions
async function fetchWeatherByCity(city) {
    showLoading();
    try {
        const currentRes = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`);
        const currentData = await currentRes.json();

        if (currentData.cod !== 200) {
            throw new Error(currentData.message || "City not found");
        }

        const forecastRes = await fetch(`https://api.openweathermap.org/data/2.5/forecast?q=${city}&appid=${apiKey}&units=metric`);
        const forecastData = await forecastRes.json();

        updateUI(currentData, forecastData);
        addToHistory(currentData.name);
    } catch (err) {
        showError(err.message);
    }
}

async function fetchWeatherByCoords(lat, lon) {
    showLoading();
    try {
        const currentRes = await fetch(`https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
        const currentData = await currentRes.json();

        if (currentData.cod !== 200) {
            throw new Error(currentData.message || "Could not fetch data");
        }

        const forecastRes = await fetch(`https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`);
        const forecastData = await forecastRes.json();

        updateUI(currentData, forecastData);
        addToHistory(currentData.name);
    } catch (err) {
        showError("Failed to fetch weather for your location.");
    }
}

function updateUI(current, forecast) {
    // Hide loading, show content
    loading.classList.add("hidden");
    errorMsg.classList.add("hidden");
    weatherContent.classList.remove("hidden");
    currentIcon.classList.remove("hidden");

    // Re-trigger fade-in animations
    document.querySelectorAll('.fade-in').forEach(el => {
        el.style.animation = 'none';
        el.offsetHeight; /* trigger reflow */
        el.style.animation = null; 
    });

    // Update Current Weather
    cityName.textContent = `${current.name}, ${current.sys.country}`;
    currentDate.textContent = formatDate(new Date());
    temperature.textContent = Math.round(current.main.temp);
    
    // Set icon - use higher resolution 4x
    const iconCode = current.weather[0].icon;
    currentIcon.src = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;
    weatherDesc.textContent = current.weather[0].description;

    // Update Details
    windSpeed.textContent = `${(current.wind.speed * 3.6).toFixed(1)} km/h`; // Convert m/s to km/h
    humidity.textContent = `${current.main.humidity}%`;
    visibility.textContent = `${(current.visibility / 1000).toFixed(1)} km`;
    feelsLike.textContent = `${Math.round(current.main.feels_like)} °C`;

    // Update Background based on weather condition
    updateBackground(current.weather[0].main, iconCode);

    // Update Forecast
    updateForecast(forecast);
    
    // Clear input
    cityInput.value = "";
    cityInput.blur(); // Remove focus
}

function updateForecast(forecastData) {
    forecastList.innerHTML = "";
    
    // API returns data every 3 hours (8 items per day). We want 1 reading per day.
    // Let's filter to get data around 12:00 PM each day.
    const dailyForecasts = forecastData.list.filter(item => item.dt_txt.includes("12:00:00"));
    
    // If we are late in the day, 12:00 PM today might have passed, resulting in less items. 
    // Fallback: take every 8th item if filtering yields less than 5.
    const itemsToDisplay = dailyForecasts.length >= 4 ? dailyForecasts.slice(0, 5) : forecastData.list.filter((_, i) => i % 8 === 0).slice(0, 5);

    itemsToDisplay.forEach(item => {
        const date = new Date(item.dt * 1000);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const iconCode = item.weather[0].icon;
        const temp = Math.round(item.main.temp);
        
        const forecastHtml = `
            <div class="forecast-item">
                <span class="forecast-day">${dayName}</span>
                <div class="forecast-weather">
                    <img src="https://openweathermap.org/img/wn/${iconCode}.png" alt="Weather icon">
                    <span style="text-transform: capitalize; font-size: 12px; color: var(--text-secondary);">${item.weather[0].main}</span>
                </div>
                <span class="forecast-temp">${temp}°C</span>
            </div>
        `;
        forecastList.insertAdjacentHTML('beforeend', forecastHtml);
    });
}

function updateBackground(weatherMain, iconCode) {
    weatherBackground.className = "weather-bg";
    
    const isNight = iconCode.includes('n');
    const condition = weatherMain.toLowerCase();
    
    if (condition === "clear") {
        weatherBackground.classList.add(isNight ? "clear-night" : "clear-day");
    } else if (condition === "clouds") {
        weatherBackground.classList.add("clouds");
    } else if (condition === "rain" || condition === "drizzle") {
        weatherBackground.classList.add("rain");
    } else if (condition === "snow") {
        weatherBackground.classList.add("snow");
    } else if (condition === "thunderstorm") {
        weatherBackground.classList.add("thunderstorm");
    } else {
        // Mist, Fog, Haze, etc
        weatherBackground.classList.add("clouds");
    }
}

// History Management
function addToHistory(city) {
    // Capitalize city name
    const formattedCity = city.split(' ').map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ');

    // Remove if exists to put it at the front
    searchHistory = searchHistory.filter(c => c.toLowerCase() !== city.toLowerCase());
    searchHistory.unshift(formattedCity);
    
    // Keep only last 6
    if (searchHistory.length > 6) {
        searchHistory.pop();
    }
    
    localStorage.setItem("weather_history", JSON.stringify(searchHistory));
    displayHistory();
}

function displayHistory() {
    historyList.innerHTML = "";
    
    if (searchHistory.length === 0) {
        historyList.innerHTML = "<p style='color: var(--text-secondary); font-size: 14px;'>No recent searches.</p>";
        return;
    }
    
    searchHistory.forEach(city => {
        const li = document.createElement("li");
        li.className = "history-item";
        li.textContent = city;
        li.addEventListener("click", () => {
            fetchWeatherByCity(city);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
        historyList.appendChild(li);
    });
}

// Utilities
function showLoading() {
    weatherContent.classList.add("hidden");
    errorMsg.classList.add("hidden");
    loading.classList.remove("hidden");
}

function showError(message) {
    loading.classList.add("hidden");
    weatherContent.classList.add("hidden");
    errorMsg.classList.remove("hidden");
    
    // Clean up error message format
    if (message.includes("404") || message.toLowerCase().includes("not found")) {
        errorText.textContent = "City not found. Please check your spelling and try again.";
    } else {
        errorText.textContent = message;
    }
}

function formatDate(date) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}
