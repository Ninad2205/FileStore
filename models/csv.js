const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema({
  fileName: {
    type: String,
    required: true
  },
  filePath: {
    type: String,
    required: true
  },
  file: {
    type: String,
    required: true
  },
  fileSize: {
    type: Number,
    default: 0
  },
  mimeType: {
    type: String,
    default: 'unknown'
  }
}, {
  timestamps: {
    options: { timeZone: 'Asia/Kolkata' }
  }
});

const files = mongoose.model("files", fileSchema);

module.exports = files;