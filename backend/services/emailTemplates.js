const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const baseEmailContainer = (title, contentHtml) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; margin: 0; padding: 0; background-color: #0f172a; color: #f8fafc; }
    .wrapper { width: 100%; max-width: 600px; margin: 0 auto; padding: 24px 16px; }
    .card { background-color: #1e293b; border-radius: 12px; border: 1px solid #334155; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3); }
    .header { background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 24px; text-align: center; }
    .logo { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; color: #ffffff; text-decoration: none; margin: 0; }
    .logo span { color: #60a5fa; }
    .body-content { padding: 32px 24px; font-size: 15px; line-height: 1.6; color: #cbd5e1; }
    .body-content h1, .body-content h2 { color: #f8fafc; margin-top: 0; }
    .btn { display: inline-block; background-color: #2563eb; color: #ffffff !important; text-decoration: none; font-weight: 600; padding: 12px 24px; border-radius: 6px; margin: 20px 0; text-align: center; }
    .btn:hover { background-color: #1d4ed8; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; text-transform: uppercase; }
    .badge-success { background-color: #065f46; color: #34d399; }
    .badge-danger { background-color: #7f1d1d; color: #f87171; }
    .badge-info { background-color: #1e3a8a; color: #93c5fd; }
    .table-container { width: 100%; border-collapse: collapse; margin: 16px 0; }
    .table-container th { text-align: left; padding: 10px; border-bottom: 2px solid #334155; color: #94a3b8; font-size: 13px; text-transform: uppercase; }
    .table-container td { padding: 12px 10px; border-bottom: 1px solid #334155; font-size: 14px; color: #e2e8f0; }
    .summary-box { background-color: #0f172a; border-radius: 8px; border: 1px solid #334155; padding: 16px; margin: 16px 0; }
    .footer { text-align: center; padding: 20px; font-size: 12px; color: #64748b; }
    .footer a { color: #94a3b8; text-decoration: underline; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="header">
        <h1 class="logo">One<span>Cart</span></h1>
      </div>
      <div class="body-content">
        ${contentHtml}
      </div>
    </div>
    <div class="footer">
      <p>&copy; ${new Date().getFullYear()} OneCart Marketplace. All rights reserved.</p>
      <p>Secure multi-vendor e-commerce platform.</p>
    </div>
  </div>
</body>
</html>
`;

export const templates = {
  customerRegistration: ({ name, email, portalUrl }) => {
    const targetUrl = portalUrl || "http://localhost:5173";
    return {
      subject: "Welcome to OneCart Marketplace!",
      text: `Hello ${name || "Customer"},\n\nWelcome to OneCart! Your account (${email}) has been successfully created. Explore thousands of multi-vendor products today:\n${targetUrl}\n\nHappy Shopping,\nThe OneCart Team`,
      html: baseEmailContainer(
        "Welcome to OneCart",
        `
        <h2>Welcome to OneCart, ${escapeHtml(name || "Customer")}! 🎉</h2>
        <p>Thank you for creating an account with us. Your verified customer profile is now active under <strong>${escapeHtml(email)}</strong>.</p>
        <p>You can now browse products from verified independent vendors, save items to your persistent cart, and experience seamless multi-vendor order checkout.</p>
        <div style="text-align: center;">
          <a href="${escapeHtml(targetUrl)}" class="btn">Explore the Marketplace</a>
        </div>
        <p style="font-size: 13px; color: #94a3b8;">If you did not create this account, please contact our support team immediately.</p>
        `
      ),
    };
  },

  sellerApplicationSubmitted: ({ name, storeName, businessEmail }) => {
    return {
      subject: "Vendor Application Received — OneCart Marketplace",
      text: `Hello ${name},\n\nYour application to become a seller for "${storeName}" has been received and is currently under administrative review.\n\nWe will notify you once your application has been evaluated.\n\nThe OneCart Team`,
      html: baseEmailContainer(
        "Application Under Review",
        `
        <h2>Vendor Application Received 📋</h2>
        <p>Hello <strong>${escapeHtml(name)}</strong>,</p>
        <p>Thank you for applying to sell on OneCart Marketplace! We have received your onboarding application for store <strong>"${escapeHtml(storeName)}"</strong>.</p>
        <div class="summary-box">
          <p style="margin: 4px 0;"><strong>Store Name:</strong> ${escapeHtml(storeName)}</p>
          <p style="margin: 4px 0;"><strong>Business Email:</strong> ${escapeHtml(businessEmail)}</p>
          <p style="margin: 4px 0;"><strong>Review Status:</strong> <span class="badge badge-info">Under Review</span></p>
        </div>
        <p>Our platform administrators will review your application credentials. You will receive an email confirmation once a decision is made.</p>
        `
      ),
    };
  },

  sellerApproval: ({ name, storeName, loginUrl }) => {
    const targetUrl = loginUrl || "http://localhost:5173/seller/dashboard";
    return {
      subject: "Congratulations! Your OneCart Vendor Account is Approved 🎉",
      text: `Congratulations ${name}! Your store "${storeName}" has been approved. Access your Seller Command Center here:\n${targetUrl}\n\nWelcome aboard,\nThe OneCart Team`,
      html: baseEmailContainer(
        "Vendor Account Approved",
        `
        <h2>Congratulations, Vendor! 🚀</h2>
        <p>Hello <strong>${escapeHtml(name)}</strong>,</p>
        <p>Great news! Your vendor application for <strong>"${escapeHtml(storeName)}"</strong> has been reviewed and <span class="badge badge-success">Approved</span> by our marketplace administration.</p>
        <p>Your account has been elevated to <strong>Vendor</strong> status. You can now:</p>
        <ul>
          <li>Publish and manage your product catalog with Cloudinary image uploads</li>
          <li>Fulfill vendor-specific customer sub-orders</li>
          <li>Track real-time sales telemetry, inventory health, and revenue analytics</li>
        </ul>
        <div style="text-align: center;">
          <a href="${escapeHtml(targetUrl)}" class="btn">Launch Seller Command Center</a>
        </div>
        `
      ),
    };
  },

  sellerRejection: ({ name, storeName, reason }) => {
    return {
      subject: "Update Regarding Your OneCart Vendor Application",
      text: `Hello ${name},\n\nThank you for applying to OneCart. After careful review, we are unable to approve store "${storeName}" at this time.\n\nReason: ${reason || "Information submitted does not meet marketplace verification requirements."}\n\nThe OneCart Team`,
      html: baseEmailContainer(
        "Vendor Application Update",
        `
        <h2>Vendor Application Status Update</h2>
        <p>Hello <strong>${escapeHtml(name)}</strong>,</p>
        <p>Thank you for your interest in selling on OneCart. After reviewing your submission for store <strong>"${escapeHtml(storeName)}"</strong>, our administrators were unable to approve your application at this time.</p>
        <div class="summary-box" style="border-left: 4px solid #ef4444;">
          <p style="margin: 0; color: #fca5a5;"><strong>Status:</strong> <span class="badge badge-danger">Rejected</span></p>
          <p style="margin: 8px 0 0; color: #cbd5e1;"><strong>Reason:</strong> ${escapeHtml(reason || "Information provided did not meet our verification criteria.")}</p>
        </div>
        <p>You may submit an updated application in the future after addressing the feedback above.</p>
        `
      ),
    };
  },

  orderPlaced: ({ customerName, orderNumber, items, totalPrice, shippingAddress, trackingUrl }) => {
    const itemsRows = (items || [])
      .map(
        (item) => `
        <tr>
          <td><strong>${escapeHtml(item.name)}</strong>${item.size ? ` (Size: ${escapeHtml(item.size)})` : ""}<br/><span style="font-size: 12px; color: #94a3b8;">Qty: ${escapeHtml(item.quantity)}</span></td>
          <td style="text-align: right;">₹${escapeHtml(item.subtotal || item.price * item.quantity)}</td>
        </tr>
      `
      )
      .join("");

    const addrStr = shippingAddress
      ? `${escapeHtml(shippingAddress.street)}, ${escapeHtml(shippingAddress.city)}, ${escapeHtml(shippingAddress.state)} - ${escapeHtml(shippingAddress.postalCode)}`
      : "Standard delivery";

    const rawAddrStr = shippingAddress
      ? `${shippingAddress.street}, ${shippingAddress.city}, ${shippingAddress.state} - ${shippingAddress.postalCode}`
      : "Standard delivery";

    return {
      subject: `Order Confirmed: #${orderNumber} — OneCart`,
      text: `Thank you for your order, ${customerName}!\n\nOrder Number: ${orderNumber}\nTotal Amount: ₹${totalPrice}\nDelivery Address: ${rawAddrStr}\n\nTrack your order at OneCart.`,
      html: baseEmailContainer(
        "Order Confirmed",
        `
        <h2>Order Confirmed! 🛍️</h2>
        <p>Hello <strong>${escapeHtml(customerName)}</strong>,</p>
        <p>Thank you for shopping with OneCart! We have received your order <strong>#${escapeHtml(orderNumber)}</strong> and it is being routed to respective vendors for fulfillment.</p>
        
        <table class="table-container">
          <thead>
            <tr>
              <th>Item</th>
              <th style="text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows}
            <tr>
              <td><strong>Total Price (inc. ₹40 shipping)</strong></td>
              <td style="text-align: right; color: #60a5fa; font-weight: 700; font-size: 16px;">₹${totalPrice}</td>
            </tr>
          </tbody>
        </table>

        <div class="summary-box">
          <p style="margin: 0 0 6px;"><strong>Delivery Address:</strong></p>
          <p style="margin: 0; color: #94a3b8; font-size: 13px;">${addrStr}</p>
        </div>

        <div style="text-align: center;">
          <a href="${trackingUrl || "http://localhost:5173/orders"}" class="btn">View Order History</a>
        </div>
        `
      ),
    };
  },

  paymentConfirmed: ({ customerName, orderNumber, transactionId, paymentMethod, amountPaid }) => {
    return {
      subject: `Payment Successful: Order #${orderNumber} — OneCart`,
      text: `Hello ${customerName},\n\nWe have received payment of ₹${amountPaid} for order #${orderNumber}.\nTransaction ID: ${transactionId || "N/A"}\nPayment Method: ${paymentMethod}\n\nThe OneCart Team`,
      html: baseEmailContainer(
        "Payment Confirmed",
        `
        <h2>Payment Receipt 💳</h2>
        <p>Hello <strong>${escapeHtml(customerName)}</strong>,</p>
        <p>Your payment for order <strong>#${escapeHtml(orderNumber)}</strong> has been successfully verified and processed.</p>
        <div class="summary-box">
          <p style="margin: 4px 0;"><strong>Amount Paid:</strong> <span style="color: #34d399; font-weight: 700;">₹${escapeHtml(amountPaid)}</span></p>
          <p style="margin: 4px 0;"><strong>Payment Status:</strong> <span class="badge badge-success">Paid</span></p>
          <p style="margin: 4px 0;"><strong>Method:</strong> ${escapeHtml(paymentMethod)}</p>
          <p style="margin: 4px 0;"><strong>Transaction Reference:</strong> <code>${escapeHtml(transactionId || "Direct Verification")}</code></p>
        </div>
        <p style="font-size: 13px; color: #94a3b8;">This email serves as your official payment receipt for order #${escapeHtml(orderNumber)}.</p>
        `
      ),
    };
  },

  orderStatusUpdated: ({ customerName, orderNumber, status, courierName, trackingNumber, note }) => {
    const isDelivered = status === "delivered";
    const statusLabel = isDelivered ? "Delivered" : "Dispatched / Shipped";
    const badgeClass = isDelivered ? "badge-success" : "badge-info";

    return {
      subject: `Order Update: #${orderNumber} is now ${statusLabel} 📦`,
      text: `Hello ${customerName},\n\nYour order #${orderNumber} status has been updated to: ${statusLabel}.\nCourier: ${courierName || "Standard"}\nTracking Number: ${trackingNumber || "N/A"}\n\nThe OneCart Team`,
      html: baseEmailContainer(
        "Order Fulfillment Update",
        `
        <h2>Order Status Update 📦</h2>
        <p>Hello <strong>${escapeHtml(customerName)}</strong>,</p>
        <p>A package from order <strong>#${escapeHtml(orderNumber)}</strong> has a fulfillment update:</p>
        <div class="summary-box">
          <p style="margin: 4px 0;"><strong>New Status:</strong> <span class="badge ${badgeClass}">${escapeHtml(statusLabel)}</span></p>
          ${courierName ? `<p style="margin: 4px 0;"><strong>Courier Partner:</strong> ${escapeHtml(courierName)}</p>` : ""}
          ${trackingNumber ? `<p style="margin: 4px 0;"><strong>Tracking Number:</strong> <code>${escapeHtml(trackingNumber)}</code></p>` : ""}
          ${note ? `<p style="margin: 4px 0; color: #94a3b8; font-size: 13px;"><em>Note: ${escapeHtml(note)}</em></p>` : ""}
        </div>
        <p>Thank you for choosing OneCart!</p>
        `
      ),
    };
  },

  passwordReset: ({ name, resetUrl, expiresInMinutes = 15 }) => {
    return {
      subject: "Reset Your OneCart Password",
      text: `Hello ${name || "User"},\n\nYou requested to reset your password. Use the following link within ${expiresInMinutes} minutes:\n${resetUrl}\n\nIf you did not request this, please ignore this email.`,
      html: baseEmailContainer(
        "Password Reset Request",
        `
        <h2>Password Reset Request 🔐</h2>
        <p>Hello <strong>${escapeHtml(name || "User")}</strong>,</p>
        <p>We received a request to reset your password for your OneCart account.</p>
        <p>Click the button below to choose a new password. For security, this link expires in <strong>${escapeHtml(expiresInMinutes)} minutes</strong>.</p>
        <div style="text-align: center;">
          <a href="${escapeHtml(resetUrl)}" class="btn">Reset Password</a>
        </div>
        <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">If the button does not work, copy and paste this URL into your browser:<br/>${escapeHtml(resetUrl)}</p>
        <p style="font-size: 13px; color: #ef4444;">If you did not make this request, you can safely ignore this email; your account remains secure.</p>
        `
      ),
    };
  },
};
