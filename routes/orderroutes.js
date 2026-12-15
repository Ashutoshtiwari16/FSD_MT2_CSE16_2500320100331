const express = require('express');
const mongoose = require('mongoose');
const Order = require('../models/order');
const Product = require('../models/product');
const Cart = require('../models/cart');

const router = express.Router();

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// POST /api/orders - Place a new order
router.post('/', async (req, res) => {
  try {
    const { userName, products, totalAmount, orderStatus, orderDate } = req.body;

    if (!userName || !userName.trim()) {
      return res.status(400).json({ error: 'userName is required' });
    }

    let orderItems = [];

    if (Array.isArray(products) && products.length > 0) {
      for (const item of products) {
        const pid = item.productId || item._id;
        const qty = Number(item.quantity) || 1;

        if (!pid || !isValidObjectId(pid)) {
          return res.status(400).json({ error: 'Valid productId is required in products array' });
        }

        const dbProduct = await Product.findById(pid);
        if (!dbProduct) {
          return res.status(404).json({ error: `Product not found: ${pid}` });
        }

        if (qty > dbProduct.stock) {
          return res.status(400).json({
            error: `Insufficient stock for ${dbProduct.productName}. Available: ${dbProduct.stock}`,
          });
        }

        orderItems.push({
          productId: dbProduct._id,
          productName: item.productName || dbProduct.productName,
          price: item.price !== undefined ? Number(item.price) : dbProduct.price,
          quantity: qty,
        });
      }
    } else {
      // Fallback: build order from user's cart items if products array is not supplied
      const cartItems = await Cart.find({ username: userName.trim() }).populate('productId');
      if (!cartItems.length) {
        return res.status(400).json({ error: 'No products provided and user cart is empty' });
      }

      for (const cItem of cartItems) {
        if (!cItem.productId) continue;
        if (cItem.quantity > cItem.productId.stock) {
          return res.status(400).json({
            error: `Insufficient stock for ${cItem.productId.productName}`,
          });
        }
        orderItems.push({
          productId: cItem.productId._id,
          productName: cItem.productId.productName,
          price: cItem.productId.price,
          quantity: cItem.quantity,
        });
      }
    }

    const calculatedTotal = orderItems.reduce(
      (sum, item) => sum + (item.price || 0) * (item.quantity || 1),
      0
    );

    const finalTotal =
      totalAmount !== undefined && totalAmount !== null ? Number(totalAmount) : calculatedTotal;

    const newOrder = new Order({
      userName: userName.trim(),
      products: orderItems,
      totalAmount: finalTotal,
      ...(orderStatus && { orderStatus }),
      ...(orderDate && { orderDate }),
    });

    const savedOrder = await newOrder.save();

    // Decrement product stock for ordered items
    for (const item of orderItems) {
      await Product.findByIdAndUpdate(item.productId, {
        $inc: { stock: -item.quantity },
      });
    }

    return res.status(201).json(savedOrder);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Server error while placing order' });
  }
});

// GET /api/orders - Retrieve all orders
router.get('/', async (req, res) => {
  try {
    const orders = await Order.find().populate('products.productId').sort({ orderDate: -1 });
    return res.status(200).json(orders);
  } catch (err) {
    return res.status(500).json({ error: 'Server error while retrieving orders' });
  }
});

// GET /api/orders/:id - Retrieve order by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid order ID format' });
  }

  try {
    const order = await Order.findById(id).populate('products.productId');
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }
    return res.status(200).json(order);
  } catch (err) {
    return res.status(500).json({ error: 'Server error while retrieving order' });
  }
});

module.exports = router;