import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Briefcase, Calendar, FileText, TrendingUp, Building2, Target } from "lucide-react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";
import { Progress } from "@/components/ui/progress";

export default function Dashboard({ user, setUser }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      const { data } = await axios.get(`${API}/analytics/dashboard`, { withCredentials: true });
      setAnalytics(data);
    } catch (error) {
      toast.error("Failed to load analytics");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Layout user={user} setUser={setUser}>
        <div className="loading-container">
          <div className="loading-spinner"></div>
        </div>
      </Layout>
    );
  }

  const getSuccessRate = () => {
    if (!analytics || analytics.total_applications === 0) return 0;
    return Math.round((analytics.offers / analytics.total_applications) * 100);
  };

  const getInterviewRate = () => {
    if (!analytics || analytics.total_applications === 0) return 0;
    return Math.round((analytics.total_interviews / analytics.total_applications) * 100);
  };

  return (
    <Layout user={user} setUser={setUser}>
      <div className="dashboard-container" data-testid="dashboard">
        <div className="dashboard-header">
          <div>
            <h1 className="dashboard-title">Welcome back, {user.name}!</h1>
            <p className="dashboard-subtitle">Here's your job search overview</p>
          </div>
        </div>

        <div className="stats-grid">
          <Card className="stat-card" data-testid="stat-applications">
            <CardHeader className="stat-card-header">
              <CardTitle className="stat-card-title">Total Applications</CardTitle>
              <Target className="stat-icon applications" />
            </CardHeader>
            <CardContent>
              <div className="stat-value">{analytics?.total_applications || 0}</div>
              <p className="stat-description">Applications submitted</p>
            </CardContent>
          </Card>

          <Card className="stat-card" data-testid="stat-interviews">
            <CardHeader className="stat-card-header">
              <CardTitle className="stat-card-title">Interviews</CardTitle>
              <Calendar className="stat-icon interviews" />
            </CardHeader>
            <CardContent>
              <div className="stat-value">{analytics?.total_interviews || 0}</div>
              <p className="stat-description">Interview rounds</p>
            </CardContent>
          </Card>

          <Card className="stat-card" data-testid="stat-offers">
            <CardHeader className="stat-card-header">
              <CardTitle className="stat-card-title">Offers</CardTitle>
              <TrendingUp className="stat-icon offers" />
            </CardHeader>
            <CardContent>
              <div className="stat-value">{analytics?.offers || 0}</div>
              <p className="stat-description">Job offers received</p>
            </CardContent>
          </Card>

          <Card className="stat-card" data-testid="stat-companies">
            <CardHeader className="stat-card-header">
              <CardTitle className="stat-card-title">Companies</CardTitle>
              <Building2 className="stat-icon companies" />
            </CardHeader>
            <CardContent>
              <div className="stat-value">{analytics?.total_companies || 0}</div>
              <p className="stat-description">Companies tracked</p>
            </CardContent>
          </Card>
        </div>

        <div className="dashboard-grid">
          <Card className="progress-card" data-testid="success-rate-card">
            <CardHeader>
              <CardTitle>Success Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="progress-section">
                <div className="progress-value">{getSuccessRate()}%</div>
                <Progress value={getSuccessRate()} className="progress-bar" />
                <p className="progress-description">
                  {analytics?.offers || 0} offers from {analytics?.total_applications || 0} applications
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="progress-card" data-testid="interview-rate-card">
            <CardHeader>
              <CardTitle>Interview Conversion</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="progress-section">
                <div className="progress-value">{getInterviewRate()}%</div>
                <Progress value={getInterviewRate()} className="progress-bar" />
                <p className="progress-description">
                  {analytics?.total_interviews || 0} interviews from {analytics?.total_applications || 0} applications
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="status-breakdown-card" data-testid="status-breakdown">
          <CardHeader>
            <CardTitle>Application Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="status-grid">
              {analytics?.status_breakdown && Object.entries(analytics.status_breakdown).map(([status, count]) => (
                <div key={status} className="status-item">
                  <div className="status-badge" data-status={status}>{status}</div>
                  <div className="status-count">{count}</div>
                </div>
              ))}
              {(!analytics?.status_breakdown || Object.keys(analytics.status_breakdown).length === 0) && (
                <p className="text-muted-foreground">No applications yet</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}