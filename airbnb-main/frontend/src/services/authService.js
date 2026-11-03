import api from "./api";

export const authService = {
  // Check current session & authentication state
  getMe: () => api.get("/auth/me"),

  // User login
  login: (email, password) => api.post("/auth/login", { email, password }),

  // User signup
  signup: (userData) => api.post("/auth/signup", userData),

  // User logout
  logout: () => api.post("/auth/logout", {}),

  // Reset password
  resetPassword: (email, newPassword) => api.post("/auth/reset-password", { email, newPassword }),

  // Update profile picture (file FormData or { profilePicUrl })
  updateProfilePic: (data) => api.post("/auth/profile-pic", data),

  // Remove profile picture
  deleteProfilePic: () => api.delete("/auth/profile-pic")
};

export default authService;

