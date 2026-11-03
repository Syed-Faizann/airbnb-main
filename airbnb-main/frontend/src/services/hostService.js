import api from "./api";

export const hostService = {
  // Get host management dashboard data (listings, reservations, reviews, analytics)
  getHostDashboard: () => api.get("/host/dashboard"),
  getHostHomes: () => api.get("/host/dashboard"),

  // Get home data for editing
  getEditHome: (homeId) => api.get(`/host/edit-home/${homeId}`),

  // Upload home photos (supports multipart/form-data)
  uploadPhotos: (files) => {
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append("photos", files[i]);
    }
    return api.post("/host/upload-photos", formData);
  },

  // Create/Publish a new home listing
  addHome: (homeData) => {
    // If homeData is FormData, send directly; otherwise send JSON
    return api.post("/host/addHome", homeData);
  },

  // Edit / update an existing home listing
  editHome: (homeData) => {
    return api.post("/host/edit-home", homeData);
  },

  // Delete a home listing
  deleteHome: (homeId) => api.post(`/host/delete-home/${homeId}`, {})
};

export default hostService;

