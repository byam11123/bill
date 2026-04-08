# Smart Todo List - Vite + React + Google Sheets + Gemini AI

A fast, modern task management application with **Optimistic UI Updates**, Google Sheets as a database, and AI-powered task categorization using Gemini.

## ✨ Features

- ⚡ **Supabase-Fast UI**: Optimistic updates via React Query make the app feel instantaneous
- 🤖 **AI-Powered**: Gemini automatically extracts categories and priority levels from your tasks
- 📊 **Google Sheets Backend**: Your data is safely stored in a Google Spreadsheet
- 🎨 **Glassmorphism UI**: Modern, beautiful design with subtle micro-animations
- 🌙 **Dark Mode**: Automatic dark/light theme based on system preferences
- ✏️ **Full CRUD**: Create, Read, Update, and Delete tasks with ease
- 🔄 **Real-time Sync**: Changes sync with Google Sheets in the background

## 📁 Project Structure

```
├── server/                 # Backend API (Node.js + Express)
│   ├── index.js           # Main server file with REST endpoints
│   ├── services/
│   │   ├── googleSheets.js  # Google Sheets CRUD operations
│   │   └── gemini.js        # AI task data extraction
│   ├── .env.example       # Environment variables template
│   └── package.json       # Server dependencies
│
└── frontend/              # Frontend (Vite + React)
    ├── src/
    │   ├── components/
    │   │   ├── TodoList.jsx   # Task list component
    │   │   └── TodoForm.jsx   # Create/Edit task form
    │   ├── App.jsx        # Main app component
    │   ├── main.jsx       # Entry point
    │   ├── api.js         # API helper functions
    │   └── index.css      # Glassmorphism styling
    ├── vite.config.js     # Vite configuration
    ├── index.html         # HTML entry point
    └── package.json       # Frontend dependencies
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ installed
- A Google Cloud Service Account (instructions below)
- A Gemini API key (free from Google AI Studio)

### 1️⃣ Setup Google Sheets

1. **Create a Google Cloud Project** (or use existing)
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Create a new project or select an existing one

2. **Enable Google Sheets API**
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Sheets API" and enable it

3. **Create Service Account Credentials**
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "Service Account"
   - Fill in the details and click "Done"
   - Click on the created service account > "Keys" > "Add Key" > "Create new key"
   - Choose JSON format and download the file

4. **Create/Share Your Google Sheet**
   - Create a new Google Sheet (or use existing)
   - Copy the Sheet ID from the URL: `https://docs.google.com/spreadsheets/d/SHEET_ID_HERE/edit`
   - Open the downloaded JSON key file
   - Copy the `client_email` value
   - Share your Google Sheet with that email (give Edit access)

5. **Configure Environment Variables**
   ```bash
   cd server
   cp .env.example .env
   ```
   
   Edit `.env` and fill in:
   - `GOOGLE_SHEET_ID`: Your sheet's ID
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL`: The client_email from your JSON key
   - `GOOGLE_PRIVATE_KEY`: The private_key from your JSON key
   - `GEMINI_API_KEY`: Your Gemini API key (get one free at https://aistudio.google.com/)

### 2️⃣ Install Dependencies

```bash
# Install server dependencies
cd server
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 3️⃣ Run the Application

You'll need **two terminals**:

**Terminal 1 - Backend:**
```bash
cd server
npm run dev
```
Server will start on `http://localhost:3001`

**Terminal 2 - Frontend:**
```bash
cd frontend
npm run dev
```
Frontend will start on `http://localhost:3000`

### 4️⃣ Start Using!

1. Open http://localhost:3000 in your browser
2. Click the "+ Add Todo" button
3. Enter a task title and description
4. Watch as AI automatically categorizes and prioritizes your task!
5. Edit, complete, or delete tasks as needed

## 🛠️ Tech Stack

### Backend
- **Node.js + Express**: Fast, lightweight API server
- **Google Sheets API**: Database alternative (your spreadsheet)
- **Gemini AI**: Automatic task categorization and priority extraction
- **UUID**: Unique ID generation for tasks

### Frontend
- **Vite**: Lightning-fast build tool
- **React 18**: Modern UI library
- **React Query**: Optimistic updates and caching
- **Axios**: HTTP client for API requests
- **Vanilla CSS**: Glassmorphism styling with CSS variables

## 📝 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/todos` | Get all todos |
| POST   | `/todos` | Create a new todo |
| PUT    | `/todos/:id` | Update a todo |
| DELETE | `/todos/:id` | Delete a todo |

## 🎨 UI Features

- **Glassmorphism Design**: Frosted glass effects with backdrop blur
- **Micro-animations**: Smooth transitions and hover effects
- **Responsive Layout**: Works on desktop and mobile
- **Loading States**: Skeleton loaders for better UX
- **Empty States**: Friendly messages when no data exists
- **Error Handling**: User-friendly error messages

## 🔒 Security Notes

- API keys are stored securely in server-side `.env` file
- Never commit `.env` to version control
- The backend proxies all requests to keep credentials safe
- CORS is configured to only allow requests from your frontend

## 🚀 Production Deployment

### Backend
- Deploy to Heroku, Railway, Render, or any Node.js host
- Set environment variables in your hosting platform

### Frontend
```bash
cd frontend
npm run build
```
- Deploy the `frontend/dist` folder to Vercel, Netlify, or any static host
- Update the API URL in `frontend/.env` to your deployed backend URL

## 🐛 Troubleshooting

### "Failed to fetch todos"
- Make sure the server is running (`npm run dev` in server folder)
- Check that your `.env` file has correct credentials
- Verify your Google Sheet is shared with the service account email

### Gemini not working
- Ensure you have a valid `GEMINI_API_KEY` in `.env`
- Check that you have available quota in Google AI Studio
- The app will gracefully fall back to defaults if Gemini fails

### Frontend not connecting to backend
- Verify the server is running on port 3001
- Check the Vite proxy configuration in `vite.config.js`
- Clear browser cache and reload

## 📄 License

MIT - Feel free to use this project for personal or commercial purposes!

## 🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first to discuss what you would like to change.

---

Built with ❤️ using React, Node.js, Google Sheets, and Gemini AI
