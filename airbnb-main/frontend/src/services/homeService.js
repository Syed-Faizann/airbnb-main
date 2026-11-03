import api from "./api";

export const homeService = {
  // Fetch home listings with optional filters (category, search, maxPrice)
  getHomes: (params = {}) => {
    const query = new URLSearchParams();
    if (params.category && params.category !== "All") query.append("category", params.category);
    if (params.search) query.append("search", params.search);
    if (params.maxPrice) query.append("maxPrice", params.maxPrice);

    const queryString = query.toString();
    return api.get(queryString ? `/homes?${queryString}` : "/homes");
  },

  // Explore page list
  getExploreHomes: (params = {}) => {
    const query = new URLSearchParams();
    if (params.category && params.category !== "All") query.append("category", params.category);
    if (params.search) query.append("search", params.search);

    const queryString = query.toString();
    return api.get(queryString ? `/home-list?${queryString}` : "/home-list");
  },

  // Get single home details
  getHomeDetails: (homeId) => api.get(`/home/${homeId}`),

  // Rate a home and submit review
  rateHome: (homeId, { rating, comment, authorName }) => {
    return api.post(`/home/${homeId}/rate`, { rating, comment, authorName });
  }
};

export default homeService;

