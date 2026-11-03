import api from "./api";

export const favouriteService = {
  // Get all saved favourite homes
  getFavourites: () => api.get("/favourites"),

  // Add a home to wishlist
  addToFavourites: (homeId) => api.post("/favourites", { id: homeId }),

  // Remove a home from wishlist
  removeFromFavourites: (homeId) => api.post(`/favourites/delete/${homeId}`, {})
};

export default favouriteService;

