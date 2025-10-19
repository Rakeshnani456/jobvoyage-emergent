import { useEffect, useState } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import axios from "axios";
import LandingPage from "./pages/LandingPage";
import Dashboard from "./pages/Dashboard";
import Companies from "./pages/Companies";
import Applications from "./pages/Applications";
import Interviews from "./pages/Interviews";
import Resumes from "./pages/Resumes";
import { Toaster } from "@/components/ui/sonner";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

export { API };

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const urlFragment = window.location.hash;
      const sessionIdMatch = urlFragment.match(/session_id=([^&]+)/);
      
      if (sessionIdMatch) {
        const sessionId = sessionIdMatch[1];
        window.history.replaceState(null, '', window.location.pathname);
        
        try {
          await axios.get(`${API}/auth/google-session`, {
            headers: { "X-Session-ID": sessionId },
            withCredentials: true
          });
          
          const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
          setUser(data);
        } catch (error) {
          console.error("Google auth failed:", error);
        }
        
        setLoading(false);
        return;
      }
      
      try {
        const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
        setUser(data);
      } catch (error) {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={!user ? <LandingPage setUser={setUser} /> : <Navigate to="/dashboard" />} />
          <Route path="/dashboard" element={user ? <Dashboard user={user} setUser={setUser} /> : <Navigate to="/" />} />
          <Route path="/companies" element={user ? <Companies user={user} setUser={setUser} /> : <Navigate to="/" />} />
          <Route path="/applications" element={user ? <Applications user={user} setUser={setUser} /> : <Navigate to="/" />} />
          <Route path="/interviews" element={user ? <Interviews user={user} setUser={setUser} /> : <Navigate to="/" />} />
          <Route path="/resumes" element={user ? <Resumes user={user} setUser={setUser} /> : <Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" />
    </div>
  );
}

export default App;