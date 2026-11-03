import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import homeService from "../services/homeService";

const ratingDescriptors = {
  1: "1.0 · Terribly disappointing",
  2: "2.0 · Below average stay",
  3: "3.0 · Average / Met expectations",
  4: "4.0 · Very good & comfortable!",
  5: "5.0 · Exceptional stay!"
};

export default function RatingModal({ isOpen, onClose, home, onSuccess }) {
  const { user, isLoggedIn } = useAuth();
  const [selectedScore, setSelectedScore] = useState(5);
  const [hoverScore, setHoverScore] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", isWarning: false });

  useEffect(() => {
    if (home) {
      const initial = Math.min(5, Math.max(1, Math.round(Number(home.rating) || 5)));
      setSelectedScore(initial);
      setComment("");
      setAuthorName("");
    }
  }, [home]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const activeDisplayScore = hoverScore || selectedScore;

  const showToast = (message, isWarning = false) => {
    setToast({ show: true, message, isWarning });
    setTimeout(() => {
      setToast({ show: false, message: "", isWarning: false });
    }, 4500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const data = await homeService.rateHome(home._id, {
        rating: selectedScore,
        comment,
        authorName: isLoggedIn && user ? `${user.firstName} ${user.lastName || ""}`.trim() : authorName
      });

      if (data.success) {
        showToast(data.message || `Thank you! Your rating of ${selectedScore} ★ has been recorded.`);
        if (onSuccess) {
          onSuccess(data);
        }
        onClose();
      } else {
        showToast(data.message || "Could not submit rating", true);
      }
    } catch (err) {
      showToast(err.message || "Could not submit rating.", true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {isOpen && home && (
        <div
          id="airbnbRatingModal"
          className="rating-modal-backdrop"
          onClick={onClose}
        >
          <div
            className="rating-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close Button */}
            <button
              type="button"
              className="rating-modal-close"
              onClick={onClose}
              aria-label="Close modal"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            {/* Header */}
            <div className="rating-modal-header">
              <div className="rating-modal-icon-bubble">
                <i className="fa-solid fa-star"></i>
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span className="rating-modal-subtag">
                  Guest Feedback &amp; Review
                </span>
                <h3 className="rating-modal-title">
                  {home.houseName}
                </h3>
                <p className="rating-modal-location">{home.location}</p>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit}>
              {/* Interactive Star Rating Selector */}
              <div className="rating-picker-container">
                <label className="rating-picker-label">
                  How would you rate your overall experience?
                </label>
                <div
                  className="rating-stars-row"
                  onMouseLeave={() => setHoverScore(0)}
                >
                  {[1, 2, 3, 4, 5].map((val) => {
                    const isFilled = activeDisplayScore >= val;
                    return (
                      <button
                        key={val}
                        type="button"
                        className={`rating-star-btn ${isFilled ? "active" : ""}`}
                        onMouseEnter={() => setHoverScore(val)}
                        onClick={() => setSelectedScore(val)}
                        aria-label={`Rate ${val} Stars`}
                      >
                        <i className="fa-solid fa-star"></i>
                      </button>
                    );
                  })}
                </div>
                <div className="rating-score-descriptor">
                  {ratingDescriptors[activeDisplayScore] || `${activeDisplayScore}.0`}
                </div>
              </div>

              {/* Reviewer Identity */}
              {isLoggedIn && user ? (
                <div className="rating-identity-box">
                  <i className="fa-solid fa-circle-check" style={{ color: "#16A34A" }}></i>
                  <span>
                    Submitting as <strong>{user.firstName} {user.lastName || ""}</strong> ({user.email})
                  </span>
                </div>
              ) : (
                <div className="rating-field-group">
                  <label htmlFor="ratingAuthorName" className="rating-field-label">
                    Your Name (Optional)
                  </label>
                  <input
                    type="text"
                    id="ratingAuthorName"
                    className="rating-text-input"
                    placeholder="e.g. Alex M."
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    maxLength={50}
                  />
                </div>
              )}

              {/* Feedback Review Comment Textarea */}
              <div className="rating-field-group">
                <label htmlFor="ratingModalComment" className="rating-field-label">
                  Write a Review <span style={{ fontWeight: 400, color: "#9CA3AF" }}>(Optional)</span>
                </label>
                <textarea
                  id="ratingModalComment"
                  className="rating-textarea"
                  rows={3}
                  placeholder="Share highlights about the location, amenities, cleanliness, or host hospitality..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                ></textarea>
              </div>

              {/* Action Buttons */}
              <div className="rating-modal-actions">
                <button
                  type="button"
                  className="btn-rating-cancel"
                  onClick={onClose}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-rating-submit"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin"></i>
                      <span>Submitting...</span>
                    </>
                  ) : (
                    <>
                      <i className="fa-solid fa-check"></i>
                      <span>Submit Rating</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Toast Notification */}
      {toast.show && (
        <div className="fixed bottom-6 right-6 z-[10000] bg-gray-900 text-white rounded-2xl px-5 py-3.5 shadow-2xl flex items-center gap-3 text-xs sm:text-sm font-medium border border-gray-800">
          <div className="text-base shrink-0">
            {toast.isWarning ? (
              <i className="fa-solid fa-triangle-exclamation text-amber-500"></i>
            ) : (
              <i className="fa-solid fa-circle-check text-emerald-400"></i>
            )}
          </div>
          <div>{toast.message}</div>
        </div>
      )}
    </>
  );
}
