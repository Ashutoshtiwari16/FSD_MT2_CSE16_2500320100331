const express = require('express');
const mongoose = require('mongoose');
const Cart = require('../models/cart');
const Product = require('../models/product');

const router = express.Router();

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

// POST /api/cart - Add a product to cart
router.post('/', async (req, res) => {
  try {
    const { username, productId, quantity, addedAt } = req.body;

    if (!isValidObjectId(productId)) {
      return res.status(400).json({ error: 'Invalid productId format' });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({ error: 'Referenced product not found' });
    }

    if (typeof quantity === 'number' && quantity > product.stock) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock' });
    }

    // If item already exists in user's cart, increment quantity; otherwise create new item
    let cartItem = await Cart.findOne({ username, productId });
    if (cartItem) {
      const newQuantity = cartItem.quantity + (quantity || 1);
      if (newQuantity > product.stock) {
        return res.status(400).json({ error: 'Total quantity exceeds available stock' });
      }
      cartItem.quantity = newQuantity;
      const updated = await cartItem.save();
      return res.status(200).json(updated);
    }

    cartItem = new Cart({
      username,
      productId,
      quantity,
      ...(addedAt && { addedAt }),
    });

    const savedItem = await cartItem.save();
    return res.status(201).json(savedItem);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Server error while adding to cart' });
  }
});

// GET /api/cart/:username - Retrieve cart items of a user
router.get('/:username', async (req, res) => {
  try {
    const items = await Cart.find({ username: req.params.username }).populate('productId');
    return res.status(200).json(items);
  } catch (err) {
    return res.status(500).json({ error: 'Server error while fetching cart items' });
  }
});

// PUT /api/cart/:id - Update product quantity
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid cart item ID format' });
  }

  try {
    const { quantity } = req.body;
    if (quantity === undefined || typeof quantity !== 'number' || quantity < 1) {
      return res.status(400).json({ error: 'Quantity must be a number greater than or equal to 1' });
    }

    const cartItem = await Cart.findById(id);
    if (!cartItem) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    const product = await Product.findById(cartItem.productId);
    if (product && quantity > product.stock) {
      return res.status(400).json({ error: 'Requested quantity exceeds available stock' });
    }

    cartItem.quantity = quantity;
    const updatedItem = await cartItem.save();
    return res.status(200).json(updatedItem);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(500).json({ error: 'Server error while updating cart item' });
  }
});

// DELETE /api/cart/:id - Remove an item from cart
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid cart item ID format' });
  }

  try {
    const deletedItem = await Cart.findByIdAndDelete(id);
    if (!deletedItem) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    return res.status(200).json({ message: 'Item removed from cart', item: deletedItem });
  } catch (err) {
    return res.status(500).json({ error: 'Server error while removing cart item' });
  }
});

module.exports = router;