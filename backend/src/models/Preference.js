const mongoose = require('mongoose');

const preferenceSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'default',
    },
    assistantName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'Jarvis',
    },
    userName: {
      type: String,
      trim: true,
      maxlength: 60,
      default: 'User',
    },
    preferredModel: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Preference', preferenceSchema);
