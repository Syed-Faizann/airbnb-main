import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import bookingService from "../services/bookingService";

export default function StripeCheckoutPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const homeId = searchParams.get("homeId");
  const checkIn = searchParams.get("checkIn");
  const checkOut = searchParams.get("checkOut");
  const guests = Number(searchParams.get("guests")) || 2;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function proceedToStripe() {
      if (!homeId) {
        if (isMounted) {
          setErrorMsg("No listing specified. Please select a property to reserve.");
          setLoading(false);
        }
        return;
      }

      try {
        setLoading(true);
        const res = await bookingService.createCheckoutSession({
          homeId,
          checkIn,
          checkOut,
          guests
        });

        if (res && res.url && res.url.startsWith("https://checkout.stripe.com")) {
          // Redirect directly to official Stripe Checkout page
          window.location.href = res.url;
          return;
        }

        if (res && res.url) {
          window.location.href = res.url;
          return;
        }

        if (res && res.error) {
          throw new Error(res.error);
        }

        throw new Error("Could not retrieve Stripe Hosted Checkout link.");
      } catch (err) {
        if (isMounted) {
          console.error("Stripe Checkout Session error:", err);
          setErrorMsg(err.message || "Failed to initialize Stripe checkout.");
          setLoading(false);
        }
      }
    }

    proceedToStripe();

    return () => {
      isMounted = false;
    };
  }, [homeId, checkIn, checkOut, guests]);

  return (
    <div style={{
      minHeight: "85vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: "24px",
      background: "linear-gradient(180deg, #F8FAFC 0%, #FFFFFF 100%)",
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif"
    }}>
      <div style={{
        maxWidth: "480px",
        width: "100%",
        background: "#FFFFFF",
        borderRadius: "20px",
        boxShadow: "0 20px 40px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04)",
        border: "1px solid #E2E8F0",
        padding: "36px 32px",
        textAlign: "center"
      }}>
        {loading && !errorMsg ? (
          <div>
            <div style={{
              width: "60px",
              height: "60px",
              margin: "0 auto 20px auto",
              borderRadius: "50%",
              background: "rgba(99, 91, 255, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#635BFF",
              fontSize: "26px"
            }}>
              <i className="fa-solid fa-circle-notch fa-spin"></i>
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: "700", color: "#0F172A", marginBottom: "8px" }}>
              Redirecting to Stripe Checkout...
            </h2>
            <p style={{ fontSize: "14px", color: "#64748B", lineHeight: "1.6", marginBottom: "20px" }}>
              Please wait while we connect directly to Stripe's 256-bit encrypted checkout to complete your booking securely.
            </p>
            <div style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              background: "#F1F5F9",
              padding: "8px 16px",
              borderRadius: "9999px",
              fontSize: "13px",
              fontWeight: "600",
              color: "#334155"
            }}>
              <i className="fa-brands fa-stripe" style={{ fontSize: "22px", color: "#635BFF" }}></i>
              <span>Official Stripe Hosted Checkout</span>
            </div>
          </div>
        ) : (
          <div>
            <div style={{
              width: "56px",
              height: "56px",
              margin: "0 auto 16px auto",
              borderRadius: "50%",
              background: "#FEE2E2",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#DC2626",
              fontSize: "24px"
            }}>
              <i className="fa-solid fa-triangle-exclamation"></i>
            </div>
            <h2 style={{ fontSize: "18px", fontWeight: "700", color: "#0F172A", marginBottom: "8px" }}>
              Checkout Initialization Notice
            </h2>
            <p style={{ fontSize: "14px", color: "#DC2626", lineHeight: "1.5", marginBottom: "24px" }}>
              {errorMsg}
            </p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "center" }}>
              {homeId ? (
                <Link
                  to={`/reserve/${homeId}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#FF385C",
                    color: "#FFFFFF",
                    padding: "10px 20px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontWeight: "600",
                    fontSize: "14px"
                  }}
                >
                  <i className="fa-solid fa-arrow-left"></i>
                  <span>Back to Reservation</span>
                </Link>
              ) : (
                <Link
                  to="/"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#0F172A",
                    color: "#FFFFFF",
                    padding: "10px 20px",
                    borderRadius: "10px",
                    textDecoration: "none",
                    fontWeight: "600",
                    fontSize: "14px"
                  }}
                >
                  <i className="fa-solid fa-house"></i>
                  <span>Browse Stays</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
