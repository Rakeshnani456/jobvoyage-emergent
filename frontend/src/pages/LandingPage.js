import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Briefcase, Target, TrendingUp, FileText, Calendar, BarChart3 } from "lucide-react";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";

export default function LandingPage({ setUser }) {
  const [showAuth, setShowAuth] = useState(false);
  const [authTab, setAuthTab] = useState("login");
  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [registerData, setRegisterData] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/auth/login`, loginData, { withCredentials: true });
      const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(data);
      toast.success("Login successful!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post(`${API}/auth/register`, registerData, { withCredentials: true });
      const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      setUser(data);
      toast.success("Account created successfully!");
    } catch (error) {
      toast.error(error.response?.data?.detail || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const redirectUrl = `${window.location.origin}/dashboard`;
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  };

  if (showAuth) {
    return (
      <div className="auth-container">
        <div className="auth-overlay" onClick={() => setShowAuth(false)}></div>
        <Card className="auth-card">
          <CardHeader>
            <CardTitle className="text-2xl">Welcome to JobVoyage</CardTitle>
            <CardDescription>Track your job search journey</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={authTab} onValueChange={setAuthTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login" data-testid="login-tab">Login</TabsTrigger>
                <TabsTrigger value="register" data-testid="register-tab">Register</TabsTrigger>
              </TabsList>
              
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4" data-testid="login-form">
                  <div>
                    <Input
                      data-testid="login-email-input"
                      type="email"
                      placeholder="Email"
                      value={loginData.email}
                      onChange={(e) => setLoginData({ ...loginData, email: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      data-testid="login-password-input"
                      type="password"
                      placeholder="Password"
                      value={loginData.password}
                      onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
                      required
                    />
                  </div>
                  <Button data-testid="login-submit-btn" type="submit" className="w-full" disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                  </Button>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
                    </div>
                  </div>
                  <Button
                    data-testid="google-login-btn"
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleGoogleLogin}
                  >
                    <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Google
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4" data-testid="register-form">
                  <div>
                    <Input
                      data-testid="register-name-input"
                      type="text"
                      placeholder="Full Name"
                      value={registerData.name}
                      onChange={(e) => setRegisterData({ ...registerData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      data-testid="register-email-input"
                      type="email"
                      placeholder="Email"
                      value={registerData.email}
                      onChange={(e) => setRegisterData({ ...registerData, email: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Input
                      data-testid="register-password-input"
                      type="password"
                      placeholder="Password"
                      value={registerData.password}
                      onChange={(e) => setRegisterData({ ...registerData, password: e.target.value })}
                      required
                    />
                  </div>
                  <Button data-testid="register-submit-btn" type="submit" className="w-full" disabled={loading}>
                    {loading ? "Creating account..." : "Create Account"}
                  </Button>
                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
                    </div>
                  </div>
                  <Button
                    data-testid="google-register-btn"
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleGoogleLogin}
                  >
                    <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Google
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="nav-content">
          <div className="logo">
            <Briefcase className="logo-icon" />
            <span>JobVoyage</span>
          </div>
          <Button data-testid="get-started-btn" onClick={() => setShowAuth(true)} className="get-started-btn">
            Get Started
          </Button>
        </div>
      </nav>

      <section className="hero-section">
        <div className="hero-content">
          <h1 className="hero-title">
            Navigate Your Career Journey with <span className="gradient-text">Confidence</span>
          </h1>
          <p className="hero-subtitle">
            Track applications, manage interviews, organize companies, and store resumes—all in one intelligent platform
          </p>
          <Button data-testid="hero-cta-btn" size="lg" onClick={() => setShowAuth(true)} className="hero-cta">
            Start Tracking <Target className="ml-2 h-5 w-5" />
          </Button>
        </div>
        <div className="hero-visual">
          <div className="floating-card card-1">
            <BarChart3 className="h-6 w-6" />
            <span>Real-time Analytics</span>
          </div>
          <div className="floating-card card-2">
            <Calendar className="h-6 w-6" />
            <span>Interview Scheduling</span>
          </div>
          <div className="floating-card card-3">
            <FileText className="h-6 w-6" />
            <span>Resume Management</span>
          </div>
        </div>
      </section>

      <section className="features-section">
        <h2 className="section-title">Everything You Need to Land Your Dream Job</h2>
        <div className="features-grid">
          <div className="feature-card" data-testid="feature-applications">
            <div className="feature-icon">
              <Target />
            </div>
            <h3>Application Tracking</h3>
            <p>Keep track of every application with detailed status updates and timeline views</p>
          </div>
          
          <div className="feature-card" data-testid="feature-interviews">
            <div className="feature-icon">
              <Calendar />
            </div>
            <h3>Interview Management</h3>
            <p>Organize interview rounds, schedule meetings, and store feedback all in one place</p>
          </div>
          
          <div className="feature-card" data-testid="feature-companies">
            <div className="feature-icon">
              <Briefcase />
            </div>
            <h3>Company Database</h3>
            <p>Build your personalized company database with notes, contacts, and insights</p>
          </div>
          
          <div className="feature-card" data-testid="feature-analytics">
            <div className="feature-icon">
              <BarChart3 />
            </div>
            <h3>Smart Analytics</h3>
            <p>Visualize your job search progress with comprehensive dashboards and metrics</p>
          </div>
          
          <div className="feature-card" data-testid="feature-resumes">
            <div className="feature-icon">
              <FileText />
            </div>
            <h3>Resume Manager</h3>
            <p>Store multiple resume versions and access them instantly when you need them</p>
          </div>
          
          <div className="feature-card" data-testid="feature-progress">
            <div className="feature-icon">
              <TrendingUp />
            </div>
            <h3>Progress Tracking</h3>
            <p>Monitor your success rate, response times, and optimize your job search strategy</p>
          </div>
        </div>
      </section>

      <section className="cta-section">
        <h2>Ready to Take Control of Your Job Search?</h2>
        <p>Join thousands of professionals who are landing their dream jobs</p>
        <Button data-testid="footer-cta-btn" size="lg" onClick={() => setShowAuth(true)} className="cta-button">
          Get Started Now
        </Button>
      </section>

      <footer className="landing-footer">
        <p>&copy; 2025 JobVoyage. All rights reserved.</p>
      </footer>
    </div>
  );
}