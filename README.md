# AlphaLens 📊

AI-powered financial signal detection mobile app for NSE/BSE markets.

AlphaLens analyzes financial news using machine learning models (FinBERT + XGBoost) to generate **Bullish / Bearish / Neutral signals** for stocks and helps users track market sentiment in real time.

---

## 🚀 Features

* 📡 Real-time market signal feed
* 🤖 AI-powered news analysis
* 📊 Confidence-based predictions
* ⭐ Watchlist with pin system
* 🔍 Search & filter (sector + sentiment)
* ⚡ Ask AI (chat-based insights)
* 📱 Built with React Native (Expo)

---

## 🧠 Tech Stack

### Frontend

* React Native (Expo)
* React Navigation
* Axios
* AsyncStorage

### Backend

* FastAPI
* Python

### Machine Learning

* FinBERT (NLP sentiment analysis)
* XGBoost (prediction model)

---

## ⚙️ Setup Instructions

### 1️⃣ Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/finalalphaapp.git
cd finalalphaapp
```

---

### 2️⃣ Install dependencies

```bash
npm install
```

---

### 3️⃣ Update API URL

Open `App.js` and update:

```js
const API_BASE = "http://YOUR_LOCAL_IP:8000";
```

To find your IP:

```bash
ipconfig
```

---

### 4️⃣ Start Backend (FastAPI)

```bash
cd financial-news-alpha-detector
venv\Scripts\activate
uvicorn src.api.main:app --host 0.0.0.0 --port 8000
```

---

### 5️⃣ Start Mobile App

```bash
npx expo start -c
```

Scan QR code using Expo Go.

---

## ⚠️ Important Notes

* Make sure your **phone and PC are on the same WiFi**
* Do not use `localhost` in API URL
* Update API_BASE before running

---

## 📸 Screenshots

(Add your app screenshots here)

---

## 🌍 Future Improvements

* Deploy backend (remove local IP dependency)
* Add stock price charts
* Push notifications for strong signals
* User authentication system
* Real-time updates via WebSockets

---

## 👨‍💻 Author

Built by [Your Name]

---

## ⭐ Show your support

If you like this project, give it a ⭐ on GitHub!
