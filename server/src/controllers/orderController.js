import Order from '../models/Order.js';
import { sendOrderConfirmationEmail } from '../services/emailService.js';

/**
 * @desc Create new checkout order
 * @route POST /api/orders
 */
export const createOrder = async (req, res, next) => {
  try {
    const { customer, items, paymentMethod = 'cod', notes } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({
        success: false,
        message: 'Order items are required',
      });
    }

    if (!customer || !customer.name || !customer.email || !customer.phone) {
      return res.status(400).json({
        success: false,
        message: 'Customer name, email and phone are required',
      });
    }

    // Compute pricing server-side to guarantee integrity
    const subtotal = items.reduce((acc, it) => acc + (it.price * it.qty), 0);
    const shippingFee = subtotal >= 500 ? 0 : 50; // Free shipping over ₹500
    const total = subtotal + shippingFee;

    // Unique readable order number
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `YN-${Date.now().toString().slice(-4)}${randomSuffix}`;

    const order = await Order.create({
      orderNumber,
      user: req.user ? req.user._id : null,
      customer,
      items: items.map((it) => ({
        productId: it.id || it.productId,
        name: it.name,
        variantName: it.variantName || '',
        price: it.price,
        qty: it.qty || 1,
        image: it.image || '',
        subtotal: it.price * (it.qty || 1),
      })),
      pricing: {
        subtotal,
        shippingFee,
        discount: 0,
        total,
      },
      paymentMethod,
      notes: notes || '',
    });

    // Dispatch order confirmation email via Resend
    sendOrderConfirmationEmail({
      to: customer.email,
      name: customer.name,
      order,
    }).catch((err) => console.error('Error dispatching order confirmation email:', err));

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order,
    });

  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get order details by order number (with ownership check)
 * @route GET /api/orders/:orderNumber
 */
export const getOrderByNumber = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const order = await Order.findOne({ orderNumber });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order #${orderNumber} not found`,
      });
    }

    // Ownership check: If request has an authenticated user, customer cannot view other user's order
    if (req.user && req.user.role !== 'admin') {
      const isOwner =
        order.user && order.user.toString() === req.user._id.toString();

      if (!isOwner) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden',
          message: 'You are not authorized to view this order.',
        });
      }
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get all orders for the currently authenticated customer
 * @route GET /api/orders/my-orders
 */
export const getMyOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      user: req.user._id,
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Get all orders (Admin only)
 * @route GET /api/orders
 */
export const getAllOrders = async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });
    res.json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc Update order status (Admin only)
 * @route PATCH /api/orders/:orderNumber/status
 */
export const updateOrderStatus = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const { status } = req.body;

    const validStatuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const order = await Order.findOneAndUpdate(
      { orderNumber },
      { status },
      { new: true }
    );

    if (!order) {
      return res.status(404).json({
        success: false,
        message: `Order #${orderNumber} not found`,
      });
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};
