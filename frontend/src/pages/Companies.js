import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Building2, Plus, Pencil, Trash2, ExternalLink } from "lucide-react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";

export default function Companies({ user, setUser }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    industry: "",
    location: "",
    website: "",
    notes: ""
  });

  useEffect(() => {
    loadCompanies();
  }, []);

  const loadCompanies = async () => {
    try {
      const { data } = await axios.get(`${API}/companies`, { withCredentials: true });
      setCompanies(data);
    } catch (error) {
      toast.error("Failed to load companies");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingCompany) {
        await axios.put(`${API}/companies/${editingCompany.id}`, formData, { withCredentials: true });
        toast.success("Company updated successfully");
      } else {
        await axios.post(`${API}/companies`, formData, { withCredentials: true });
        toast.success("Company added successfully");
      }
      setDialogOpen(false);
      resetForm();
      loadCompanies();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save company");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this company?")) return;
    try {
      await axios.delete(`${API}/companies/${id}`, { withCredentials: true });
      toast.success("Company deleted");
      loadCompanies();
    } catch (error) {
      toast.error("Failed to delete company");
    }
  };

  const resetForm = () => {
    setFormData({ name: "", industry: "", location: "", website: "", notes: "" });
    setEditingCompany(null);
  };

  const openEditDialog = (company) => {
    setEditingCompany(company);
    setFormData({
      name: company.name,
      industry: company.industry || "",
      location: company.location || "",
      website: company.website || "",
      notes: company.notes || ""
    });
    setDialogOpen(true);
  };

  const openCreateDialog = () => {
    resetForm();
    setDialogOpen(true);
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
      <div className="page-container" data-testid="companies-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Companies</h1>
            <p className="page-subtitle">Manage your company database</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button onClick={openCreateDialog} data-testid="add-company-btn">
                <Plus className="mr-2 h-4 w-4" /> Add Company
              </Button>
            </DialogTrigger>
            <DialogContent data-testid="company-dialog">
              <DialogHeader>
                <DialogTitle>{editingCompany ? "Edit Company" : "Add New Company"}</DialogTitle>
                <DialogDescription>
                  {editingCompany ? "Update company information" : "Add a new company to your database"}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="name">Company Name *</Label>
                  <Input
                    id="name"
                    data-testid="company-name-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="industry">Industry</Label>
                  <Input
                    id="industry"
                    data-testid="company-industry-input"
                    value={formData.industry}
                    onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="location">Location</Label>
                  <Input
                    id="location"
                    data-testid="company-location-input"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    data-testid="company-website-input"
                    type="url"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    placeholder="https://"
                  />
                </div>
                <div>
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    data-testid="company-notes-input"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" data-testid="company-submit-btn">
                    {editingCompany ? "Update" : "Create"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {companies.length === 0 ? (
          <div className="empty-state">
            <Building2 className="empty-icon" />
            <h3>No companies yet</h3>
            <p>Start building your company database</p>
            <Button onClick={openCreateDialog} data-testid="empty-add-company-btn">
              <Plus className="mr-2 h-4 w-4" /> Add Your First Company
            </Button>
          </div>
        ) : (
          <div className="companies-grid">
            {companies.map((company) => (
              <Card key={company.id} className="company-card" data-testid={`company-card-${company.id}`}>
                <CardHeader>
                  <CardTitle className="company-name">{company.name}</CardTitle>
                  <div className="company-actions">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEditDialog(company)}
                      data-testid={`edit-company-${company.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(company.id)}
                      data-testid={`delete-company-${company.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="company-details">
                    {company.industry && (
                      <div className="company-detail-item">
                        <span className="detail-label">Industry:</span>
                        <span className="detail-value">{company.industry}</span>
                      </div>
                    )}
                    {company.location && (
                      <div className="company-detail-item">
                        <span className="detail-label">Location:</span>
                        <span className="detail-value">{company.location}</span>
                      </div>
                    )}
                    {company.website && (
                      <div className="company-detail-item">
                        <span className="detail-label">Website:</span>
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="website-link"
                          data-testid={`company-website-${company.id}`}
                        >
                          Visit <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                    {company.notes && (
                      <div className="company-notes">
                        <p>{company.notes}</p>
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