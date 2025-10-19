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
import { Calendar as CalendarIcon, Plus, Pencil, Trash2, Clock } from "lucide-react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";
import { format } from "date-fns";

const STATUS_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" }
];

const ROUND_OPTIONS = [
  "Phone Screen",
  "Technical Interview",
  "Coding Challenge",
  "Onsite Interview",
  "System Design",
  "Behavioral Interview",
  "Final Interview",
  "HR Round",
  "Other"
];

export default function Interviews({ user, setUser }) {
  const [interviews, setInterviews] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingInterview, setEditingInterview] = useState(null);
  const [formData, setFormData] = useState({
    application_id: "",
    company_name: "",
    position: "",
    round_name: "",
    scheduled_date: "",
    status: "scheduled",
    interviewer_name: "",
    notes: "",
    feedback: ""
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [interviewsRes, appsRes] = await Promise.all([
        axios.get(`${API}/interviews`, { withCredentials: true }),
        axios.get(`${API}/applications`, { withCredentials: true })
      ]);
      setInterviews(interviewsRes.data);
      setApplications(appsRes.data);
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
        scheduled_date: formData.scheduled_date ? new Date(formData.scheduled_date).toISOString() : null
      };
      
      if (editingInterview) {
        await axios.put(`${API}/interviews/${editingInterview.id}`, submitData, { withCredentials: true });
        toast.success("Interview updated successfully");
      } else {
        await axios.post(`${API}/interviews`, submitData, { withCredentials: true });
        toast.success("Interview added successfully");
      }
      setDialogOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save interview");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this interview?")) return;
    try {
      await axios.delete(`${API}/interviews/${id}`, { withCredentials: true });
      toast.success("Interview deleted");
      loadData();
    } catch (error) {
      toast.error("Failed to delete interview");
    }
  };

  const resetForm = () => {
    setFormData({
      application_id: "",
      company_name: "",
      position: "",
      round_name: "",
      scheduled_date: "",
      status: "scheduled",
      interviewer_name: "",
      notes: "",
      feedback: ""
    });
    setEditingInterview(null);
  };

  const openEditDialog = (interview) => {
    setEditingInterview(interview);
    setFormData({
      application_id: interview.application_id,
      company_name: interview.company_name,
      position: interview.position,
      round_name: interview.round_name,
      scheduled_date: interview.scheduled_date ? new Date(interview.scheduled_date).toISOString().slice(0, 16) : "",
      status: interview.status,
      interviewer_name: interview.interviewer_name || "",
      notes: interview.notes || "",
      feedback: interview.feedback || ""
    });
    setDialogOpen(true);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
  };

  const handleApplicationSelect = (appId) => {
    const app = applications.find(a => a.id === appId);
    setFormData({
      ...formData,
      application_id: appId,
      company_name: app ? app.company_name : "",
      position: app ? app.position : ""
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      scheduled: "status-scheduled",
      completed: "status-completed",
      cancelled: "status-cancelled"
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
      <div className="page-container" data-testid="interviews-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Interviews</h1>
            <p className="page-subtitle">Manage your interview rounds</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog} data-testid="add-interview-btn">
                <Plus className="mr-2 h-4 w-4" /> Add Interview
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl" data-testid="interview-dialog">
              <DialogHeader>
                <DialogTitle>{editingInterview ? "Edit Interview" : "Add New Interview"}</DialogTitle>
                <DialogDescription>
                  {editingInterview ? "Update interview details" : "Schedule a new interview round"}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="application">Application *</Label>
                  {applications.length > 0 ? (
                    <Select
                      value={formData.application_id}
                      onValueChange={handleApplicationSelect}
                      required
                    >
                      <SelectTrigger data-testid="interview-application-select">
                        <SelectValue placeholder="Select application" />
                      </SelectTrigger>
                      <SelectContent>
                        {applications.map((app) => (
                          <SelectItem key={app.id} value={app.id}>
                            {app.position} at {app.company_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm text-muted-foreground">Please create an application first</p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="round_name">Interview Round *</Label>
                    <Select
                      value={formData.round_name}
                      onValueChange={(value) => setFormData({ ...formData, round_name: value })}
                      required
                    >
                      <SelectTrigger data-testid="interview-round-select">
                        <SelectValue placeholder="Select round" />
                      </SelectTrigger>
                      <SelectContent>
                        {ROUND_OPTIONS.map((round) => (
                          <SelectItem key={round} value={round}>
                            {round}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="status">Status *</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger data-testid="interview-status-select">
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
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="scheduled_date">Scheduled Date & Time</Label>
                    <Input
                      id="scheduled_date"
                      data-testid="interview-datetime-input"
                      type="datetime-local"
                      value={formData.scheduled_date}
                      onChange={(e) => setFormData({ ...formData, scheduled_date: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="interviewer_name">Interviewer Name</Label>
                    <Input
                      id="interviewer_name"
                      data-testid="interview-interviewer-input"
                      value={formData.interviewer_name}
                      onChange={(e) => setFormData({ ...formData, interviewer_name: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    data-testid="interview-notes-input"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    placeholder="Preparation notes, topics to cover, etc."
                  />
                </div>
                <div>
                  <Label htmlFor="feedback">Feedback</Label>
                  <Textarea
                    id="feedback"
                    data-testid="interview-feedback-input"
                    value={formData.feedback}
                    onChange={(e) => setFormData({ ...formData, feedback: e.target.value })}
                    rows={3}
                    placeholder="Post-interview feedback and thoughts"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" data-testid="interview-submit-btn" disabled={applications.length === 0}>
                    {editingInterview ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {interviews.length === 0 ? (
          <div className="empty-state">
            <CalendarIcon className="empty-icon" />
            <h3>No interviews yet</h3>
            <p>Start scheduling your interview rounds</p>
            <Button onClick={openCreateDialog} data-testid="empty-add-interview-btn" disabled={applications.length === 0}>
              <Plus className="mr-2 h-4 w-4" /> Add Your First Interview
            </Button>
            {applications.length === 0 && (
              <p className="text-sm text-muted-foreground mt-2">Create an application first to schedule interviews</p>
            )}
          </div>
        ) : (
          <div className="interviews-list">
            {interviews.map((interview) => (
              <Card key={interview.id} className="interview-card" data-testid={`interview-card-${interview.id}`}>
                <CardHeader>
                  <div className="interview-header">
                    <div>
                      <CardTitle className="interview-round">{interview.round_name}</CardTitle>
                      <p className="interview-company">
                        {interview.position} at {interview.company_name}
                      </p>
                    </div>
                    <div className="interview-header-actions">
                      <span className={`status-badge ${getStatusColor(interview.status)}`} data-testid={`interview-status-${interview.id}`}>
                        {interview.status}
                      </span>
                      <div className="interview-actions">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(interview)}
                          data-testid={`edit-interview-${interview.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(interview.id)}
                          data-testid={`delete-interview-${interview.id}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="interview-details">
                    {interview.scheduled_date && (
                      <div className="interview-detail-item">
                        <Clock className="h-4 w-4" />
                        <span>Scheduled: {format(new Date(interview.scheduled_date), "MMM dd, yyyy 'at' hh:mm a")}</span>
                      </div>
                    )}
                    {interview.interviewer_name && (
                      <div className="interview-detail-item">
                        <span className="detail-label">Interviewer:</span>
                        <span>{interview.interviewer_name}</span>
                      </div>
                    )}
                    {interview.notes && (
                      <div className="interview-notes">
                        <strong>Notes:</strong>
                        <p>{interview.notes}</p>
                      </div>
                    )}
                    {interview.feedback && (
                      <div className="interview-notes">
                        <strong>Feedback:</strong>
                        <p>{interview.feedback}</p>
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