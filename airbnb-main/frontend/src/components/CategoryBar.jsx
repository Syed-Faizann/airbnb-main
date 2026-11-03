import React from "react";

export const CATEGORIES = [
  { id: "All", name: "All Homes", icon: "fa-solid fa-border-all" },
  { id: "City Flats", name: "City Flats", icon: "fa-solid fa-city" },
  { id: "Beachfront", name: "Beachfront", icon: "fa-solid fa-umbrella-beach" },
  { id: "Amazing Pools", name: "Amazing Pools", icon: "fa-solid fa-water-ladder" },
  { id: "Cabins", name: "Cabins", icon: "fa-solid fa-campground" },
  { id: "Mansions", name: "Mansions", icon: "fa-solid fa-landmark-dome" },
  { id: "Luxe", name: "Luxe", icon: "fa-solid fa-gem" },
  { id: "Mountain Views", name: "Mountain Views", icon: "fa-solid fa-mountain" },
  { id: "Countryside", name: "Countryside", icon: "fa-solid fa-tree" }
];

export default function CategoryBar({ activeCategory, onSelectCategory }) {
  return (
    <div className="airbnb-categories-wrapper">
      <div className="airbnb-categories-container">
        {CATEGORIES.map((cat) => {
          const isActive = (activeCategory || "All") === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`category-chip ${isActive ? "active" : ""}`}
              style={{ background: "transparent", border: "none", borderBottom: isActive ? "2.5px solid #111827" : "2.5px solid transparent" }}
            >
              <i className={`${cat.icon} category-chip-icon`}></i>
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
