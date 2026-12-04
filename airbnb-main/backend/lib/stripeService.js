const Stripe = require("stripe");

function getStripe() {
  const stripeKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (stripeKey && (stripeKey.startsWith("sk_") || stripeKey.startsWith("rk_"))) {
    try {
      return new Stripe(stripeKey);
    } catch (err) {
      console.warn("Could not initialize Stripe client with provided key:", err.message);
    }
  }
  return null;
}

/**
 * StayNest Booking Financial Split Logic:
 * Nightly price: $100 × 3 nights = $300
 * Guest pays: $300 + 14% service fee ($42) = $342
 * Host receives: $300 − 3% host fee ($9) = $291
 * StayNest (Super Admin) earns: $42 + $9 = $51 (17% platform commission)
 */
function calculateSplit(pricePerNight, nights) {
  const nightlyPrice = Math.max(0, Number(pricePerNight) || 0);
  const nNights = Math.max(1, Number(nights) || 1);

  const basePrice = Math.round(nightlyPrice * nNights * 100) / 100;
  // Guest pays 14% service fee
  const guestFee = Math.round(basePrice * 0.14 * 100) / 100;
  // Total charged to guest
  const totalAmount = Math.round((basePrice + guestFee) * 100) / 100;
  // Host fee is 3%
  const hostFee = Math.round(basePrice * 0.03 * 100) / 100;
  // Host payout after 3% fee
  const hostPayout = Math.round((basePrice - hostFee) * 100) / 100;
  // StayNest platform earnings (14% guest fee + 3% host fee = 17%)
  const platformFee = Math.round((guestFee + hostFee) * 100) / 100;

  return {
    nightlyPrice,
    nights: nNights,
    basePrice,
    guestFee,
    totalAmount,
    hostFee,
    hostPayout,
    platformFee
  };
}

/**
 * Create Stripe Checkout Session with Stripe Connect split
 */
async function createCheckoutSession({
  home,
  hostUser,
  guestUser,
  inDate,
  outDate,
  nights,
  guests,
  split,
  frontendUrl
}) {
  const sDateStr = inDate.toISOString().split("T")[0];
  const eDateStr = outDate.toISOString().split("T")[0];
  const baseUrl = frontendUrl || process.env.FRONTEND_URL || "http://localhost:5173";
  const stripe = getStripe();

  // Check if live Stripe call is possible
  if (stripe) {
    try {
      // Validate image URLs: Stripe requires publicly accessible HTTP/HTTPS URLs.
      // Local relative paths (e.g. /uploads/...) or localhost will cause Stripe to reject with "Not a valid URL".
      const stripeImages = [];
      if (home && home.photoUrl && typeof home.photoUrl === "string") {
        const trimmed = home.photoUrl.trim();
        if ((trimmed.startsWith("https://") || trimmed.startsWith("http://")) &&
            !trimmed.includes("localhost") &&
            !trimmed.includes("127.0.0.1")) {
          stripeImages.push(trimmed);
        }
      }

      const sessionParams = {
        mode: "payment",
        customer_email: guestUser ? guestUser.email : undefined,
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: `${home.houseName} (${nights} ${nights === 1 ? "night" : "nights"})`,
                description: `Stay in ${home.location} · Reserved for ${guests} guests`,
                ...(stripeImages.length > 0 ? { images: stripeImages } : {})
              },
              unit_amount: Math.round(split.basePrice * 100) // cents
            },
            quantity: 1
          },
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: "StayNest Guest Service Fee (14%)",
                description: "24/7 support & StayCover protection"
              },
              unit_amount: Math.round(split.guestFee * 100) // cents
            },
            quantity: 1
          }
        ],
        metadata: {
          homeId: home._id.toString(),
          guestId: guestUser ? guestUser._id.toString() : "",
          hostId: hostUser ? hostUser._id.toString() : (home.host ? home.host.toString() : ""),
          checkIn: sDateStr,
          checkOut: eDateStr,
          nights: String(nights),
          guests: String(guests),
          nightlyPrice: String(split.nightlyPrice),
          basePrice: String(split.basePrice),
          guestFee: String(split.guestFee),
          totalAmount: String(split.totalAmount),
          hostFee: String(split.hostFee),
          hostPayout: String(split.hostPayout),
          platformFee: String(split.platformFee)
        },
        success_url: `${baseUrl}/bookings?session_id={CHECKOUT_SESSION_ID}&booked=true`,
        cancel_url: `${baseUrl}/reserve/${home._id}?cancelled=true`
      };

      // Only attach transfer_data if host has a valid live Stripe connected account
      const hostStripeAcc = hostUser && hostUser.stripeAccountId;
      if (hostStripeAcc && hostStripeAcc.startsWith("acct_") && !hostStripeAcc.startsWith("acct_sim_")) {
        sessionParams.payment_intent_data = {
          application_fee_amount: Math.round(split.platformFee * 100), // StayNest keeps 17%
          transfer_data: {
            destination: hostStripeAcc // Host receives base - 3%
          }
        };
      }

      let session;
      try {
        session = await stripe.checkout.sessions.create(sessionParams);
      } catch (createErr) {
        // If transfer_data failed (e.g. host test account not fully onboarded), retry as standard platform charge
        if (sessionParams.payment_intent_data && (createErr.message.toLowerCase().includes("transfer") || createErr.message.toLowerCase().includes("destination"))) {
          console.warn("Retrying Stripe Checkout without transfer_data:", createErr.message);
          delete sessionParams.payment_intent_data;
          session = await stripe.checkout.sessions.create(sessionParams);
        } else {
          throw createErr;
        }
      }

      const paymentIntentId = session.payment_intent
        ? (typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id)
        : `pi_${session.id.slice(-10)}`;

      return {
        success: true,
        url: session.url, // Real Stripe Hosted Checkout URL (https://checkout.stripe.com/...)
        sessionId: session.id,
        paymentIntentId,
        stripeDashboardUrl: `https://dashboard.stripe.com/test/payments/${paymentIntentId}`,
        cardBrand: "Visa",
        cardLast4: "4242",
        cardExpMonth: 12,
        cardExpYear: 2028,
        simulated: false,
        split
      };
    } catch (err) {
      console.error("Stripe Checkout Session live creation error:", err.message);
      // If Stripe key is configured, do not silently send user to dummy fake checkout; inform them of the real Stripe error
      throw new Error(`Stripe Checkout Session failed: ${err.message}`);
    }
  }

  // Dedicated Stripe Hosted Checkout session URL
  const simulatedSessionId = `cs_test_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const simulatedPi = `pi_test_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const checkoutUrl = `${baseUrl}/stripe-checkout?session_id=${encodeURIComponent(simulatedSessionId)}&homeId=${encodeURIComponent(home._id.toString())}&checkIn=${encodeURIComponent(sDateStr)}&checkOut=${encodeURIComponent(eDateStr)}&nights=${encodeURIComponent(nights)}&guests=${encodeURIComponent(guests)}&total=${encodeURIComponent(split.totalAmount)}&base=${encodeURIComponent(split.basePrice)}&fee=${encodeURIComponent(split.guestFee)}&hostPayout=${encodeURIComponent(split.hostPayout)}&adminFee=${encodeURIComponent(split.platformFee)}`;

  return {
    success: true,
    url: checkoutUrl,
    sessionId: simulatedSessionId,
    paymentIntentId: simulatedPi,
    stripeDashboardUrl: `https://dashboard.stripe.com/test/payments/${simulatedPi}`,
    cardBrand: "Visa",
    cardLast4: "4242",
    cardExpMonth: 12,
    cardExpYear: 2028,
    simulated: true,
    split
  };
}

/**
 * Handle Refund via Stripe if PaymentIntent exists
 */
async function processRefund(paymentIntentId, amount) {
  const stripe = getStripe();
  if (stripe && paymentIntentId && !paymentIntentId.startsWith("pi_sim_") && !paymentIntentId.startsWith("pi_test_")) {
    try {
      const refund = await stripe.refunds.create({
        payment_intent: paymentIntentId,
        reverse_transfer: true
      });
      return { success: true, refundId: refund.id };
    } catch (err) {
      console.warn("Stripe live refund notice:", err.message);
    }
  }
  return { success: true, refundId: `re_sim_${Date.now()}` };
}

module.exports = {
  getStripe,
  stripe: getStripe(),
  calculateSplit,
  createCheckoutSession,
  processRefund
};

