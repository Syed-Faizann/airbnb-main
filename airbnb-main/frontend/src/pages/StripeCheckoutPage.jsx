import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import homeService from "../services/homeService";
import bookingService from "../services/bookingService";

export default function StripeCheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const sessionId = searchParams.get("session_id") || `cs_test_${Date.now()}`;
  const homeId = searchParams.get("homeId");
  const checkIn = searchParams.get("checkIn") || "2026-11-01";
  const checkOut = searchParams.get("checkOut") || "2026-11-04";
  const nights = Number(searchParams.get("nights")) || 3;
  const guests = Number(searchParams.get("guests")) || 2;
  const totalParam = Number(searchParams.get("total")) || 0;
  const baseParam = Number(searchParams.get("base")) || 0;
  const feeParam = Number(searchParams.get("fee")) || 0;
  const hostPayoutParam = Number(searchParams.get("hostPayout")) || 0;
  const adminFeeParam = Number(searchParams.get("adminFee")) || 0;

  const [home, setHome] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Payment form state
  const [email, setEmail] = useState("");
  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardExp, setCardExp] = useState("12/28");
  const [cardCvc, setCardCvc] = useState("123");
  const [cardZip, setCardZip] = useState("10001");
  const [cardName, setCardName] = useState("");
  const [cardCountry, setCardCountry] = useState("United States");

  useEffect(() => {
    if (user) {
      setEmail(user.email || "");
      setCardName(`${user.firstName || ""} ${user.lastName || ""}`.trim() || "Guest Traveler");
    }
  }, [user]);

  useEffect(() => {
    async function loadListing() {
      if (!homeId) {
        setLoading(false);
        return;
      }
      try {
        const res = await homeService.getHomeDetails(homeId);
        setHome(res && res.home ? res.home : res);
      } catch (err) {
        console.error("Error loading stay for Stripe Checkout:", err);
      } finally {
        setLoading(false);
      }
    }
    loadListing();
  }, [homeId]);

  // Derived financials
  const stayName = home ? home.houseName : "Airbnb Luxury Stay";
  const stayLocation = home ? home.location : "Santorini, Greece";
  const stayPhoto = home ? home.photoUrl : "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=800&q=80";
  const pricePerNight = home ? home.price : Math.round(baseParam / nights) || 350;
  const basePrice = baseParam || pricePerNight * nights;
  const guestFee = feeParam || Math.round(basePrice * 0.14 * 100) / 100;
  const totalPrice = totalParam || Math.round((basePrice + guestFee) * 100) / 100;
  const hostPayout = hostPayoutParam || Math.round((basePrice - basePrice * 0.03) * 100) / 100;
  const adminEarnings = adminFeeParam || Math.round((guestFee + basePrice * 0.03) * 100) / 100;

  // Format Card Number
  const handleCardNumberChange = (e) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 16);
    const formatted = raw.replace(/(\d{4})(?=\d)/g, "$1 ");
    setCardNumber(formatted);
  };

  const handleExpChange = (e) => {
    let raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    if (raw.length > 2) {
      raw = raw.slice(0, 2) + "/" + raw.slice(2);
    }
    setCardExp(raw);
  };

  const handleFillTestCard = () => {
    setCardNumber("4242 4242 4242 4242");
    setCardExp("12/28");
    setCardCvc("123");
    setCardZip("10001");
  };

  const detectBrand = () => {
    const clean = cardNumber.replace(/\s+/g, "");
    if (clean.startsWith("4")) return "Visa";
    if (/^(5[1-5]|2[2-7])/.test(clean)) return "Mastercard";
    if (/^3[47]/.test(clean)) return "Amex";
    if (/^6011/.test(clean)) return "Discover";
    return "Card";
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setProcessing(true);

    try {
      const cardBrand = detectBrand();
      const cleanNum = cardNumber.replace(/\s+/g, "");
      const cardLast4 = cleanNum.slice(-4) || "4242";
      const [expM, expY] = cardExp.split("/");

      // Finalize and verify session with backend
      await bookingService.verifySession(sessionId, {
        homeId,
        checkIn,
        checkOut,
        guests,
        cardBrand,
        cardLast4,
        cardExpMonth: Number(expM) || 12,
        cardExpYear: Number(expY ? (expY.length === 2 ? `20${expY}` : expY) : 2028)
      });

      setPaymentSuccess(true);

      // Smooth Stripe checkout completion redirect back to Bookings
      setTimeout(() => {
        navigate(`/bookings?session_id=${encodeURIComponent(sessionId)}&booked=true`);
      }, 1200);
    } catch (err) {
      console.error("Stripe payment submission error:", err);
      setErrorMsg(err.message || "Failed to process payment with Stripe. Please try again.");
      setProcessing(false);
    }
  };

  return (
    <div className="stripe-checkout-viewport">
      {/* Stripe Test Mode Banner */}
      <div className="stripe-test-banner">
        <span className="stripe-badge-test">TEST MODE</span>
        <span>You are in Stripe Test Mode. Real cards will not be charged.</span>
        <button
          type="button"
          onClick={handleFillTestCard}
          className="stripe-test-fill-btn"
        >
          ⚡ Autofill Test Card (4242)
        </button>
      </div>

      <div className="stripe-checkout-container">
        {/* Top Back Navigation */}
        <div className="stripe-checkout-nav">
          <Link to={`/reserve/${homeId || ""}`} className="stripe-back-link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            <span>Back to {stayName}</span>
          </Link>

          <div className="stripe-brand-badge">
            <span className="stripe-brand-dot"></span>
            <span>airbnb · Stripe Hosted Checkout</span>
          </div>
        </div>

        {/* 2-Column Stripe Layout */}
        <div className="stripe-grid-layout">
          {/* Left Column: Order Summary */}
          <div className="stripe-left-panel">
            <div className="stripe-stay-preview">
              <img
                src={stayPhoto}
                alt={stayName}
                className="stripe-stay-img"
                onError={(e) => {
                  e.target.src = "https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=800&q=80";
                }}
              />
              <div className="stripe-stay-meta">
                <span className="stripe-stay-badge">Reserved Stay</span>
                <h2 className="stripe-stay-title">{stayName}</h2>
                <p className="stripe-stay-loc">{stayLocation}</p>
                <div className="stripe-date-pill">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                  <span>{nights} {nights === 1 ? "night" : "nights"} · {guests} guests ({checkIn} → {checkOut})</span>
                </div>
              </div>
            </div>

            <div className="stripe-pricing-table">
              <div className="stripe-price-row">
                <span>${pricePerNight} × {nights} nights</span>
                <span>${basePrice.toFixed(2)}</span>
              </div>
              <div className="stripe-price-row">
                <span>Airbnb guest service fee (14%)</span>
                <span>${guestFee.toFixed(2)}</span>
              </div>
              <div className="stripe-divider"></div>
              <div className="stripe-total-row">
                <span>Total Due Today</span>
                <span className="stripe-total-amount">${totalPrice.toFixed(2)}</span>
              </div>
            </div>

            {/* Platform Split Assurance */}
            <div className="stripe-split-box">
              <div className="stripe-split-header">
                <span className="stripe-split-icon">⚖️</span>
                <strong>Airbnb Stripe Connect Split</strong>
              </div>
              <div className="stripe-split-details">
                <div className="stripe-split-line">
                  <span>Host receives ($ {basePrice} − 3% fee):</span>
                  <span className="text-emerald">${hostPayout.toFixed(2)}</span>
                </div>
                <div className="stripe-split-line">
                  <span>Airbnb platform earnings (17%):</span>
                  <span className="text-rose">${adminEarnings.toFixed(2)}</span>
                </div>
              </div>
            </div>

            <div className="stripe-guarantee-note">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              <span>AirCover Protection included. 100% full refund when cancelled before arrival date.</span>
            </div>
          </div>

          {/* Right Column: Stripe Payment Form */}
          <div className="stripe-right-panel">
            <div className="stripe-form-card">
              <div className="stripe-form-header">
                <h3 className="stripe-form-title">Pay with card</h3>
                <div className="stripe-card-brands">
                  <span className="card-brand-pill visa">VISA</span>
                  <span className="card-brand-pill mc">MC</span>
                  <span className="card-brand-pill amex">AMEX</span>
                </div>
              </div>

              {errorMsg && (
                <div className="stripe-error-banner">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                  </svg>
                  <span>{errorMsg}</span>
                </div>
              )}

              {paymentSuccess ? (
                <div className="stripe-success-state">
                  <div className="stripe-success-icon">
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"></polyline>
                    </svg>
                  </div>
                  <h4>Payment Successful!</h4>
                  <p>Your reservation is confirmed. Redirecting to your trips...</p>
                  <div className="stripe-spinner-small"></div>
                </div>
              ) : (
                <form onSubmit={handlePay} className="stripe-payment-form">
                  {/* Email */}
                  <div className="stripe-field-group">
                    <label className="stripe-label">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="guest@example.com"
                      className="stripe-input"
                    />
                  </div>

                  {/* Card Information */}
                  <div className="stripe-field-group">
                    <div className="stripe-label-row">
                      <label className="stripe-label">Card Information</label>
                      <span className="stripe-detected-brand">{detectBrand()}</span>
                    </div>

                    <div className="stripe-card-box">
                      <div className="stripe-card-number-row">
                        <svg className="stripe-card-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                          <rect x="2" y="5" width="20" height="14" rx="2"></rect>
                          <line x1="2" y1="10" x2="22" y2="10"></line>
                        </svg>
                        <input
                          type="text"
                          required
                          value={cardNumber}
                          onChange={handleCardNumberChange}
                          placeholder="1234 1234 1234 1234"
                          className="stripe-card-input"
                          maxLength={19}
                        />
                      </div>

                      <div className="stripe-card-sub-row">
                        <input
                          type="text"
                          required
                          value={cardExp}
                          onChange={handleExpChange}
                          placeholder="MM / YY"
                          className="stripe-card-sub-input"
                          maxLength={5}
                        />
                        <input
                          type="password"
                          required
                          value={cardCvc}
                          onChange={(e) => setCardCvc(e.target.value.slice(0, 4))}
                          placeholder="CVC"
                          className="stripe-card-sub-input"
                          maxLength={4}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cardholder Name */}
                  <div className="stripe-field-group">
                    <label className="stripe-label">Name on card</label>
                    <input
                      type="text"
                      required
                      value={cardName}
                      onChange={(e) => setCardName(e.target.value)}
                      placeholder="Syed Faizan"
                      className="stripe-input"
                    />
                  </div>

                  {/* Country & ZIP */}
                  <div className="stripe-grid-2">
                    <div className="stripe-field-group">
                      <label className="stripe-label">Country or region</label>
                      <select
                        value={cardCountry}
                        onChange={(e) => setCardCountry(e.target.value)}
                        className="stripe-select"
                      >
                        <option value="United States">United States</option>
                        <option value="United Kingdom">United Kingdom</option>
                        <option value="Canada">Canada</option>
                        <option value="Germany">Germany</option>
                        <option value="France">France</option>
                        <option value="Greece">Greece</option>
                        <option value="Switzerland">Switzerland</option>
                        <option value="Pakistan">Pakistan</option>
                        <option value="United Arab Emirates">United Arab Emirates</option>
                      </select>
                    </div>

                    <div className="stripe-field-group">
                      <label className="stripe-label">ZIP Code</label>
                      <input
                        type="text"
                        required
                        value={cardZip}
                        onChange={(e) => setCardZip(e.target.value)}
                        placeholder="10001"
                        className="stripe-input"
                      />
                    </div>
                  </div>

                  {/* SSL Notice */}
                  <div className="stripe-ssl-notice">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                      <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                    <span>256-bit SSL encrypted Stripe payment processing</span>
                  </div>

                  {/* Submit Pay Button */}
                  <button
                    type="submit"
                    disabled={processing}
                    className="stripe-pay-btn"
                  >
                    {processing ? (
                      <span className="stripe-btn-loader">
                        <span className="stripe-spinner-mini"></span>
                        Processing Payment...
                      </span>
                    ) : (
                      <span className="stripe-btn-content">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                        </svg>
                        Pay ${totalPrice.toFixed(2)}
                      </span>
                    )}
                  </button>
                </form>
              )}

              {/* Stripe Footer */}
              <div className="stripe-form-footer">
                <span className="stripe-powered-text">Powered by <strong>stripe</strong></span>
                <div className="stripe-footer-links">
                  <span>Terms</span>
                  <span>·</span>
                  <span>Privacy</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
