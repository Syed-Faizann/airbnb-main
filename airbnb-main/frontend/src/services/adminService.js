import { request } from "./api";

const adminService = {
  getStats: () => request("/admin/stats"),
  getUsers: () => request("/admin/users"),
  toggleBanUser: (userId) => request(`/admin/users/${userId}/ban`, { method: "PATCH" }),
  deleteUser: (userId) => request(`/admin/users/${userId}`, { method: "DELETE" }),
  getHomes: () => request("/admin/homes"),
  toggleBanHome: (homeId) => request(`/admin/homes/${homeId}/ban`, { method: "PATCH" }),
  deleteHome: (homeId) => request(`/admin/homes/${homeId}`, { method: "DELETE" }),
  getBookings: () => request("/admin/bookings")
};

export default adminService;

