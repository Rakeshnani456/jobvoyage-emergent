import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileText, Upload, Download, Trash2, Star, Check } from "lucide-react";
import Layout from "../components/Layout";
import axios from "axios";
import { API } from "../App";
import { toast } from "sonner";
import { format } from "date-fns";

export default function Resumes({ user, setUser }) {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  useEffect(() => {
    loadResumes();
  }, []);

  const loadResumes = async () => {
    try {
      const { data } = await axios.get(`${API}/resumes`, { withCredentials: true });
      setResumes(data);
    } catch (error) {
      toast.error("Failed to load resumes");
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (!file.name.match(/\.(pdf|doc|docx)$/i)) {
        toast.error("Please select a PDF or DOC file");
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a file");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      await axios.post(`${API}/resumes/upload`, formData, {
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" }
      });

      toast.success("Resume uploaded successfully");
      setSelectedFile(null);
      loadResumes();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to upload resume");
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (resume) => {
    try {
      const response = await axios.get(`${API}/resumes/${resume.id}/download`, {
        withCredentials: true,
        responseType: "blob"
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", resume.filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Resume downloaded");
    } catch (error) {
      toast.error("Failed to download resume");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this resume?")) return;
    try {
      await axios.delete(`${API}/resumes/${id}`, { withCredentials: true });
      toast.success("Resume deleted");
      loadResumes();
    } catch (error) {
      toast.error("Failed to delete resume");
    }
  };

  const handleSetPrimary = async (id) => {
    try {
      await axios.put(`${API}/resumes/${id}/set-primary`, {}, { withCredentials: true });
      toast.success("Primary resume updated");
      loadResumes();
    } catch (error) {
      toast.error("Failed to set primary resume");
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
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
      <div className="page-container" data-testid="resumes-page">
        <div className="page-header">
          <div>
            <h1 className="page-title">Resumes</h1>
            <p className="page-subtitle">Manage your resume versions</p>
          </div>
        </div>

        <Card className="upload-card" data-testid="upload-card">
          <CardHeader>
            <CardTitle>Upload Resume</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="upload-section">
              <div className="file-input-wrapper">
                <Input
                  id="file-upload"
                  data-testid="resume-file-input"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={handleFileSelect}
                  className="file-input"
                />
                <Label htmlFor="file-upload" className="file-input-label">
                  <Upload className="h-5 w-5 mr-2" />
                  {selectedFile ? selectedFile.name : "Choose file"}
                </Label>
              </div>
              <Button
                onClick={handleUpload}
                disabled={!selectedFile || uploading}
                data-testid="resume-upload-btn"
              >
                {uploading ? "Uploading..." : "Upload"}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Accepted formats: PDF, DOC, DOCX (Max 10MB)
            </p>
          </CardContent>
        </Card>

        {resumes.length === 0 ? (
          <div className="empty-state">
            <FileText className="empty-icon" />
            <h3>No resumes uploaded</h3>
            <p>Upload your first resume to get started</p>
          </div>
        ) : (
          <div className="resumes-grid">
            {resumes.map((resume) => (
              <Card key={resume.id} className={`resume-card ${resume.is_primary ? 'primary-resume' : ''}`} data-testid={`resume-card-${resume.id}`}>
                <CardHeader>
                  <div className="resume-header">
                    <FileText className="resume-icon" />
                    <div className="resume-info">
                      <CardTitle className="resume-filename">{resume.filename}</CardTitle>
                      <p className="resume-meta">
                        {formatFileSize(resume.file_size)} • Uploaded {format(new Date(resume.created_at), "MMM dd, yyyy")}
                      </p>
                    </div>
                    {resume.is_primary && (
                      <div className="primary-badge" data-testid={`primary-badge-${resume.id}`}>
                        <Star className="h-4 w-4" />
                        Primary
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="resume-actions">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownload(resume)}
                      data-testid={`download-resume-${resume.id}`}
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Download
                    </Button>
                    {!resume.is_primary && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleSetPrimary(resume.id)}
                        data-testid={`set-primary-${resume.id}`}
                      >
                        <Check className="h-4 w-4 mr-1" />
                        Set as Primary
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDelete(resume.id)}
                      data-testid={`delete-resume-${resume.id}`}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      Delete
                    </Button>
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