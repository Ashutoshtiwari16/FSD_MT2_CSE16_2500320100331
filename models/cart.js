const mongoose = require('mongoose');

const cartSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is mandatory'],
    trim: true,
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: [true, 'Product ID is mandatory'],
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is mandatory'],
    min: [1, 'Quantity must be at least 1'],
  },
  addedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Cart', cartSchema);