import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Navigate } from "react-router-dom";
import hostService from "../services/hostService";
import { useAuth } from "../context/AuthContext";
import AccessRestricted from "../components/AccessRestricted";

const CATEGORY_OPTIONS = [
  { id: "City Flats", label: "City Flat / Loft", icon: "fa-solid fa-city" },
  { id: "Beachfront", label: "Beachfront Villa", icon: "fa-solid fa-umbrella-beach" },
  { id: "Amazing Pools", label: "Amazing Pools", icon: "fa-solid fa-water-ladder" },
  { id: "Cabins", label: "Mountain Cabin", icon: "fa-solid fa-campground" },
  { id: "Mansions", label: "Luxury Mansion", icon: "fa-solid fa-landmark-dome" },
  { id: "Luxe", label: "Luxe Penthouse", icon: "fa-solid fa-gem" }
];

const PRESET_PACKS = {
  city: {
    title: "Modern Skyline Flat & Balcony",
    loc: "Manhattan, New York, USA",
    cat: "City Flats",
    price: 240,
    p1: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=800&q=80",
    p3: "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80"
  },
  villa: {
    title: "Santorini Cliffside Cave Villa",
    loc: "Oia, Santorini, Greece",
    cat: "Beachfront",
    price: 350,
    p1: "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=800&q=80",
    p3: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80"
  },
  nordic: {
    title: "Nordic Minimalist Loft",
    loc: "Stockholm, Sweden",
    cat: "City Flats",
    price: 145,
    p1: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=800&q=80",
    p3: "https://images.unsplash.com/photo-1595526114035-0d45ed16cfbf?auto=format&fit=crop&w=800&q=80"
  },
  chalet: {
    title: "Alpine Pine Horizon Chalet",
    loc: "Zermatt, Switzerland",
    cat: "Cabins",
    price: 280,
    p1: "https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80",
    p3: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=800&q=80"
  },
  pool: {
    title: "Casa Palmera Jungle Sanctuary",
    loc: "Tulum, Mexico",
    cat: "Amazing Pools",
    price: 310,
    p1: "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80",
    p2: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80",
    p3: "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80"
  }
};

const ALL_AMENITIES = [
  { name: "Fast Wi-Fi (300 Mbps)", icon: "fa-solid fa-wifi" },
  { name: "Chef's Kitchen", icon: "fa-solid fa-kitchen-set", label: "Fully Equipped Chef's Kitchen" },
  { name: "Dedicated Workspace", icon: "fa-solid fa-laptop" },
  { name: "Central Air Conditioning", icon: "fa-solid fa-snowflake" },
  { name: '55" 4K Smart TV with Streaming', icon: "fa-solid fa-tv", label: '55" 4K Smart TV' },
  { name: "In-unit Washer & Dryer", icon: "fa-solid fa-shirt" },
  { name: "Free On-premises Parking", icon: "fa-solid fa-square-parking" },
  { name: "Security & Smoke Detectors", icon: "fa-solid fa-shield-halved" },
  { name: "Espresso Coffee Maker", icon: "fa-solid fa-mug-saucer" },
  { name: "Private Pool", icon: "fa-solid fa-water-ladder" },
  { name: "Hot Tub", icon: "fa-solid fa-hot-tub-person" },
  { name: "Mountain View", icon: "fa-solid fa-mountain" },
  { name: "Balcony / Patio", icon: "fa-solid fa-cloud-sun" },
  { name: "Self Check-in Keypad", icon: "fa-solid fa-key" }
];

const STEP_TITLES = {
  1: "Step 1 of 4: The Basics",
  2: "Step 2 of 4: Rooms, Capacity & About",
  3: "Step 3 of 4: Photos & Amenities",
  4: "Step 4 of 4: Pricing & Publish"
};

export default function AddEditHomePage() {
  const { homeId } = useParams();
  const isEditing = Boolean(homeId);
  const { user, isLoggedIn, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [currentStep, setCurrentStep] = useState(1);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showManualUrls, setShowManualUrls] = useState(false);
  const [stepError, setStepError] = useState("");

  // Form State
  const [houseName, setHouseName] = useState("");
  const [category, setCategory] = useState("City Flats");
  const [location, setLocation] = useState("");
  const [bedrooms, setBedrooms] = useState(2);
  const [bathrooms, setBathrooms] = useState(1);
  const [maxGuests, setMaxGuests] = useState(4);
  const [description, setDescription] = useState("");
  const [rating, setRating] = useState(0);
  const [photo1, setPhoto1] = useState("");
  const [photo2, setPhoto2] = useState("");
  const [photo3, setPhoto3] = useState("");
  const [price, setPrice] = useState(isEditing ? 150 : "");
  const [amenities, setAmenities] = useState([
    "Fast Wi-Fi (300 Mbps)",
    "Chef's Kitchen",
    "Dedicated Workspace",
    "Central Air Conditioning"
  ]);

  // Milestone completion criteria
  const isStep1Done = Boolean(houseName.trim().length > 0 && location.trim().length > 0);
  const isStep2Done = Boolean(bedrooms >= 1 && bathrooms >= 1 && maxGuests >= 1 && description.trim().length >= 10);
  const isStep3Done = Boolean(photo1.trim() || photo2.trim() || photo3.trim());
  const isStep4Done = Boolean(price !== "" && Number(price) >= 10);

  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn || !user || user.userType !== "host") {
      return;
    }
    if (isEditing && homeId) {
      hostService
        .getEditHome(homeId)
        .then((data) => {
          const h = data.home || {};
          setHouseName(h.houseName || "");
          setCategory(h.category || "City Flats");
          setLocation(h.location || "");
          setBedrooms(h.bedrooms || 2);
          setBathrooms(h.bathrooms || 1);
          setMaxGuests(h.maxGuests || 4);
          setDescription(h.description || "");
          setRating(h.rating || 0);
          setPrice(h.price || 150);
          if (Array.isArray(h.photos)) {
            setPhoto1(h.photos[0] || h.photoUrl || "");
            setPhoto2(h.photos[1] || "");
            setPhoto3(h.photos[2] || "");
          } else {
            setPhoto1(h.photoUrl || "");
          }
          if (Array.isArray(h.amenities) && h.amenities.length > 0) {
            setAmenities(h.amenities);
          }
        })
        .catch((err) => {
          console.error("Error loading home:", err);
          navigate("/host/host-home-list");
        })
        .finally(() => setLoading(false));
    }
  }, [authLoading, isLoggedIn, user, homeId, isEditing, navigate]);

  const goToStep = (step) => {
    if (step >= 1 && step <= 4) {
      setStepError("");
      setCurrentStep(step);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleNextStep = () => {
    setStepError("");
    if (currentStep === 1) {
      if (!houseName.trim()) {
        setStepError("Listing Title is required. Please give your place a standout title.");
        document.getElementById("houseName")?.focus();
        return;
      }
      if (!location.trim()) {
        setStepError("Property Location is required. Please specify where your place is located (e.g. City, Country).");
        document.getElementById("location")?.focus();
        return;
      }
    } else if (currentStep === 2) {
      if (!description.trim() || description.trim().length < 10) {
        setStepError("Property Description is required (minimum 10 characters). You can also click 'Auto-generate'.");
        document.getElementById("description")?.focus();
        return;
      }
    } else if (currentStep === 3) {
      if (!photo1.trim() && !photo2.trim() && !photo3.trim()) {
        setStepError("At least one property photo (Cover Photo) is required. Please upload a photo or pick a luxury preset.");
        return;
      }
    }
    goToStep(currentStep + 1);
  };

  const handleBulkUpload = async (files) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const fileList = Array.from(files).slice(0, 3);
      const res = await hostService.uploadPhotos(fileList);
      if (res.urls && res.urls.length > 0) {
        if (res.urls[0]) setPhoto1(res.urls[0]);
        if (res.urls[1]) setPhoto2(res.urls[1]);
        if (res.urls[2]) setPhoto3(res.urls[2]);
      }
    } catch (err) {
      console.error("Error uploading photos:", err);
      alert("Error uploading photos to CDN.");
    } finally {
      setUploading(false);
    }
  };

  const handleSlotUpload = async (file, slot) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await hostService.uploadPhotos([file]);
      if (res.urls && res.urls[0]) {
        if (slot === 1) setPhoto1(res.urls[0]);
        if (slot === 2) setPhoto2(res.urls[0]);
        if (slot === 3) setPhoto3(res.urls[0]);
      }
    } catch (err) {
      console.error("Error uploading photo:", err);
      alert("Error uploading photo to CDN.");
    } finally {
      setUploading(false);
    }
  };

  const clearSlot = (slot) => {
    if (slot === 1) setPhoto1("");
    if (slot === 2) setPhoto2("");
    if (slot === 3) setPhoto3("");
  };

  const applyPreset = (key) => {
    const p = PRESET_PACKS[key];
    if (p) {
      setHouseName(p.title);
      setLocation(p.loc);
      setCategory(p.cat);
      setPrice(p.price);
      setPhoto1(p.p1);
      setPhoto2(p.p2);
      setPhoto3(p.p3);
    }
  };

  const toggleAmenity = (name) => {
    setAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const autoGenerateDesc = () => {
    const t = houseName.trim() || "Designer Flat";
    const l = location.trim() || "prime location";
    const am = amenities.slice(0, 4).join(", ") || "Fast Wi-Fi, Kitchen, AC";
    setDescription(
      `Welcome to this handpicked ${category.toLowerCase()} in ${l}. Featuring ${bedrooms} spacious bedrooms, high ceilings, and premium amenities including ${am}. Perfect for both relaxing getaways and business travelers seeking comfort and style.`
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setStepError("");
    if (!houseName.trim()) {
      setStepError("Listing Title is required.");
      goToStep(1);
      return;
    }
    if (!location.trim()) {
      setStepError("Property Location is required.");
      goToStep(1);
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setStepError("Property Description is required (minimum 10 characters).");
      goToStep(2);
      return;
    }
    if (!photo1.trim() && !photo2.trim() && !photo3.trim()) {
      setStepError("At least one property photo (Cover Photo) is required.");
      goToStep(3);
      return;
    }
    if (!price || Number(price) < 10) {
      setStepError("Please set a valid nightly rate of at least $10.");
      goToStep(4);
      return;
    }

    setSubmitting(true);
    const photosArr = [photo1, photo2, photo3].filter((p) => p && p.trim());
    const payload = {
      ...(isEditing ? { id: homeId } : {}),
      houseName: houseName.trim(),
      category,
      location: location.trim(),
      price: Number(price) || 150,
      bedrooms: Number(bedrooms) || 2,
      bathrooms: Number(bathrooms) || 1,
      maxGuests: Number(maxGuests) || 4,
      description: description.trim(),
      rating: Number(rating) || 0,
      photo1: photo1.trim(),
      photo2: photo2.trim(),
      photo3: photo3.trim(),
      photoUrl: photo1.trim() || photosArr[0] || "",
      photos: photosArr,
      amenities
    };

    try {
      if (isEditing) {
        await hostService.editHome(payload);
        navigate("/host/host-home-list?updated=true");
      } else {
        await hostService.addHome(payload);
        navigate(
          `/host/homeAdded?title=${encodeURIComponent(houseName)}&location=${encodeURIComponent(
            location
          )}&price=${price}&photo=${encodeURIComponent(photo1 || "")}`
        );
      }
    } catch (err) {
      console.error("Error saving listing:", err);
      alert(err.message || "Failed to save listing");
    } finally {
      setSubmitting(false);
    }
  };

  // Dynamic Earnings Breakdown
  const priceVal = Number(price) || 150;
  const guest5Night = priceVal * 5;
  const fee = guest5Night * 0.03;
  const payout = guest5Night - fee;
  const activePhoto = photo1 || photo2 || photo3;

  // If authentication state is still loading from session:
  if (authLoading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  // If user is not logged in, redirect straight to login/signup to post:
  if (!isLoggedIn || !user) {
    return <Navigate to={`/login?redirect=${encodeURIComponent("/host/addHome")}&mode=host`} replace />;
  }

  // If user is a superadmin, restrict listing setup:
  if (user.userType === "superadmin") {
    return (
      <AccessRestricted
        title="Listing setup is restricted for Super Admin"
        subtitle="Super Administrator accounts oversee platform inventory and users. Publishing personal host listings is disabled for superadmin accounts. Please manage listings in the Super Admin Console."
        badge="Access Restricted · Super Admin"
        icon="fa-solid fa-shield-halved"
        mode="superadmin"
        primaryText="Go to Super Admin Console"
        primaryTo="/admin/dashboard"
        secondaryText="Explore All Vacation Stays"
        secondaryTo="/home-list"
      />
    );
  }

  // If user is a guest account, restrict listing creation:
  if (user.userType === "guest") {
    return (
      <AccessRestricted
        title="Listing setup is restricted for Guest accounts"
        subtitle="You are currently signed in with a Traveler/Guest account. Only verified Host accounts can publish homes and manage property listings on StayNest."
        badge="Access Restricted · Guest Account"
        mode="host"
        primaryText="Explore All Vacation Stays"
        primaryTo="/home-list"
        secondaryText="Sign in with Host Account"
        secondaryTo="/login"
      />
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[70vh]">
        <i className="fa-solid fa-circle-notch fa-spin text-5xl text-rose-500"></i>
      </div>
    );
  }

  return (
    <div className="host-wizard-container">
      {/* Spacious Elegant StayNest Header */}
      <div className="wizard-header-section">
        <div className="wizard-header-badge">
          <span className="wizard-badge-pulse"></span>
          <span className="wizard-badge-tag">StayNest Host Portal</span>
          <span className="wizard-badge-sep">·</span>
          <span className="wizard-badge-step">{STEP_TITLES[currentStep]}</span>
        </div>
        <h1 className="wizard-header-title">
          {isEditing ? "Edit your rental listing" : "List your home — Post your flat"}
        </h1>
        <p className="wizard-header-subtitle">
          Complete the milestones below to publish your stay. All listings are automatically backed by StayNest StayCover host protection.
        </p>
      </div>

      {/* 3-Column Layout: Left Stepper Navigation + Center Form Fields + Right Live Preview */}
      <div className="host-wizard-layout">
        {/* Left Column: Milestone Steps Navigator */}
        <aside className="wizard-sidebar-nav">
          <div className="wizard-sidebar-head">
            <div className="wizard-sidebar-title">
              <i className="fa-solid fa-list-check" style={{ color: "#FF385C" }}></i> Setup Milestones
            </div>
            <span className="text-[11px] font-bold text-gray-400">{currentStep} of 4</span>
          </div>

          <div className="wizard-sidebar-steps-list">
            <button
              type="button"
              className={`vertical-step-btn ${currentStep === 1 ? "active" : ""} ${isStep1Done ? "completed" : ""}`}
              onClick={() => goToStep(1)}
            >
              <div className="vertical-step-badge">
                {isStep1Done ? <i className="fa-solid fa-check text-xs"></i> : 1}
              </div>
              <div className="vertical-step-info">
                <span className="vertical-step-title">1. The Basics</span>
                <span className="vertical-step-sub">
                  {isStep1Done ? "✓ Completed" : "Name, Style, City"}
                </span>
              </div>
            </button>

            <button
              type="button"
              className={`vertical-step-btn ${currentStep === 2 ? "active" : ""} ${isStep2Done ? "completed" : ""}`}
              onClick={() => goToStep(2)}
            >
              <div className="vertical-step-badge">
                {isStep2Done ? <i className="fa-solid fa-check text-xs"></i> : 2}
              </div>
              <div className="vertical-step-info">
                <span className="vertical-step-title">2. Capacity & Rooms</span>
                <span className="vertical-step-sub">
                  {isStep2Done ? "✓ Completed" : "Beds, Baths, About"}
                </span>
              </div>
            </button>

            <button
              type="button"
              className={`vertical-step-btn ${currentStep === 3 ? "active" : ""} ${isStep3Done ? "completed" : ""}`}
              onClick={() => goToStep(3)}
            >
              <div className="vertical-step-badge">
                {isStep3Done ? <i className="fa-solid fa-check text-xs"></i> : 3}
              </div>
              <div className="vertical-step-info">
                <span className="vertical-step-title">3. Photos & Vibe</span>
                <span className="vertical-step-sub">
                  {isStep3Done ? "✓ Completed" : "High-Res Media"}
                </span>
              </div>
            </button>

            <button
              type="button"
              className={`vertical-step-btn ${currentStep === 4 ? "active" : ""} ${isStep4Done ? "completed" : ""}`}
              onClick={() => goToStep(4)}
            >
              <div className="vertical-step-badge">
                {isStep4Done ? <i className="fa-solid fa-check text-xs"></i> : 4}
              </div>
              <div className="vertical-step-info">
                <span className="vertical-step-title">4. Price & Publish</span>
                <span className="vertical-step-sub">
                  {isStep4Done ? "✓ Completed" : "Rates & Summary"}
                </span>
              </div>
            </button>
          </div>

          {/* Sidebar Progress Card */}
          <div className="sidebar-progress-card">
            <div className="sidebar-progress-label">
              <span>Progress</span>
              <span>{Math.round(([isStep1Done, isStep2Done, isStep3Done, isStep4Done].filter(Boolean).length / 4) * 100)}%</span>
            </div>
            <div className="sidebar-progress-track">
              <div
                className="sidebar-progress-fill"
                style={{
                  width: `${Math.max(10, Math.round(([isStep1Done, isStep2Done, isStep3Done, isStep4Done].filter(Boolean).length / 4) * 100))}%`,
                  background: [isStep1Done, isStep2Done, isStep3Done, isStep4Done].every(Boolean) ? "#10B981" : undefined
                }}
              ></div>
            </div>
          </div>

          {/* StayCover Trust Note */}
          <div className="sidebar-aircover-note">
            <div style={{ fontWeight: 800, display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px", color: "#9F1239" }}>
              <i className="fa-solid fa-shield-halved" style={{ color: "#E11D48" }}></i> StayCover for Hosts
            </div>
            Top-to-bottom protection. $3M damage protection and $1M liability insurance included.
          </div>
        </aside>

        {/* Center: Host Form with Slide Panels */}
        <div className="wizard-form-card">
          {stepError && (
            <div style={{ background: "#FFF1F2", border: "1.5px solid #FECDD3", borderRadius: "14px", padding: "12px 16px", marginBottom: "20px", color: "#9F1239", fontSize: "0.88rem", display: "flex", alignItems: "center", gap: "10px", boxShadow: "0 2px 8px rgba(225, 29, 72, 0.08)" }}>
              <i className="fa-solid fa-circle-exclamation" style={{ color: "#E11D48", fontSize: "1.15rem", flexShrink: 0 }}></i>
              <span style={{ fontWeight: 600 }}>{stepError}</span>
            </div>
          )}
          <form onSubmit={handleSubmit}>
            {/* SLIDE 1: BASIC PROPERTY DETAILS */}
            <div className={`wizard-slide-panel ${currentStep === 1 ? "active" : ""}`}>
              <div className="wizard-section-block">
                <div className="wizard-slide-header">
                  <div className="wizard-slide-header-top">
                    <h2 className="wizard-section-title">
                      <i className="fa-solid fa-house-chimney" style={{ color: "#FF385C" }}></i>
                      Give your place a standout title
                    </h2>
                    <span className="wizard-char-counter">{houseName.length}/60</span>
                  </div>
                  <p className="wizard-section-subtitle">
                    Catchy titles highlight what makes your flat memorable, like views, design, or location.
                  </p>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="houseName">
                    Listing Title / Property Name
                    <span style={{ color: "#E11D48", marginLeft: "4px", fontWeight: "bold" }}>*</span>
                    <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, marginLeft: "6px" }}>(Required)</span>
                  </label>
                  <input
                    type="text"
                    id="houseName"
                    value={houseName}
                    onChange={(e) => {
                      setHouseName(e.target.value);
                      if (stepError) setStepError("");
                    }}
                    placeholder="e.g. Designer 2-Bedroom Flat with City Balcony"
                    required
                    className="form-control"
                  />
                </div>

                {/* Quick Title Suggestions */}
                <div className="mb-5">
                  <label className="wizard-sub-label">
                    <i className="fa-solid fa-lightbulb" style={{ color: "#F59E0B", marginRight: "4px" }}></i> Or click an inspiration title:
                  </label>
                  <div className="photo-presets-row">
                    <button type="button" className="photo-preset-btn" onClick={() => setHouseName("Chic Minimalist Flat with Sunny Balcony")}>
                      🏙️ Chic City Flat with Balcony
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => setHouseName("Sunset Oceanfront Flat & Private Terrace")}>
                      🌅 Sunset Oceanfront Flat
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => setHouseName("Kyoto Garden Atelier & Cedar Soaking Tub")}>
                      🌿 Peaceful Zen Atelier
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => setHouseName("Skyline Glass Penthouse & Rooftop Deck")}>
                      ✨ Skyline Luxury Penthouse
                    </button>
                  </div>
                </div>

                {/* Visual Category Grid */}
                <div className="form-group mb-5">
                  <label className="form-label">Which of these best describes your place?</label>
                  <div className="category-select-grid">
                    {CATEGORY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`category-card-btn ${category === opt.id ? "selected" : ""}`}
                        onClick={() => setCategory(opt.id)}
                      >
                        <i className={opt.icon}></i>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Location Input & Popular Cities */}
                <div className="form-group">
                  <label className="form-label" htmlFor="location">
                    Where is your place located?
                    <span style={{ color: "#E11D48", marginLeft: "4px", fontWeight: "bold" }}>*</span>
                    <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, marginLeft: "6px" }}>(Required)</span>
                  </label>
                  <input
                    type="text"
                    id="location"
                    value={location}
                    onChange={(e) => {
                      setLocation(e.target.value);
                      if (stepError) setStepError("");
                    }}
                    placeholder="e.g. Manhattan, New York, USA"
                    required
                    className="form-control"
                  />
                  <div className="photo-presets-row mt-2">
                    <span className="text-[11px] text-gray-400 self-center mr-1">Popular:</span>
                    <button type="button" className="photo-preset-btn" onClick={() => setLocation("Manhattan, New York, USA")}>New York</button>
                    <button type="button" className="photo-preset-btn" onClick={() => setLocation("Le Marais, Paris, France")}>Paris</button>
                    <button type="button" className="photo-preset-btn" onClick={() => setLocation("Gion, Kyoto, Japan")}>Kyoto</button>
                    <button type="button" className="photo-preset-btn" onClick={() => setLocation("Lake Como, Lombardy, Italy")}>Lake Como</button>
                    <button type="button" className="photo-preset-btn" onClick={() => setLocation("Dubai Marina, UAE")}>Dubai</button>
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 2: CAPACITY, ROOMS & ABOUT */}
            <div className={`wizard-slide-panel ${currentStep === 2 ? "active" : ""}`}>
              <div className="wizard-section-block">
                <div className="wizard-slide-header">
                  <h2 className="wizard-section-title">
                    <i className="fa-solid fa-bed" style={{ color: "#2563EB" }}></i>
                    Rooms, Beds & Capacity
                  </h2>
                  <p className="wizard-section-subtitle">
                    Set accurate sleeping accommodation numbers to match guests with the right size space.
                  </p>
                </div>

                {/* Stepper 1: Bedrooms */}
                <div className="counter-stepper-box">
                  <div className="counter-stepper-label">
                    <span className="counter-stepper-title">Bedrooms</span>
                    <span className="counter-stepper-sub">Dedicated private sleeping rooms</span>
                  </div>
                  <div className="counter-stepper-controls">
                    <button type="button" className="counter-stepper-btn" onClick={() => setBedrooms(Math.max(1, bedrooms - 1))}>
                      <i className="fa-solid fa-minus text-xs"></i>
                    </button>
                    <span className="counter-stepper-val">{bedrooms}</span>
                    <button type="button" className="counter-stepper-btn" onClick={() => setBedrooms(bedrooms + 1)}>
                      <i className="fa-solid fa-plus text-xs"></i>
                    </button>
                  </div>
                </div>

                {/* Stepper 2: Bathrooms */}
                <div className="counter-stepper-box">
                  <div className="counter-stepper-label">
                    <span className="counter-stepper-title">Bathrooms</span>
                    <span className="counter-stepper-sub">Full or half bathrooms with shower/tub</span>
                  </div>
                  <div className="counter-stepper-controls">
                    <button type="button" className="counter-stepper-btn" onClick={() => setBathrooms(Math.max(1, bathrooms - 1))}>
                      <i className="fa-solid fa-minus text-xs"></i>
                    </button>
                    <span className="counter-stepper-val">{bathrooms}</span>
                    <button type="button" className="counter-stepper-btn" onClick={() => setBathrooms(bathrooms + 1)}>
                      <i className="fa-solid fa-plus text-xs"></i>
                    </button>
                  </div>
                </div>

                {/* Stepper 3: Max Guests */}
                <div className="counter-stepper-box">
                  <div className="counter-stepper-label">
                    <span className="counter-stepper-title">Maximum Guests</span>
                    <span className="counter-stepper-sub">Total number of travelers accommodated</span>
                  </div>
                  <div className="counter-stepper-controls">
                    <button type="button" className="counter-stepper-btn" onClick={() => setMaxGuests(Math.max(1, maxGuests - 1))}>
                      <i className="fa-solid fa-minus text-xs"></i>
                    </button>
                    <span className="counter-stepper-val">{maxGuests}</span>
                    <button type="button" className="counter-stepper-btn" onClick={() => setMaxGuests(maxGuests + 1)}>
                      <i className="fa-solid fa-plus text-xs"></i>
                    </button>
                  </div>
                </div>

                {/* About This Place Field */}
                <div className="form-group mt-6 pt-5" style={{ borderTop: "1.5px solid #F3F4F6" }}>
                  <div className="wizard-desc-head mb-2" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <label className="form-label mb-0" htmlFor="description">
                      <i className="fa-solid fa-align-left" style={{ color: "#FF385C", marginRight: "6px" }}></i>
                      About This Place / Description
                      <span style={{ color: "#E11D48", marginLeft: "4px", fontWeight: "bold" }}>*</span>
                      <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, marginLeft: "6px" }}>(Required)</span>
                    </label>
                    <button type="button" className="wizard-auto-gen-btn" onClick={() => { autoGenerateDesc(); if (stepError) setStepError(""); }}>
                      <i className="fa-solid fa-wand-magic-sparkles"></i> Auto-generate
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">
                    Tell guests about your space, room layout, atmosphere, and neighborhood perks. This displays prominently in View Details.
                  </p>
                  <textarea
                    id="description"
                    rows="4"
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (stepError) setStepError("");
                    }}
                    required
                    className="form-control"
                    style={{ fontSize: "0.9rem", lineHeight: 1.6, resize: "vertical" }}
                    placeholder="Welcome to our beautiful home! Featuring comfortable beds, plenty of natural light, full kitchen, high-speed Wi-Fi..."
                  ></textarea>
                </div>
              </div>
            </div>

            {/* SLIDE 3: PHOTOS & AMENITIES */}
            <div className={`wizard-slide-panel ${currentStep === 3 ? "active" : ""}`}>
              <div className="wizard-section-block">
                <div className="wizard-slide-header">
                  <h2 className="wizard-section-title">
                    <i className="fa-solid fa-camera" style={{ color: "#9333EA" }}></i>
                    Add high-quality photos & amenities
                  </h2>
                  <p className="wizard-section-subtitle">
                    Listings with bright, professional photography receive up to 5x more guest inquiries.
                  </p>
                </div>

                {/* 3-Photo Upload Studio */}
                <div className="photo-upload-studio">
                  <div className="flex items-center justify-between mb-2">
                    <label className="form-label mb-0" style={{ marginBottom: 0 }}>
                      <i className="fa-solid fa-cloud-arrow-up" style={{ color: "#FF385C", marginRight: "6px" }}></i>
                      Property Photos
                      <span style={{ color: "#E11D48", marginLeft: "4px", fontWeight: "bold" }}>*</span>
                      <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, marginLeft: "6px" }}>(Cover Photo Required)</span>
                    </label>
                    <span className="text-[11px] font-bold text-rose-500 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-100">
                      <i className="fa-solid fa-bolt mr-1"></i> UploadThing Cloud CDN
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-4">
                    Upload 3 high-resolution photos for your stay. Photo 1 serves as your primary cover image and is required to publish.
                  </p>

                  <input
                    type="file"
                    id="bulkUploadInput"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleBulkUpload(e.target.files);
                      if (stepError) setStepError("");
                    }}
                  />

                  {/* Drag & Drop Zone */}
                  <div
                    className="photo-dropzone"
                    onClick={() => document.getElementById("bulkUploadInput").click()}
                  >
                    {!uploading ? (
                      <div>
                        <div className="dropzone-icon">
                          <i className="fa-solid fa-images"></i>
                        </div>
                        <span className="dropzone-title">Click to upload or drag & drop 3 photos</span>
                        <span className="dropzone-subtitle">JPG, PNG, WEBP (up to 10MB each) · Instant Cloud Upload</span>
                        <button type="button" className="btn-browse-photos">
                          <i className="fa-solid fa-cloud-arrow-up mr-1.5"></i> Select Photos
                        </button>
                      </div>
                    ) : (
                      <div className="dropzone-uploading">
                        <div className="upload-spinner-ring"></div>
                        <span className="font-bold text-gray-900 text-sm mt-3">Uploading to UploadThing...</span>
                        <span className="text-xs text-gray-500 mt-1">Please wait while your high-res photos are uploaded</span>
                      </div>
                    )}
                  </div>

                  {/* 3 Photo Slots Grid */}
                  <div className="three-slots-row">
                    {/* Slot 1: Cover Photo */}
                    <div className={`photo-slot-card ${photo1 ? "has-photo" : ""}`}>
                      <div className="slot-card-header">
                        <span className="slot-badge-num">
                          <i className="fa-solid fa-star text-amber-500 text-[10px]"></i> 1. Cover Photo
                          <span style={{ color: "#E11D48", fontWeight: 800, marginLeft: "4px" }}>*</span>
                        </span>
                        {photo1 && (
                          <button type="button" className="slot-remove-btn" onClick={() => clearSlot(1)}>
                            <i className="fa-solid fa-xmark"></i>
                          </button>
                        )}
                      </div>
                      <div className="slot-preview-box" onClick={() => document.getElementById("slot1Input").click()}>
                        {photo1 ? (
                          <img src={photo1} className="slot-preview-img" alt="Cover Photo" />
                        ) : (
                          <div className="slot-placeholder">
                            <i className="fa-solid fa-camera"></i>
                            <span>Cover Photo</span>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        id="slot1Input"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSlotUpload(e.target.files[0], 1)}
                      />
                    </div>

                    {/* Slot 2: Living */}
                    <div className={`photo-slot-card ${photo2 ? "has-photo" : ""}`}>
                      <div className="slot-card-header">
                        <span className="slot-badge-num">
                          <i className="fa-solid fa-couch text-blue-500 text-[10px]"></i> 2. Living / Interior
                        </span>
                        {photo2 && (
                          <button type="button" className="slot-remove-btn" onClick={() => clearSlot(2)}>
                            <i className="fa-solid fa-xmark"></i>
                          </button>
                        )}
                      </div>
                      <div className="slot-preview-box" onClick={() => document.getElementById("slot2Input").click()}>
                        {photo2 ? (
                          <img src={photo2} className="slot-preview-img" alt="Interior Photo" />
                        ) : (
                          <div className="slot-placeholder">
                            <i className="fa-solid fa-couch"></i>
                            <span>Living / Space</span>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        id="slot2Input"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSlotUpload(e.target.files[0], 2)}
                      />
                    </div>

                    {/* Slot 3: Room */}
                    <div className={`photo-slot-card ${photo3 ? "has-photo" : ""}`}>
                      <div className="slot-card-header">
                        <span className="slot-badge-num">
                          <i className="fa-solid fa-bed text-purple-500 text-[10px]"></i> 3. Room / Amenity
                        </span>
                        {photo3 && (
                          <button type="button" className="slot-remove-btn" onClick={() => clearSlot(3)}>
                            <i className="fa-solid fa-xmark"></i>
                          </button>
                        )}
                      </div>
                      <div className="slot-preview-box" onClick={() => document.getElementById("slot3Input").click()}>
                        {photo3 ? (
                          <img src={photo3} className="slot-preview-img" alt="Room Photo" />
                        ) : (
                          <div className="slot-placeholder">
                            <i className="fa-solid fa-bed"></i>
                            <span>Bedroom / Balcony</span>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        id="slot3Input"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleSlotUpload(e.target.files[0], 3)}
                      />
                    </div>
                  </div>

                  {/* Manual URL Inputs Toggle */}
                  <div className="mt-4 pt-3 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => setShowManualUrls(!showManualUrls)}
                      className="text-xs text-gray-500 hover:text-gray-900 font-semibold flex items-center gap-1.5 transition-colors bg-transparent border-none cursor-pointer"
                    >
                      <i className="fa-solid fa-link text-gray-400"></i> Or manually enter photo URLs
                    </button>
                    {showManualUrls && (
                      <div className="mt-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-500 w-16">Photo 1:</span>
                          <input
                            type="url"
                            className="form-control text-xs py-1.5"
                            placeholder="https://..."
                            value={photo1}
                            onChange={(e) => setPhoto1(e.target.value)}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-500 w-16">Photo 2:</span>
                          <input
                            type="url"
                            className="form-control text-xs py-1.5"
                            placeholder="https://..."
                            value={photo2}
                            onChange={(e) => setPhoto2(e.target.value)}
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-gray-500 w-16">Photo 3:</span>
                          <input
                            type="url"
                            className="form-control text-xs py-1.5"
                            placeholder="https://..."
                            value={photo3}
                            onChange={(e) => setPhoto3(e.target.value)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Instant 1-Click Presets */}
                <div className="mb-6">
                  <label className="wizard-sub-label">
                    <i className="fa-solid fa-wand-magic-sparkles" style={{ color: "#F59E0B", marginRight: "4px" }}></i>
                    Quick 1-Click Luxury Presets (Sets all 3 photos):
                  </label>
                  <div className="photo-presets-row">
                    <button type="button" className="photo-preset-btn" onClick={() => applyPreset("city")}>
                      🏙️ Modern City Flat (3 Photos · $240)
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => applyPreset("villa")}>
                      🏖️ Cliffside Sea Villa (3 Photos · $350)
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => applyPreset("nordic")}>
                      🛋️ Nordic Studio (3 Photos · $145)
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => applyPreset("chalet")}>
                      🌲 Alpine Chalet (3 Photos · $280)
                    </button>
                    <button type="button" className="photo-preset-btn" onClick={() => applyPreset("pool")}>
                      🏊 Poolside Villa (3 Photos · $310)
                    </button>
                  </div>
                </div>

                {/* Visual Amenities Chips */}
                <div className="form-group">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                    <label className="form-label mb-0" style={{ marginBottom: 0 }}>
                      Key Property Amenities (Selected items display in View Details)
                    </label>
                    <span className="text-xs text-rose-500 font-bold">
                      {amenities.length} selected
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">
                    Click to toggle which amenities your stay provides. These will be highlighted in the guest View Details page:
                  </p>
                  <div className="amenities-chips-grid">
                    {ALL_AMENITIES.map((a) => {
                      const isPicked = amenities.includes(a.name);
                      return (
                        <button
                          key={a.name}
                          type="button"
                          className={`amenity-toggle-chip ${isPicked ? "active" : ""}`}
                          onClick={() => toggleAmenity(a.name)}
                        >
                          <i className={a.icon}></i> {a.label || a.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 4: NIGHTLY PRICING & PUBLISH */}
            <div className={`wizard-slide-panel ${currentStep === 4 ? "active" : ""}`}>
              <div className="wizard-section-block">
                <div className="wizard-slide-header">
                  <h2 className="wizard-section-title">
                    <i className="fa-solid fa-receipt" style={{ color: "#059669" }}></i>
                    Set your nightly price & publish
                  </h2>
                  <p className="wizard-section-subtitle">
                    You can change your rate anytime or set seasonal weekend discounts.
                  </p>
                </div>

                {/* Price Input */}
                <div className="form-group">
                  <label className="form-label" htmlFor="price">
                    Nightly Rate (USD $)
                    <span style={{ color: "#E11D48", marginLeft: "4px", fontWeight: "bold" }}>*</span>
                    <span style={{ fontSize: "0.72rem", color: "#E11D48", fontWeight: 700, marginLeft: "6px" }}>(Required)</span>
                  </label>
                  <div className="wizard-price-wrapper">
                    <span className="wizard-price-currency">$</span>
                    <input
                      type="number"
                      id="price"
                      value={price}
                      onChange={(e) => {
                        setPrice(e.target.value);
                        if (stepError) setStepError("");
                      }}
                      placeholder="150"
                      required
                      min="10"
                      className="wizard-price-input"
                    />
                    <span className="wizard-price-suffix">per night</span>
                  </div>
                </div>

                {/* Dynamic Earnings Calculator */}
                <div className="pricing-calculator-card">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-700">
                      <i className="fa-solid fa-calculator" style={{ color: "#059669", marginRight: "4px" }}></i>
                      Host Earnings Breakdown
                    </span>
                    <span className="text-[11px] text-gray-400">Based on standard 5-night stay</span>
                  </div>

                  <div className="pricing-calc-row">
                    <span>Guest pays (5 nights)</span>
                    <span className="font-bold text-gray-900">${guest5Night.toFixed(2)}</span>
                  </div>

                  <div className="pricing-calc-row">
                    <span>StayNest Host StayCover service fee (3%)</span>
                    <span className="text-rose-500 font-semibold">-${fee.toFixed(2)}</span>
                  </div>

                  <div className="pricing-calc-row highlight">
                    <span>Your Net Host Payout</span>
                    <span>${payout.toFixed(2)}</span>
                  </div>
                </div>

                {/* Listing Summary Notice */}
                <div className="preview-info-card mt-5" style={{ background: "#F0FDF4", borderColor: "#86EFAC" }}>
                  <i className="fa-solid fa-circle-check" style={{ color: "#16A34A" }}></i>
                  <span style={{ color: "#166534", fontWeight: 600 }}>
                    Your "About This Place" story, sleeping accommodations, and key amenities have been saved and configured.
                  </span>
                </div>

                {/* Pre-Publish Checklist */}
                <div className="wizard-checklist-card">
                  <div className="wizard-checklist-title">
                    <i className="fa-solid fa-circle-check"></i>
                    <span>Ready to Go Live</span>
                  </div>
                  <div className="wizard-checklist-item">
                    <i className="fa-solid fa-check"></i>
                    <span>Title, category, and city confirmed</span>
                  </div>
                  <div className="wizard-checklist-item">
                    <i className="fa-solid fa-check"></i>
                    <span>Rooms and guest capacity set</span>
                  </div>
                  <div className="wizard-checklist-item">
                    <i className="fa-solid fa-check"></i>
                    <span>High-res photo linked with live preview</span>
                  </div>
                  <div className="wizard-checklist-item">
                    <i className="fa-solid fa-check"></i>
                    <span>Protected by StayNest StayCover host guarantee</span>
                  </div>
                </div>
              </div>
            </div>

            {/* WIZARD NAVIGATION FOOTER */}
            <div className="wizard-nav-footer">
              <button
                type="button"
                className="btn-wizard-back"
                disabled={currentStep === 1}
                onClick={() => goToStep(currentStep - 1)}
              >
                <i className="fa-solid fa-arrow-left text-xs"></i>
                <span>Back</span>
              </button>

              <div className="wizard-step-dots">
                <div className={`wizard-dot ${currentStep === 1 ? "active" : ""}`}></div>
                <div className={`wizard-dot ${currentStep === 2 ? "active" : ""}`}></div>
                <div className={`wizard-dot ${currentStep === 3 ? "active" : ""}`}></div>
                <div className={`wizard-dot ${currentStep === 4 ? "active" : ""}`}></div>
              </div>

              <div className="flex items-center gap-3">
                {currentStep < 4 ? (
                  <button
                    type="button"
                    className="btn-wizard-next"
                    onClick={handleNextStep}
                  >
                    <span>Next Step</span>
                    <i className="fa-solid fa-arrow-right text-xs"></i>
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="btn-wizard-next"
                    disabled={submitting}
                    style={{ background: "var(--airbnb-gradient)" }}
                  >
                    <i className={`fa-solid ${isEditing ? "fa-floppy-disk" : "fa-rocket"}`}></i>
                    <span>{submitting ? "Saving..." : isEditing ? "Save Changes" : "Publish Listing Live"}</span>
                  </button>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Right: Real-time Live Listing Preview */}
        <aside className="live-preview-box">
          <div className="flex items-center justify-between mb-3">
            <span className="preview-badge-pill mb-0">
              <i className="fa-solid fa-eye"></i> Live Guest Preview
            </span>
            <span className="text-[11px] text-gray-400">Updates live</span>
          </div>

          <div className="airbnb-card">
            {/* Photo Media */}
            <div className="card-media-wrapper">
              {activePhoto ? (
                <img src={activePhoto} alt="Preview" className="card-media-img" />
              ) : (
                <div className="card-media-empty">
                  <div className="preview-empty-icon-wrap">
                    <i className="fa-solid fa-camera"></i>
                  </div>
                  <span className="preview-empty-title">Cover Photo Preview</span>
                  <span className="preview-empty-hint">Add or upload a cover photo to see your card live</span>
                </div>
              )}

              <div className="card-badge-guest-fav">
                <i className="fa-solid fa-award" style={{ color: "#F59E0B" }}></i> Guest favourite
              </div>
              <div className="card-badge-category">
                {category}
              </div>
              <div className="btn-card-favourite">
                <i className="fa-regular fa-heart"></i>
              </div>
            </div>

            {/* Card Content */}
            <div className="card-details-wrapper">
              <div className="card-header-row">
                <h3 className="card-location-title">
                  {location || "City Location"}
                </h3>
                <div className="card-rating-badge">
                  <i className="fa-solid fa-star"></i>
                  <span>{rating > 0 ? Number(rating).toFixed(2) : "5.00"}</span>
                </div>
              </div>

              <p className="card-property-desc">
                {houseName || "Designer Vacation Flat"}
              </p>

              <p className="text-xs text-gray-500">
                {bedrooms} beds · Hosted by {user?.firstName ? `${user.firstName} (Superhost)` : "Superhost"}
              </p>

              <div className="card-price-row">
                <div>
                  <span className="card-price-text">${price}</span>
                  <span className="card-price-period"> night</span>
                </div>
                <span className="text-[11px] text-gray-500">Free cancellation</span>
              </div>

              <div className="card-action-btns">
                <button type="button" className="btn-card-reserve" style={{ pointerEvents: "none" }}>
                  Reserve
                </button>
                <button type="button" className="btn-card-details" style={{ pointerEvents: "none" }}>
                  View Details
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
