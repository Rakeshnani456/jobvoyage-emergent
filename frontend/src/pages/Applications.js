import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Target, Plus, Pencil, Trash2, ExternalLink, Calendar as CalendarIcon } from "lucide-react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";
import { format } from "date-fns";

const STATUS_OPTIONS = [
  { value: "applied", label: "Applied" },
  { value: "screening", label: "Screening" },
  { value: "interviewing", label: "Interviewing" },
  { value: "offered", label: "Offered" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" }
];

export default function Applications({ user, setUser }) {
  const [applications, setApplications] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [formData, setFormData] = useState({
    company_id: "",
    company_name: "",
    position: "",
    status: "applied",
    applied_date: new Date().toISOString().split('T')[0],
    job_url: "",
    salary_range: "",
    notes: ""
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [appsRes, companiesRes] = await Promise.all([
        axios.get(`${API}/applications`, { withCredentials: true }),
        axios.get(`${API}/companies`, { withCredentials: true })
      ]);
      setApplications(appsRes.data);
      setCompanies(companiesRes.data);
    } catch (error) {
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const submitData = {
        ...formData,
        applied_date: new Date(formData.applied_date).toISOString()
      };
      
      if (editingApp) {
        await axios.put(`${API}/applications/${editingApp.id}`, submitData, { withCredentials: true });
        toast.success("Application updated successfully");
      } else {
        await axios.post(`${API}/applications`, submitData, { withCredentials: true });
        toast.success("Application added successfully");
      }
      setDialogOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save application");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this application?")) return;
    try {
      await axios.delete(`${API}/applications/${id}`, { withCredentials: true });
      toast.success("Application deleted");
      loadData();
    } catch (error) {
      toast.error("Failed to delete application");
    }
  };

  const resetForm = () => {
    setFormData({
      company_id: "",
      company_name: "",
      position: "",
      status: "applied",
      applied_date: new Date().toISOString().split('T')[0],
      job_url: "",
      salary_range: "",
      notes: ""
    });
    setEditingApp(null);
  };

  const openEditDialog = (app) => {
    setEditingApp(app);
    setFormData({
      company_id: app.company_id,
      company_name: app.company_name,
      position: app.position,
      status: app.status,
      applied_date: new Date(app.applied_date).toISOString().split('T')[0],
      job_url: app.job_url || "",
      salary_range: app.salary_range || "",
      notes: app.notes || ""
    });
    setDialogOpen(true);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleCompanySelect = (companyId) => {
    const company = companies.find(c => c.id === companyId);
    setFormData({
      ...formData,
      company_id: companyId,
      company_name: company ? company.name : ""
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      applied: "status-applied",
      screening: "status-screening",
      interviewing: "status-interviewing",
      offered: "status-offered",
      accepted: "status-accepted",
      rejected: "status-rejected",
      withdrawn: "status-withdrawn"
    };
    return colors[status] || "status-default";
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

  return (
    <Layout user={user} setUser={setUser}>
      <div className="page-container" data-testid="applications-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Applications</h1>
            <p className="page-subtitle">Track your job applications</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog} data-testid="add-application-btn">
                <Plus className="mr-2 h-4 w-4" /> Add Application
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl" data-testid="application-dialog">
              <DialogHeader>
                <DialogTitle>{editingApp ? "Edit Application" : "Add New Application"}</DialogTitle>
                <DialogDescription>
                  {editingApp ? "Update application details" : "Track a new job application"}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="company">Company *</Label>
                    {companies.length > 0 ? (
                      <Select
                        value={formData.company_id}
                        onValueChange={handleCompanySelect}
                        required
                      >
                        <SelectTrigger data-testid="application-company-select">
                          <SelectValue placeholder="Select company" />
                        </SelectTrigger>
                        <SelectContent>
                          {companies.map((company) => (
                            <SelectItem key={company.id} value={company.id}>
                              {company.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id="company_name"
                        data-testid="application-company-input"
                        value={formData.company_name}
                        onChange={(e) => setFormData({ ...formData, company_name: e.target.value, company_id: "" })}
                        placeholder="Company name"
                        required
                      />
                    )}
                  </div>
                  <div>
                    <Label htmlFor="position">Position *</Label>
                    <Input
                      id="position"
                      data-testid="application-position-input"
                      value={formData.position}
                      onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="status">Status *</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger data-testid="application-status-select">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="applied_date">Applied Date *</Label>
                    <Input
                      id="applied_date"
                      data-testid="application-date-input"
                      type="date"
                      value={formData.applied_date}
                      onChange={(e) => setFormData({ ...formData, applied_date: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="job_url">Job URL</Label>
                  <Input
                    id="job_url"
                    data-testid="application-url-input"
                    type="url"
                    value={formData.job_url}
                    onChange={(e) => setFormData({ ...formData, job_url: e.target.value })}
                    placeholder="https://"
                  />
                </div>
                <div>
                  <Label htmlFor="salary_range">Salary Range</Label>
                  <Input
                    id="salary_range"
                    data-testid="application-salary-input"
                    value={formData.salary_range}
                    onChange={(e) => setFormData({ ...formData, salary_range: e.target.value })}
                    placeholder="e.g., $80k - $100k"
                  />
                </div>
                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    data-testid="application-notes-input"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" data-testid="application-submit-btn">
                    {editingApp ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {applications.length === 0 ? (
          <div className="empty-state">
            <Target className="empty-icon" />
            <h3>No applications yet</h3>
            <p>Start tracking your job applications</p>
            <Button onClick={openCreateDialog} data-testid="empty-add-application-btn">
              <Plus className="mr-2 h-4 w-4" /> Add Your First Application
            </Button>
          </div>
        ) : (
          <div className="applications-list">
            {applications.map((app) => (
              <Card key={app.id} className="application-card" data-testid={`application-card-${app.id}`}>
                <CardHeader>
                  <div className="application-header">
                    <div>
                      <CardTitle className="application-position">{app.position}</CardTitle>
                      <p className="application-company">{app.company_name}</p>
                    </div>
                    <div className="application-header-actions">
                      <span className={`status-badge ${getStatusColor(app.status)}`} data-testid={`app-status-${app.id}`}>
                        {app.status}
                      </span>
                      <div className="application-actions">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(app)}
                          data-testid={`edit-application-${app.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(app.id)}
                          data-testid={`delete-application-${app.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="application-details">
                    <div className="application-detail-item">
                      <CalendarIcon className="h-4 w-4" />
                      <span>Applied: {format(new Date(app.applied_date), "MMM dd, yyyy")}</span>
                    </div>
                    {app.salary_range && (
                      <div className="application-detail-item">
                        <span className="detail-label">Salary:</span>
                        <span>{app.salary_range}</span>
                      </div>
                    )}
                    {app.job_url && (
                      <div className="application-detail-item">
                        <a
                          href={app.job_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="job-link"
                          data-testid={`application-url-${app.id}`}
                        >
                          View Job Posting <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {app.notes && (
                      <div className="application-notes">
                        <p>{app.notes}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}