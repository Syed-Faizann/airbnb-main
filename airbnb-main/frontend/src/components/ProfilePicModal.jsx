import React, { useState, useRef } from "react";
import { useAuth } from "../context/AuthContext";

export default function ProfilePicModal({ isOpen, onClose }) {
  const { user, updateProfilePic, deleteProfilePic } = useAuth();
  const [tab, setTab] = useState("file"); // "file" | "url"
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  // Handle local file selection
  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      if (!selected.type.startsWith("image/")) {
        setError("Please select a valid image file (PNG, JPG, WebP).");
        return;
      }
      if (selected.size > 5 * 1024 * 1024) {
        setError("Image size should be less than 5MB.");
        return;
      }
      setError("");
      setFile(selected);
      setPreviewUrl(URL.createObjectURL(selected));
    }
  };

  // Handle URL change
  const handleUrlChange = (e) => {
    const val = e.target.value;
    setUrlInput(val);
    setError("");
    if (val.trim()) {
      setPreviewUrl(val.trim());
    } else {
      setPreviewUrl("");
    }
  };

  // Save handler
  const handleSave = async () => {
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (tab === "file") {
        if (!file) {
          setError("Please select an image file to upload.");
          setLoading(false);
          return;
        }
        const formData = new FormData();
        formData.append("profilePic", file);
        const res = await updateProfilePic(formData);
        if (res.success) {
          setSuccess("Profile picture updated successfully!");
          setTimeout(() => {
            onClose();
            setSuccess("");
            setPreviewUrl("");
            setFile(null);
          }, 1200);
        } else {
          setError(res.error || "Failed to update profile picture");
        }
      } else {
        if (!urlInput.trim()) {
          setError("Please enter a valid image web URL.");
          setLoading(false);
          return;
        }
        const res = await updateProfilePic({ profilePicUrl: urlInput.trim() });
        if (res.success) {
          setSuccess("Profile picture updated successfully!");
          setTimeout(() => {
            onClose();
            setSuccess("");
            setPreviewUrl("");
            setUrlInput("");
          }, 1200);
        } else {
          setError(res.error || "Failed to update profile picture");
        }
      }
    } catch (err) {
      setError(err.message || "An error occurred while uploading.");
    } finally {
      setLoading(false);
    }
  };

  // Remove photo handler
  const handleRemove = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await deleteProfilePic();
      if (res.success) {
        setSuccess("Profile photo removed!");
        setPreviewUrl("");
        setFile(null);
        setUrlInput("");
        setTimeout(() => {
          onClose();
          setSuccess("");
        }, 1200);
      } else {
        setError(res.error || "Failed to remove profile photo");
      }
    } catch (err) {
      setError(err.message || "An error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const currentDisplay = previewUrl || user?.profilePic || null;

  return (
    <div className="profile-modal-backdrop" onClick={onClose}>
      <div className="profile-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="profile-modal-header">
          <div className="flex items-center gap-2">
            <i className="fa-solid fa-camera text-[#FF385C] text-lg"></i>
            <h2 className="text-lg font-bold text-[#222222]">Profile Photo</h2>
          </div>
          <button
            type="button"
            className="profile-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Content */}
        <div className="profile-modal-body">
          {/* Avatar Preview Section */}
          <div className="flex flex-col items-center justify-center py-4 border-b border-gray-100">
            <div className="profile-preview-ring">
              {currentDisplay ? (
                <img
                  src={currentDisplay}
                  alt="Avatar Preview"
                  className="w-full h-full object-cover rounded-full"
                  onError={() => {
                    setError("Unable to load preview from this URL. Please verify the link.");
                  }}
                />
              ) : (
                <div className="w-full h-full rounded-full flex items-center justify-center bg-gradient-to-tr from-[#FF385C] to-[#E00B41] text-white text-3xl font-bold">
                  {user?.firstName ? user.firstName.charAt(0).toUpperCase() : "U"}
                </div>
              )}
            </div>
            <p className="text-xs text-gray-500 mt-2 font-medium">
              {previewUrl ? "New Photo Preview" : "Current Profile Avatar"}
            </p>
          </div>

          {/* Feedback messages */}
          {error && (
            <div className="p-3 my-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation"></i>
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="p-3 my-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2">
              <i className="fa-solid fa-circle-check"></i>
              <span>{success}</span>
            </div>
          )}

          {/* Tab buttons */}
          <div className="profile-modal-tabs">
            <button
              type="button"
              className={`profile-modal-tab ${tab === "file" ? "active" : ""}`}
              onClick={() => {
                setTab("file");
                setError("");
              }}
            >
              <i className="fa-solid fa-laptop text-xs"></i>
              <span>Upload from Device</span>
            </button>
            <button
              type="button"
              className={`profile-modal-tab ${tab === "url" ? "active" : ""}`}
              onClick={() => {
                setTab("url");
                setError("");
              }}
            >
              <i className="fa-solid fa-link text-xs"></i>
              <span>Paste Image URL</span>
            </button>
          </div>

          {/* Tab content: File upload */}
          {tab === "file" && (
            <div className="profile-input-group">
              <div
                className="profile-dropzone"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/png,image/jpeg,image/jpg,image/webp"
                  onChange={handleFileChange}
                />
                <div className="profile-dropzone-icon">
                  <i className="fa-solid fa-cloud-arrow-up text-xl text-[#FF385C]"></i>
                </div>
                <p className="text-sm font-semibold text-gray-800 mt-2.5">
                  {file ? file.name : "Click to select a photo from your computer"}
                </p>
                <p className="text-xs text-gray-400 mt-1">
                  Supports JPG, PNG, or WebP up to 5MB (No external API needed)
                </p>
              </div>
            </div>
          )}

          {/* Tab content: URL */}
          {tab === "url" && (
            <div className="profile-input-group">
              <label className="profile-input-label">
                Image Web Link (URL)
              </label>
              <div className="profile-input-wrap">
                <i className="fa-solid fa-link profile-input-icon"></i>
                <input
                  type="url"
                  className="profile-url-input"
                  placeholder="https://images.unsplash.com/... or any image link"
                  value={urlInput}
                  onChange={handleUrlChange}
                />
              </div>
              <p className="profile-input-hint">
                Paste any direct image link from Unsplash, Google, or your website.
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="profile-modal-footer">
          {user?.profilePic ? (
            <button
              type="button"
              className="profile-modal-btn-remove"
              onClick={handleRemove}
              disabled={loading}
              title="Remove current profile photo"
            >
              <i className="fa-regular fa-trash-can"></i>
              <span>Remove Photo</span>
            </button>
          ) : (
            <div></div>
          )}

          <div className="profile-modal-actions">
            <button
              type="button"
              className="profile-modal-btn-cancel"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="button"
              className="profile-modal-btn-save"
              onClick={handleSave}
              disabled={loading || (!file && !urlInput && !previewUrl)}
            >
              {loading ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin"></i>
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Photo</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

